import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { formatPrice } from "./config.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const raw = JSON.parse(readFileSync(join(root, "products.json"), "utf8"));

// Products are the 42 website products, website prices, PKR.
// Each product gets a stable id P01 to P42 in file order.
export const products = raw.map((p, i) => {
  const id = "P" + String(i + 1).padStart(2, "0");
  return {
    id,
    name: p.name,
    category: p.category || "General",
    priceRs: Number(p.price_rs),
    // Stock count is not in products.json. It comes from the stock
    // adapter at order time. For the browse list we show In Stock
    // unless a local stock file says zero, see stock.js.
    stock: null,
  };
});

export function getProduct(idOrIndex) {
  if (!idOrIndex) return null;
  const key = String(idOrIndex).trim().toUpperCase();
  const byId = products.find((p) => p.id === key);
  if (byId) return byId;
  const n = Number(key);
  if (Number.isInteger(n) && n >= 1 && n <= products.length) return products[n - 1];
  return null;
}

export function searchProducts(query) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return [];
  return products.filter((p) => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q));
}

export function isMuseProduct(product) {
  return /muse/i.test(product.name);
}

export function formatProductLine(product, currency, stockText) {
  return product.name + " - " + formatPrice(product.priceRs, currency) + " - " + (stockText || "In Stock");
}

export function productListText(currency, stockMap) {
  const lines = products.map((p, i) => {
    const stock = stockMap ? stockMap[p.id] : null;
    const label = stock || "In Stock";
    return (i + 1) + ". " + p.name + " - " + formatPrice(p.priceRs, currency) + " - " + label;
  });
  return lines.join("\n");
}
