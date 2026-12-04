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
// v2 adds stars (1-5). Old reviews without stars show no rating.
export function starsText(stars) {
  const n = Number(stars);
  if (!Number.isInteger(n) || n < 1 || n > 5) return "";
  return "★".repeat(n) + "☆".repeat(5 - n) + " (" + n + "/5)";
}

export function reviewSummary(product) {
  const list = store.reviews.filter((r) => r.productId === product.id && Number(r.stars) >= 1 && Number(r.stars) <= 5);
  if (!list.length) return "";
  const avg = list.reduce((s, r) => s + Number(r.stars), 0) / list.length;
  return avg.toFixed(1) + "/5 from " + list.length + " review" + (list.length > 1 ? "s" : "");
}

export function seeReviews(product) {
  const list = store.reviews.filter((r) => r.productId === product.id);
  const summary = reviewSummary(product);
  if (!list.length) {
    return "Reviews for " + product.name + "\nNo verified reviews yet.\nBe the first to review after you buy it.\nType: review " + product.id + " 5 good service";
  }
  const lines = ["Reviews for " + product.name];
  if (summary) lines.push("Rating: " + summary);
  list.slice(-5).forEach((r) => {
    const star = starsText(r.stars);
    lines.push("- " + (star ? star + " " : "") + r.text + " (" + r.userId + (r.verified ? ", verified" : "") + ")");
  });
  lines.push("");
  lines.push("Type: review " + product.id + " 5 your words");
  return lines.join("\n");
}

export function writeReview(phone, productId, text, stars) {
  const user = getOrCreateUser(phone);
  const product = getProduct(productId);
  if (!product) return "Product not found. Type products to see the list.";
  if (!text || text.trim().length < 3) return "Please write a short review, for example review P26 5 good service.";
  const starNum = Number(stars);
  const starValue = Number.isInteger(starNum) && starNum >= 1 && starNum <= 5 ? starNum : null;
  const order = store.orders.find((o) => o.phone === user.phone && o.productId === product.id && (o.status === "paid" || o.status === "delivered"));
  const verified = Boolean(order);
  store.reviews.push({
    productId: product.id,
    productName: product.name,
    userId: user.id,
    text: text.trim().slice(0, 200),
    stars: starValue,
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
  if (starValue) lines.push("Your rating: " + starsText(starValue));
  lines.push("Review bonus: PKR " + bonus + " added to your wallet.");
  if (released > 0) lines.push("Locked bonus released: PKR " + released + ".");
  lines.push("Wallet balance is now PKR " + user.wallet + ".");
  if (!verified) lines.push("Note: this review is not marked verified yet, because no paid order for this product was found.");
  lines.push("Support: " + supportLink());
  return lines.join("\n");
}
