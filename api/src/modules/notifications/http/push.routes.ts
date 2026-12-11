import { Router } from "express";
import { asyncHandler } from "../../../utils/async-handler.js";
import { requireAuth } from "../../auth/http/require-auth.js";
import { container } from "../../../main/container.js";

/** /api/push: suscripción del celular del administrador a los avisos. Todo pide sesión. */
export const pushRouter = Router();

pushRouter.use(requireAuth);

// null cuando el servidor no tiene claves VAPID: el panel esconde el botón.
pushRouter.get("/clave-publica", (_request, response) => {
  response.json({ publicKey: container.pushDevices.publicKey });
});

pushRouter.post(
  "/suscripciones",
  asyncHandler(async (request, response) => {
    await container.pushDevices.subscribe(request.body, response.locals.adminUser!.id);
    response.status(204).send();
  }),
);

pushRouter.delete(
  "/suscripciones",
  asyncHandler(async (request, response) => {
    await container.pushDevices.unsubscribe(request.body?.endpoint);
    response.status(204).send();
  }),
);

pushRouter.post(
  "/prueba",
  asyncHandler(async (request, response) => {
    await container.pushDevices.sendTest(request.body?.endpoint);
    response.status(204).send();
  }),
);
