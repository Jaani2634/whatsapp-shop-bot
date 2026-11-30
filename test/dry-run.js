import { products, getProduct, searchProducts } from "../src/shop.js";
import { store, getOrCreateUser } from "../src/store.js";
import { handleMessage } from "../src/router.js";
import { formatPrice } from "../src/config.js";
import { createOrder, markPaid } from "../src/orders.js";

console.log("Dry run test, no WhatsApp connection, no external call.");
console.log("Products loaded: " + products.length);
if (products.length !== 42) throw new Error("Expected 42 products, got " + products.length);

const sample = getProduct("P26");
console.log("Sample P26: " + sample.name + " - " + formatPrice(sample.priceRs, "PKR") + " - " + formatPrice(sample.priceRs, "USD"));
console.log("Search Muse: " + searchProducts("Muse").map((p) => p.name).join(", "));

// Clean test user, so the dry run is repeatable.
const testPhone = "923000000001";
delete store.users[testPhone];
store.orders = store.orders.filter((o) => o.phone !== testPhone);
store.saveAll();

const user = getOrCreateUser(testPhone);
console.log("Test user id: " + user.id + ", currency: " + user.currency);

const menu = await handleMessage(testPhone, "store", async () => {});
console.log("--- store menu ---");
console.log(menu);
if (!menu.includes("Pheonix Retail Shop")) throw new Error("Store menu does not contain shop name");

const browse = await handleMessage(testPhone, "browse", async () => {});
console.log("--- browse, first 3 lines ---");
console.log(browse.split("\n").slice(0, 3).join("\n"));
if (!browse.includes("Muse Ai Token On Client Account")) throw new Error("Browse list is missing Muse token product");

const detail = await handleMessage(testPhone, "26", async () => {});
console.log("--- product 26 detail ---");
console.log(detail);
if (!detail.includes("131")) throw new Error("Product 26 detail does not show website price 131");

const buy = await handleMessage(testPhone, "buy", async () => {});
console.log("--- buy reply ---");
console.log(buy);
if (!buy.includes("ORD-")) throw new Error("Buy reply has no order id");

const openOrder = store.orders.find((o) => o.phone === testPhone && o.status === "waiting-payment");
if (!openOrder) throw new Error("No waiting order was created");
console.log("Order created: " + openOrder.id + ", total PKR " + openOrder.totalRs + ", pay PKR " + openOrder.payRs);

const paid = await markPaid(openOrder.id, openOrder.payRs);
console.log("Mark paid: ok " + paid.ok + ", status " + paid.order.status + ", needs owner " + paid.needsOwner);
console.log("Delivery: " + paid.delivery);
if (!paid.ok) throw new Error("Mark paid failed");

const walletMsg = await handleMessage(testPhone, "wallet", async () => {});
console.log("--- wallet ---");
console.log(walletMsg);

const profileMsg = await handleMessage(testPhone, "profile", async () => {});
console.log("--- profile ---");
console.log(profileMsg);

const ordersMsg = await handleMessage(testPhone, "orders", async () => {});
console.log("--- my orders ---");
console.log(ordersMsg);

const reviewMsg = await handleMessage(testPhone, "review P26 good service, fast delivery", async () => {});
console.log("--- review ---");
console.log(reviewMsg);
if (!reviewMsg.includes("PKR 25")) throw new Error("Review bonus 25 not shown");

const cancelMsg = await handleMessage(testPhone, "cancel", async () => {});
console.log("--- cancel ---");
console.log(cancelMsg);

// Direct order test for wallet math: wallet 100, product 131, pay 31.
const user2 = getOrCreateUser("923000000002");
user2.wallet = 100;
store.saveUsers();
const order2 = createOrder("923000000002", "P26", 1);
console.log("Wallet test: wallet used " + order2.order.walletUsed + ", pay " + order2.order.payRs);
if (order2.order.walletUsed !== 100 || order2.order.payRs !== 31) throw new Error("Wallet math is wrong");

console.log("DRY RUN PASSED");
console.log("Products: 42, sample menu ok, order ok, payment ok, wallet ok, review ok.");
