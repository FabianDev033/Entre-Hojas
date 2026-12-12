import type { NewOrderSummary, PushNotification, PushSubscription } from "../domain/push.js";

/** Dispositivos suscriptos. Un endpoint es único: volver a suscribir el mismo lo actualiza. */
export interface PushSubscriptions {
  save(subscription: PushSubscription, userId: number): Promise<void>;
  remove(endpoint: string): Promise<void>;
  find(endpoint: string): Promise<PushSubscription | null>;
  list(): Promise<PushSubscription[]>;
}

/**
 * Resultado de un envío. "gone": el navegador dio de baja la suscripción
 * (desinstalaron la app, revocaron el permiso), hay que borrarla.
 */
export type PushDelivery = "sent" | "gone";

export interface PushSender {
  send(subscription: PushSubscription, notification: PushNotification): Promise<PushDelivery>;
}

/** De dónde sale el resumen de la orden para el texto del aviso. */
export interface OrderSummaries {
  find(orderId: number): Promise<NewOrderSummary | null>;
}

/** Cada planta de una orden, con lo que se vendió y cómo quedó su stock. */
export interface SoldPlantStock {
  plantId: number;
  nombre: string;
  /** Unidades de la planta en esa orden. */
  sold: number;
  /** Stock actual, ya descontada la venta. */
  stock: number;
  /** Umbral de stock bajo de la planta (0 = sin aviso). */
  stockMinimo: number;
}

/** De dónde sale el stock de las plantas que se vendieron en una orden. */
export interface SoldPlantsStock {
  forOrder(orderId: number): Promise<SoldPlantStock[]>;
}
