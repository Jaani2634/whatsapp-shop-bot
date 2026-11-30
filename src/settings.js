import { store } from "./store.js";
import { settingsText } from "./menu.js";

export function showSettings(user) {
  return settingsText(user);
}

export function setCurrency(user, currency) {
  const cur = String(currency || "").toUpperCase();
  if (cur !== "PKR" && cur !== "USD") return "Currency can be PKR or USD only. Type: use PKR  (or use USD)";
  user.currency = cur;
  store.saveUsers();
  return "Currency is now " + cur + ". All prices will show in " + cur + ".\nType store to go back.";
}
