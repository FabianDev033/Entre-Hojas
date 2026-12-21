import assert from "node:assert/strict";
import { test } from "node:test";
import { Money } from "../../src/shared/domain/money.js";
import { DomainError } from "../../src/shared/domain/domain-error.js";
import { detectImageFormat, increaseStock, plantDetails, storeLabels, type PlantDetails } from "../../src/modules/catalog/domain/plant.js";
import { CatalogQueries, type CatalogReadModel, type PlantCardView, type PlantView } from "../../src/modules/catalog/application/catalog-queries.js";
import type { ComboCardView } from "../../src/modules/catalog/application/combo-queries.js";
import { RemoveFamilyImage, SetFamilyImage } from "../../src/modules/catalog/application/family-commands.js";
import {
  AddStocks,
  CreatePlant,
  EditPlant,
} from "../../src/modules/catalog/application/plant-commands.js";
import type { CatalogRepositories, CatalogUnitOfWork, ImageStorage } from "../../src/modules/catalog/application/ports.js";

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
  // "oferta" y "promo" las pone la tienda: si llegan del panel se descartan, sin error.
  const automatic = plantDetails({ ...details(), etiquetas: ["oferta", "promo", "nuevo"], etiqueta: "oferta" });
  assert.deepEqual(automatic.etiquetas, ["nuevo"]);
  assert.equal(automatic.etiqueta, "nuevo");
  assert.equal(plantDetails({ ...details(), etiquetas: ["oferta"], etiqueta: "oferta" }).etiqueta, null);
  assert.throws(() => plantDetails({ ...details(), etiquetas: ["nuevo"], etiqueta: null }), rejects("plant_visible_label"));
  assert.throws(() => plantDetails({ ...details(), nombre: " " }), rejects("plant_name_required"));
  assert.throws(() => increaseStock(2_147_483_647, 1), rejects("plant_stock_overflow"));
  // Las reglas de la ficha que antes se probaban a través del request HTTP.
  assert.throws(() => plantDetails({ ...details(), tamano: "Enorme" }), rejects("plant_invalid_option"));
  assert.equal(plantDetails({ ...details(), tamano: "pequeño", iluminacion: "media" }).tamano, "Pequeño");
  assert.throws(() => plantDetails({ ...details(), etiqueta: "incorrecta", etiquetas: ["incorrecta"] }), rejects("plant_invalid_label"));
  assert.throws(() => plantDetails({ ...details(), etiqueta: "nuevo", etiquetas: ["no-existe"] }), rejects("plant_invalid_labels"));
  assert.throws(() => plantDetails({ ...details(), etiqueta: "top", etiquetas: ["nuevo"] }), rejects("plant_visible_label"));
  assert.throws(() => plantDetails({ ...details(), discount: 101 }), rejects("plant_invalid_discount"));
  assert.throws(() => plantDetails({ ...details(), discount: 1.5 }), rejects("plant_invalid_discount"));
});

test("oferta sale sola con descuento, oferta por cantidad o combo, y pasa a ser la visible", () => {
  const stored = { etiqueta: "nuevo", etiquetas: ["nuevo", "regalo"] };
  const none = { discount: 0, hasQuantityOffer: false, inCombo: false };
  assert.deepEqual(storeLabels(stored, none), stored);
  for (const deal of [{ ...none, discount: 10 }, { ...none, hasQuantityOffer: true }, { ...none, inCombo: true }]) {
    assert.deepEqual(storeLabels(stored, deal), { etiqueta: "oferta", etiquetas: ["oferta", "nuevo", "regalo"] });
  }
  // Una "oferta" vieja guardada a mano no se muestra si ya no hay nada en oferta.
  assert.deepEqual(storeLabels({ etiqueta: "oferta", etiquetas: ["oferta", "top"] }, none), { etiqueta: "top", etiquetas: ["top"] });
  assert.deepEqual(storeLabels({ etiqueta: "promo", etiquetas: ["promo"] }, none), { etiqueta: null, etiquetas: [] });
});

const card = (patch: Partial<PlantCardView>): PlantCardView => ({
  id: 1, stock: 5, habilitado: true, name: "Comun", family: "Potus", price: 7000, image: null,
  discount: 0, label: "", labels: [], offer: null, ...patch,
});

const combo = (id: number, plantIds: number[]): ComboCardView => ({
  id, nombre: `Combo ${id}`, precio: 15000, precioSuelto: 17000, portada: null, disponibles: 2, hasta: null,
  plantas: plantIds.map((plantId) => ({ plantId, nombre: "x", familia: null, cantidad: 1, imagen: null, visible: true })),
});

