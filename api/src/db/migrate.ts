// Aplica las migraciones pendientes de `migrations/`. Drizzle registra las ya
// aplicadas en la tabla `__drizzle_migrations`, así que se puede correr siempre.
import "dotenv/config";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { fileURLToPath } from "node:url";
import { databaseConnection } from "../config/database-connection.js";

const connection = await mysql.createConnection({
  ...databaseConnection(),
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
