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

export function paymentInstructions(order, user) {
  // No em dash, no underscore in customer messages. Short lines.
  const lines = [];
  lines.push("Payment for " + order.productName);
  lines.push("Order: " + order.id);
  lines.push("Total: " + order.totalLabel);
  if (order.walletUsed > 0) lines.push("Wallet used: PKR " + order.walletUsed);
  lines.push("Please pay exact: " + order.payLabel);
  lines.push("");
  if (config.zurvapayPaymentUrl) {
    lines.push("Pay here with Zurvapay:");
    lines.push(config.zurvapayPaymentUrl + "?order=" + order.id);
    lines.push("JazzCash, Easypaisa or Raast, payment auto verifies.");
  } else if (config.easypaisaNumber) {
    lines.push("Pay with Easypaisa:");
    lines.push("Number: " + config.easypaisaNumber);
    if (config.easypaisaName) lines.push("Name: " + config.easypaisaName);
    lines.push("Send from JazzCash, Easypaisa or bank.");
    lines.push("After payment, no message is needed. Product will come by itself when payment is confirmed.");
  } else {
    lines.push("Pay with Easypaisa or Raast through Zurvapay.");
    lines.push("Payment link is not set yet. Owner will send the payment details shortly.");
    lines.push("Support: " + supportLink());
  }
  lines.push("");
  if (config.zurvapayPaymentUrl) {
    lines.push("Auto verifies in 10 seconds after payment. Pay in 20 minutes.");
  } else {
    lines.push("Pay in 20 minutes. Owner will confirm payment shortly.");
  }
  lines.push("Type cancel to cancel this order.");
  lines.push("Support: " + supportLink());
  return lines.join("\n");
}
