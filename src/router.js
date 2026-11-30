import { store, getOrCreateUser } from "./store.js";
import { config, supportLink } from "./config.js";
import { products, getProduct } from "./shop.js";
import { storeMenuText, openMenuText, productsIntroText, browseText, productDetailText, searchText, apiPlaceholderText } from "./menu.js";
import { showProfile } from "./profile.js";
import { showSettings, setCurrency } from "./settings.js";
import { showSupport, handoverText, ownerAlertText } from "./support.js";
import { walletText, topUpRequest, toggleAutoUse } from "./wallet.js";
import { createOrder, cancelOrder, myOrders, orderReceipt, expireOrders, markPaid, getOrder } from "./orders.js";
import { paymentInstructions } from "./payment.js";
import { seeReviews, writeReview } from "./reviews.js";
import { substoreConfigured } from "./substore.js";

// Router: pure text in, text out, plus optional alerts to owner.
// Baileys list and button replies arrive as row ids and button ids,
// so we normalise them to the same text commands here.
// This makes the bot work even if a list message fails on a phone.

export async function handleMessage(phone, rawText, sendOwnerAlert) {
  expireOrders();
  const user = getOrCreateUser(phone);
  const text = String(rawText || "").trim();
  const lower = text.toLowerCase();
  const alert = async (kind, detail) => {
    if (sendOwnerAlert) await sendOwnerAlert(ownerAlertText(kind, detail));
  };

  // Owner commands, only from the owner number.
  if (phone === config.ownerPhone) {
    if (lower.startsWith("paid ")) {
      const orderId = text.slice(5).trim().toUpperCase();
      const result = await markPaid(orderId);
      if (!result.ok) return result.error;
      if (result.needsOwner) await alert("Manual delivery needed", "Order " + orderId + " is paid. Product: " + result.order.productName + ". Customer: " + result.order.phone);
      return "Order " + orderId + " marked paid.\nStatus: " + result.order.status + "\nDelivery: " + result.delivery;
    }
    if (lower === "status") {
      const waiting = store.orders.filter((o) => o.status === "waiting-payment").length;
      const paid = store.orders.filter((o) => o.status === "paid").length;
      return "Shop status\nWaiting payment: " + waiting + "\nPaid, waiting delivery: " + paid + "\nTotal orders: " + store.orders.length + "\nSubstore configured: " + (substoreConfigured() ? "yes" : "no");
    }
    if (lower === "help") return "Owner commands:\npaid ORD-1001\nstatus\nhelp\nType store for the customer menu.";
  }

  // Pending state first: topup amount, review, search, quantity, warranty.
  if (user.state && user.state.step === "awaiting-quantity" && /^\d+$/.test(lower)) {
    const product = getProduct(user.state.productId);
    user.state = null;
    store.saveUsers();
    if (!product) return "Product not found. Type products to see the list.";
    const result = createOrder(phone, product.id, Number(lower));
    if (!result.ok) return result.error;
    await alert("New order", "Order " + result.order.id + ", " + product.name + " x " + lower + ", total " + result.order.totalLabel + ", customer " + phone);
    return paymentInstructions(result.order, user);
  }
  if (user.state && user.state.step === "awaiting-review" && text) {
    const productId = user.state.productId;
    user.state = null;
    store.saveUsers();
    return writeReview(phone, productId, text);
  }
  if (user.state && user.state.step === "awaiting-search" && text) {
    user.state = null;
    store.saveUsers();
    return searchText(text, user);
  }
  if (user.state && user.state.step === "awaiting-warranty" && text) {
    const orderId = user.state.orderId;
    user.state = null;
    store.saveUsers();
    await alert("Warranty claim", "Order " + orderId + ", customer " + phone + ", message: " + text);
    return "Warranty claim received for order " + orderId + ".\nPlease send a screenshot of the first login error.\nOwner will reply within a few hours.\nSupport: " + supportLink();
  }

  // Cancel, works in any state.
  if (lower === "cancel") {
    user.state = null;
    store.saveUsers();
    const open = myOrders(phone).find((o) => o.status === "waiting-payment");
    if (open) {
      cancelOrder(open.id, phone);
      return "Order cancelled.\nType store to browse again.";
    }
    return "No waiting order to cancel.\nType store to browse again.";
  }

  // Main commands.
  if (["hi", "hello", "salam", "store", "menu", "start"].includes(lower)) return storeMenuText(user);
  if (lower === "open" || lower === "1") return openMenuText(user);
  if (lower === "products" || lower === "2") return productsIntroText(user);
  if (lower === "browse") return browseText(user);
  if (lower === "wallet" || lower === "3") return walletText(user);
  if (lower === "orders" || lower === "my orders" || lower === "4") {
    const list = myOrders(phone);
    if (!list.length) return "My Orders\nNo orders yet.\nType store to browse.";
    const lines = ["My Orders - " + list.length];
    list.slice(0, 10).forEach((o) => {
      lines.push(o.id + " - " + o.productName + " - " + o.totalLabel + " - " + o.status + " - " + String(o.createdAt).slice(0, 10));
    });
    lines.push("");
    lines.push("Type: order, then your order id, to see a receipt.");
    lines.push("Type: resend, then your order id, to get delivery again.");
    lines.push("Type: warranty, then your order id, to claim warranty.");
    return lines.join("\n");
  }
  if (lower === "profile" || lower === "5") return showProfile(user);
  if (lower === "settings" || lower === "6") return showSettings(user);
  if (lower === "support" || lower === "7") return showSupport();
  if (lower === "api") return apiPlaceholderText();
  if (lower === "human" || lower.includes("insan") || lower.includes("numainda") || lower.includes("agent") || lower.includes("call karo")) return handoverText(user);

  if (lower.startsWith("use ")) {
    return setCurrency(user, text.slice(4).trim());
  }
  if (lower.startsWith("search ")) {
    return searchText(text.slice(7).trim(), user);
  }
  if (lower === "search") {
    user.state = { step: "awaiting-search" };
    store.saveUsers();
    return "What product are you looking for? Type the name, for example Muse.";
  }
  if (lower.startsWith("topup")) {
    const amount = text.slice(5).trim();
    return topUpRequest(user, amount);
  }
  if (lower === "autouse on" || lower === "autouse off" || lower.startsWith("autouse")) {
    return toggleAutoUse(user);
  }
  if (lower.startsWith("order ")) {
    const order = getOrder(text.slice(6).trim());
    if (!order || order.phone !== user.phone) return "Order not found.";
    return orderReceipt(order);
  }
  if (lower.startsWith("resend ")) {
    const order = getOrder(text.slice(7).trim());
    if (!order || order.phone !== user.phone) return "Order not found.";
    if (!order.delivery) return "No delivery yet for this order. Payment is still waiting or owner will deliver it.";
    return "Delivery again for " + order.id + ":\n" + order.delivery;
  }
  if (lower.startsWith("warranty ")) {
    const orderId = text.slice(9).trim().toUpperCase();
    const order = getOrder(orderId);
    if (!order || order.phone !== user.phone) return "Order not found.";
    user.state = { step: "awaiting-warranty", orderId };
    store.saveUsers();
    return "Warranty claim for " + orderId + ".\nPlease write what happened on first login, and send a screenshot next.";
  }
  if (lower.startsWith("review ")) {
    const rest = text.slice(7).trim();
    const parts = rest.split(/\s+/);
    const product = getProduct(parts[0]);
    if (!product) return "Product not found. Type: review P26 good service";
    return writeReview(phone, product.id, parts.slice(1).join(" "));
  }
  if (lower === "reviews") {
    const current = user.state && user.state.productId ? getProduct(user.state.productId) : null;
    if (!current) return "Open a product first, then type reviews.";
    return seeReviews(current);
  }
  if (lower === "notify") {
    const current = user.state && user.state.productId ? getProduct(user.state.productId) : null;
    if (!current) return "Open a product first, then type notify.";
    store.alerts.push({ phone: user.phone, productId: current.id, productName: current.name, createdAt: new Date().toISOString() });
    store.saveAlerts();
    return "Stock alert set for " + current.name + ".\nWe will message you when it is back in stock.";
  }
  if (lower === "buy") {
    const current = user.state && user.state.productId ? getProduct(user.state.productId) : null;
    if (!current) return "Open a product first, then type buy. Type browse to see products.";
    const result = createOrder(phone, current.id, 1);
    if (!result.ok) return result.error;
    await alert("New order", "Order " + result.order.id + ", " + current.name + ", total " + result.order.totalLabel + ", customer " + phone);
    return paymentInstructions(result.order, user);
  }
  if (lower.startsWith("buy ")) {
    const qty = Number(text.slice(4).trim());
    const current = user.state && user.state.productId ? getProduct(user.state.productId) : null;
    if (!current) return "Open a product first, then type buy 2.";
    if (!Number.isInteger(qty) || qty < 1) {
      user.state = { step: "awaiting-quantity", productId: current.id };
      store.saveUsers();
      return "How many do you want? Type a number, for example 2.";
    }
    const result = createOrder(phone, current.id, qty);
    if (!result.ok) return result.error;
    await alert("New order", "Order " + result.order.id + ", " + current.name + " x " + qty + ", total " + result.order.totalLabel + ", customer " + phone);
    return paymentInstructions(result.order, user);
  }
  if (lower === "buy more" || lower === "buy more than 1") {
    const current = user.state && user.state.productId ? getProduct(user.state.productId) : null;
    if (!current) return "Open a product first, then type buy 2.";
    user.state = { step: "awaiting-quantity", productId: current.id };
    store.saveUsers();
    return "How many do you want? Type a number, for example 2.";
  }

  // A number alone means a product in the browse list.
  if (/^\d+$/.test(lower)) {
    const n = Number(lower);
    if (n >= 1 && n <= products.length) {
      const product = products[n - 1];
      user.state = { productId: product.id };
      store.saveUsers();
      return productDetailText(product, user);
    }
    return "Please type a number from 1 to " + products.length + ", or type store for the menu.";
  }

  // A product id alone, like P26.
  if (/^p\d+$/i.test(lower)) {
    const product = getProduct(lower);
    if (product) {
      user.state = { productId: product.id };
      store.saveUsers();
      return productDetailText(product, user);
    }
  }

  // Unknown text: help, short.
  return "Sorry, I did not understand that.\nType store for the menu, products to browse, wallet for wallet, orders for your orders.\nSupport: " + supportLink();
}
