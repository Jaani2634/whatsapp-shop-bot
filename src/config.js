import dotenv from "dotenv";
dotenv.config();

export const config = {
  shopName: process.env.SHOP_NAME || "Pheonix Retail Shop",
  // Owner number. CONFIRMED 30 Nov 22:01 PKT: +923716248783.
  // Shop support number on pheonixshop.store.
  ownerPhone: (process.env.OWNER_PHONE || "923716248783").replace(/\D/g, ""),
  supportPhone: (process.env.SUPPORT_PHONE || "923716248783").replace(/\D/g, ""),
  defaultCurrency: (process.env.DEFAULT_CURRENCY || "PKR").toUpperCase(),
  usdRate: Number(process.env.USD_RATE || 280),
  port: Number(process.env.PORT || 3000),
  zurvapayMerchantId: process.env.ZURVAPAY_MERCHANT_ID || "",
  zurvapayWebhookSecret: process.env.ZURVAPAY_WEBHOOK_SECRET || "",
  zurvapayPaymentUrl: process.env.ZURVAPAY_PAYMENT_URL || "",
  easypaisaNumber: process.env.EASYPAISA_NUMBER || "",
  easypaisaName: process.env.EASYPAISA_NAME || "",
  substoreApiUrl: process.env.SUBSTORE_API_URL || "",
  substoreApiKey: process.env.SUBSTORE_API_KEY || "",
};

export function supportLink() {
  return "wa.me/" + config.supportPhone;
}

export function formatPrice(priceRs, currency) {
  const cur = (currency || "PKR").toUpperCase();
  if (cur === "USD") {
    const usd = priceRs / config.usdRate;
    return "$" + usd.toFixed(2) + " USD";
  }
  return "PKR " + Number(priceRs).toLocaleString("en-PK");
}

export function priceInCurrency(priceRs, currency) {
  if ((currency || "PKR").toUpperCase() === "USD") {
    return Number((priceRs / config.usdRate).toFixed(2));
  }
  return Number(priceRs);
}
