// Notificaciones push del panel: suscribe este navegador en la API para que le
// lleguen las órdenes nuevas aunque el panel esté cerrado.
import axios from "axios";
import { API_BASE_URL } from "./apiBaseUrl";

const api = `${API_BASE_URL}/api/push`;
const options = { withCredentials: true };
const swUrl = "/admin-sw.js";
const swScope = "/admin";

/** iOS solo ofrece push con el panel instalado en la pantalla de inicio. */
export const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

export const isPushSupported = () =>
  "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

/** Clave pública VAPID del servidor; null si el servidor tiene el push apagado. */
export async function fetchPublicKey(): Promise<string | null> {
  const { data } = await axios.get<{ publicKey: string | null }>(`${api}/clave-publica`, options);
  return data.publicKey;
}

const registration = async () =>
  (await navigator.serviceWorker.getRegistration(swScope)) ??
  (await navigator.serviceWorker.register(swUrl, { scope: swScope }));

export async function currentSubscription(): Promise<PushSubscription | null> {
  const existing = await navigator.serviceWorker.getRegistration(swScope);
  return (await existing?.pushManager.getSubscription()) ?? null;
}

function keyBytes(base64url: string) {
  const base64 = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
}

const sameKey = (subscription: PushSubscription, publicKey: string) => {
  const current = subscription.options.applicationServerKey;
  if (!current) return false;
  const expected = keyBytes(publicKey);
  const bytes = new Uint8Array(current);
  return bytes.length === expected.length && bytes.every((byte, index) => byte === expected[index]);
};

const save = (subscription: PushSubscription) => axios.post(`${api}/suscripciones`, subscription.toJSON(), options);

/**
 * Al abrir el panel: si este navegador ya estaba suscripto, se lo vuelve a mandar
 * a la API (por si se borró del lado del servidor). Si las claves del servidor
 * cambiaron, la suscripción vieja ya no sirve y se da de baja.
 */
export async function syncSubscription(publicKey: string): Promise<boolean> {
  const subscription = await currentSubscription();
  if (!subscription) return false;
  if (!sameKey(subscription, publicKey)) {
    await subscription.unsubscribe();
    return false;
  }
  await save(subscription);
  return true;
}

export class PushPermissionDenied extends Error {}

/**
 * Se llama desde un toque: pide permiso, suscribe, lo guarda en la API y manda un aviso de prueba.
 * Devuelve false si quedó activado pero el aviso de prueba no salió.
 */
export async function enablePush(publicKey: string): Promise<boolean> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new PushPermissionDenied();
  const worker = await registration();
  await navigator.serviceWorker.ready;
  let subscription = await worker.pushManager.getSubscription();
  if (subscription && !sameKey(subscription, publicKey)) {
    await subscription.unsubscribe();
    subscription = null;
  }
  subscription ??= await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
  await save(subscription);
  try {
    await axios.post(`${api}/prueba`, { endpoint: subscription.endpoint }, options);
    return true;
  } catch (error) {
    console.error("No salió el aviso de prueba:", error);
    return false;
  }
}

export async function disablePush(): Promise<void> {
  const subscription = await currentSubscription();
  if (!subscription) return;
  // Primero la API: si falla, el navegador sigue suscripto y se puede reintentar.
  await axios.delete(`${api}/suscripciones`, { ...options, data: { endpoint: subscription.endpoint } });
  await subscription.unsubscribe();
}

const dismissKey = "entre-hojas:aviso-push-descartado";
export const isPushPromptDismissed = () => localStorage.getItem(dismissKey) === "1";
export const dismissPushPrompt = () => localStorage.setItem(dismissKey, "1");
