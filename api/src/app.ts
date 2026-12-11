import express from "express";
import cors from "cors";
import routes from "./routes/index.js";
import { errorHandler } from "./shared/http/error-handler.js";
import { uploadsDirectory } from "./config/uploads.js";
import { sameOriginWrites } from "./shared/http/same-origin-writes.js";
import { sessionCookieSameSite } from "./modules/auth/http/session-cookie.js";

const clientOrigin = process.env.CLIENT_ORIGIN ?? "http://localhost:5173";
// Valida la variable al arrancar en vez de en el primer login.
sessionCookieSameSite();

const app = express();

app.use(cors({ origin: clientOrigin, credentials: true }));
app.use(sameOriginWrites(clientOrigin));
app.use(express.json());
app.use("/uploads", express.static(uploadsDirectory, { dotfiles: "deny", index: false }));
app.get("/health", (_request, response) => response.json({ status: "ok" }));
app.use("/api", routes);

app.use(errorHandler);

export default app;
