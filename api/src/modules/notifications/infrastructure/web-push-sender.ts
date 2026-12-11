import type { Agent } from "node:https";
import { sendNotification, WebPushError } from "web-push";
import type { PushDelivery, PushSender } from "../application/ports.js";
import type { PushNotification, PushSubscription } from "../domain/push.js";

export interface VapidConfig {
  publicKey: string;
  privateKey: string;
  /** "mailto:..." o una url: el servicio de push lo usa para contactar si hay problemas. */
  subject: string;
}

// Si el celular está apagado, el servicio de push guarda el aviso hasta un día.
const oneDay = 24 * 60 * 60;

/** Manda avisos con Web Push (VAPID) a los servicios de Google, Mozilla y Apple. */
export class WebPushSender implements PushSender {
  /** `agent` solo para tests (servidor https local con certificado propio). */
  constructor(
    private readonly vapid: VapidConfig,
    private readonly agent?: Agent,
  ) {}

  async send(subscription: PushSubscription, notification: PushNotification): Promise<PushDelivery> {
    try {
      await sendNotification(subscription, JSON.stringify(notification), {
        vapidDetails: this.vapid,
        TTL: oneDay,
        urgency: "high",
        ...(this.agent ? { agent: this.agent } : {}),
      });
      return "sent";
    } catch (error) {
      // 404 y 410: la suscripción ya no existe del lado del navegador.
      if (error instanceof WebPushError && (error.statusCode === 404 || error.statusCode === 410)) return "gone";
      throw error;
    }
  }
}
