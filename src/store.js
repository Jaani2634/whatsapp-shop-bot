import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = join(root, "data");
mkdirSync(dataDir, { recursive: true });

function filePath(name) {
  return join(dataDir, name);
}

function load(name, fallback) {
  try {
    if (!existsSync(filePath(name))) return fallback;
    return JSON.parse(readFileSync(filePath(name), "utf8"));
  } catch {
    return fallback;
  }
}

function save(name, value) {
  writeFileSync(filePath(name), JSON.stringify(value, null, 2), "utf8");
}

// JSON file store, chosen to avoid native build issues on this VM.
// No better-sqlite3, no native module. Files survive Botkeep restarts
// in the data folder, same as the earlier bot used for handover state.
export const store = {
  users: load("users.json", {}),
  orders: load("orders.json", []),
  reviews: load("reviews.json", []),
  alerts: load("alerts.json", []),
  counters: load("counters.json", { userSeq: 1000, orderSeq: 1000 }),
  saveAll() {
    save("users.json", this.users);
    save("orders.json", this.orders);
    save("reviews.json", this.reviews);
    save("alerts.json", this.alerts);
    save("counters.json", this.counters);
  },
  saveUsers() { save("users.json", this.users); },
  saveOrders() { save("orders.json", this.orders); },
  saveReviews() { save("reviews.json", this.reviews); },
  saveAlerts() { save("alerts.json", this.alerts); },
  saveCounters() { save("counters.json", this.counters); },
  nextUserId() {
    this.counters.userSeq += 1;
    this.saveCounters();
    return "PHX-" + this.counters.userSeq;
  },
  nextOrderId() {
    this.counters.orderSeq += 1;
    this.saveCounters();
    return "ORD-" + this.counters.orderSeq;
  },
};

export function getOrCreateUser(phone) {
  const key = String(phone).replace(/\D/g, "");
  if (!store.users[key]) {
    store.users[key] = {
      phone: key,
      id: store.nextUserId(),
      currency: "PKR",
      wallet: 0,
      locked: 0,
      autoUse: true,
      orders: 0,
      spent: 0,
      since: new Date().toISOString().slice(0, 10),
      state: null,
      dailyBonusDate: "",
      createdAt: new Date().toISOString(),
    };
    store.saveUsers();
  }
  return store.users[key];
}

export function todayStr() {
  return new Date().toISOString().slice(0, 10);
}
