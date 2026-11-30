import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const stockPath = join(root, "data", "muse-stock.json");

// Local stock for Muse tokens only. Junaid said Muse tokens he will
// give himself. So this file is the place he can fill, one entry per
// token, with a value like an invite code or account detail.
// Format is in data/muse-stock.sample.json. Real values never go in git.
// If the file is empty or missing, Muse orders go to manual delivery
// and the owner gets an alert. That is the safe default in v1.

export function loadMuseStock() {
  try {
    if (!existsSync(stockPath)) return [];
    const data = JSON.parse(readFileSync(stockPath, "utf8"));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export function museStockCount(productName) {
  const items = loadMuseStock().filter((x) => !x.used && (!productName || x.product === productName));
  return items.length;
}

export function takeMuseStock(productName, orderId) {
  // This is a read only helper in v1. Actual marking as used happens
  // in orders.js after payment, so a failed payment never burns stock.
  const items = loadMuseStock().filter((x) => !x.used && x.product === productName);
  if (!items.length) return null;
  return { ...items[0], orderId };
}

export function stockLabel(product) {
  // Muse products: count local stock, if file has entries.
  // Other products: Substore is the source, and it is not configured
  // in v1, so we show In Stock and check at order time, instead of
  // guessing a count we do not know.
  if (/muse/i.test(product.name)) {
    const count = museStockCount(product.name);
    const all = loadMuseStock().filter((x) => !x.used).length;
    if (all === 0) return "Manual delivery";
    return count > 0 ? "In Stock (" + count + ")" : "Out of Stock";
  }
  return "In Stock";
}
