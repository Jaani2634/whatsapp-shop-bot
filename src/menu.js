import { store, getOrCreateUser } from "./store.js";
import { config, formatPrice, supportLink } from "./config.js";
import { products, getProduct, searchProducts, productListText, visibleProducts } from "./shop.js";
import { stockLabel } from "./stock.js";
import { reviewSummary } from "./reviews.js";

// No em dash, no underscore in customer messages.
// All texts below use short lines, like SubPk.
// v2: every text also works as the body of a button or list message,
// and every text ends with a way back (type store, or a Back button).

export function storeMenuText(user) {
  const lines = [];
  lines.push(config.shopName);
  lines.push("A Digital Subscription Store");
  lines.push("ID: " + user.id);
  lines.push("Wallet: PKR " + user.wallet);
  lines.push("");
  lines.push("Earn while you shop:");
  lines.push("Review any order, bonus 10-50.");
  lines.push("3 plus orders in a day, plus 20 extra.");
  lines.push("Rs 200 or less does not count.");
  lines.push("");
  lines.push("Type open to see the menu.");
  lines.push("Support: " + supportLink());
  return lines.join("\n");
}

export function openMenuText(user) {
  const lines = [];
  lines.push("Main Menu");
  lines.push("1. Products, Browse and buy premium accounts");
  lines.push("2. Wallet, Balance PKR " + user.wallet);
  lines.push("3. My Orders, Purchase history and receipts");
  lines.push("4. Profile, Your account and stats");
  lines.push("5. Settings, Currency " + user.currency);
  lines.push("6. Support, Contact admin for help");
  lines.push("");
  lines.push("Reseller API is not in v1. It will come later.");
  lines.push("");
  lines.push("Type a number, or type products, wallet, orders, profile, settings, support.");
  return lines.join("\n");
}

export function browseText(user) {
  const stockMap = {};
  for (const p of products) stockMap[p.id] = stockLabel(p);
  const lines = [];
  lines.push("Premium Services");
  lines.push("Prices in " + user.currency + ". Tap a product in the list, or type its id.");
  lines.push("");
  lines.push(productListText(user.currency, stockMap));
  lines.push("");
  lines.push("Type the product id, for example P26, or type search and a name.");
  lines.push("Type store to go back.");
  return lines.join("\n");
}

// Product card. Shown with Buy / How to use / Back buttons when the
// client renders them. The text alone also tells the customer what to type.
export function productDetailText(product, user) {
  const rating = reviewSummary(product);
  const lines = [];
  lines.push(product.name);
  lines.push("Price: " + formatPrice(product.priceRs, user.currency));
  lines.push("Stock: " + stockLabel(product));
  if (rating) lines.push("Rating: " + rating);
  lines.push("Category: " + product.category);
  lines.push("Warranty: first login only. If it does not work on first login, report in 30 minutes.");
  lines.push("Delivery: after payment is confirmed, in this chat. Muse tokens are given by the owner.");
  lines.push("");
  lines.push("Tap Buy to buy now, How to use to see the steps, Reviews to read reviews.");
  lines.push("Or type: buy, howto, reviews. Type products to go back.");
  return lines.join("\n");
}

export function howToUseText(product, user) {
  const lines = [];
  lines.push("How to use: " + product.name);
  lines.push("");
  lines.push(product.howToUse || "After payment, the details will come in this chat. Follow the steps there.");
  lines.push("");
  lines.push("Tap Buy to buy now, or type buy. Type products to go back.");
  return lines.join("\n");
}

export function profileText(user) {
  const lines = [];
  lines.push("My Profile");
  lines.push("ID: " + user.id);
  lines.push("Currency: " + user.currency);
  lines.push("Wallet: PKR " + user.wallet);
  lines.push("Locked: PKR " + user.locked + " (write a review to release)");
  lines.push("Orders: " + user.orders);
  lines.push("Spent: PKR " + user.spent);
  lines.push("Since: " + user.since);
  lines.push("");
  lines.push("Type store to go back.");
  return lines.join("\n");
}

export function settingsText(user) {
  const lines = [];
  lines.push("Settings, Currency");
  lines.push("Current: " + user.currency);
  lines.push("PKR: Easypaisa");
  lines.push("USD: Binance Pay, USDT");
  lines.push("");
  lines.push("Type: use PKR  (or use USD)");
  lines.push("Type: menu to go back.");
  return lines.join("\n");
}

export function supportText() {
  const lines = [];
  lines.push("Support");
  lines.push("Admin: " + supportLink());
  lines.push("Replies: within a few hours.");
  lines.push("");
  lines.push("Type store to go back, or type human to talk to a person.");
  return lines.join("\n");
}

export function searchText(query, user) {
  const results = searchProducts(query);
  if (!results.length) return "No product found for " + query + ". Type browse to see all products.";
  const lines = [];
  lines.push("Search: " + query);
  results.forEach((p) => {
    lines.push(p.id + ". " + p.name + " - " + formatPrice(p.priceRs, user.currency) + " - " + stockLabel(p));
  });
  lines.push("");
  lines.push("Type the product id, for example " + results[0].id + ", to open it.");
  lines.push("Type store to go back.");
  return lines.join("\n");
}

export function apiPlaceholderText() {
  return "Reseller API is not in v1.\nJunaid said not for now.\nIt will be added later, with a key, base URL and docs.\nType store to go back.";
}

// Admin texts. Only the owner number ever sees these.
export function adminMenuText() {
  const lines = [];
  lines.push("Admin Menu");
  lines.push("Pending orders: approve or reject payments.");
  lines.push("Products: change price, stock, on or off.");
  lines.push("Stock: Muse token stock, add or check.");
  lines.push("Status: shop numbers.");
  lines.push("");
  lines.push("Tap an option below, or type: admin pending, admin products, admin stock, status.");
  return lines.join("\n");
}

export function adminProductText(product) {
  const lines = [];
  lines.push("Admin: " + product.name);
  lines.push("ID: " + product.id);
  lines.push("Price: PKR " + product.priceRs);
  lines.push("Stock: " + stockLabel(product));
  lines.push("Visible: " + (product.active === false ? "OFF, hidden from customers" : "ON"));
  lines.push("Category: " + product.category);
  lines.push("");
  lines.push("Tap Change price, Toggle on/off, or Set stock below.");
  lines.push("Or type: price " + product.id + " 500, toggle " + product.id + ", stock " + product.id + " 5.");
  lines.push("Type admin to go back.");
  return lines.join("\n");
}

export function adminPendingText(pending) {
  const lines = [];
  lines.push("Pending Orders: " + pending.length);
  if (!pending.length) {
    lines.push("No orders waiting for payment.");
    lines.push("Type admin to go back.");
    return lines.join("\n");
  }
  for (const o of pending.slice(0, 10)) {
    lines.push(o.id + " - " + o.productName + " - " + o.totalLabel + " - " + o.status + (o.txnId ? " - Txn " + o.txnId : "") + " - " + o.phone);
  }
  lines.push("");
  lines.push("Approve: type approve ORD-1005");
  lines.push("Reject: type reject ORD-1005");
  lines.push("Type admin to go back.");
  return lines.join("\n");
}
