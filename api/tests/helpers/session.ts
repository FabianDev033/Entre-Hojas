// Firma una sesión de administrador para los tests, con el mismo adaptador que usa la API.
// Importar este archivo carga el container: hacerlo después de configurar el entorno.
import { container } from "../../src/main/container.js";

export const createAuthToken = (user: { id: number; user: string }) => container.sessionTokens.issue(user);
