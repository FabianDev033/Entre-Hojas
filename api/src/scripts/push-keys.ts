// Genera un par de claves VAPID para las notificaciones push: `pnpm push:keys`.
// Se cargan una sola vez en las variables de la API; cambiarlas invalida los celulares ya suscriptos.
import { generateVAPIDKeys } from "web-push";

const { publicKey, privateKey } = generateVAPIDKeys();
console.log(`VAPID_PUBLIC_KEY=${publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${privateKey}`);
console.log("VAPID_SUBJECT=mailto:tu-mail@ejemplo.com");
