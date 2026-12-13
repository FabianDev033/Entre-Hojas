import { pushErrors, type PushNotification, type PushSubscription } from "../domain/push.js";
import type { PushSender, PushSubscriptions } from "./ports.js";

const testNotification: PushNotification = {
  title: "Entre Hojas",
  body: "Listo, en este celular te van a llegar las órdenes nuevas y los avisos de stock bajo.",
  url: "/admin/ordenes",
  tag: "prueba",
};

/**
 * Alta y baja de los dispositivos que reciben avisos, y el aviso de prueba.
 * Con `sender` null el push está apagado (no hay claves VAPID): todo responde push_disabled.
 */
export class PushDevices {
  constructor(
    private readonly subscriptions: PushSubscriptions,
    private readonly sender: PushSender | null,
    readonly publicKey: string | null,
  ) {}

  async subscribe(subscription: PushSubscription, userId: number): Promise<void> {
    this.requireEnabled();
    await this.subscriptions.save(subscription, userId);
  }

  async unsubscribe(endpoint: string): Promise<void> {
    await this.subscriptions.remove(endpoint);
  }

  /** Manda un aviso solo a ese dispositivo, para comprobar que llega. Solo a suscripciones guardadas. */
  async sendTest(endpoint: string): Promise<void> {
    const sender = this.requireEnabled();
    const subscription = await this.subscriptions.find(endpoint);
    if (!subscription) throw pushErrors.subscriptionNotFound();
    if ((await sender.send(subscription, testNotification)) === "gone") {
      await this.subscriptions.remove(endpoint);
      throw pushErrors.subscriptionNotFound();
    }
  }

  private requireEnabled(): PushSender {
    if (!this.sender) throw pushErrors.pushDisabled();
    return this.sender;
  }
}
