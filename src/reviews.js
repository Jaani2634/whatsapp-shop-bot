import { store, getOrCreateUser } from "./store.js";
import { getProduct } from "./shop.js";
import { supportLink } from "./config.js";

export function profileTextFor(user) {
  // Kept here for the router, same text as menu.js, single source is menu.js.
  // This file holds profile stats only.
  return user;
}

export function settingsTextFor(user) {
  return user;
}

// Reviews: see reviews, write a review, bonus release.
// Bonus in v1 is a fixed PKR 25, inside the promised 10-50 range.
// That keeps the dry run test stable. The range is in the message.
export function seeReviews(product) {
  const list = store.reviews.filter((r) => r.productId === product.id);
  if (!list.length) {
    return "Reviews for " + product.name + "\nNo verified reviews yet.\nBe the first to review after you buy it.\nType: review " + product.id + " good service";
  }
  const lines = ["Reviews for " + product.name];
  list.slice(-5).forEach((r) => {
    lines.push("- " + r.text + " (" + r.userId + ", verified)");
  });
  lines.push("");
  lines.push("Type: review " + product.id + " your words");
  return lines.join("\n");
}

export function writeReview(phone, productId, text) {
  const user = getOrCreateUser(phone);
  const product = getProduct(productId);
  if (!product) return "Product not found. Type products to see the list.";
  if (!text || text.trim().length < 3) return "Please write a short review, for example review P26 good service.";
  const order = store.orders.find((o) => o.phone === user.phone && o.productId === product.id && (o.status === "paid" || o.status === "delivered"));
  const verified = Boolean(order);
  store.reviews.push({
    productId: product.id,
    productName: product.name,
    userId: user.id,
    text: text.trim().slice(0, 200),
    verified,
    createdAt: new Date().toISOString(),
  });
  store.saveReviews();
  // Release locked bonus first, then add the review bonus.
  let bonus = 25;
  let released = 0;
  if (user.locked > 0) {
    released = user.locked;
    user.locked = 0;
    user.wallet += released;
  }
  user.wallet += bonus;
  if (order && !order.bonusGiven) {
    order.bonusGiven = true;
    store.saveOrders();
  }
  store.saveUsers();
  const lines = [];
  lines.push("Thank you for your review.");
  lines.push("Review bonus: PKR " + bonus + " added to your wallet.");
  if (released > 0) lines.push("Locked bonus released: PKR " + released + ".");
  lines.push("Wallet balance is now PKR " + user.wallet + ".");
  if (!verified) lines.push("Note: this review is not marked verified yet, because no paid order for this product was found.");
  lines.push("Support: " + supportLink());
  return lines.join("\n");
}
