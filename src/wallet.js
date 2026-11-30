import { store, getOrCreateUser } from "./store.js";
import { config, supportLink } from "./config.js";

export function walletText(user) {
  const lines = [];
  lines.push("Wallet");
  lines.push("Balance: PKR " + user.wallet);
  lines.push("Locked: PKR " + user.locked + " (write a review to release)");
  lines.push("Auto use at checkout: " + (user.autoUse ? "ON" : "OFF"));
  lines.push("");
  lines.push("Why keep money here?");
  lines.push("Buy instantly, no waiting, checkout in one tap.");
  lines.push("Cashback on every order, earn PKR 10-50 back after you review it.");
  lines.push("Auto use is ON: your wallet pays first at checkout. You pay only what is left.");
  lines.push("");
  lines.push("Tap below to top up.");
  lines.push("Type: topup 500");
  lines.push("Type: autouse off  (or autouse on)");
  lines.push("Support: " + supportLink());
  return lines.join("\n");
}

export function topUpRequest(user, amount) {
  const n = Number(amount);
  if (!Number.isFinite(n) || n < 10) return "Please send an amount in PKR, for example topup 500. Minimum is PKR 10.";
  user.state = { step: "topup-waiting", amount: n };
  store.saveUsers();
  const lines = [];
  lines.push("Top up wallet: PKR " + n);
  lines.push("Pay with Easypaisa or Raast through Zurvapay.");
  if (config.easypaisaNumber) lines.push("Easypaisa: " + config.easypaisaNumber);
  if (config.zurvapayPaymentUrl) lines.push("Pay link: " + config.zurvapayPaymentUrl);
  lines.push("After payment, wallet will be added when payment is confirmed.");
  lines.push("Type cancel to go back.");
  return lines.join("\n");
}

export function toggleAutoUse(user) {
  user.autoUse = !user.autoUse;
  store.saveUsers();
  return "Auto use is now " + (user.autoUse ? "ON" : "OFF") + ". Wallet balance is PKR " + user.wallet + ".";
}

export function addWallet(phone, amount, reason) {
  const user = getOrCreateUser(phone);
  user.wallet += Number(amount);
  store.saveUsers();
  return user;
}
