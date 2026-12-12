import type { PushNotification } from "../domain/push.js";
import type { PushSender, PushSubscriptions } from "./ports.js";

/**
 * Manda los avisos a todos los dispositivos suscriptos. Borra los que el
 * navegador dio de baja y registra en el log los envíos que fallan, sin tirar.
 */
export async function broadcast(
  subscriptions: PushSubscriptions,
  sender: PushSender,
  notifications: readonly PushNotification[],
): Promise<void> {
  if (notifications.length === 0) return;
  const devices = await subscriptions.list();
  await Promise.all(
    devices.map(async (device) => {
      for (const notification of notifications) {
        try {
          if ((await sender.send(device, notification)) === "gone") {
            await subscriptions.remove(device.endpoint);
            return;
          }
        } catch (error) {
          console.error("No se pudo mandar un aviso push:", error);
        }
      }
    }),
  );
}
