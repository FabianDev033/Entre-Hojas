import "dotenv/config";
import mysql from "mysql2/promise";
import { databaseConnection } from "./database-connection.js";

const pool = mysql.createPool({
  ...databaseConnection(),
  waitForConnections: true,
  connectionLimit: 10,
  decimalNumbers: true,
});

export default pool;
