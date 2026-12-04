import { readFileSync, writeFileSync, existsSync, unlinkSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { generateWAMessageFromContent } from "@whiskeysockets/baileys";
import { products, getProduct, searchProducts, setProductPrice, setProductStock, setProductActive } from "../src/shop.js";
import { store, getOrCreateUser } from "../src/store.js";
import { handleMessage, browseList } from "../src/router.js";
import { formatPrice, config } from "../src/config.js";
import { createOrder, markPaid, getOrder } from "../src/orders.js";
import { buildListMessage, buildButtonsMessage } from "../src/interactive.js";

console.log("Dry run test, no WhatsApp connection, no external call.");

// A reply is a plain string or a rich object { text, list?, buttons?, image? }.
const asText = (r) => (typeof r === "string" ? r : r.text);
const expect = (cond, msg) => { if (!cond) throw new Error("FAIL: " + msg); };
const countRows = (list) => (list.sections || []).reduce((n, s) => n + (s.rows || []).length, 0);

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
console.log(asText(menu));
if (!asText(menu).includes("Pheonix Retail Shop")) throw new Error("Store menu does not contain shop name");

const browse = await handleMessage(testPhone, "browse", async () => {});
console.log("--- browse, first 3 lines ---");
console.log(asText(browse).split("\n").slice(0, 3).join("\n"));
if (!asText(browse).includes("Muse Ai Token On Client Account")) throw new Error("Browse list is missing Muse token product");

const detail = await handleMessage(testPhone, "26", async () => {});
console.log("--- product 26 detail ---");
console.log(asText(detail));
if (!asText(detail).includes("131")) throw new Error("Product 26 detail does not show website price 131");

const buy = await handleMessage(testPhone, "buy", async () => {});
console.log("--- buy reply ---");
console.log(asText(buy));
if (!asText(buy).includes("ORD-")) throw new Error("Buy reply has no order id");

const openOrder = store.orders.find((o) => o.phone === testPhone && o.status === "waiting-payment");
if (!openOrder) throw new Error("No waiting order was created");
console.log("Order created: " + openOrder.id + ", total PKR " + openOrder.totalRs + ", pay PKR " + openOrder.payRs);

const paid = await markPaid(openOrder.id, openOrder.payRs);
console.log("Mark paid: ok " + paid.ok + ", status " + paid.order.status + ", needs owner " + paid.needsOwner);
console.log("Delivery: " + paid.delivery);
if (!paid.ok) throw new Error("Mark paid failed");

const walletMsg = await handleMessage(testPhone, "wallet", async () => {});
console.log("--- wallet ---");
console.log(asText(walletMsg));

const profileMsg = await handleMessage(testPhone, "profile", async () => {});
console.log("--- profile ---");
console.log(asText(profileMsg));

const ordersMsg = await handleMessage(testPhone, "orders", async () => {});
console.log("--- my orders ---");
console.log(asText(ordersMsg));

const reviewMsg = await handleMessage(testPhone, "review P26 good service, fast delivery", async () => {});
console.log("--- review ---");
console.log(asText(reviewMsg));
if (!asText(reviewMsg).includes("PKR 25")) throw new Error("Review bonus 25 not shown");

const cancelMsg = await handleMessage(testPhone, "cancel", async () => {});
console.log("--- cancel ---");
console.log(asText(cancelMsg));

// Direct order test for wallet math: wallet 100, product 131, pay 31.
const user2 = getOrCreateUser("923000000002");
user2.wallet = 100;
store.saveUsers();
const order2 = createOrder("923000000002", "P26", 1);
console.log("Wallet test: wallet used " + order2.order.walletUsed + ", pay " + order2.order.payRs);
if (order2.order.walletUsed !== 100 || order2.order.payRs !== 31) throw new Error("Wallet math is wrong");

console.log("V1 CHECKS PASSED");

// ---------- v2: interactive payloads build with real Baileys ----------
console.log("--- v2: Baileys payload construction ---");
const menuReply = await handleMessage(testPhone, "open", async () => {});
expect(typeof menuReply === "object" && menuReply.list, "open should return a list reply");
expect(countRows(menuReply.list) === 6, "customer menu list should have 6 rows, got " + countRows(menuReply.list));
const builtList = generateWAMessageFromContent("923000000001@s.whatsapp.net", buildListMessage(menuReply.list), { userJid: "923716248783@s.whatsapp.net" });
expect(builtList.message.listMessage, "menu list did not build as listMessage");
console.log("Menu list builds as listMessage, rows: " + countRows(menuReply.list));

const browseReply = browseList(user);
expect(browseReply.list.sections.length <= 10, "browse list has more than 10 sections");
expect(browseReply.list.sections.every((s) => s.rows.length <= 10), "a browse section has more than 10 rows");
expect(countRows(browseReply.list) === 42, "browse list should have 42 rows, got " + countRows(browseReply.list));
const builtBrowse = generateWAMessageFromContent("923000000001@s.whatsapp.net", buildListMessage(browseReply.list), { userJid: "923716248783@s.whatsapp.net" });
expect(builtBrowse.message.listMessage, "browse list did not build as listMessage");
console.log("Browse list builds as listMessage, sections: " + browseReply.list.sections.length + ", rows: " + countRows(browseReply.list));

const builtButtons = generateWAMessageFromContent("923000000001@s.whatsapp.net", buildButtonsMessage({ body: "Choose", buttons: [{ id: "buy_P26", label: "Buy Now" }, { id: "howto_P26", label: "How to use" }, { id: "back_products", label: "Back" }] }), { userJid: "923716248783@s.whatsapp.net" });
expect(builtButtons.message.interactiveMessage, "buttons did not build as interactiveMessage");
const builtCta = generateWAMessageFromContent("923000000001@s.whatsapp.net", buildButtonsMessage({ body: "Pay", buttons: [{ id: "pay_zurva_ORD-1001", label: "Pay with Zurvapay", url: "https://pay.example.test/pay?order=ORD-1001" }] }), { userJid: "923716248783@s.whatsapp.net" });
expect(builtCta.message.interactiveMessage, "CTA url button did not build as interactiveMessage");
console.log("Quick-reply buttons and CTA url button build as interactiveMessage");

// ---------- v2: how to use on every product ----------
console.log("--- v2: how to use ---");
expect(products.every((p) => p.howToUse && p.howToUse.length >= 40), "every product must have a howToUse text");
const howto = await handleMessage(testPhone, "howto P26", async () => {});
expect(asText(howto).includes("How to use"), "howto reply missing header");
expect(asText(howto).includes("Muse"), "howto reply missing product steps");
expect(typeof howto === "object" && howto.buttons && howto.buttons.length === 2, "howto reply should carry Buy and Back buttons");
console.log("howToUse present on all 42 products, howto P26 works with buttons");

// ---------- v2: product detail buttons and button ids ----------
console.log("--- v2: product card buttons ---");
const detail2 = await handleMessage(testPhone, "26", async () => {});
expect(typeof detail2 === "object" && detail2.buttons && detail2.buttons.length === 3, "product detail should carry 3 buttons");
expect(detail2.buttons.map((b) => b.id).join(",") === "buy_P26,howto_P26,back_products", "product detail button ids wrong: " + detail2.buttons.map((b) => b.id).join(","));
const buyBtnOrder = await handleMessage(testPhone, "buy_P26", async () => {});
expect(asText(buyBtnOrder).includes("ORD-"), "buy_P26 button did not create an order");
const backReply = await handleMessage(testPhone, "back_products", async () => {});
expect(typeof backReply === "object" && backReply.list, "back_products should return the browse list");
console.log("Product card buttons ok, buy_P26 creates an order, back_products returns the list");

// ---------- v2: Easypaisa + Zurvapay payment flow ----------
console.log("--- v2: payment methods, Easypaisa Txn, approve and reject ---");
const savedEasy = config.easypaisaNumber;
const savedZurva = config.zurvapayPaymentUrl;
config.easypaisaNumber = "03701234567";
config.easypaisaName = "Test Shop";
config.zurvapayPaymentUrl = "https://pay.example.test/pay";
const ownerRich = [];
const customerMsgs = [];
const hooks = {
  sendOwnerRich: async (richMsg) => { ownerRich.push(richMsg); },
  sendCustomer: async (toPhone, msgText) => { customerMsgs.push({ toPhone, msgText }); },
};
const payPhone = "923000000011";
delete store.users[payPhone];
store.orders = store.orders.filter((o) => o.phone !== payPhone);
store.saveAll();
try {
  await handleMessage(payPhone, "26", async () => {});
  const payChoice = await handleMessage(payPhone, "buy", async () => {}, hooks);
  expect(typeof payChoice === "object" && payChoice.buttons && payChoice.buttons.length === 3, "payment choice should have 3 buttons, got " + (payChoice.buttons ? payChoice.buttons.length : "none"));
  expect(payChoice.buttons.some((b) => b.url), "Zurvapay button should be a tap-to-open link");
  console.log("Payment choice buttons: " + payChoice.buttons.map((b) => b.label).join(", "));

  const waitingOrder = store.orders.find((o) => o.phone === payPhone && o.status === "waiting-payment");
  const payEasy = await handleMessage(payPhone, "pay_easy_" + waitingOrder.id, async () => {}, hooks);
  expect(asText(payEasy).includes("03701234567"), "Easypaisa instructions must show the Easypaisa number");
  expect(asText(payEasy).includes("Txn ID"), "Easypaisa instructions must ask for the Txn ID");

  const txnReply = await handleMessage(payPhone, "txn 987654321", async () => {}, hooks);
  expect(asText(txnReply).includes("987654321"), "Txn submit reply must confirm the Txn ID");
  expect(ownerRich.length === 1, "owner should get one rich Txn alert");
  expect(ownerRich[0].buttons.map((b) => b.id).join(",").includes("approve_"), "owner Txn alert must carry an Approve button");
  expect(ownerRich[0].buttons.map((b) => b.id).join(",").includes("reject_"), "owner Txn alert must carry a Reject button");
  console.log("Txn submitted, owner alert buttons: " + ownerRich[0].buttons.map((b) => b.label).join(", "));

  const orderId = store.orders.find((o) => o.phone === payPhone && o.status === "waiting-payment").id;
  const ownerPhone = config.ownerPhone;
  const approveReply = await handleMessage(ownerPhone, "approve " + orderId, async () => {}, hooks);
  expect(asText(approveReply).includes("approved"), "approve reply must confirm approval");
  const approved = getOrder(orderId);
  expect(approved.status === "paid" || approved.status === "delivered", "approved order must be paid, got " + approved.status);
  expect(customerMsgs.some((m) => m.msgText.includes("How to use")), "customer delivery message must include How to use");
  console.log("Approve works: " + orderId + " is " + approved.status + ", customer got delivery + How to use");

  const receipt = await handleMessage(payPhone, "order " + orderId, async () => {}, hooks);
  expect(asText(receipt).includes("How to use"), "order receipt must include How to use");
  console.log("Receipt includes How to use");

  // Reject path, with wallet refund.
  const rejectPhone = "923000000012";
  delete store.users[rejectPhone];
  store.orders = store.orders.filter((o) => o.phone !== rejectPhone);
  store.saveAll();
  const rUser = getOrCreateUser(rejectPhone);
  rUser.wallet = 100;
  store.saveUsers();
  await handleMessage(rejectPhone, "26", async () => {});
  await handleMessage(rejectPhone, "buy", async () => {}, hooks);
  const rejectOrder = store.orders.find((o) => o.phone === rejectPhone && o.status === "waiting-payment");
  await handleMessage(rejectPhone, "txn 111222333", async () => {}, hooks);
  const rejectReply = await handleMessage(ownerPhone, "reject " + rejectOrder.id, async () => {}, hooks);
  expect(asText(rejectReply).includes("rejected"), "reject reply must confirm rejection");
  expect(getOrder(rejectOrder.id).status === "payment-rejected", "rejected order status wrong");
  expect(getOrCreateUser(rejectPhone).wallet === 100, "wallet must be refunded on reject, got " + getOrCreateUser(rejectPhone).wallet);
  expect(customerMsgs.some((m) => m.msgText.includes("could not be verified")), "customer must be told the payment was rejected");
  console.log("Reject works: " + rejectOrder.id + " payment-rejected, wallet refunded to 100");

  // Zurvapay button id returns the payment link.
  const zurvaReply = await handleMessage(payPhone, "pay_zurva_" + orderId, async () => {}, hooks);
  expect(asText(zurvaReply).includes("https://pay.example.test/pay"), "Zurvapay instructions must show the payment link");
  console.log("Zurvapay button id returns the payment link");
} finally {
  config.easypaisaNumber = savedEasy;
  config.zurvapayPaymentUrl = savedZurva;
}

// ---------- v2: admin gate and admin flows ----------
console.log("--- v2: admin ---");
const ownerPhone = config.ownerPhone;
const nonOwner = "923000000021";
expect(asText(await handleMessage(nonOwner, "admin", async () => {})).includes("admin only"), "non-owner must not open the admin menu");
expect(asText(await handleMessage(nonOwner, "approve ORD-1001", async () => {})).includes("admin only"), "non-owner must not approve orders");
expect(asText(await handleMessage(nonOwner, "price P26 500", async () => {})).includes("admin only"), "non-owner must not change prices");
console.log("Admin gate holds for non-owner");

const adminMenu = await handleMessage(ownerPhone, "admin", async () => {});
expect(typeof adminMenu === "object" && adminMenu.list && countRows(adminMenu.list) === 4, "admin menu list must have 4 rows");
console.log("Admin menu list ok, 4 rows");

const adminProducts = await handleMessage(ownerPhone, "admin products", async () => {});
expect(typeof adminProducts === "object" && adminProducts.list && countRows(adminProducts.list) === 42, "admin product list must have 42 rows");
const adminDetail = await handleMessage(ownerPhone, "admin_product_P26", async () => {});
expect(typeof adminDetail === "object" && adminDetail.buttons && adminDetail.buttons.length === 3, "admin product detail must have 3 buttons");
console.log("Admin product list and detail ok");

const priceBefore = getProduct("P26").priceRs;
try {
  const priceReply = await handleMessage(ownerPhone, "price P26 999", async () => {});
  expect(asText(priceReply).includes("999"), "price change must confirm the new price");
  expect(getProduct("P26").priceRs === 999, "price must be 999 in memory");
  const saved = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "products.json"), "utf8"));
  expect(saved[25].price_rs === 999, "price must be 999 in products.json");
  console.log("Price change works and persists to products.json");
} finally {
  setProductPrice("P26", priceBefore);
}
expect(getProduct("P26").priceRs === priceBefore, "price must be restored to " + priceBefore);

