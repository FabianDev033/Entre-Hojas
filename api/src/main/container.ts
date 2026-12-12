// Composition root: el único lugar que conoce las implementaciones concretas.
// Arma los adaptadores y se los pasa a los casos de uso por constructor.
import { randomUUID } from "node:crypto";
import { db } from "../shared/infrastructure/mysql/db.js";
import { MySqlUnitOfWork } from "../shared/infrastructure/mysql/mysql-unit-of-work.js";
import { PlaceOrder } from "../modules/orders/application/place-order.js";
import { createCheckoutRepositories } from "../modules/orders/infrastructure/mysql-checkout-repositories.js";
import { MySqlOrders } from "../modules/orders/infrastructure/mysql-orders.js";
import { OrderQueries } from "../modules/orders/application/order-queries.js";
import { ChangeOrderStatus } from "../modules/orders/application/change-order-status.js";
import { createOrderStatusRepositories } from "../modules/orders/infrastructure/mysql-order-status-repositories.js";
import type { OrderEvent } from "../modules/orders/domain/order-events.js";
import { InProcessEventBus } from "../shared/infrastructure/events/in-process-event-bus.js";
import { MySqlPurchases } from "../modules/purchases/infrastructure/mysql-purchases.js";
import { PurchaseQueries } from "../modules/purchases/application/purchase-queries.js";
import { EditPurchase, RegisterPurchase, VoidPurchase } from "../modules/purchases/application/purchase-commands.js";
import { MySqlCatalog } from "../modules/catalog/infrastructure/mysql-catalog.js";
import { CatalogQueries } from "../modules/catalog/application/catalog-queries.js";
import { AddStock, AddStocks, CreatePlant, EditPlant, SetPlantVisibility } from "../modules/catalog/application/plant-commands.js";
import { createCatalogRepositories } from "../modules/catalog/infrastructure/mysql-catalog-repositories.js";
import { RemoveFamilyImage, SetFamilyImage } from "../modules/catalog/application/family-commands.js";
import { RemoveOffer, SaveOffer } from "../modules/catalog/application/offer-commands.js";
import { createOfferRepositories } from "../modules/catalog/infrastructure/mysql-offer-repositories.js";
import { LocalImageStorage } from "../modules/catalog/infrastructure/local-image-storage.js";
import { CloudflareImageStorage } from "../modules/catalog/infrastructure/cloudflare-image-storage.js";
import { R2ImageStorage } from "../modules/catalog/infrastructure/r2-image-storage.js";
import { uploadsDirectory } from "../config/uploads.js";
import { imageStorageConfig } from "../config/images.js";
import { MySqlMonthlySnapshots, MySqlStatistics } from "../modules/statistics/infrastructure/mysql-statistics.js";
import { CaptureCompletedMonths, GetDashboard } from "../modules/statistics/application/dashboard.js";
import { MonthlyStatisticsScheduler } from "../modules/statistics/infrastructure/monthly-scheduler.js";
import { Login, SetPassword } from "../modules/auth/application/auth.js";
import { MySqlUserAccounts } from "../modules/auth/infrastructure/mysql-user-accounts.js";
import { ScryptPasswordHasher } from "../modules/auth/infrastructure/scrypt-password-hasher.js";
import { HmacSessionTokens } from "../modules/auth/infrastructure/hmac-session-tokens.js";
import { pushConfig } from "../config/push.js";
import { MySqlPushSubscriptions } from "../modules/notifications/infrastructure/mysql-push-subscriptions.js";
import { WebPushSender } from "../modules/notifications/infrastructure/web-push-sender.js";
import { NotifyNewOrder } from "../modules/notifications/application/notify-new-order.js";
import { NotifyLowStock } from "../modules/notifications/application/notify-low-stock.js";
import { MySqlSoldPlantsStock } from "../modules/notifications/infrastructure/mysql-sold-plants-stock.js";
import { PushDevices } from "../modules/notifications/application/push-devices.js";
import { createPurchaseRepositories } from "../modules/purchases/infrastructure/mysql-purchase-repositories.js";

