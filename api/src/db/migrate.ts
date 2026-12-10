// Aplica las migraciones pendientes de `migrations/`. Drizzle registra las ya
// aplicadas en la tabla `__drizzle_migrations`, así que se puede correr siempre.
import "dotenv/config";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { fileURLToPath } from "node:url";

const required = ["DB_HOST", "DB_NAME", "DB_USER"] as const;
for (const key of required) {
  if (!process.env[key]) throw new Error(`Missing required database environment variable: ${key}`);
}

const connection = await mysql.createConnection({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT ?? 3306),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  multipleStatements: true,
});

try {
  await migrate(drizzle(connection), {
    migrationsFolder: fileURLToPath(new URL("../../migrations", import.meta.url)),
  });
  console.log("Migraciones aplicadas.");
} catch (error) {
  console.error("No se pudieron aplicar las migraciones:", error);
  process.exitCode = 1;
} finally {
  await connection.end();
}