// The buy flow above can leave the test user waiting for a Txn ID
// (when Easypaisa is configured). Clear that state so the number below
// is read as a product number, not as a Txn ID.
{
  const toggleUser = getOrCreateUser(testPhone);
  toggleUser.state = null;
  store.saveUsers();
}

// Start from a known state: P26 ON, even if an earlier failed run left it
// OFF. The try/finally restores it, so a failure here never hides the
// product from customers afterwards.
setProductActive("P26", true);
const toggleOff = await handleMessage(ownerPhone, "toggle P26", async () => {});
expect(asText(toggleOff).includes("OFF"), "toggle must turn the product OFF");
try {
  expect(asText(await handleMessage(testPhone, "26", async () => {})).includes("not available"), "hidden product must not open for customers");
  expect(asText(await handleMessage(testPhone, "buy_P26", async () => {})).includes("not available"), "hidden product must not sell");
} finally {
  setProductActive("P26", true);
}
expect(getProduct("P26").active === true, "P26 must be back ON after the toggle test");
console.log("Toggle on/off works, hidden product is blocked for customers");

try {
  const stockReply = await handleMessage(ownerPhone, "stock P26 3", async () => {});
  expect(asText(stockReply).includes("3"), "stock change must confirm the count");
  expect(getProduct("P26").stock === 3, "stock must be 3 in memory");
  console.log("Stock count change works");
} finally {
  setProductStock("P26", null);
}
expect(getProduct("P26").stock === null, "stock override must be cleared after the test");

