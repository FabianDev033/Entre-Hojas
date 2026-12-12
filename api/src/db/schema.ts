// Esquema de la base de datos. Es la fuente de verdad: drizzle-kit genera las
// migraciones de `migrations/` a partir de este archivo (`pnpm db:generate`).
// Los nombres de columnas respetan los que ya usa el código SQL existente.
import { sql } from "drizzle-orm";
import {
  boolean,
  char,
  date,
  datetime,
  decimal,
  index,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";
import { orderStatuses, paymentMethods } from "../modules/orders/domain/order.js";
import { purchaseItemTypes } from "../modules/purchases/domain/purchase.js";

export { orderStatuses, paymentMethods };

export const orderEventTypes = ["creada", "estado_cambiado"] as const;

export const users = mysqlTable(
  "users",
  {
    id: int("id").autoincrement().primaryKey(),
    user: varchar("user", { length: 45 }).notNull(),
    password: varchar("password", { length: 255 }).notNull(),
  },
  (table) => [uniqueIndex("uq_users_user").on(table.user)],
);

export const plantas = mysqlTable("plantas", {
  id: int("id").autoincrement().primaryKey(),
  nombre: varchar("nombre", { length: 100 }).notNull(),
  familia: varchar("familia", { length: 100 }),
  stock: int("stock").notNull(),
  // Con stock en este número o menos, el panel la marca y se avisa al celular. 0 = sin aviso.
  stockMinimo: int("stock_minimo").notNull().default(2),
  habilitado: boolean("habilitado").notNull().default(true),
  // Oculta = no aparece en la tienda. Distinto de habilitado (deshabilitada se ve "sin stock").
  visible: boolean("visible").notNull().default(true),
  actualizado: datetime("actualizado"),
  precio: decimal("precio", { precision: 10, scale: 2 }).notNull(),
  discount: int("discount").notNull().default(0),
  // Etiqueta que se muestra en la tarjeta; debe estar incluida en `etiquetas`.
  etiqueta: varchar("etiqueta", { length: 50 }),
  etiquetas: json("etiquetas").$type<string[]>(),
  origen: varchar("origen", { length: 100 }),
  tipo: varchar("tipo", { length: 50 }),
  iluminacion: varchar("iluminacion", { length: 50 }),
  resistencia: varchar("resistencia", { length: 50 }),
  tamano: varchar("tamano", { length: 50 }),
  cuidado: text("cuidado"),
  petFriendly: boolean("petFriendly"),
  descripcion: text("descripcion"),
});

// Imagen propia de cada familia para las categorías de la tienda. La familia
// sigue siendo el texto de plantas.familia: esta tabla solo guarda su imagen.
export const familias = mysqlTable("familias", {
  nombre: varchar("nombre", { length: 100 }).primaryKey(),
  imagen: varchar("imagen", { length: 255 }).notNull(),
  actualizado: datetime("actualizado").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const imagenes = mysqlTable(
  "imagenes",
  {
    id: int("id").autoincrement().primaryKey(),
    // Nombre de un asset del cliente, ruta en /uploads (desarrollo) o url pública de R2 / Cloudflare Images.
    url: varchar("url", { length: 255 }).notNull(),
    plantasId: int("plantas_id")
      .notNull()
      .references(() => plantas.id),
    // "icon" = miniatura de la tarjeta (como mucho una), "detail" = foto de la galería de la ficha.
    tipo: varchar("tipo", { length: 45 }).notNull(),
  },
  (table) => [index("fk_imagenes_plantas_idx").on(table.plantasId)],
);

export const clientes = mysqlTable("clientes", {
  id: int("id").autoincrement().primaryKey(),
  nombre: varchar("nombre", { length: 100 }).notNull(),
  telefono: varchar("telefono", { length: 50 }),
  direccion: text("direccion"),
});

export const ordenes = mysqlTable(
  "ordenes",
  {
    id: int("id").autoincrement().primaryKey(),
    fecha: datetime("fecha").notNull().default(sql`CURRENT_TIMESTAMP`),
    estado: mysqlEnum("estado", orderStatuses).notNull().default("pendiente"),
    estadoActualizado: datetime("estado_actualizado"),
    total: decimal("total", { precision: 10, scale: 2 }).notNull(),
    clientesId: int("clientes_id")
      .notNull()
      .references(() => clientes.id),
    direccionEntrega: text("direccion_entrega"),
    detalleUbicacion: varchar("detalle_ubicacion", { length: 255 }),
    latitud: decimal("latitud", { precision: 10, scale: 7 }),
    longitud: decimal("longitud", { precision: 10, scale: 7 }),
    medioPago: mysqlEnum("medio_pago", paymentMethods),
    // UUID aleatorio para la página pública de seguimiento.
    codigoSeguimiento: char("codigo_seguimiento", { length: 36 }).notNull(),
  },
  (table) => [
    index("fk_ordenes_clientes1_idx").on(table.clientesId),
    index("idx_ordenes_fecha").on(table.fecha),
    index("idx_ordenes_estado_fecha").on(table.estado, table.fecha),
    uniqueIndex("uq_ordenes_codigo_seguimiento").on(table.codigoSeguimiento),
  ],
);

// Historial de cada orden: una fila por evento (creada, cambio de estado).
// usuario_id es null cuando el cambio no lo hizo un administrador (el checkout).
export const ordenEventos = mysqlTable(
  "orden_eventos",
  {
    id: int("id").autoincrement().primaryKey(),
    ordenId: int("orden_id")
      .notNull()
      .references(() => ordenes.id),
    tipo: mysqlEnum("tipo", orderEventTypes).notNull(),
    estadoAnterior: mysqlEnum("estado_anterior", orderStatuses),
    estadoNuevo: mysqlEnum("estado_nuevo", orderStatuses).notNull(),
    // Sin foreign key: si se borra el usuario, el historial queda y el nombre sale null.
    usuarioId: int("usuario_id"),
    fecha: datetime("fecha").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [index("idx_orden_eventos_orden_fecha").on(table.ordenId, table.fecha)],
);

// Oferta por cantidad: como mucho una por planta ("3 por $18.000").
// cupo = packs que quedan; null = sin límite propio. hasta = último día (Argentina).
export const ofertas = mysqlTable(
  "ofertas",
  {
    id: int("id").autoincrement().primaryKey(),
    plantaId: int("planta_id")
      .notNull()
      .references(() => plantas.id),
    cantidad: int("cantidad").notNull(),
    precio: decimal("precio", { precision: 10, scale: 2 }).notNull(),
    activa: boolean("activa").notNull().default(true),
    destacada: boolean("destacada").notNull().default(false),
    hasta: date("hasta", { mode: "string" }),
    cupo: int("cupo"),
    actualizado: datetime("actualizado").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [uniqueIndex("uq_ofertas_planta").on(table.plantaId)],
);

export const ordenDetalle = mysqlTable(
  "orden_detalle",
  {
    plantasId: int("plantas_id")
      .notNull()
      .references(() => plantas.id),
    ordenesId: int("ordenes_id")
      .notNull()
      .references(() => ordenes.id),
    cantidad: int("cantidad").notNull(),
    precioUnitario: decimal("precio_unitario", { precision: 10, scale: 2 }).notNull(),
    // Oferta por cantidad aplicada: sin foreign key, así borrar la oferta no toca el historial.
    ofertaId: int("oferta_id"),
    // Packs vendidos a precio de oferta (para devolver el cupo si se cancela).
    packs: int("packs").notNull().default(0),
    // Monto que se descontó de la línea por la oferta. Subtotal = cantidad × precio_unitario − descuento.
    descuento: decimal("descuento", { precision: 10, scale: 2 }).notNull().default("0.00"),
  },
  (table) => [
    primaryKey({ columns: [table.ordenesId, table.plantasId] }),
    index("fk_orden_detalle_plantas1_idx").on(table.plantasId),
  ],
);


export const compras = mysqlTable(
  "compras",
  {
    id: int("id").autoincrement().primaryKey(),
    fecha: date("fecha", { mode: "string" }).notNull(),
    proveedor: varchar("proveedor", { length: 100 }),
    total: decimal("total", { precision: 10, scale: 2 }).notNull(),
    observaciones: text("observaciones"),
    anulada: boolean("anulada").notNull().default(false),
    stockAplicado: boolean("stock_aplicado").notNull().default(false),
    version: int("version").notNull().default(1),
  },
  (table) => [index("idx_compras_fecha").on(table.fecha)],
);

export const comprasDetalle = mysqlTable(
  "compras_detalle",
  {
    id: int("id").autoincrement().primaryKey(),
    compraId: int("compra_id")
      .notNull()
      .references(() => compras.id),
    descripcion: varchar("descripcion", { length: 150 }).notNull(),
    tipo: mysqlEnum("tipo", purchaseItemTypes).notNull(),
    cantidad: int("cantidad").notNull(),
    precioUnitario: decimal("precio_unitario", { precision: 10, scale: 2 }).notNull(),
    subtotal: decimal("subtotal", { precision: 10, scale: 2 }).notNull(),
    plantaId: int("planta_id").references(() => plantas.id),
  },
  (table) => [
    index("compra_id").on(table.compraId),
    index("planta_id").on(table.plantaId),
  ],
);

export const monthlyStatistics = mysqlTable("monthly_statistics", {
  month: date("month", { mode: "string" }).primaryKey(),
  sales: decimal("sales", { precision: 12, scale: 2 }).notNull().default("0.00"),
  orders: int("orders", { unsigned: true }).notNull().default(0),
  confirmedOrders: int("confirmed_orders", { unsigned: true }).notNull().default(0),
  averageOrderValue: decimal("average_order_value", { precision: 12, scale: 2 }).notNull().default("0.00"),
  purchases: decimal("purchases", { precision: 12, scale: 2 }).notNull().default("0.00"),
  profit: decimal("profit", { precision: 12, scale: 2 }).notNull().default("0.00"),
  pendingOrders: int("pending_orders", { unsigned: true }).notNull().default(0),
  readyOrders: int("ready_orders", { unsigned: true }).notNull().default(0),
  shippedOrders: int("shipped_orders", { unsigned: true }).notNull().default(0),
  cancelledOrders: int("cancelled_orders", { unsigned: true }).notNull().default(0),
  createdAt: timestamp("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

/** Dispositivos de administradores que reciben avisos push (una fila por navegador suscripto). */
export const pushSuscripciones = mysqlTable(
  "push_suscripciones",
  {
    id: int("id").autoincrement().primaryKey(),
    // La url que da el navegador identifica la suscripción. Puede ser larga, por eso 500.
    endpoint: varchar("endpoint", { length: 500 }).notNull(),
    p256dh: varchar("p256dh", { length: 255 }).notNull(),
    auth: varchar("auth", { length: 255 }).notNull(),
    // Sin foreign key, igual que en orden_eventos: es solo para saber de quién es el dispositivo.
    usuarioId: int("usuario_id"),
    creada: datetime("creada").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [uniqueIndex("uq_push_suscripciones_endpoint").on(table.endpoint)],
);
