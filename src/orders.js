import { store, getOrCreateUser, todayStr } from "./store.js";
import { config, formatPrice } from "./config.js";
import { getProduct, isMuseProduct } from "./shop.js";
import { substoreConfigured, substoreBuy } from "./substore.js";
import { takeMuseStock, isBuyable } from "./stock.js";

export const ORDER_EXPIRY_MINUTES = 20;

export function createOrder(phone, productId, quantity) {
  const user = getOrCreateUser(phone);
  const product = getProduct(productId);
  if (!product) return { ok: false, error: "Product not found. Type products to see the list." };
  if (!isBuyable(product)) return { ok: false, error: product.name + " is not available right now. Type products to see other products." };
  const qty = Math.max(1, Number(quantity) || 1);
  const totalRs = product.priceRs * qty;
  // Wallet is used first if autoUse is on, same as SubPk.
  let walletUsed = 0;
  if (user.autoUse && user.wallet > 0) {
    walletUsed = Math.min(user.wallet, totalRs);
  }
  const payRs = totalRs - walletUsed;
  const order = {
    id: store.nextOrderId(),
    phone: user.phone,
    userId: user.id,
    productId: product.id,
    productName: product.name,
    quantity: qty,
    totalRs,
    walletUsed,
    payRs,
    totalLabel: formatPrice(totalRs, user.currency),
    payLabel: formatPrice(payRs, user.currency),
    currency: user.currency,
    status: "waiting-payment",
    paymentMethod: "",
    txnId: "",
    txnStatus: "",
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + ORDER_EXPIRY_MINUTES * 60 * 1000).toISOString(),
    delivery: "",
    reviewGiven: false,
    bonusGiven: false,
  };
  store.orders.push(order);
  store.saveOrders();
  // Reserve wallet now, so a second order cannot spend the same money.
  if (walletUsed > 0) {
    user.wallet -= walletUsed;
    store.saveUsers();
  }
  return { ok: true, order, user, product };
}

export function getOrder(orderId) {
  return store.orders.find((o) => o.id === String(orderId).toUpperCase());
}

// Customer sent an Easypaisa Txn ID for a waiting order. The order stays
// waiting-payment until the admin approves it (approve) or rejects it
// (rejectPayment). The Txn ID is stored so the admin can check it.
export function submitTxn(orderId, txnId, method) {
  const order = getOrder(orderId);
  if (!order) return { ok: false, error: "Order not found." };
  if (order.status !== "waiting-payment") return { ok: false, error: "Order status is " + order.status + ", no Txn ID needed." };
  order.paymentMethod = method || "easypaisa";
  order.txnId = String(txnId || "").trim().slice(0, 40);
  order.txnStatus = "submitted";
  store.saveOrders();
  return { ok: true, order };
}

// Admin rejected a payment (wrong Txn ID, no payment found). The order is
// closed, reserved wallet is refunded, the customer can order again.
export function rejectPayment(orderId) {
  const order = getOrder(orderId);
  if (!order) return { ok: false, error: "Order not found." };
  if (order.status !== "waiting-payment") return { ok: false, error: "Order status is " + order.status + ", cannot reject." };
  order.status = "payment-rejected";
  store.saveOrders();
  if (order.walletUsed > 0) {
    const user = getOrCreateUser(order.phone);
    user.wallet += order.walletUsed;
    store.saveUsers();
  }
  return { ok: true, order };
}

// Delivery text plus How to use, sent to the customer after payment.
// Used by the webhook handler, the owner paid/approve replies and the
// order receipt, so the customer always sees the same steps.
export function deliveryMessage(order) {
  const lines = [];
  if (order.delivery) lines.push("Delivery: " + order.delivery);
  const product = getProduct(order.productId);
  if (product && product.howToUse) {
    lines.push("");
    lines.push("How to use " + product.name + ":");
    lines.push(product.howToUse);
  }
  lines.push("");
  lines.push("Enjoyed it? Type review " + (product ? product.id : "") + " and your words, bonus PKR 10-50.");
  return lines.join("\n");
}

export function cancelOrder(orderId, phone) {
  const order = getOrder(orderId);
  if (!order) return { ok: false, error: "Order not found." };
  if (order.phone !== String(phone).replace(/\D/g, "")) return { ok: false, error: "This order is not yours." };
  if (order.status !== "waiting-payment") return { ok: false, error: "This order is already " + order.status + "." };
  order.status = "cancelled";
  store.saveOrders();
  // Refund reserved wallet.
  if (order.walletUsed > 0) {
    const user = getOrCreateUser(phone);
    user.wallet += order.walletUsed;
    store.saveUsers();
  }
  return { ok: true, order };
}

