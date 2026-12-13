// Carga datos de ejemplo para desarrollo y tests: catálogo, algunas órdenes,
// una compra y un usuario administrador. Todos los datos son inventados.
// El admin se crea con SEED_ADMIN_USER / SEED_ADMIN_PASSWORD.
import "dotenv/config";
import mysql from "mysql2/promise";
import { randomUUID } from "node:crypto";
import { count } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import * as schema from "./schema.js";
import { ScryptPasswordHasher } from "../modules/auth/infrastructure/scrypt-password-hasher.js";


const adminUser = process.env.SEED_ADMIN_USER ?? "admin";
const adminPassword = process.env.SEED_ADMIN_PASSWORD;
if (!adminPassword || adminPassword.length < 8) {
  throw new Error("SEED_ADMIN_PASSWORD must be set (8 characters or more).");
}

type PlantSeed = [
  nombre: string,
  familia: string,
  stock: number,
  precio: number,
  descuento: number,
  etiqueta: string | null,
  imagen: string,
];

const plantSeed: PlantSeed[] = [
  ["Rojo", "Anturio", 26, 7000, 0, null, "AnturioRojo"],
  ["Triostar", "Calathea", 13, 7000, 0, null, "CalatheaTriostar"],
  ["Leuconeura", "Maranta", 37, 7000, 0, "volvio", "MarantaLeuconeura"],
  ["Adansonii", "Monstera", 11, 7000, 5, "promo", "MonsteraAdansonii"],
  ["Deliciosa", "Monstera", 44, 10000, 0, "top", "MonsteraDeliciosa"],
  ["Comun", "Potus", 10, 7000, 0, "ultimo", "PotusComun"],
  ["N'Joy", "Potus", 32, 9000, 10, "regalo", "PotusNjoy"],
  ["Marble Queen", "Potus", 12, 9000, 0, "elegido", "PotusMarbleQueen"],
  ["Lemon", "Potus", 35, 8000, 0, "nuevo", "PotusLemon"],
  ["Variegado", "Potus", 19, 7000, 0, null, "PotusVariegado"],
  ["Comun", "Singonio", 18, 7000, 0, "ultimo", "SingonioComun"],
  ["Punta de flecha", "Singonio", 35, 10000, 10, "oferta", "SingonioPuntaDeFlecha"],
  ["Variegado", "Singonio", 48, 9000, 0, null, "SingonioVariegado"],
  ["Maria", "Singonio", 22, 8000, 0, "limitada", "SingonioMaria"],
  ["Rosado", "Singonio", 30, 7000, 0, null, "SingonioRosado"],
];

const customerSeed = [
  { nombre: "Cliente de prueba Uno", telefono: "2650000001", direccion: "Calle Falsa 123, Villa Mercedes" },
  { nombre: "Cliente de prueba Dos", telefono: "2650000002", direccion: "Avenida Siempre Viva 742, San Luis" },
  { nombre: "Cliente de prueba Tres", telefono: null, direccion: "Pasaje Ejemplo 45, Villa Mercedes" },
];

type OrderSeed = [
  cliente: number,
  diasAtras: number,
  estado: (typeof schema.orderStatuses)[number],
  medioPago: (typeof schema.paymentMethods)[number],
  items: Array<[planta: number, cantidad: number]>,
];

const orderSeed: OrderSeed[] = [
  [0, 40, "confirmado", "transferencia", [[5, 1], [9, 2]]],
  [1, 35, "confirmado", "mercado_pago", [[4, 1]]],
  [2, 32, "cancelado", "efectivo", [[1, 1]]],
  [0, 10, "enviado", "mercado_pago", [[7, 1], [12, 1]]],
  [1, 3, "listo", "efectivo", [[2, 2]]],
  [2, 1, "pendiente", "transferencia", [[14, 1], [8, 1]]],
];

const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);
const isoDate = (date: Date) => date.toISOString().slice(0, 10);
const money = (value: number) => value.toFixed(2);

const connection = await mysql.createConnection({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT ?? 3306),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});
const db = drizzle(connection, { schema, mode: "default" });

