// Ayudas para los tests de integración: crean y leen plantas sin pasar por la API.
// Se cargan de forma diferida porque importar la base exige las variables de entorno.
import { eq } from "drizzle-orm";

type NewPlant = {
  nombre: string;
  precio: number;
  stock: number;
  discount?: number;
  etiqueta?: string;
  habilitado?: boolean;
  stockMinimo?: number;
};

export async function loadCatalog() {
  const { db } = await import("../../src/shared/infrastructure/mysql/db.js");
  const { imagenes, plantas } = await import("../../src/db/schema.js");
  const { container } = await import("../../src/main/container.js");
  const queries = container.catalogQueries;
  const orNull = async <T>(promise: Promise<T>) => promise.catch(() => null);

  const plants = {
    async create({ precio, ...values }: NewPlant) {
      const [result] = await db.insert(plantas).values({ ...values, precio: precio.toFixed(2) });
      return queries.getById(result.insertId);
    },
    findById: (id: number) => orNull(queries.getById(id)),
    findEditById: (id: number) => orNull(queries.getForEdit(id)),
    findByFamily: (family: string) => queries.cardsByFamily(family),
    findAllInventory: () => queries.inventory(),
    findAll: () => db.select().from(plantas),
    async update(id: number, values: { stock: number }) {
      await db.update(plantas).set(values).where(eq(plantas.id, id));
    },
    async delete(id: number) {
      await db.delete(imagenes).where(eq(imagenes.plantasId, id));
      await db.delete(plantas).where(eq(plantas.id, id));
    },
  };

  const images = {
    async create(values: { plantas_id: number; url: string; tipo: string }) {
      const [result] = await db
        .insert(imagenes)
        .values({ plantasId: values.plantas_id, url: values.url, tipo: values.tipo });
      return { id: result.insertId };
    },
    async findById(id: number) {
      const [row] = await db.select().from(imagenes).where(eq(imagenes.id, id));
      return row ?? null;
    },
  };

  return { plants, images };
}