test("las tarjetas marcan el combo disponible de cada planta y le ponen oferta", async () => {
  const cards = [card({ id: 1, label: "nuevo", labels: ["nuevo"] }), card({ id: 2 }), card({ id: 3, discount: 5 })];
  const readModel = { cards: async () => cards } as unknown as CatalogReadModel;
  const queries = new CatalogQueries(readModel, () => "2026-12-16", { available: async () => [combo(7, [1])] });
  const [inCombo, plain, discounted] = await queries.cardsByFamily("AllPlants");
  assert.deepEqual(inCombo.combo, { id: 7, nombre: "Combo 7" });
  assert.equal(inCombo.label, "oferta");
  assert.deepEqual(inCombo.labels, ["oferta", "nuevo"]);
  assert.equal(plain.combo, null);
  assert.equal(plain.label, "");
  assert.equal(discounted.label, "oferta");
});

type StoredPlant = PlantDetails & { stock: number };

/** Catálogo en memoria con transacciones y un storage que registra lo guardado y lo borrado. */
class InMemoryCatalog implements CatalogReadModel, CatalogUnitOfWork, ImageStorage {
  plants = new Map<number, StoredPlant>();
  images: { id: number; plantId: number; url: string; tipo: string }[] = [];
  familyImages = new Map<string, string>();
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
      imagenes: this.images.filter((image) => image.plantId === id).map(({ id, url, tipo }) => ({ id, url, tipo })),
    };
  }

  async unitsSold() {
    return 0;
  }

  async inventory() {
    return [];
  }

  async families() {
    return [];
  }

  async run<T>(work: (repositories: CatalogRepositories) => Promise<T>): Promise<T> {
    const plants = new Map([...this.plants].map(([id, plant]) => [id, { ...plant }]));
    const familyImages = new Map(this.familyImages);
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
        add: async (plantId, urls, tipo) => void images.push(...urls.map((url) => ({ id: sequence++, plantId, url, tipo }))),
        remove: async (plantId, ids) => void (images = images.filter((image) => !(image.plantId === plantId && ids.includes(image.id)))),
        isReferenced: async (url) => images.some((image) => image.url === url),
      },
      families: {
        exists: async (name) => [...plants.values()].some((plant) => plant.familia === name),
        lockImage: async (name) => familyImages.get(name) ?? null,
        setImage: async (name, url) => void familyImages.set(name, url),
        removeImage: async (name) => void familyImages.delete(name),
      },
    });
    this.familyImages = familyImages;
    this.plants = plants;
    this.images = images;
    this.sequence = sequence;
    return result;
  }
}

const gallery = (...files: { bytes: Uint8Array; type: string }[]) => ({ gallery: files, thumbnail: null });

const setup = () => {
  const catalog = new InMemoryCatalog();
  const queries = new CatalogQueries(catalog);
  return {
    catalog,
    create: new CreatePlant(catalog, catalog, queries),
    edit: new EditPlant(catalog, catalog, queries),
    addStocks: new AddStocks(catalog),
    setFamilyImage: new SetFamilyImage(catalog, catalog),
    removeFamilyImage: new RemoveFamilyImage(catalog, catalog),
  };
};

test("crear guarda imágenes y usa habilitado y petFriendly por defecto", async () => {
  const { create } = setup();
  const created = await create.execute(details(), 7, gallery({ bytes: webp, type: "image/webp" }));
  assert.equal(created.stock, 7);
  assert.equal(created.habilitado, true);
  assert.equal(created.petFriendly, null);
  assert.equal(created.ventas, 0);
  assert.equal(created.imagenes.length, 1);
});

test("una imagen inválida no guarda nada", async () => {
  const { catalog, create } = setup();
  await assert.rejects(
    create.execute(details(), 1, gallery({ bytes: webp, type: "image/webp" }, { bytes: webp, type: "text/plain" })),
    rejects("plant_invalid_image"),
  );
  assert.equal(catalog.plants.size, 0);
  assert.equal(catalog.files.size, 0);
});

test("editar con una imagen ajena revierte y borra los archivos subidos", async () => {
  const { catalog, create, edit } = setup();
  const first = await create.execute(details(), 1, gallery());
  const other = await create.execute(details({ nombre: "Otra" }), 1, gallery({ bytes: png, type: "image/png" }));
  const foreignId = other.imagenes[0].id;
  const filesBefore = new Set(catalog.files);
  await assert.rejects(
    edit.execute(first.id, details({ nombre: "No" }), [foreignId], gallery({ bytes: webp, type: "image/webp" })),
    rejects("plant_foreign_image"),
  );
  assert.deepEqual(catalog.files, filesBefore);
  assert.equal(catalog.plants.get(first.id)!.nombre, "Potus");
  await assert.rejects(edit.execute(999, details(), [], gallery()), rejects("plant_not_found"));
});

