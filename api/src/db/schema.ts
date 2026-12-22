// Esquema de la base de datos. Es la fuente de verdad: drizzle-kit genera las
// migraciones de `migrations/` a partir de este archivo (`pnpm db:generate`).
// Los nombres de columnas respetan los que ya usa el código SQL existente.
import { sql } from "drizzle-orm";
import {
  boolean,
  char,
  date,
  datetime,
  decimal,
  index,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  primaryKey,
  text,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";
import { orderStatuses, paymentMethods } from "../modules/orders/domain/order.js";
import { purchaseItemTypes } from "../modules/purchases/domain/purchase.js";

export { orderStatuses, paymentMethods };


export const users = mysqlTable(
  "users",
  {
    id: int("id").autoincrement().primaryKey(),
    user: varchar("user", { length: 45 }).notNull(),
    password: varchar("password", { length: 255 }).notNull(),
  },
  (table) => [uniqueIndex("uq_users_user").on(table.user)],
);

/** Sesiones abiertas del panel (una fila por navegador). Salir o cambiar la contraseña las borra. */
export const sesiones = mysqlTable("sesiones", {
  // SHA-256 del token de la cookie, nunca el token.
  tokenHash: char("token_hash", { length: 64 }).primaryKey(),
  usuarioId: int("usuario_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  vence: datetime("vence").notNull(),
});

export const plantas = mysqlTable("plantas", {
  id: int("id").autoincrement().primaryKey(),
  nombre: varchar("nombre", { length: 100 }).notNull(),
  familia: varchar("familia", { length: 100 }),
  stock: int("stock").notNull(),
  // Con stock en este número o menos, el panel la marca y se avisa al celular. 0 = sin aviso.
  stockMinimo: int("stock_minimo").notNull().default(2),
  habilitado: boolean("habilitado").notNull().default(true),
  // Oculta = no aparece en la tienda. Distinto de habilitado (deshabilitada se ve "sin stock").
  visible: boolean("visible").notNull().default(true),
  actualizado: datetime("actualizado"),
  precio: decimal("precio", { precision: 10, scale: 2 }).notNull(),
  discount: int("discount").notNull().default(0),
  // Etiqueta que se muestra en la tarjeta; debe estar incluida en `etiquetas`.
  etiqueta: varchar("etiqueta", { length: 50 }),
  etiquetas: json("etiquetas").$type<string[]>(),
  origen: varchar("origen", { length: 100 }),
  tipo: varchar("tipo", { length: 50 }),
  iluminacion: varchar("iluminacion", { length: 50 }),
  resistencia: varchar("resistencia", { length: 50 }),
  tamano: varchar("tamano", { length: 50 }),
  cuidado: text("cuidado"),
  petFriendly: boolean("petFriendly"),
  descripcion: text("descripcion"),
});

// Imagen propia de cada familia para las categorías de la tienda. La familia
// sigue siendo el texto de plantas.familia: esta tabla solo guarda su imagen.
export const familias = mysqlTable("familias", {
  nombre: varchar("nombre", { length: 100 }).primaryKey(),
  imagen: varchar("imagen", { length: 255 }).notNull(),
  actualizado: datetime("actualizado").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const imagenes = mysqlTable(
  "imagenes",
  {
    id: int("id").autoincrement().primaryKey(),
    // Nombre de un asset del cliente, ruta en /uploads (desarrollo) o url pública de R2.
    url: varchar("url", { length: 255 }).notNull(),
    plantasId: int("plantas_id")
      .notNull()
      .references(() => plantas.id),
    // "icon" = miniatura de la tarjeta (como mucho una), "detail" = foto de la galería de la ficha.
    tipo: varchar("tipo", { length: 45 }).notNull(),
  },
  (table) => [index("fk_imagenes_plantas_idx").on(table.plantasId)],
);

export const clientes = mysqlTable("clientes", {
  id: int("id").autoincrement().primaryKey(),
  nombre: varchar("nombre", { length: 100 }).notNull(),
  telefono: varchar("telefono", { length: 50 }),
  direccion: text("direccion"),
});

export const ordenes = mysqlTable(
  "ordenes",
  {
    id: int("id").autoincrement().primaryKey(),
    fecha: datetime("fecha").notNull().default(sql`CURRENT_TIMESTAMP`),
    estado: mysqlEnum("estado", orderStatuses).notNull().default("pendiente"),
    estadoActualizado: datetime("estado_actualizado"),
    total: decimal("total", { precision: 10, scale: 2 }).notNull(),
    clientesId: int("clientes_id")
      .notNull()
      .references(() => clientes.id),
    direccionEntrega: text("direccion_entrega"),
    detalleUbicacion: varchar("detalle_ubicacion", { length: 255 }),
    latitud: decimal("latitud", { precision: 10, scale: 7 }),
    longitud: decimal("longitud", { precision: 10, scale: 7 }),
    medioPago: mysqlEnum("medio_pago", paymentMethods),
    // UUID aleatorio para la página pública de seguimiento.
    codigoSeguimiento: char("codigo_seguimiento", { length: 36 }).notNull(),
  },
  (table) => [
    index("fk_ordenes_clientes1_idx").on(table.clientesId),
    index("idx_ordenes_fecha").on(table.fecha),
    index("idx_ordenes_estado_fecha").on(table.estado, table.fecha),
    uniqueIndex("uq_ordenes_codigo_seguimiento").on(table.codigoSeguimiento),
  ],
);

// Oferta por cantidad: como mucho una por planta ("3 por $18.000").
// cupo = packs que quedan; null = sin límite propio. hasta = último día (Argentina).
export const ofertas = mysqlTable(
  "ofertas",
  {
    id: int("id").autoincrement().primaryKey(),
    plantaId: int("planta_id")
      .notNull()
      .references(() => plantas.id),
    cantidad: int("cantidad").notNull(),
    precio: decimal("precio", { precision: 10, scale: 2 }).notNull(),
    activa: boolean("activa").notNull().default(true),
    destacada: boolean("destacada").notNull().default(false),
    hasta: date("hasta", { mode: "string" }),
    cupo: int("cupo"),
    actualizado: datetime("actualizado").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [uniqueIndex("uq_ofertas_planta").on(table.plantaId)],
);

export const ordenDetalle = mysqlTable(
  "orden_detalle",
  {
    id: int("id").autoincrement().primaryKey(),
    plantasId: int("plantas_id")
      .notNull()
      .references(() => plantas.id),
    ordenesId: int("ordenes_id")
      .notNull()
      .references(() => ordenes.id),
    cantidad: int("cantidad").notNull(),
    precioUnitario: decimal("precio_unitario", { precision: 10, scale: 2 }).notNull(),
    // Oferta por cantidad aplicada: sin foreign key, así borrar la oferta no toca el historial.
    ofertaId: int("oferta_id"),
    // Packs vendidos a precio de oferta (para devolver el cupo si se cancela).
    packs: int("packs").notNull().default(0),
    // Monto que se descontó de la línea por la oferta. Subtotal = cantidad × precio_unitario − descuento.
    descuento: decimal("descuento", { precision: 10, scale: 2 }).notNull().default("0.00"),
    // Planta que salió dentro de un combo (precio 0: el precio está en orden_combos). null = planta suelta.
    // Así el stock que se devuelve, las ventas por planta y el aviso de stock bajo cuentan también los combos.
    ordenComboId: int("orden_combo_id").references(() => ordenCombos.id),
  },
  (table) => [
    index("idx_orden_detalle_orden_planta").on(table.ordenesId, table.plantasId),
    index("fk_orden_detalle_plantas1_idx").on(table.plantasId),
  ],
);

// Combo: un producto que agrupa plantas existentes con un precio propio. No tiene stock:
// se vende mientras alcancen sus plantas. cupo = combos que quedan (null = sin límite propio);
// hasta = último día (Argentina). Puede llevar plantas ocultas (se venden solo en el combo).
export const combos = mysqlTable("combos", {
  id: int("id").autoincrement().primaryKey(),
  nombre: varchar("nombre", { length: 100 }).notNull(),
  descripcion: text("descripcion"),
  precio: decimal("precio", { precision: 10, scale: 2 }).notNull(),
  visible: boolean("visible").notNull().default(true),
  // Va al carrusel del hero de la tienda (puede haber varios).
  destacado: boolean("destacado").notNull().default(false),
  hasta: date("hasta", { mode: "string" }),
  cupo: int("cupo"),
  actualizado: datetime("actualizado").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const comboItems = mysqlTable(
  "combo_items",
  {
    comboId: int("combo_id")
      .notNull()
      .references(() => combos.id),
    plantaId: int("planta_id")
      .notNull()
      .references(() => plantas.id),
    cantidad: int("cantidad").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.comboId, table.plantaId] }),
    index("fk_combo_items_planta_idx").on(table.plantaId),
  ],
);

// Fotos del combo: "icon" = portada personalizada (como mucho una; sin portada la tienda arma
// un collage con las miniaturas de sus plantas), "detail" = galería de la ficha.
export const comboImagenes = mysqlTable(
  "combo_imagenes",
  {
    id: int("id").autoincrement().primaryKey(),
    comboId: int("combo_id")
      .notNull()
      .references(() => combos.id),
    url: varchar("url", { length: 255 }).notNull(),
    tipo: varchar("tipo", { length: 45 }).notNull(),
  },
  (table) => [index("fk_combo_imagenes_combo_idx").on(table.comboId)],
);

// Combo vendido en una orden, con nombre y precio copiados: borrar o editar el combo no
// toca el historial (combo_id sin foreign key). Sus plantas van en orden_detalle.
export const ordenCombos = mysqlTable(
  "orden_combos",
  {
    id: int("id").autoincrement().primaryKey(),
    ordenId: int("orden_id")
      .notNull()
      .references(() => ordenes.id),
    comboId: int("combo_id").notNull(),
    nombre: varchar("nombre", { length: 100 }).notNull(),
    cantidad: int("cantidad").notNull(),
    precioUnitario: decimal("precio_unitario", { precision: 10, scale: 2 }).notNull(),
  },
  (table) => [index("fk_orden_combos_orden_idx").on(table.ordenId)],
);


export const compras = mysqlTable(
  "compras",
  {
    id: int("id").autoincrement().primaryKey(),
    fecha: date("fecha", { mode: "string" }).notNull(),
    proveedor: varchar("proveedor", { length: 100 }),
    total: decimal("total", { precision: 10, scale: 2 }).notNull(),
    observaciones: text("observaciones"),
    anulada: boolean("anulada").notNull().default(false),
    stockAplicado: boolean("stock_aplicado").notNull().default(false),
    version: int("version").notNull().default(1),
  },
  (table) => [index("idx_compras_fecha").on(table.fecha)],
);

export const comprasDetalle = mysqlTable(
  "compras_detalle",
  {
    id: int("id").autoincrement().primaryKey(),
    compraId: int("compra_id")
      .notNull()
      .references(() => compras.id),
    descripcion: varchar("descripcion", { length: 150 }).notNull(),
    tipo: mysqlEnum("tipo", purchaseItemTypes).notNull(),
    cantidad: int("cantidad").notNull(),
    precioUnitario: decimal("precio_unitario", { precision: 10, scale: 2 }).notNull(),
    subtotal: decimal("subtotal", { precision: 10, scale: 2 }).notNull(),
    plantaId: int("planta_id").references(() => plantas.id),
  },
  (table) => [
    index("compra_id").on(table.compraId),
    index("planta_id").on(table.plantaId),
  ],
);

/** Dispositivos de administradores que reciben avisos push (una fila por navegador suscripto). */
export const pushSuscripciones = mysqlTable(
  "push_suscripciones",
  {
    id: int("id").autoincrement().primaryKey(),
    // La url que da el navegador identifica la suscripción. Puede ser larga, por eso 500.
    endpoint: varchar("endpoint", { length: 500 }).notNull(),
    p256dh: varchar("p256dh", { length: 255 }).notNull(),
    auth: varchar("auth", { length: 255 }).notNull(),
    // Sin foreign key: es solo para saber de quién es el dispositivo.
    usuarioId: int("usuario_id"),
    creada: datetime("creada").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [uniqueIndex("uq_push_suscripciones_endpoint").on(table.endpoint)],
);
