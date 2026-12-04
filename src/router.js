import { store, getOrCreateUser } from "./store.js";
import { config, supportLink } from "./config.js";
import { products, getProduct, visibleProducts, setProductPrice, setProductActive, setProductStock } from "./shop.js";
import { storeMenuText, openMenuText, browseText, productDetailText, howToUseText, searchText, apiPlaceholderText, adminMenuText, adminProductText, adminPendingText } from "./menu.js";
import { showProfile } from "./profile.js";
import { showSettings, setCurrency } from "./settings.js";
import { showSupport, handoverText, ownerAlertText } from "./support.js";
import { walletText, topUpRequest, toggleAutoUse } from "./wallet.js";
import { createOrder, cancelOrder, myOrders, orderReceipt, expireOrders, markPaid, getOrder, submitTxn, rejectPayment, deliveryMessage } from "./orders.js";
import { paymentInstructions, paymentMethodChoices, zurvapayInstructions, easypaisaInstructions } from "./payment.js";
import { seeReviews, writeReview } from "./reviews.js";
import { substoreConfigured } from "./substore.js";
import { addMuseStock, loadMuseStock } from "./stock.js";

// Router: text in, reply out. A reply is either a plain string (sent as
// a text message) or a rich object { text, list?, buttons?, image? }.
// index.js renders rich replies as WhatsApp list messages or quick-reply
// buttons, and always falls back to the plain text when the interactive
// message cannot be sent. Button taps and list picks arrive here as
// their row id or button id, so they run through the same commands as
// typed text. Nothing in the old text flow was removed, the buttons sit
// on top of it.
//
// hooks (4th argument, optional): { sendOwnerRich, sendCustomer }.
// sendOwnerRich(rich) sends a button/list message to the owner, used for
// Easypaisa Txn approvals. sendCustomer(phone, text) sends a plain text
// message to a customer, used after the owner approves or rejects a payment.

const rich = (text, extra) => ({ text, ...extra });

// Main menu list. bodyText lets the welcome message reuse the same buttons:
// a new user sees the welcome text WITH tappable buttons, not plain text.
function mainMenuList(user, bodyText) {
  const rows = [
    { title: "Products", rowId: "products", description: "Browse and buy premium accounts" },
    { title: "Wallet", rowId: "wallet", description: "Balance PKR " + user.wallet },
    { title: "My Orders", rowId: "orders", description: "Purchase history and receipts" },
    { title: "Profile", rowId: "profile", description: "Your account and stats" },
    { title: "Settings", rowId: "settings", description: "Currency " + user.currency },
    { title: "Support", rowId: "support", description: "Contact admin for help" },
  ];
  if (user.phone === config.ownerPhone) {
    rows.push({ title: "Admin Menu", rowId: "admin", description: "Orders, products, stock" });
  }
  const body = bodyText || openMenuText(user);
  return rich(body, {
    list: { title: "Main Menu", body, buttonText: "Open Menu", footer: config.shopName, sections: [{ title: "Shop", rows }] },
  });
}

// Browse list, products grouped so the list stays inside WhatsApp limits:
// max 10 sections, max 10 rows per section.
const BROWSE_GROUPS = [
  { title: "AI Tools", categories: ["AI Tools", "Claude API"] },
  { title: "Muse AI", categories: ["Muse AI"] },
  { title: "Streaming", categories: ["Streaming"] },
  { title: "Learning", categories: ["Learning"] },
  { title: "Productivity", categories: ["Productivity"] },
  { title: "VPN & Proxy", categories: ["VPN & Proxy", "VPN"] },
  { title: "CapCut & Editing", categories: ["CapCut Pro", "Editing"] },
  { title: "Software & Hosting", categories: ["Software & Hosting"] },
  { title: "Tools & Design", categories: ["Tools", "Creativity"] },
  { title: "Email & Accounts", categories: ["Email & Accounts"] },
];

export function browseList(user) {
  const sections = [];
  for (const group of BROWSE_GROUPS) {
    const items = visibleProducts().filter((p) => group.categories.includes(p.category));
    if (!items.length) continue;
    sections.push({
      title: group.title,
      rows: items.map((p) => ({
        title: p.name,
        description: (user.currency === "USD" ? "$" + (p.priceRs / config.usdRate).toFixed(2) + " USD" : "PKR " + Number(p.priceRs).toLocaleString("en-PK")),
        rowId: p.id,
      })),
    });
  }
  return rich(browseText(user), {
    list: { title: "Premium Services", body: "Prices in " + user.currency + ". Tap a product to open it.", buttonText: "Products", footer: config.shopName, sections },
  });
}

