import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { formatPrice } from "./config.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const productsPath = join(root, "products.json");
const raw = JSON.parse(readFileSync(productsPath, "utf8"));

// Products are the 42 website products, website prices, PKR.
// Each product gets a stable id P01 to P42 in file order.
// v2 fields (optional in the file): howToUse (text shown on the product
// and after delivery), image (URL, shown on the product card when set),
// active (false hides the product from customers), stock (number override,
// null means stock comes from the stock adapter at order time).
export const products = raw.map((p, i) => {
  const id = "P" + String(i + 1).padStart(2, "0");
  return {
    id,
    name: p.name,
    category: p.category || "General",
    priceRs: Number(p.price_rs),
    howToUse: p.howToUse || "",
    image: p.image || "",
    active: p.active !== false,
    // Stock count is not in products.json. It comes from the stock
    // adapter at order time. For the browse list we show In Stock
    // unless a local stock file says zero, see stock.js. An admin can
    // set a count override, which is stored here as stock.
    stock: typeof p.stock === "number" ? p.stock : null,
  };
});

function persistProducts() {
  const out = products.map((p) => {
    const row = { name: p.name, price_rs: p.priceRs, category: p.category, howToUse: p.howToUse || "" };
    if (p.image) row.image = p.image;
    if (p.active === false) row.active = false;
    if (typeof p.stock === "number") row.stock = p.stock;
    return row;
  });
  writeFileSync(productsPath, JSON.stringify(out, null, 2) + "\n", "utf8");
}

export function getProduct(idOrIndex) {
  if (!idOrIndex) return null;
  const key = String(idOrIndex).trim().toUpperCase();
  const byId = products.find((p) => p.id === key);
  if (byId) return byId;
  const n = Number(key);
  if (Number.isInteger(n) && n >= 1 && n <= products.length) return products[n - 1];
  return null;
}

// Products a customer may see and buy. Hidden products stay visible to
// the admin, so the admin can turn them back on.
export function visibleProducts() {
  return products.filter((p) => p.active !== false);
}

export function searchProducts(query) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return [];
  return visibleProducts().filter((p) => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q));
}

export function isMuseProduct(product) {
  return /muse/i.test(product.name);
}

export function formatProductLine(product, currency, stockText) {
  return product.name + " - " + formatPrice(product.priceRs, currency) + " - " + (stockText || "In Stock");
}

export function productListText(currency, stockMap) {
  const lines = visibleProducts().map((p) => {
    const stock = stockMap ? stockMap[p.id] : null;
    const label = stock || "In Stock";
    return p.id + ". " + p.name + " - " + formatPrice(p.priceRs, currency) + " - " + label;
  });
  return lines.join("\n");
}

// Admin edits. Each one updates the in-memory product and writes
// products.json back, so the change survives a restart and a redeploy
// from this folder. All three are admin-only, the router checks the
// owner number before calling them.
export function setProductPrice(productId, priceRs) {
  const product = getProduct(productId);
  if (!product) return { ok: false, error: "Product not found." };
  const n = Number(priceRs);
  if (!Number.isFinite(n) || n < 1) return { ok: false, error: "Price must be a number above 0." };
  product.priceRs = Math.round(n);
  persistProducts();
  return { ok: true, product };
}

export function setProductActive(productId, active) {
  const product = getProduct(productId);
  if (!product) return { ok: false, error: "Product not found." };
  product.active = Boolean(active);
  persistProducts();
  return { ok: true, product };
}

export function setProductStock(productId, count) {
  const product = getProduct(productId);
  if (!product) return { ok: false, error: "Product not found." };
  if (count === null || count === undefined || count === "") {
    product.stock = null;
    persistProducts();
    return { ok: true, product };
  }
  const n = Number(count);
  if (!Number.isInteger(n) || n < 0) return { ok: false, error: "Stock must be a whole number, 0 or more." };
  product.stock = n;
  persistProducts();
  return { ok: true, product };
}