test("editar no toca el stock y borra del storage solo las imágenes que nadie usa", async () => {
  const { catalog, create, edit } = setup();
  const plant = await create.execute(details({ petFriendly: true }), 5, gallery({ bytes: webp, type: "image/webp" }));
  const [image] = plant.imagenes;
  // Otra planta comparte un asset con esta: no hay que borrarlo del storage.
  catalog.images.push({ id: 900, plantId: plant.id, url: "PotusComun", tipo: "icon" }, { id: 901, plantId: 999, url: "PotusComun", tipo: "icon" });
  const saved = await edit.execute(plant.id, details({ nombre: "Potus dorado" }), [image.id, 900], gallery());
  assert.equal(saved.nombre, "Potus dorado");
  assert.equal(saved.stock, 5);
  assert.equal(saved.petFriendly, true, "un editor viejo conserva lo guardado");
  assert.deepEqual(saved.imagenes, []);
  assert.deepEqual(catalog.removedFiles, [image.url]);
});

test("sumar stock respeta el máximo y responde 404 si no existe", async () => {
  const { create, addStocks } = setup();
  const plant = await create.execute(details(), 5, gallery());
  assert.deepEqual(await addStocks.execute([{ id: plant.id, cantidad: 3 }]), [{ id: plant.id, stock: 8 }]);
  await assert.rejects(addStocks.execute([{ id: plant.id, cantidad: 2_147_483_647 }]), rejects("plant_stock_overflow"));
  await assert.rejects(addStocks.execute([{ id: 999, cantidad: 1 }]), rejects("plant_not_found"));
});

test("sumar stock a varias plantas junta repetidos y es todo o nada", async () => {
  const { catalog, create, addStocks } = setup();
  const potus = await create.execute(details(), 5, gallery());
  const monstera = await create.execute(details({ nombre: "Monstera" }), 0, gallery());
  assert.deepEqual(
    await addStocks.execute([{ id: monstera.id, cantidad: 4 }, { id: potus.id, cantidad: 2 }, { id: potus.id, cantidad: 1 }]),
    [{ id: potus.id, stock: 8 }, { id: monstera.id, stock: 4 }],
  );
  await assert.rejects(addStocks.execute([{ id: potus.id, cantidad: 1 }, { id: 999, cantidad: 1 }]), rejects("plant_not_found"));
  assert.equal(catalog.plants.get(potus.id)!.stock, 8, "no guarda nada si falla una");
});

test("la miniatura se guarda aparte de la galería y una nueva reemplaza a la anterior", async () => {
  const { catalog, create, edit } = setup();
  const photo = { bytes: webp, type: "image/webp" };
  const plant = await create.execute(details(), 1, { gallery: [photo, photo], thumbnail: { bytes: png, type: "image/png" } });
  assert.deepEqual(plant.imagenes.map((image) => image.tipo), ["detail", "detail", "icon"]);
  const oldThumbnail = plant.imagenes.find((image) => image.tipo === "icon")!;
  const saved = await edit.execute(plant.id, details(), [], { gallery: [], thumbnail: photo });
  const thumbnails = saved.imagenes.filter((image) => image.tipo === "icon");
  assert.equal(thumbnails.length, 1);
  assert.notEqual(thumbnails[0].url, oldThumbnail.url);
  assert.equal(saved.imagenes.filter((image) => image.tipo === "detail").length, 2, "la galería no se toca");
  assert.deepEqual(catalog.removedFiles, [oldThumbnail.url]);
  const withoutThumbnail = await edit.execute(plant.id, details(), [thumbnails[0].id], gallery());
  assert.ok(!withoutThumbnail.imagenes.some((image) => image.tipo === "icon"));
});

test("la imagen de una familia reemplaza a la anterior y se puede quitar", async () => {
  const { catalog, create, setFamilyImage, removeFamilyImage } = setup();
  await create.execute(details({ familia: "Potus" }), 1, gallery());
  const image = { bytes: webp, type: "image/webp" };
  await assert.rejects(setFamilyImage.execute("Nadie", image), rejects("family_not_found"));
  assert.equal(catalog.files.size, 0, "si falla, no queda el archivo");
  catalog.removedFiles = [];
  const first = await setFamilyImage.execute("Potus", image);
  const second = await setFamilyImage.execute("Potus", image);
  assert.notEqual(first.imagen, second.imagen);
  assert.deepEqual(catalog.removedFiles, [first.imagen]);
  assert.deepEqual(await removeFamilyImage.execute("Potus"), { nombre: "Potus", imagen: null });
  assert.equal(catalog.familyImages.size, 0);
  assert.deepEqual(catalog.removedFiles, [first.imagen, second.imagen]);
});