function adminProductList() {
  const sections = [];
  for (const group of BROWSE_GROUPS) {
    const items = products.filter((p) => group.categories.includes(p.category));
    if (!items.length) continue;
    sections.push({
      title: group.title,
      rows: items.map((p) => ({
        title: p.name,
        description: "PKR " + Number(p.priceRs).toLocaleString("en-PK") + " - " + (p.active === false ? "OFF" : "ON"),
        rowId: "admin_product_" + p.id,
      })),
    });
  }
  return rich("Admin: Products\nTap a product to change its price, stock or on/off.\nType admin to go back.", {
    list: { title: "Admin: Products", body: "Tap a product to change price, stock or on/off.", buttonText: "Products", footer: config.shopName, sections },
  });
}

function productDetailReply(product, user) {
  const buttons = [
    { id: "buy_" + product.id, label: "Buy Now" },
    { id: "howto_" + product.id, label: "How to use" },
    { id: "back_products", label: "Back" },
  ];
  return rich(productDetailText(product, user), { image: product.image || "", buttons });
}

function howToUseReply(product, user) {
  return rich(howToUseText(product, user), {
    buttons: [
      { id: "buy_" + product.id, label: "Buy Now" },
      { id: "back_products", label: "Back" },
    ],
  });
}

function reviewsReply(product) {
  return rich(seeReviews(product), {
    buttons: [
      { id: "write_review_" + product.id, label: "Write review" },
      { id: "back_product_" + product.id, label: "Back" },
    ],
  });
}

function starsList(product) {
  const rows = [5, 4, 3, 2, 1].map((n) => ({
    title: n + " star" + (n > 1 ? "s" : ""),
    description: n === 5 ? "Excellent" : n === 4 ? "Good" : n === 3 ? "Okay" : n === 2 ? "Poor" : "Bad",
    rowId: "stars_" + n,
  }));
  return rich("Rate " + product.name + "\nTap the stars below, then write a few words.\nYour review bonus is PKR 10-50.", {
    list: { title: "Rate this product", body: "How was " + product.name + "? Tap the stars.", buttonText: "Rate", footer: config.shopName, sections: [{ title: "Stars", rows }] },
  });
}

function adminDetailReply(product) {
  return rich(adminProductText(product), {
    buttons: [
      { id: "admin_price_" + product.id, label: "Change price" },
      { id: "admin_toggle_" + product.id, label: "Toggle on/off" },
      { id: "admin_setstock_" + product.id, label: "Set stock" },
    ],
  });
}

function paymentChoiceReply(order, user) {
  const choices = paymentMethodChoices(order);
  if (!choices.length) return paymentInstructions(order, user);
  if (choices.length === 1 && choices[0].id.startsWith("pay_zurva")) {
    return rich(zurvapayInstructions(order), {
      buttons: [
        { id: choices[0].id, label: "Pay with Zurvapay", url: choices[0].url },
        { id: "pay_cancel_" + order.id, label: "Cancel" },
      ],
    });
  }
  if (choices.length === 1 && choices[0].id.startsWith("pay_easy")) {
    user.state = { step: "awaiting-txn-id", orderId: order.id };
    store.saveUsers();
    return rich(easypaisaInstructions(order), {
      buttons: [{ id: "pay_cancel_" + order.id, label: "Cancel" }],
    });
  }
  user.state = { step: "awaiting-payment-method", orderId: order.id };
  store.saveUsers();
  const buttons = choices.map((c) => (c.url ? { id: c.id, label: "Pay: " + c.label, url: c.url } : { id: c.id, label: "Pay: " + c.label }));
  buttons.push({ id: "pay_cancel_" + order.id, label: "Cancel" });
  return rich(paymentInstructions(order, user), { buttons: buttons.slice(0, 3) });
}

