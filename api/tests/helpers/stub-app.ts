// La app de Express con casos de uso falsos: para probar rutas, sesiones y
// validación sin base de datos. Cada método no reemplazado responde
// `{ handler: "<caso de uso>.<método>" }`, así el test ve a dónde llegó el pedido.
import { createApp } from "../../src/app.js";
import type { Container } from "../../src/main/container.js";
import { HmacSessionTokens } from "../../src/modules/auth/infrastructure/hmac-session-tokens.js";
import { InProcessEventBus } from "../../src/shared/infrastructure/events/in-process-event-bus.js";
import type { OrderEvent } from "../../src/modules/orders/domain/order-events.js";

export const sessionTokens = new HmacSessionTokens(() => "local-http-test-secret");

const stubUseCase = (name: string, overrides: Record<string, unknown> = {}) =>
  new Proxy(overrides, {
    get: (target, method) =>
      method in target ? target[method as string] : async () => ({ handler: `${name}.${String(method)}` }),
  });

// Todos los casos de uso del container (los routers los reciben por nombre).
const useCases = [
  "passwordHasher", "login", "setPassword", "pushDevices", "placeOrder", "orderQueries", "changeOrderStatus",
  "purchaseQueries", "registerPurchase", "editPurchase", "voidPurchase", "catalogQueries", "createPlant", "editPlant",
  "addStock", "addStocks", "setPlantVisibility", "setFamilyImage", "removeFamilyImage", "saveOffer", "removeOffer",
  "getDashboard",
] as const;

export function createStubApp(overrides: Partial<Record<keyof Container, Record<string, unknown>>> = {}) {
  const stubs = Object.fromEntries(useCases.map((name) => [name, stubUseCase(name, overrides[name])]));
  return createApp({ ...stubs, sessionTokens, orderEvents: new InProcessEventBus<OrderEvent>() } as unknown as Container);
}
