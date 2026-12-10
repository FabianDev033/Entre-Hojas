import { drizzle } from "drizzle-orm/mysql2";
import pool from "../../../config/database.js";
import * as schema from "../../../db/schema.js";

export const db = drizzle(pool, { schema, mode: "default" });

export type Database = typeof db;
/** Transacción de Drizzle: misma API que `db`, atada a una conexión. */
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
