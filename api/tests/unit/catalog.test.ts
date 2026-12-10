import assert from "node:assert/strict";
import { test } from "node:test";
import { Money } from "../../src/shared/domain/money.js";
import { DomainError } from "../../src/shared/domain/domain-error.js";
import { detectImageFormat, increaseStock, plantDetails, type PlantDetails } from "../../src/modules/catalog/domain/plant.js";
import { CatalogQueries, type CatalogReadModel, type PlantView } from "../../src/modules/catalog/application/catalog-queries.js";
import {
  AddStock,
  CreatePlant,
  EditPlant,
  type CatalogRepositories,
  type CatalogUnitOfWork,
  type ImageStorage,
} from "../../src/modules/catalog/application/plant-commands.js";

const rejects = (code: string) => (error: unknown) => error instanceof DomainError && error.code === code;

const webp = new Uint8Array([...Buffer.from("RIFF"), 0, 0, 0, 0, ...Buffer.from("WEBP")]);
const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

const details = (patch: Partial<PlantDetails> = {}): PlantDetails => ({
  nombre: "Potus",
  familia: null,
  precio: Money.fromCents(700_000),
  discount: 0,
  etiqueta: null,
  etiquetas: [],
  origen: null,
  tipo: null,
  iluminacion: null,
  resistencia: null,
  tamano: null,
  cuidado: null,
  descripcion: null,
  ...patch,
});

test("las imágenes se validan por sus bytes, no por el tipo declarado", () => {
  assert.equal(detectImageFormat(webp, "image/webp"), "webp");
  assert.equal(detectImageFormat(png, "image/png"), "png");
  assert.equal(detectImageFormat(new Uint8Array([0xff, 0xd8, 0xff]), "image/jpeg"), "jpg");
  assert.throws(() => detectImageFormat(webp, "image/png"), rejects("plant_invalid_image"));
  assert.throws(() => detectImageFormat(new Uint8Array([1, 2, 3]), "image/webp"), rejects("plant_invalid_image"));
});

test("la ficha normaliza atributos y exige reglas de etiquetas", () => {
  const plant = plantDetails({ ...details(), cuidado: "facil", etiqueta: "nuevo", etiquetas: ["nuevo", "nuevo"] });
  assert.equal(plant.cuidado, "Fácil");
  assert.deepEqual(plant.etiquetas, ["nuevo"]);
  assert.throws(() => plantDetails({ ...details(), etiquetas: ["oferta"], etiqueta: "oferta" }), rejects("plant_offer_discount"));
  assert.throws(() => plantDetails({ ...details(), etiquetas: ["nuevo"], etiqueta: null }), rejects("plant_visible_label"));
  assert.throws(() => plantDetails({ ...details(), nombre: " " }), rejects("plant_name_required"));
  assert.throws(() => increaseStock(2_147_483_647, 1), rejects("plant_stock_overflow"));
});

type StoredPlant = PlantDetails & { stock: number };

/** Catálogo en memoria con transacciones y un storage que registra lo guardado y lo borrado. */
class InMemoryCatalog implements CatalogReadModel, CatalogUnitOfWork, ImageStorage {
  plants = new Map<number, StoredPlant>();
  images: { id: number; plantId: number; url: string }[] = [];
  files = new Set<string>();
  removedFiles: string[] = [];
  private sequence = 1;

  async save() {
    const url = `/uploads/${this.sequence++}`;
    this.files.add(url);
    return url;
  }

  async remove(url: string) {
    this.removedFiles.push(url);
    this.files.delete(url);
  }

  async cards() {
    return [];
  }

  async findById(id: number): Promise<PlantView | null> {
    const plant = this.plants.get(id);
    if (!plant) return null;
    return {
      ...plant,
      id,
      precio: plant.precio.toNumber(),
      actualizado: null,
      habilitado: plant.habilitado ?? true,
      petFriendly: plant.petFriendly ?? null,
      imagenes: this.images.filter((image) => image.plantId === id).map(({ id, url }) => ({ id, url, tipo: "detail" })),
    };
  }

  async unitsSold() {
    return 0;
  }

  async inventory() {
    return [];
  }

