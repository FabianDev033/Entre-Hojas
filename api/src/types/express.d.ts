import type { AdminUser } from "../modules/auth/domain/auth.js";

declare global {
  namespace Express {
    interface Request {
      body: Record<string, unknown>;
    }
    interface Locals {
      /** Lo carga `requireAuth` en las rutas con sesión. */
      adminUser?: AdminUser;
    }
  }
}

export {};