const orders = new MySqlOrders(db);
// Los casos de uso publican acá; el stream SSE del panel se suscribe.
const orderEvents = new InProcessEventBus<OrderEvent>();
const orderQueries = new OrderQueries(orders);
const purchaseQueries = new PurchaseQueries(new MySqlPurchases(db));
const catalogQueries = new CatalogQueries(new MySqlCatalog(db));
const catalogUnitOfWork = new MySqlUnitOfWork(db, createCatalogRepositories);
const offerUnitOfWork = new MySqlUnitOfWork(db, createOfferRepositories);
const images = imageStorageConfig();
const imageStorage =
  images.kind === "r2"
    ? new R2ImageStorage(images.config)
    : images.kind === "cloudflare"
      ? new CloudflareImageStorage(images.config)
      : new LocalImageStorage(uploadsDirectory);
const statistics = new MySqlStatistics(db);
const snapshots = new MySqlMonthlySnapshots(db);
const captureCompletedMonths = new CaptureCompletedMonths(statistics, snapshots);
const accounts = new MySqlUserAccounts(db);
const passwordHasher = new ScryptPasswordHasher();
const sessionTokens = new HmacSessionTokens(() => process.env.JWT_SECRET);
const purchaseUnitOfWork = new MySqlUnitOfWork(db, createPurchaseRepositories);

// Push al celular: apagado si no hay claves VAPID.
const vapid = pushConfig();
const pushSubscriptions = new MySqlPushSubscriptions(db);
const pushSender = vapid ? new WebPushSender(vapid) : null;
if (pushSender) {
  const notifyNewOrder = new NotifyNewOrder(pushSubscriptions, pushSender, {
    async find(orderId) {
      const order = await orders.findById(orderId);
      if (!order) return null;
      const plants = order.items.reduce((total, item) => total + item.cantidad, 0);
      return { id: order.id, total: order.total, customerName: order.cliente.nombre, plants };
    },
  });
  const notifyLowStock = new NotifyLowStock(pushSubscriptions, pushSender, new MySqlSoldPlantsStock(db));
  // Primero el aviso de la orden, después el de stock: así llegan en ese orden al celular.
  orderEvents.subscribe((event) => void notifyNewOrder.handle(event).then(() => notifyLowStock.handle(event)));
}

export const container = {
  sessionTokens,
  passwordHasher,
  login: new Login(accounts, passwordHasher, sessionTokens),
  setPassword: new SetPassword(accounts, passwordHasher),
  orderEvents,
  pushDevices: new PushDevices(pushSubscriptions, pushSender, vapid?.publicKey ?? null),
  placeOrder: new PlaceOrder(new MySqlUnitOfWork(db, createCheckoutRepositories), randomUUID, orderEvents),
  orderQueries,
  changeOrderStatus: new ChangeOrderStatus(
    new MySqlUnitOfWork(db, createOrderStatusRepositories),
    orderQueries,
    orderEvents,
  ),
  purchaseQueries,
  registerPurchase: new RegisterPurchase(purchaseUnitOfWork, purchaseQueries),
  editPurchase: new EditPurchase(purchaseUnitOfWork, purchaseQueries),
  voidPurchase: new VoidPurchase(purchaseUnitOfWork, purchaseQueries),
  catalogQueries,
  createPlant: new CreatePlant(catalogUnitOfWork, imageStorage, catalogQueries),
  editPlant: new EditPlant(catalogUnitOfWork, imageStorage, catalogQueries),
  addStock: new AddStock(catalogUnitOfWork, catalogQueries),
  addStocks: new AddStocks(catalogUnitOfWork),
  setPlantVisibility: new SetPlantVisibility(catalogUnitOfWork),
  setFamilyImage: new SetFamilyImage(catalogUnitOfWork, imageStorage),
  removeFamilyImage: new RemoveFamilyImage(catalogUnitOfWork, imageStorage),
  saveOffer: new SaveOffer(offerUnitOfWork, catalogQueries),
  removeOffer: new RemoveOffer(offerUnitOfWork, catalogQueries),
  getDashboard: new GetDashboard(statistics, snapshots, captureCompletedMonths),
  monthlyStatistics: new MonthlyStatisticsScheduler(captureCompletedMonths),
};