  async run<T>(work: (repositories: CatalogRepositories) => Promise<T>): Promise<T> {
    const plants = new Map([...this.plants].map(([id, plant]) => [id, { ...plant }]));
    let images = [...this.images];
    let sequence = this.sequence;
    const result = await work({
      plants: {
        insert: async (values, stock) => {
          const id = sequence++;
          plants.set(id, { ...values, stock });
          return id;
        },
        lockStock: async (id) => plants.get(id)?.stock ?? null,
        update: async (id, values) => {
          const current = plants.get(id)!;
          plants.set(id, {
            ...values,
            stock: current.stock,
            petFriendly: values.petFriendly === undefined ? current.petFriendly : values.petFriendly,
            habilitado: values.habilitado ?? current.habilitado,
          });
        },
        setStock: async (id, stock) => void (plants.get(id)!.stock = stock),
      },
      images: {
        lockForPlant: async (plantId) => images.filter((image) => image.plantId === plantId),
        add: async (plantId, urls) => void images.push(...urls.map((url) => ({ id: sequence++, plantId, url }))),
        remove: async (plantId, ids) => void (images = images.filter((image) => !(image.plantId === plantId && ids.includes(image.id)))),
        isReferenced: async (url) => images.some((image) => image.url === url),
      },
    });
    this.plants = plants;
    this.images = images;
    this.sequence = sequence;
    return result;
  }
}

const setup = () => {
  const catalog = new InMemoryCatalog();
  const queries = new CatalogQueries(catalog);
  return {
    catalog,
    create: new CreatePlant(catalog, catalog, queries),
    edit: new EditPlant(catalog, catalog, queries),
    addStock: new AddStock(catalog, queries),
  };
};

test("crear guarda imágenes y usa habilitado y petFriendly por defecto", async () => {
  const { create } = setup();
  const created = await create.execute(details(), 7, [{ bytes: webp, type: "image/webp" }]);
  assert.equal(created.stock, 7);
  assert.equal(created.habilitado, true);
  assert.equal(created.petFriendly, null);
  assert.equal(created.ventas, 0);
  assert.equal(created.imagenes.length, 1);
});

test("una imagen inválida no guarda nada", async () => {
  const { catalog, create } = setup();
  await assert.rejects(
    create.execute(details(), 1, [{ bytes: webp, type: "image/webp" }, { bytes: webp, type: "text/plain" }]),
    rejects("plant_invalid_image"),
  );
  assert.equal(catalog.plants.size, 0);
  assert.equal(catalog.files.size, 0);
});

test("editar con una imagen ajena revierte y borra los archivos subidos", async () => {
  const { catalog, create, edit } = setup();
  const first = await create.execute(details(), 1, []);
  const other = await create.execute(details({ nombre: "Otra" }), 1, [{ bytes: png, type: "image/png" }]);
  const foreignId = other.imagenes[0].id;
  const filesBefore = new Set(catalog.files);
  await assert.rejects(
    edit.execute(first.id, details({ nombre: "No" }), [foreignId], [{ bytes: webp, type: "image/webp" }]),
    rejects("plant_foreign_image"),
  );
  assert.deepEqual(catalog.files, filesBefore);
  assert.equal(catalog.plants.get(first.id)!.nombre, "Potus");
  await assert.rejects(edit.execute(999, details(), [], []), rejects("plant_not_found"));
});

test("editar no toca el stock y borra del storage solo las imágenes que nadie usa", async () => {
  const { catalog, create, edit } = setup();
  const plant = await create.execute(details({ petFriendly: true }), 5, [{ bytes: webp, type: "image/webp" }]);
  const [image] = plant.imagenes;
  // Otra planta comparte un asset con esta: no hay que borrarlo del storage.
  catalog.images.push({ id: 900, plantId: plant.id, url: "PotusComun" }, { id: 901, plantId: 999, url: "PotusComun" });
  const saved = await edit.execute(plant.id, details({ nombre: "Potus dorado" }), [image.id, 900], []);
  assert.equal(saved.nombre, "Potus dorado");
  assert.equal(saved.stock, 5);
  assert.equal(saved.petFriendly, true, "un editor viejo conserva lo guardado");
  assert.deepEqual(saved.imagenes, []);
  assert.deepEqual(catalog.removedFiles, [image.url]);
});

test("sumar stock respeta el máximo y responde 404 si no existe", async () => {
  const { create, addStock } = setup();
  const plant = await create.execute(details(), 5, []);
  assert.equal((await addStock.execute(plant.id, 3)).stock, 8);
  await assert.rejects(addStock.execute(plant.id, 2_147_483_647), rejects("plant_stock_overflow"));
  await assert.rejects(addStock.execute(999, 1), rejects("plant_not_found"));
});