export async function handleMessage(phone, rawText, sendOwnerAlert, hooks = {}) {
  expireOrders();
  const user = getOrCreateUser(phone);
  const text = String(rawText || "").trim();
  const lower = text.toLowerCase();
  const isOwner = phone === config.ownerPhone;
  const alert = async (kind, detail) => {
    if (sendOwnerAlert) await sendOwnerAlert(ownerAlertText(kind, detail));
  };
  const notifyCustomer = async (toPhone, msg) => {
    if (hooks.sendCustomer) await hooks.sendCustomer(toPhone, msg);
  };
  const notifyOwnerRich = async (richMsg) => {
    if (hooks.sendOwnerRich) return hooks.sendOwnerRich(richMsg);
    if (sendOwnerAlert) await sendOwnerAlert(typeof richMsg === "string" ? richMsg : richMsg.text);
    return false;
  };

  // Button and list ids. They run through the same flows as typed text.
  const buyBtn = lower.match(/^buy_(p\d+)$/);
  if (buyBtn) {
    const product = getProduct(buyBtn[1]);
    if (!product) return "Product not found. Type products to see the list.";
    user.state = { productId: product.id };
    store.saveUsers();
    return startBuy(phone, product, user, alert);
  }
  const howtoBtn = lower.match(/^howto_(p\d+)$/);
  if (howtoBtn) {
    const product = getProduct(howtoBtn[1]);
    if (!product) return "Product not found. Type products to see the list.";
    user.state = { productId: product.id };
    store.saveUsers();
    return howToUseReply(product, user);
  }
  const reviewsBtn = lower.match(/^reviews_(p\d+)$/);
  if (reviewsBtn) {
    const product = getProduct(reviewsBtn[1]);
    if (!product) return "Product not found. Type products to see the list.";
    user.state = { productId: product.id };
    store.saveUsers();
    return reviewsReply(product);
  }
  const writeReviewBtn = lower.match(/^write_review_(p\d+)$/);
  if (writeReviewBtn) {
    const product = getProduct(writeReviewBtn[1]);
    if (!product) return "Product not found. Type products to see the list.";
    user.state = { productId: product.id };
    store.saveUsers();
    return starsList(product);
  }
  const backProductBtn = lower.match(/^back_product_(p\d+)$/);
  if (backProductBtn) {
    const product = getProduct(backProductBtn[1]);
    if (!product) return browseList(user);
    user.state = { productId: product.id };
    store.saveUsers();
    return productDetailReply(product, user);
  }
  if (lower === "back_products") return browseList(user);
  const starsBtn = lower.match(/^stars_([1-5])$/);
  if (starsBtn) {
    const current = user.state && user.state.productId ? getProduct(user.state.productId) : null;
    if (!current) return "Open a product first, then tap Write review.";
    user.state = { step: "awaiting-review-text", productId: current.id, stars: Number(starsBtn[1]) };
    store.saveUsers();
    return "You rated " + current.name + " " + starsBtn[1] + " out of 5.\nNow write your review in a few words.";
  }
  const payZurvaBtn = lower.match(/^pay_zurva_(ord-\d+)$/);
  if (payZurvaBtn) {
    const order = getOrder(payZurvaBtn[1]);
    if (!order || order.phone !== user.phone) return "Order not found.";
    user.state = null;
    store.saveUsers();
    return zurvapayInstructions(order);
  }
  const payEasyBtn = lower.match(/^pay_easy_(ord-\d+)$/);
  if (payEasyBtn) {
    const order = getOrder(payEasyBtn[1]);
    if (!order || order.phone !== user.phone) return "Order not found.";
    user.state = { step: "awaiting-txn-id", orderId: order.id };
    store.saveUsers();
    return rich(easypaisaInstructions(order), { buttons: [{ id: "pay_cancel_" + order.id, label: "Cancel" }] });
  }
  const payCancelBtn = lower.match(/^pay_cancel_(ord-\d+)$/);
  if (payCancelBtn) {
    const order = getOrder(payCancelBtn[1]);
    if (!order || order.phone !== user.phone) return "Order not found.";
    user.state = null;
    store.saveUsers();
    if (order.status === "waiting-payment") cancelOrder(order.id, user.phone);
    return "Order " + order.id + " cancelled.\nType store to browse again.";
  }
  const payTxnBtn = lower.match(/^pay_txnsend_(ord-\d+)$/);
  if (payTxnBtn) {
    const order = getOrder(payTxnBtn[1]);
    if (!order || order.phone !== user.phone) return "Order not found.";
    user.state = { step: "awaiting-txn-id", orderId: order.id };
    store.saveUsers();
    return "Send your Easypaisa Txn ID now, for order " + order.id + ".\nExample: txn 123456789";
  }

  // Owner button ids. Checked on every step, never from another number.
  const approveBtn = lower.match(/^approve_(ord-\d+)$/);
  if (approveBtn) {
    if (!isOwner) return "Sorry, this action is for the shop admin only.";
    return approveOrder(approveBtn[1], alert, notifyCustomer);
  }
  const rejectBtn = lower.match(/^reject_(ord-\d+)$/);
  if (rejectBtn) {
    if (!isOwner) return "Sorry, this action is for the shop admin only.";
    return rejectOrder(rejectBtn[1], notifyCustomer);
  }
  const adminProductBtn = lower.match(/^admin_product_(p\d+)$/);
  if (adminProductBtn) {
    if (!isOwner) return "Sorry, this menu is for the shop admin only.";
    const product = getProduct(adminProductBtn[1]);
    if (!product) return "Product not found.";
    user.state = { productId: product.id };
    store.saveUsers();
    return adminDetailReply(product);
  }
  const adminPriceBtn = lower.match(/^admin_price_(p\d+)$/);
  if (adminPriceBtn) {
    if (!isOwner) return "Sorry, this menu is for the shop admin only.";
    const product = getProduct(adminPriceBtn[1]);
    if (!product) return "Product not found.";
    user.state = { step: "awaiting-admin-price", productId: product.id };
    store.saveUsers();
    return "New price for " + product.name + " (now PKR " + product.priceRs + ")?\nSend the new price in PKR, for example 500.\nType admin to go back.";
  }
  const adminToggleBtn = lower.match(/^admin_toggle_(p\d+)$/);
  if (adminToggleBtn) {
    if (!isOwner) return "Sorry, this menu is for the shop admin only.";
    const product = getProduct(adminToggleBtn[1]);
    if (!product) return "Product not found.";
    const result = setProductActive(product.id, product.active === false);
    if (!result.ok) return result.error;
    return adminDetailReply(result.product);
  }
  const adminSetstockBtn = lower.match(/^admin_setstock_(p\d+)$/);
  if (adminSetstockBtn) {
    if (!isOwner) return "Sorry, this menu is for the shop admin only.";
    const product = getProduct(adminSetstockBtn[1]);
    if (!product) return "Product not found.";
    user.state = { step: "awaiting-admin-stock", productId: product.id };
    store.saveUsers();
    return "Stock count for " + product.name + "?\nSend a whole number. 0 means out of stock.\nFor Muse tokens, use addstock to add a token instead.\nType admin to go back.";
  }
  if (lower === "admin_pending" || lower === "admin_products" || lower === "admin_stock" || lower === "admin_status" || lower === "admin_back") {
    if (!isOwner) return "Sorry, this menu is for the shop admin only.";
    if (lower === "admin_pending") return adminPendingReply();
    if (lower === "admin_products") return adminProductList();
    if (lower === "admin_stock") return adminStockText();
    if (lower === "admin_status") return ownerStatusText();
    return adminMenuReply();
  }

  // Owner commands, only from the owner number.
  if (isOwner) {
    if (lower === "admin") return adminMenuReply();
    if (lower === "admin pending") return adminPendingReply();
    if (lower === "admin products") return adminProductList();
    if (lower === "admin stock") return adminStockText();
    if (lower.startsWith("approve ")) {
      return approveOrder(text.slice(8).trim().toUpperCase(), alert, notifyCustomer);
    }
    if (lower.startsWith("reject ")) {
      return rejectOrder(text.slice(7).trim().toUpperCase(), notifyCustomer);
    }
    if (lower.startsWith("paid ")) {
      const orderId = text.slice(5).trim().toUpperCase();
      const result = await markPaid(orderId);
      if (!result.ok) return result.error;
      await notifyCustomer(result.order.phone, "Payment confirmed for " + result.order.productName + ".\nOrder: " + result.order.id + "\n" + deliveryMessage(result.order));
      if (result.needsOwner) await alert("Manual delivery needed", "Order " + orderId + " is paid. Product: " + result.order.productName + ". Customer: " + result.order.phone);
      return "Order " + orderId + " marked paid.\nStatus: " + result.order.status + "\nDelivery: " + result.delivery;
    }
    if (lower.startsWith("price ")) {
      const parts = text.slice(6).trim().split(/\s+/);
      const result = setProductPrice(parts[0], parts[1]);
      if (!result.ok) return result.error + "\nUse: price P26 500";
      return "Price updated: " + result.product.name + " is now PKR " + result.product.priceRs + ".";
    }
    if (lower.startsWith("toggle ")) {
      const product = getProduct(text.slice(7).trim());
      if (!product) return "Product not found. Use: toggle P26";
      const result = setProductActive(product.id, product.active === false);
      return result.product.name + " is now " + (result.product.active === false ? "OFF, hidden from customers." : "ON, visible to customers.");
    }
    if (lower.startsWith("stock ")) {
      const parts = text.slice(6).trim().split(/\s+/);
      const result = setProductStock(parts[0], parts[1]);
      if (!result.ok) return result.error + "\nUse: stock P26 5";
      return "Stock updated: " + result.product.name + " now has " + result.product.stock + " in stock.";
    }
    if (lower.startsWith("addstock ")) {
      const rest = text.slice(9).trim();
      const firstSpace = rest.indexOf(" ");
      if (firstSpace < 0) return "Use: addstock P26 your-token-or-code-here";
      const product = getProduct(rest.slice(0, firstSpace));
      if (!product) return "Product not found. Use: addstock P26 your-token-or-code-here";
      const value = rest.slice(firstSpace + 1).trim();
      const count = addMuseStock(product.name, value);
      return "Stock added for " + product.name + ".\nUnused stock for this product: " + count + ".";
    }
    if (lower === "status") return ownerStatusText();
    if (lower === "help") {
      return "Owner commands:\nadmin - admin menu\nadmin pending - orders waiting\napprove ORD-1001 - approve a payment\nreject ORD-1001 - reject a payment\npaid ORD-1001 - mark paid\nprice P26 500 - change price\ntoggle P26 - product on or off\nstock P26 5 - set stock count\naddstock P26 code - add a Muse token\nstatus - shop numbers\nhelp - this list\nType store for the customer menu.";
    }
  } else if (lower === "admin" || lower.startsWith("admin ") || lower.startsWith("approve ") || lower.startsWith("reject ") || lower.startsWith("price ") || lower.startsWith("toggle ") || lower.startsWith("stock ") || lower.startsWith("addstock ")) {
    return "Sorry, this menu is for the shop admin only.";
  }

  // Main menu words always work, even in the middle of another flow
  // (payment, review, search, warranty). A customer who types store
  // while waiting for a Txn ID wants the menu, not a Txn ID error.
  // Numbers stay as inputs: a Txn ID or a quantity is a number.
  const MAIN_WORDS = ["hi", "hello", "salam", "store", "menu", "start", "products", "browse", "wallet", "orders", "my orders", "profile", "settings", "support", "api", "human"];
  if (user.state && MAIN_WORDS.includes(lower)) {
    user.state = null;
    store.saveUsers();
  }

  // Pending states first: quantity, review, search, warranty, payment, admin.
  if (user.state && user.state.step === "awaiting-admin-price" && /^\d+$/.test(lower)) {
    const product = getProduct(user.state.productId);
    user.state = null;
    store.saveUsers();
    if (!product) return "Product not found.";
    const result = setProductPrice(product.id, Number(lower));
    if (!result.ok) return result.error;
    return "Price updated: " + result.product.name + " is now PKR " + result.product.priceRs + ".";
  }
  if (user.state && user.state.step === "awaiting-admin-stock" && /^\d+$/.test(lower)) {
    const product = getProduct(user.state.productId);
    user.state = null;
    store.saveUsers();
    if (!product) return "Product not found.";
    const result = setProductStock(product.id, Number(lower));
    if (!result.ok) return result.error;
    return "Stock updated: " + result.product.name + " now has " + result.product.stock + " in stock.";
  }
  if (user.state && user.state.step === "awaiting-payment-method") {
    const order = getOrder(user.state.orderId);
    if (!order) {
      user.state = null;
      store.saveUsers();
      return "Order not found. Type store to browse again.";
    }
    // The order may already be paid (Zurvapay webhook) while the
    // customer was still on the choice screen. Clear the state and
    // let the message run as a normal command.
    if (order.status !== "waiting-payment") {
      user.state = null;
      store.saveUsers();
    } else if (lower === "zurva" || lower === "zurvapay") {
      user.state = null;
      store.saveUsers();
      return rich(zurvapayInstructions(order), { buttons: [{ id: "pay_zurva_" + order.id, label: "Pay with Zurvapay", url: (paymentMethodChoices(order).find((c) => c.id.startsWith("pay_zurva")) || {}).url || "" }, { id: "pay_cancel_" + order.id, label: "Cancel" }] });
    } else if (lower === "easy" || lower === "easypaisa") {
      user.state = { step: "awaiting-txn-id", orderId: order.id };
      store.saveUsers();
      return rich(easypaisaInstructions(order), { buttons: [{ id: "pay_cancel_" + order.id, label: "Cancel" }] });
    } else if (lower === "cancel") {
      user.state = null;
      store.saveUsers();
      if (order.status === "waiting-payment") cancelOrder(order.id, user.phone);
      return "Order " + order.id + " cancelled.\nType store to browse again.";
    } else {
      return "Choose a payment method: type zurva for Zurvapay, or easy for Easypaisa.\nType cancel to cancel this order.";
    }
  }
  if (user.state && user.state.step === "awaiting-txn-id") {
    const order = getOrder(user.state.orderId);
    if (!order) {
      user.state = null;
      store.saveUsers();
      return "Order not found. Type store to browse again.";
    }
    if (order.status !== "waiting-payment") {
      // Paid, cancelled or expired while the customer was typing.
      user.state = null;
      store.saveUsers();
    } else if (lower === "cancel") {
      user.state = null;
      store.saveUsers();
      if (order.status === "waiting-payment") cancelOrder(order.id, user.phone);
      return "Order " + order.id + " cancelled.\nType store to browse again.";
    } else {
      const txnId = text.replace(/^txn\s+/i, "").trim();
      if (!txnId || txnId.length < 4) return "That Txn ID looks too short. Send the full Txn ID, for example txn 123456789.";
      user.state = null;
      store.saveUsers();
      const result = submitTxn(order.id, txnId, "easypaisa");
      if (!result.ok) return result.error;
      const ownerText = "Easypaisa payment check\nOrder " + order.id + "\nProduct: " + order.productName + "\nAmount: " + order.payLabel + "\nTxn ID: " + txnId + "\nCustomer: " + order.phone + "\nTap Approve to mark paid, or Reject if the payment is not found.";
      await notifyOwnerRich(rich(ownerText, {
        buttons: [
          { id: "approve_" + order.id, label: "Approve" },
          { id: "reject_" + order.id, label: "Reject" },
        ],
      }));
      await alert("Easypaisa Txn submitted", "Order " + order.id + ", Txn " + txnId + ", customer " + order.phone);
      return "Txn ID received: " + txnId + ".\nAdmin is checking your payment for order " + order.id + ".\nYour product will come in this chat once it is approved.\nType store to go back.";
    }
  }
  if (user.state && user.state.step === "awaiting-review-text" && text) {
    const productId = user.state.productId;
    const stars = user.state.stars;
    user.state = null;
    store.saveUsers();
    return writeReview(phone, productId, text, stars);
  }
  if (user.state && user.state.step === "awaiting-quantity" && /^\d+$/.test(lower)) {
    const product = getProduct(user.state.productId);
    user.state = null;
    store.saveUsers();
    if (!product) return "Product not found. Type products to see the list.";
    return startBuy(phone, product, user, alert, Number(lower));
  }
  if (user.state && user.state.step === "awaiting-review" && text) {
    const productId = user.state.productId;
    user.state = null;
    store.saveUsers();
    return writeReview(phone, productId, text);
  }
  if (user.state && user.state.step === "awaiting-search" && text) {
    user.state = null;
    store.saveUsers();
    return searchText(text, user);
  }
  if (user.state && user.state.step === "awaiting-warranty" && text) {
    const orderId = user.state.orderId;
    user.state = null;
    store.saveUsers();
    await alert("Warranty claim", "Order " + orderId + ", customer " + phone + ", message: " + text);
    return "Warranty claim received for order " + orderId + ".\nPlease send a screenshot of the first login error.\nOwner will reply within a few hours.\nSupport: " + supportLink();
  }

  // Cancel, works in any state.
  if (lower === "cancel") {
    user.state = null;
    store.saveUsers();
    const open = myOrders(phone).find((o) => o.status === "waiting-payment");
    if (open) {
      cancelOrder(open.id, phone);
      return "Order cancelled.\nType store to browse again.";
    }
    return "No waiting order to cancel.\nType store to browse again.";
  }

  // Main commands.
  if (["hi", "hello", "salam", "store", "menu", "start"].includes(lower)) return mainMenuList(user, storeMenuText(user) + "\n\nTap Open Menu below, or type a command.");
  if (lower === "open" || lower === "1") return mainMenuList(user);
  if (lower === "products" || lower === "2") return browseList(user);
  if (lower === "browse") return browseList(user);
  if (lower === "wallet" || lower === "3") return walletText(user);
  if (lower === "orders" || lower === "my orders" || lower === "4") {
    const list = myOrders(phone);
    if (!list.length) return "My Orders\nNo orders yet.\nType store to browse.";
    const lines = ["My Orders - " + list.length];
    list.slice(0, 10).forEach((o) => {
      lines.push(o.id + " - " + o.productName + " - " + o.totalLabel + " - " + o.status + " - " + String(o.createdAt).slice(0, 10));
    });
    lines.push("");
    lines.push("Type: order, then your order id, to see a receipt.");
    lines.push("Type: resend, then your order id, to get delivery again.");
    lines.push("Type: warranty, then your order id, to claim warranty.");
    return lines.join("\n");
  }
  if (lower === "profile" || lower === "5") return showProfile(user);
  if (lower === "settings" || lower === "6") return showSettings(user);
  if (lower === "support" || lower === "7") return showSupport();
  if (lower === "api") return apiPlaceholderText();
  if (lower === "human" || lower.includes("insan") || lower.includes("numainda") || lower.includes("agent") || lower.includes("call karo")) return handoverText(user);

  if (lower.startsWith("use ")) {
    return setCurrency(user, text.slice(4).trim());
  }
  if (lower.startsWith("search ")) {
    return searchText(text.slice(7).trim(), user);
  }
  if (lower === "search") {
    user.state = { step: "awaiting-search" };
    store.saveUsers();
    return "What product are you looking for? Type the name, for example Muse.";
  }
  if (lower.startsWith("topup")) {
    const amount = text.slice(5).trim();
    return topUpRequest(user, amount);
  }
  if (lower === "autouse on" || lower === "autouse off" || lower.startsWith("autouse")) {
    return toggleAutoUse(user);
  }
  if (lower.startsWith("order ")) {
    const order = getOrder(text.slice(6).trim());
    if (!order || order.phone !== user.phone) return "Order not found.";
    return orderReceipt(order);
  }
  if (lower.startsWith("resend ")) {
    const order = getOrder(text.slice(7).trim());
    if (!order || order.phone !== user.phone) return "Order not found.";
    if (!order.delivery) return "No delivery yet for this order. Payment is still waiting or owner will deliver it.";
    return "Delivery again for " + order.id + ":\n" + deliveryMessage(order);
  }
  if (lower.startsWith("warranty ")) {
    const orderId = text.slice(9).trim().toUpperCase();
    const order = getOrder(orderId);
    if (!order || order.phone !== user.phone) return "Order not found.";
    user.state = { step: "awaiting-warranty", orderId };
    store.saveUsers();
    return "Warranty claim for " + orderId + ".\nPlease write what happened on first login, and send a screenshot next.";
  }
  if (lower.startsWith("review ")) {
    const rest = text.slice(7).trim();
    const parts = rest.split(/\s+/);
    const product = getProduct(parts[0]);
    if (!product) return "Product not found. Type: review P26 5 good service";
    let stars = null;
    let words = parts.slice(1);
    if (words.length && /^[1-5]$/.test(words[0])) {
      stars = Number(words[0]);
      words = words.slice(1);
    }
    return writeReview(phone, product.id, words.join(" "), stars);
  }
  if (lower === "reviews") {
    const current = user.state && user.state.productId ? getProduct(user.state.productId) : null;
    if (!current) return "Open a product first, then type reviews.";
    return reviewsReply(current);
  }
  if (lower === "howto") {
    const current = user.state && user.state.productId ? getProduct(user.state.productId) : null;
    if (!current) return "Open a product first, then type howto. Type browse to see products.";
    return howToUseReply(current, user);
  }
  if (lower.startsWith("howto ")) {
    const product = getProduct(text.slice(6).trim());
    if (!product) return "Product not found. Type: howto P26";
    user.state = { productId: product.id };
    store.saveUsers();
    return howToUseReply(product, user);
  }
  if (lower === "notify") {
    const current = user.state && user.state.productId ? getProduct(user.state.productId) : null;
    if (!current) return "Open a product first, then type notify.";
    store.alerts.push({ phone: user.phone, productId: current.id, productName: current.name, createdAt: new Date().toISOString() });
    store.saveAlerts();
    return "Stock alert set for " + current.name + ".\nWe will message you when it is back in stock.";
  }
  if (lower === "buy") {
    const current = user.state && user.state.productId ? getProduct(user.state.productId) : null;
    if (!current) return "Open a product first, then type buy. Type browse to see products.";
    return startBuy(phone, current, user, alert, 1);
  }
  if (lower.startsWith("buy ")) {
    const qty = Number(text.slice(4).trim());
    const current = user.state && user.state.productId ? getProduct(user.state.productId) : null;
    if (!current) return "Open a product first, then type buy 2.";
    if (!Number.isInteger(qty) || qty < 1) {
      user.state = { step: "awaiting-quantity", productId: current.id };
      store.saveUsers();
      return "How many do you want? Type a number, for example 2.";
    }
    return startBuy(phone, current, user, alert, qty);
  }
  if (lower === "buy more" || lower === "buy more than 1") {
    const current = user.state && user.state.productId ? getProduct(user.state.productId) : null;
    if (!current) return "Open a product first, then type buy 2.";
    user.state = { step: "awaiting-quantity", productId: current.id };
    store.saveUsers();
    return "How many do you want? Type a number, for example 2.";
  }

  // A number alone means a product in the browse list.
  if (/^\d+$/.test(lower)) {
    const n = Number(lower);
    if (n >= 1 && n <= products.length) {
      const product = products[n - 1];
      if (!product.active) return "This product is not available right now. Type products to see other products.";
      user.state = { productId: product.id };
      store.saveUsers();
      return productDetailReply(product, user);
    }
    return "Please type a number from 1 to " + products.length + ", or type store for the menu.";
  }

  // A product id alone, like P26.
  if (/^p\d+$/i.test(lower)) {
    const product = getProduct(lower);
    if (product) {
      if (!product.active) return "This product is not available right now. Type products to see other products.";
      user.state = { productId: product.id };
      store.saveUsers();
      return productDetailReply(product, user);
    }
  }

  // Unknown text: help, short, Roman Urdu so every customer understands.
  return "Samajh nahi aaya.\nMenu ke liye 'store' likhein, products ke liye 'products', wallet ke liye 'wallet', orders ke liye 'orders'.\nMadad ke liye 'support' likhein.\nSupport: " + supportLink();
}