try {
  const [{ plants }] = await db.select({ plants: count() }).from(schema.plantas);
  if (plants > 0) {
    console.log("La base ya tiene plantas; no se cargan datos de ejemplo.");
  } else {
    await db.transaction(async (tx) => {
      const now = new Date();
      const plantIds: number[] = [];
      for (const [nombre, familia, stock, precio, discount, etiqueta, imagen] of plantSeed) {
        const [result] = await tx.insert(schema.plantas).values({
          nombre,
          familia,
          stock,
          precio: money(precio),
          discount,
          etiqueta,
          etiquetas: etiqueta ? [etiqueta] : [],
          actualizado: now,
          origen: "Desconocido",
          tipo: "Interior",
          iluminacion: "Media",
          resistencia: "Media",
          tamano: "Mediano",
          cuidado: "Fácil",
          descripcion: "Descripción de ejemplo.",
        });
        plantIds.push(result.insertId);
        await tx
          .insert(schema.imagenes)
          .values({ url: imagen, plantasId: result.insertId, tipo: "icon" });
      }

      const customerIds: number[] = [];
      for (const customer of customerSeed) {
        const [result] = await tx.insert(schema.clientes).values(customer);
        customerIds.push(result.insertId);
      }

      for (const [customer, age, estado, medioPago, items] of orderSeed) {
        const lines = items.map(([plant, cantidad]) => {
          const [, , , precio, discount] = plantSeed[plant - 1];
          return {
            plantasId: plantIds[plant - 1],
            cantidad,
            unit: precio * (1 - discount / 100),
          };
        });
        const total = lines.reduce((sum, line) => sum + line.unit * line.cantidad, 0);
        const [result] = await tx.insert(schema.ordenes).values({
          fecha: daysAgo(age),
          estado,
          estadoActualizado: daysAgo(age),
          total: money(total),
          clientesId: customerIds[customer],
          direccionEntrega: customerSeed[customer].direccion,
          medioPago,
          codigoSeguimiento: randomUUID(),
        });
        await tx.insert(schema.ordenDetalle).values(
          lines.map((line) => ({
            ordenesId: result.insertId,
            plantasId: line.plantasId,
            cantidad: line.cantidad,
            precioUnitario: money(line.unit),
          })),
        );
      }

      // Combo de ejemplo: potus común + monstera adansonii (sin portada: la tienda arma el collage).
      const [combo] = await tx.insert(schema.combos).values({
        nombre: "Combo navidad",
        descripcion: "Un potus y una monstera para regalar.",
        precio: money(12000),
        destacado: true,
      });
      await tx.insert(schema.comboItems).values([
        { comboId: combo.insertId, plantaId: plantIds[5], cantidad: 1 },
        { comboId: combo.insertId, plantaId: plantIds[3], cantidad: 1 },
      ]);

      const [purchase] = await tx.insert(schema.compras).values({
        fecha: isoDate(daysAgo(45)),
        proveedor: "Vivero de ejemplo",
        total: money(70000),
        observaciones: "Reposición inicial",
        stockAplicado: false,
      });
      await tx.insert(schema.comprasDetalle).values([
        {
          compraId: purchase.insertId,
          descripcion: "Monstera Deliciosa",
          tipo: "planta",
          cantidad: 10,
          precioUnitario: money(4500),
          subtotal: money(45000),
          plantaId: plantIds[4],
        },
        {
          compraId: purchase.insertId,
          descripcion: "Maceta plástica 20cm",
          tipo: "maceta",
          cantidad: 10,
          precioUnitario: money(2500),
          subtotal: money(25000),
          plantaId: null,
        },
      ]);
    });
    console.log(
      `Datos de ejemplo cargados: ${plantSeed.length} plantas, ${orderSeed.length} órdenes, 1 combo y 1 compra.`,
    );
  }

  const passwordHash = await new ScryptPasswordHasher().hash(adminPassword);
  await db
    .insert(schema.users)
    .values({ user: adminUser, password: passwordHash })
    .onDuplicateKeyUpdate({ set: { password: passwordHash } });
  console.log(`Usuario administrador listo: ${adminUser}.`);
} catch (error) {
  console.error("No se pudieron cargar los datos de ejemplo:", error);
  process.exitCode = 1;
} finally {
  await connection.end();
}
