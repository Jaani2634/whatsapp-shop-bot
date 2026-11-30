import { config, supportLink } from "./config.js";
import { supportText } from "./menu.js";

export function showSupport() {
  return supportText();
}

export function handoverText(user) {
  return "Your message has been sent to our team.\nAdmin: " + supportLink() + "\nReplies: within a few hours.\nType store to go back to the shop.";
}

export function ownerAlertText(kind, detail) {
  return "Shop alert: " + kind + "\n" + detail + "\nOwner number: " + config.ownerPhone;
}
