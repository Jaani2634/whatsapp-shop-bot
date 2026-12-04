import { config, supportLink } from "./config.js";

// Zurvapay webhook stub. No real keys in this file.
// Junaid chose Zurvapay plus Easypaisa. Until he gives the Zurvapay
// merchant details and webhook secret, this server only records the
// webhook call and replies ok, it does not mark any order as paid.
// When the secret is set, the handler checks the secret header and
// the order id in the body, then marks the order paid in orders.js.

export function verifyWebhook(headers, body) {
  if (!config.zurvapayWebhookSecret) {
    return { ok: false, error: "Zurvapay webhook secret not configured yet." };
  }
  const given = headers["x-zurvapay-signature"] || headers["x-webhook-secret"] || "";
  if (given !== config.zurvapayWebhookSecret) {
    return { ok: false, error: "Webhook signature did not match." };
  }
  if (!body || !body.orderId) {
    return { ok: false, error: "Webhook body has no orderId." };
  }
  return { ok: true, orderId: body.orderId };
}

export function zurvapayAvailable() {
  return Boolean(config.zurvapayPaymentUrl);
}

export function easypaisaAvailable() {
  return Boolean(config.easypaisaNumber);
}

// Payment methods the customer can choose, for buttons. Each entry is
// { id, label, url? }. A url makes it a tap-to-open link button.
export function paymentMethodChoices(order) {
  const choices = [];
  if (zurvapayAvailable()) {
    choices.push({ id: "pay_zurva_" + order.id, label: "Zurvapay", url: config.zurvapayPaymentUrl + "?order=" + order.id });
  }
  if (easypaisaAvailable()) {
    choices.push({ id: "pay_easy_" + order.id, label: "Easypaisa", url: "" });
  }
  return choices;
}

function orderHead(order) {
  const lines = [];
  lines.push("Payment for " + order.productName);
  lines.push("Order: " + order.id);
  lines.push("Total: " + order.totalLabel);
  if (order.walletUsed > 0) lines.push("Wallet used: PKR " + order.walletUsed);
  lines.push("Please pay exact: " + order.payLabel);
  lines.push("");
  return lines;
}

export function zurvapayInstructions(order) {
  const lines = orderHead(order);
  lines.push("Pay here with Zurvapay:");
  lines.push(config.zurvapayPaymentUrl + "?order=" + order.id);
  lines.push("JazzCash, Easypaisa or Raast, payment auto verifies.");
  lines.push("");
  lines.push("Auto verifies in 10 seconds after payment. Pay in 20 minutes.");
  lines.push("Type cancel to cancel this order.");
  lines.push("Support: " + supportLink());
  return lines.join("\n");
}

export function easypaisaInstructions(order) {
  const lines = orderHead(order);
  lines.push("Pay with Easypaisa:");
  lines.push("Number: " + config.easypaisaNumber);
  if (config.easypaisaName) lines.push("Name: " + config.easypaisaName);
  lines.push("Send from Easypaisa, JazzCash or bank.");
  lines.push("");
  lines.push("After payment, send your Txn ID here.");
  lines.push("Example: txn 123456789");
  lines.push("Admin will check it and your product will come in this chat.");
  lines.push("");
  lines.push("Pay in 20 minutes. Type cancel to cancel this order.");
  lines.push("Support: " + supportLink());
  return lines.join("\n");
}

// method: "zurva", "easy", or empty for the choice screen.
// The choice screen is used when the customer taps Buy and both methods
// exist. When only one method exists, the router skips the choice and
// shows that method straight away.
export function paymentInstructions(order, user, method) {
  if (method === "zurva" && zurvapayAvailable()) return zurvapayInstructions(order);
  if (method === "easy" && easypaisaAvailable()) return easypaisaInstructions(order);
  if (!zurvapayAvailable() && easypaisaAvailable()) return easypaisaInstructions(order);
  if (zurvapayAvailable() && !easypaisaAvailable()) return zurvapayInstructions(order);
  if (!zurvapayAvailable() && !easypaisaAvailable()) {
    const lines = orderHead(order);
    lines.push("Pay with Easypaisa or Raast through Zurvapay.");
    lines.push("Payment link is not set yet. Owner will send the payment details shortly.");
    lines.push("Support: " + supportLink());
    lines.push("");
    lines.push("Pay in 20 minutes. Owner will confirm payment shortly.");
    lines.push("Type cancel to cancel this order.");
    return lines.join("\n");
  }
  const lines = orderHead(order);
  lines.push("Choose a payment method below.");
  lines.push("Zurvapay: pay by link, auto verifies in 10 seconds.");
  lines.push("Easypaisa: send to the Easypaisa number, then send your Txn ID.");
  lines.push("");
  lines.push("Or type: zurva  (or easy)");
  lines.push("Type cancel to cancel this order.");
  lines.push("Support: " + supportLink());
  return lines.join("\n");
}