export function expireOrders() {
  const now = Date.now();
  let changed = 0;
  for (const order of store.orders) {
    if (order.status === "waiting-payment" && new Date(order.expiresAt).getTime() < now) {
      order.status = "expired";
      changed += 1;
      if (order.walletUsed > 0) {
        const user = getOrCreateUser(order.phone);
        user.wallet += order.walletUsed;
      }
    }
  }
  if (changed) store.saveAll();
  return changed;
}

export function myOrders(phone) {
  const key = String(phone).replace(/\D/g, "");
  return store.orders.filter((o) => o.phone === key).slice().reverse();
}

// Mark paid, then try to deliver. Delivery sources, in order:
// 1. Muse products: local stock file, or manual by Junaid.
// 2. Other products: Substore API, if configured, else manual by owner.
// Returns delivery text and whether owner help is needed.
export async function markPaid(orderId, paidRs) {
  const order = getOrder(orderId);
  if (!order) return { ok: false, error: "Order not found." };
  if (order.status === "paid" || order.status === "delivered") return { ok: true, order, already: true };
  if (order.status !== "waiting-payment") return { ok: false, error: "Order status is " + order.status + ", cannot mark paid." };
  order.status = "paid";
  order.paidRs = Number(paidRs || order.payRs);
  order.paidAt = new Date().toISOString();
  store.saveOrders();

  const user = getOrCreateUser(order.phone);
  user.orders += 1;
  user.spent += order.totalRs;
  store.saveUsers();

  // Daily bonus: 3 or more paid orders in a day, each over Rs 200, plus 20.
  // Rs 200 or less does not count, same as SubPk.
  const today = todayStr();
  const todays = store.orders.filter((o) => o.phone === order.phone && o.status !== "cancelled" && o.status !== "expired" && o.paidAt && o.paidAt.slice(0, 10) === today && o.totalRs > 200);
  if (todays.length >= 3 && user.dailyBonusDate !== today) {
    user.dailyBonusDate = today;
    user.wallet += 20;
    store.saveUsers();
    order.dailyBonus = 20;
  }

  const product = getProduct(order.productId);
  let delivery = "";
  let needsOwner = false;

  if (product && isMuseProduct(product)) {
    const item = takeMuseStock(product.name, order.id);
    if (item) {
      delivery = item.value || item.detail || "Your Muse token detail is in the stock file. Owner will send it now.";
      order.status = "delivered";
      order.delivery = delivery;
    } else {
      // Junaid gives Muse tokens himself.
      delivery = "Your Muse token will be given by the owner shortly. Please wait, no message is needed.";
      needsOwner = true;
      order.status = "paid";
      order.delivery = delivery;
    }
  } else if (substoreConfigured()) {
    const result = await substoreBuy(order.productName, order.quantity);
    if (result.ok && result.data) {
      delivery = result.data.delivery || result.data.detail || JSON.stringify(result.data);
      order.status = "delivered";
      order.delivery = delivery;
    } else {
      delivery = "Payment received. Substore delivery failed: " + (result.error || "unknown error") + ". Owner will deliver manually.";
      needsOwner = true;
      order.status = "paid";
      order.delivery = delivery;
    }
  } else {
    delivery = "Payment received. Substore is not configured yet, so the owner will deliver this product manually shortly.";
    needsOwner = true;
    order.status = "paid";
    order.delivery = delivery;
  }
  store.saveOrders();
  return { ok: true, order, user, delivery, needsOwner };
}

export function orderReceipt(order) {
  const lines = [];
  lines.push("Order: " + order.id);
  lines.push("Product: " + order.productName);
  if (order.quantity > 1) lines.push("Quantity: " + order.quantity);
  lines.push("Total: " + order.totalLabel);
  lines.push("Status: " + order.status);
  if (order.paymentMethod) lines.push("Payment: " + order.paymentMethod + (order.txnId ? ", Txn " + order.txnId : ""));
  lines.push("Date: " + String(order.createdAt).slice(0, 10));
  if (order.delivery) {
    lines.push(deliveryMessage(order));
  }
  return lines.join("\n");
}
