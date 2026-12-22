import axios from "axios";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import NewOrderToast from "../Components/orders/NewOrderToast";
import { API_BASE_URL } from "../utils/apiBaseUrl";
import { useOrderEvents, type LiveStatus } from "../hooks/useOrderEvents";
import { countUnseenOrder, playOrderChime } from "../utils/newOrderAlert";
export type OrderStatus =
  | "pending"
  | "ready"
  | "shipped"
  | "confirmed"
  | "canceled";
export type OrderItem = {
  plantId: number;
  nombre: string;
  familia: string | null;
  cantidad: number;
  precioUnitario: number;
  /** Packs cobrados a precio de oferta por cantidad (0 = sin oferta). */
  packs?: number;
  /** Lo que se descontó por la oferta. */
  descuento?: number;
  subtotal: number;
};
/** Combo vendido: nombre y precio al momento de la compra, y las plantas que hay que preparar. */
export type OrderCombo = {
  comboId: number;
  nombre: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
  plantas: { plantId: number; nombre: string; familia: string | null; cantidad: number }[];
};
export type OrderCustomer = { nombre: string; telefono: string | null };
export type PaymentMethod = "transferencia" | "mercado_pago" | "efectivo";
export type Order = {
  id: number;
  fecha: string | null;
  estado: string | null;
  estadoActualizado: string | null;
  total: number;
  clientes_id: number;
  direccion: string | null;
  detalleUbicacion: string | null;
  latitud: number | null;
  longitud: number | null;
  medioPago: PaymentMethod | null;
  cliente: OrderCustomer;
  items: OrderItem[];
  /** Puede faltar en respuestas de una API anterior a los combos. */
  combos?: OrderCombo[];
};
export type OrdersByStatus = Record<OrderStatus, Order[]>;
type OrdersContextType = {
  allOrders: Order[];
  orders: OrdersByStatus;
  isLoading: boolean;
  error: string | null;
  refreshOrders: () => Promise<void>;
  updateOrderStatus: (id: number, status: OrderStatus) => Promise<void>;
  /** Estado de la conexión en vivo con la API (SSE). */
  liveStatus: LiveStatus;
};
const emptyOrders = (): OrdersByStatus => ({
  pending: [],
  ready: [],
  shipped: [],
  confirmed: [],
  canceled: [],
});
const statusByApiValue: Record<string, OrderStatus> = {
  pendiente: "pending",
  pending: "pending",
  listo: "ready",
  ready: "ready",
  enviado: "shipped",
  shipped: "shipped",
  confirmado: "confirmed",
  confirmed: "confirmed",
  cancelado: "canceled",
  canceled: "canceled",
  cancelled: "canceled",
};
//eslint-disable-next-line react-refresh/only-export-components
export const getOrderStatus = (status: string | null): OrderStatus => {
  return statusByApiValue[status?.toLowerCase() ?? ""] ?? "pending";
};
const getOrder = (id: number) =>
  axios.get<Order>(`${API_BASE_URL}/api/ordenes/${id}`, { withCredentials: true });

/** Reemplaza la orden si ya está en la lista; si es nueva, la pone primera. */
const upsert = (orders: Order[], order: Order) =>
  orders.some((current) => current.id === order.id)
    ? orders.map((current) => (current.id === order.id ? order : current))
    : [order, ...orders];

const getOrders = () =>
  axios.get<Order[]>(`${API_BASE_URL}/api/ordenes`, {
    withCredentials: true,
  });

const apiStatusByOrderStatus: Record<OrderStatus, string> = {
  pending: "pendiente",
  ready: "listo",
  shipped: "enviado",
  confirmed: "confirmado",
  canceled: "cancelado",
};
const isInCurrentWeek = (date: string | null) => {
  if (!date) return false;

  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return false;

  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));

  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  return value >= start && value < end;
};

const groupOrdersByStatus = (orders: Order[]): OrdersByStatus => {
  return orders.reduce<OrdersByStatus>((grouped, order) => {
    const status = getOrderStatus(order.estado);
    const isTerminalStatus = status === "confirmed" || status === "canceled";
    if (isTerminalStatus && !isInCurrentWeek(order.estadoActualizado ?? order.fecha)) {
      return grouped;
    }
    grouped[status].push(order);
    return grouped;
  }, emptyOrders());
};
const OrdersContext = createContext<OrdersContextType | null>(null);
export function OrdersProvider({ children }: { children: ReactNode }) {
  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const refreshOrders = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await getOrders();
      setAllOrders(response.data);
    } catch (error) {
      console.error("Error loading orders:", error);
      setError("No se pudieron cargar las órdenes.");
    } finally {
      setIsLoading(false);
    }
  }, []);
  // Initial load: state is only set after the request settles.
  useEffect(() => {
    let active = true;
    getOrders()
      .then((response) => {
        if (active) setAllOrders(response.data);
      })
      .catch((error) => {
        if (!active) return;
        console.error("Error loading orders:", error);
        setError("No se pudieron cargar las órdenes.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const updateOrderStatus = useCallback(
    async (id: number, status: OrderStatus) => {
      const response = await axios.patch<Order>(
        `${API_BASE_URL}/api/ordenes/${id}/estado`,
        { estado: apiStatusByOrderStatus[status] },
        { withCredentials: true },
      );

      setAllOrders((currentOrders) =>
        currentOrders.map((order) =>
          order.id === id
            ? {
                ...order,
                estado: response.data.estado,
                estadoActualizado: response.data.estadoActualizado,
              }
            : order,
        ),
      );
    },
    [],
  );

  // En vivo: cada evento trae solo el id, así que se pide la orden completa.
  // Al (re)conectar se recarga la lista sin spinner, para no perder lo que pasó
  // mientras la conexión estaba caída.
  const liveStatus = useOrderEvents({
    onOpen: () => {
      getOrders()
        .then((response) => setAllOrders(response.data))
        .catch((error) => console.error("Error reloading orders:", error));
    },
    onEvent: (type, { orderId }) => {
      getOrder(orderId)
        .then(({ data: order }) => {
          setAllOrders((current) => upsert(current, order));
          if (type !== "order.placed") return;
          toast(<NewOrderToast order={order} />, {
            icon: false,
            autoClose: 8000,
            onClick: () => navigate("/admin/ordenes"),
          });
          playOrderChime();
          countUnseenOrder();
        })
        .catch((error) => console.error(`Error loading order ${orderId}:`, error));
    },
  });

  const orders = useMemo(() => groupOrdersByStatus(allOrders), [allOrders]);
  const value = useMemo<OrdersContextType>(
    () => ({ allOrders, orders, isLoading, error, refreshOrders, updateOrderStatus, liveStatus }),
    [allOrders, orders, isLoading, error, refreshOrders, updateOrderStatus, liveStatus],
  );
  return (
    <OrdersContext.Provider value={value}> {children} </OrdersContext.Provider>
  );
}
//eslint-disable-next-line react-refresh/only-export-components
export function useOrders() {
  const context = useContext(OrdersContext);
  if (!context) {
    throw new Error("useOrders debe usarse dentro de OrdersProvider");
  }
  return context;
}
