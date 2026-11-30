import { store, getOrCreateUser } from "./store.js";
import { config, formatPrice, supportLink } from "./config.js";
import { products, getProduct, searchProducts, productListText } from "./shop.js";
import { stockLabel } from "./stock.js";

// No em dash, no underscore in customer messages.
// All texts below use short lines, like SubPk.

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

export function productsIntroText(user) {
  return "PRODUCTS\nType settings to change currency.\nSelect a product below.\nSupport: " + supportLink() + "\n\nType browse to see all products, or type search Muse to search.";
}

export function browseText(user) {
  const stockMap = {};
  for (const p of products) stockMap[p.id] = stockLabel(p);
  const lines = [];
  lines.push("Premium Services");
  lines.push("Prices in " + user.currency + ". Type a product number to open it.");
  lines.push("");
  lines.push(productListText(user.currency, stockMap));
  lines.push("");
  lines.push("Type the number, for example 26, or type search and a name.");
  lines.push("Type store to go back.");
  return lines.join("\n");
}

export function productDetailText(product, user) {
  const lines = [];
  lines.push(product.name);
  lines.push("Price: " + formatPrice(product.priceRs, user.currency));
  lines.push("Stock: " + stockLabel(product));
  lines.push("Bulk: buy more than 1, price is per item, no extra discount in v1.");
  lines.push("Warranty: first login only. If it does not work on first login, report in 30 minutes.");
  lines.push("Delivery: After payment is confirmed, in this chat. Muse tokens are given by the owner.");
  lines.push("Description: " + product.category + " account, from " + config.shopName + ".");
  lines.push("How it works: Buy now, pay, delivery comes in this chat.");
  lines.push("");
  lines.push("Type buy to buy now.");
  lines.push("Type buy 2 to buy more than 1.");
  lines.push("Type reviews to see reviews.");
  lines.push("Type notify to get a stock alert if it is out of stock.");
  lines.push("Type products to go back.");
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
  results.forEach((p, i) => {
    lines.push((i + 1) + ". " + p.name + " - " + formatPrice(p.priceRs, user.currency) + " - " + stockLabel(p));
  });
  lines.push("");
  lines.push("Type the product number from the full list to open it. Full list numbers are in browse.");
  return lines.join("\n");
}

export function apiPlaceholderText() {
  return "Reseller API is not in v1.\nJunaid said not for now.\nIt will be added later, with a key, base URL and docs.\nType store to go back.";
}