async function startBuy(phone, product, user, alert, qty) {
  const result = createOrder(phone, product.id, qty || 1);
  if (!result.ok) return result.error;
  await alert("New order", "Order " + result.order.id + ", " + product.name + " x " + (qty || 1) + ", total " + result.order.totalLabel + ", customer " + phone);
  return paymentChoiceReply(result.order, user);
}

function adminMenuReply() {
  return rich(adminMenuText(), {
    list: {
      title: "Admin Menu",
      body: "Shop admin. Choose an option below.",
      buttonText: "Admin",
      footer: config.shopName,
      sections: [{
        title: "Admin",
        rows: [
          { title: "Pending Orders", rowId: "admin_pending", description: "Approve or reject payments" },
          { title: "Products", rowId: "admin_products", description: "Price, stock, on or off" },
          { title: "Stock", rowId: "admin_stock", description: "Muse token stock" },
          { title: "Status", rowId: "admin_status", description: "Shop numbers" },
        ],
      }],
    },
  });
}

function adminPendingReply() {
  const pending = store.orders.filter((o) => o.status === "waiting-payment");
  return adminPendingText(pending);
}

function adminStockText() {
  const items = loadMuseStock().filter((x) => !x.used);
  const lines = [];
  lines.push("Muse Stock: " + items.length + " unused");
  const byProduct = {};
  for (const item of items) byProduct[item.product] = (byProduct[item.product] || 0) + 1;
  for (const [name, count] of Object.entries(byProduct)) lines.push(name + ": " + count);
  if (!items.length) lines.push("No Muse stock saved yet.");
  lines.push("");
  lines.push("Add stock: type addstock P26 your-token-or-code-here");
  lines.push("Type admin to go back.");
  return lines.join("\n");
}

