import express from "express";
import cors from "cors";
import routes from "./routes/index.js";
import { errorHandler } from "./shared/http/error-handler.js";
import { uploadsDirectory } from "./config/uploads.js";

const app = express();

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173",
    credentials: true,
  }),
);
app.use(express.json());
app.use("/uploads", express.static(uploadsDirectory, { dotfiles: "deny", index: false }));
app.get("/health", (_request, response) => response.json({ status: "ok" }));
app.use("/api", routes);

app.use(errorHandler);

export default app;
