import { Router, type RequestHandler } from "express";
import { asyncHandler } from "../../../shared/http/async-handler.js";
import type { PushDevices } from "../application/push-devices.js";
import { parsePushSubscription, pushErrors } from "../domain/push.js";

/** El endpoint que identifica al dispositivo, en el body de la baja y del aviso de prueba. */
const endpointOf = (body: unknown): string => {
  const endpoint = (body as { endpoint?: unknown } | undefined)?.endpoint;
  if (typeof endpoint !== "string" || !endpoint) throw pushErrors.invalidSubscription();
  return endpoint;
};

/** /api/push: suscripción del celular del administrador a los avisos. Todo pide sesión. */
export function createPushRouter(deps: { pushDevices: PushDevices; requireAuth: RequestHandler }) {
  const pushRouter = Router();

  pushRouter.use(deps.requireAuth);

  // null cuando el servidor no tiene claves VAPID: el panel esconde el botón.
  pushRouter.get("/clave-publica", (_request, response) => {
    response.json({ publicKey: deps.pushDevices.publicKey });
  });

  pushRouter.post(
    "/suscripciones",
    asyncHandler(async (request, response) => {
      await deps.pushDevices.subscribe(parsePushSubscription(request.body), response.locals.adminUser!.id);
      response.status(204).send();
    }),
  );

  pushRouter.delete(
    "/suscripciones",
    asyncHandler(async (request, response) => {
      await deps.pushDevices.unsubscribe(endpointOf(request.body));
      response.status(204).send();
    }),
  );

  pushRouter.post(
    "/prueba",
    asyncHandler(async (request, response) => {
      await deps.pushDevices.sendTest(endpointOf(request.body));
      response.status(204).send();
    }),
  );

  return pushRouter;
}