// Admin price button flow.
const priceBtnReply = await handleMessage(ownerPhone, "admin_price_P26", async () => {});
expect(asText(priceBtnReply).includes("New price"), "admin price button must ask for the new price");
const priceBtnSet = await handleMessage(ownerPhone, "777", async () => {});
expect(asText(priceBtnSet).includes("777"), "admin price flow must set the price");
setProductPrice("P26", priceBefore);
console.log("Admin price button flow works");

// addstock, with cleanup of the test entry.
const stockFile = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "muse-stock.json");
const stockExisted = existsSync(stockFile);
const stockBefore = stockExisted ? readFileSync(stockFile, "utf8") : null;
try {
  const addReply = await handleMessage(ownerPhone, "addstock P26 TESTCODE123", async () => {});
  expect(asText(addReply).includes("Stock added"), "addstock must confirm");
  expect(JSON.parse(readFileSync(stockFile, "utf8")).some((x) => x.value === "TESTCODE123"), "test stock entry must be in muse-stock.json");
  console.log("addstock works, test entry saved");
} finally {
  if (stockBefore === null) {
    if (existsSync(stockFile)) unlinkSync(stockFile);
  } else {
    writeFileSync(stockFile, stockBefore, "utf8");
  }
}

// ---------- v2: reviews with stars ----------
console.log("--- v2: reviews with stars ---");
const reviewPhone = "923000000031";
delete store.users[reviewPhone];
store.orders = store.orders.filter((o) => o.phone !== reviewPhone);
store.saveAll();
const starReview = await handleMessage(reviewPhone, "review P26 5 great service", async () => {});
expect(asText(starReview).includes("5/5"), "star review reply must show 5/5");
expect(asText(starReview).includes("PKR 25"), "star review must still give the PKR 25 bonus");
const savedReview = store.reviews[store.reviews.length - 1];
expect(savedReview.stars === 5, "stored review must have stars 5");
console.log("Text review with stars works, bonus kept");