function ownerStatusText() {
  const waiting = store.orders.filter((o) => o.status === "waiting-payment").length;
  const txn = store.orders.filter((o) => o.txnStatus === "submitted" && o.status === "waiting-payment").length;
  const paid = store.orders.filter((o) => o.status === "paid").length;
  return "Shop status\nWaiting payment: " + waiting + "\nTxn submitted: " + txn + "\nPaid, waiting delivery: " + paid + "\nTotal orders: " + store.orders.length + "\nSubstore configured: " + (substoreConfigured() ? "yes" : "no");
}

async function approveOrder(orderId, alert, notifyCustomer) {
  const result = await markPaid(orderId);
  if (!result.ok) return result.error;
  await notifyCustomer(result.order.phone, "Payment confirmed for " + result.order.productName + ".\nOrder: " + result.order.id + "\n" + deliveryMessage(result.order));
  if (result.needsOwner) await alert("Manual delivery needed", "Order " + orderId + " is paid. Product: " + result.order.productName + ". Customer: " + result.order.phone);
  return "Order " + orderId + " approved and marked paid.\nStatus: " + result.order.status + "\nDelivery: " + result.delivery + "\nCustomer has been messaged with the delivery.";
}

async function rejectOrder(orderId, notifyCustomer) {
  const result = rejectPayment(orderId);
  if (!result.ok) return result.error;
  await notifyCustomer(result.order.phone, "Payment for order " + orderId + " (" + result.order.productName + ") could not be verified.\nPlease check your Txn ID and send it again, or contact support: " + supportLink() + ".\nYour wallet amount for this order was refunded.");
  return "Order " + orderId + " rejected.\nCustomer was told to check the Txn ID. Wallet refunded.";
}
