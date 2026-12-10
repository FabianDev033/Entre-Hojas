import type { RowDataPacket } from "mysql2";
import pool from "../config/database.js";

// Agrega un código de seguimiento aleatorio a cada orden. La página pública de
// la orden usa este código en lugar del id secuencial, que se puede adivinar.
try {
  const [columns] = await pool.query<RowDataPacket[]>(
    "SHOW COLUMNS FROM ordenes LIKE 'codigo_seguimiento'",
  );
  if (!columns.length) {
    await pool.query(
      "ALTER TABLE ordenes ADD COLUMN codigo_seguimiento CHAR(36) NULL AFTER medio_pago",
    );
    console.log("Columna codigo_seguimiento agregada.");
  }
  const [result] = await pool.query(
    "UPDATE ordenes SET codigo_seguimiento = UUID() WHERE codigo_seguimiento IS NULL",
  );
  console.log(`Códigos generados para órdenes existentes: ${(result as { affectedRows: number }).affectedRows}.`);
  const [indexes] = await pool.query<RowDataPacket[]>(
    "SHOW INDEX FROM ordenes WHERE Key_name = 'uq_ordenes_codigo_seguimiento'",
  );
  if (!indexes.length) {
    await pool.query(
      "ALTER TABLE ordenes MODIFY codigo_seguimiento CHAR(36) NOT NULL, ADD UNIQUE KEY uq_ordenes_codigo_seguimiento (codigo_seguimiento)",
    );
    console.log("Código de seguimiento obligatorio y único.");
  }
} catch (error) {
  console.error("No se pudo preparar el seguimiento de órdenes:", error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