await handleMessage(reviewPhone, "26", async () => {});
const reviewsReply = await handleMessage(reviewPhone, "reviews", async () => {});
expect(typeof reviewsReply === "object" && reviewsReply.buttons && reviewsReply.buttons.some((b) => b.id === "write_review_P26"), "reviews must carry a Write review button");
const starsReply = await handleMessage(reviewPhone, "write_review_P26", async () => {});
expect(typeof starsReply === "object" && starsReply.list && countRows(starsReply.list) === 5, "stars list must have 5 rows");
const starsPick = await handleMessage(reviewPhone, "stars_5", async () => {});
expect(asText(starsPick).includes("5 out of 5"), "stars pick must confirm the rating");
const wordsReply = await handleMessage(reviewPhone, "fast and good", async () => {});
expect(asText(wordsReply).includes("Thank you"), "review words step must save the review");
expect(store.reviews[store.reviews.length - 1].stars === 5, "button review flow must save stars 5");
await handleMessage(reviewPhone, "26", async () => {});
const seen = await handleMessage(reviewPhone, "reviews", async () => {});
expect(asText(seen).includes("5/5"), "see reviews must show the 5/5 average");
console.log("Review button flow works: stars list, words, saved with 5 stars, average shown");

// Cleanup test data, including test reviews, so the live data files
// stay clean. (The v1 test used to leave one test review behind per run.)
const testPhones = [testPhone, "923000000002", "923000000011", "923000000012", nonOwner, reviewPhone];
const testUserIds = new Set(testPhones.map((p) => store.users[p] && store.users[p].id).filter(Boolean));
store.reviews = store.reviews.filter((r) => !testUserIds.has(r.userId));
for (const p of testPhones) {
  delete store.users[p];
  store.orders = store.orders.filter((o) => o.phone !== p);
}
store.saveAll();

console.log("DRY RUN PASSED");
console.log("Products: 42, sample menu ok, order ok, payment ok, wallet ok, review ok.");
console.log("V2: lists and buttons build with Baileys 6.7.24, howToUse on all 42, payment choice + Easypaisa Txn + approve/reject, admin gate + price/toggle/stock/addstock, reviews with stars.");
