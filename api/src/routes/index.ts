import { Router } from "express";
import authController from "../controllers/auth.controller.js";
import clienteController from "../controllers/cliente.controller.js";
import dashboardController from "../controllers/dashboard.controller.js";
import imagenController from "../controllers/imagen.controller.js";
import ordenController from "../controllers/orden.controller.js";
import ordenDetalleController from "../controllers/orden-detalle.controller.js";
import plantaController from "../controllers/planta.controller.js";
import { requireAuth } from "../middleware/require-auth.js";
import { createCrudRouter } from "./crud.routes.js";
import { uploadImages } from "../middleware/upload-images.js";
import compraController from "../controllers/compra.controller.js";

const router = Router();
router.post("/auth/login", authController.login);
router.post("/auth/logout", authController.logout);
router.get("/auth/me", authController.me);

// Public storefront routes. Administrative routes below require a session.
router.get("/plantas/familia/:familia", plantaController.findByFamily);
router.get("/productos/inventario", requireAuth, plantaController.findAllInventory);
router.get("/plantas", plantaController.findAll);
router.get("/plantas/:id", plantaController.findById);
router.get("/productos/familia/:familia", plantaController.findByFamily);
router.get("/productos", plantaController.findAll);
router.get("/productos/:id", plantaController.findById);
router.get("/imagenes", imagenController.findAll);
router.get("/imagenes/:id", imagenController.findById);
router.post("/ordenes/checkout", ordenController.checkout);
router.get("/ordenes/seguimiento/:codigo", ordenController.findByTrackingCode);

router.use(requireAuth);
router.get("/compras", compraController.findAll);
router.post("/compras", compraController.create);
router.get("/compras/:id", compraController.findById);
router.patch("/compras/:id", compraController.update);
router.post("/compras/:id/anular", compraController.cancel);
router.post("/productos", uploadImages, plantaController.createProduct);
router.get("/dashboard", dashboardController.getDashboard);
router.get("/productos/:id/edicion", plantaController.findEditById);
router.patch("/productos/:id/edicion", uploadImages, plantaController.saveEdit);
router.use("/clientes", createCrudRouter(clienteController));
router.patch("/productos/:id/stock", plantaController.updateStock);
router.use("/plantas", createCrudRouter(plantaController));
router.use("/productos", createCrudRouter(plantaController));
router.use("/imagenes", createCrudRouter(imagenController));
router.patch("/ordenes/:id/estado", ordenController.updateStatus);
router.get("/ordenes/:id", ordenController.findOrderDetailById);
router.use("/ordenes", createCrudRouter(ordenController));

router.route("/orden-detalles")
  .get(ordenDetalleController.findAll)
  .post(ordenDetalleController.create);
router.route("/orden-detalles/:ordenId/:plantaId")
  .get(ordenDetalleController.findByIds)
  .patch(ordenDetalleController.update)
  .delete(ordenDetalleController.delete);

export default router;
