import "dotenv/config";
import { createServer } from "node:http";
import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import makeWASocket, { DisconnectReason, useMultiFileAuthState, fetchLatestBaileysVersion } from "@whiskeysockets/baileys";
import pino from "pino";
import qrcodeTerminal from "qrcode-terminal";
import QRCode from "qrcode";
import { config } from "./config.js";
import { handleMessage } from "./router.js";
import { verifyWebhook } from "./payment.js";
import { markPaid, expireOrders } from "./orders.js";
import { store } from "./store.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const logger = pino({ level: "silent" });

function jidToPhone(jid) {
  return String(jid || "").split("@")[0].replace(/\D/g, "");
}

function extractText(msg) {
  if (!msg || !msg.message) return "";
  const m = msg.message;
  if (m.conversation) return m.conversation;
  if (m.extendedTextMessage && m.extendedTextMessage.text) return m.extendedTextMessage.text;
  if (m.listResponseMessage) return m.listResponseMessage.singleSelectReply ? m.listResponseMessage.singleSelectReply.selectedRowId : "";
  if (m.buttonsResponseMessage) return m.buttonsResponseMessage.selectedButtonId || "";
  if (m.templateButtonReplyMessage) return m.templateButtonReplyMessage.selectedId || "";
  return "";
}

async function start() {
  console.log("Pheonix Retail Shop bot starting");
  console.log("Shop: " + config.shopName);
  console.log("Owner: " + config.ownerPhone);
  console.log("Support: wa.me/" + config.supportPhone);
  console.log("Route: Baileys QR, no Facebook Developer setup needed.");
  console.log("Scan the QR code with WhatsApp, Linked devices, Link a device.");

  const { state, saveCreds } = await useMultiFileAuthState(join(root, "auth"));
  const { version } = await fetchLatestBaileysVersion();
  const sock = makeWASocket({ version, auth: state, logger, printQRInTerminal: false });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", async (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr) {
      qrcodeTerminal.generate(qr, { small: true });
      try {
        await QRCode.toFile(join(root, "qr.png"), qr, { width: 400 });
        console.log("QR code also saved to qr.png in this folder.");
      } catch (err) {
        console.log("Could not save qr.png: " + err.message);
      }
      console.log("Scan this QR code from your phone now.");
    }
    if (connection === "close") {
      const code = lastDisconnect && lastDisconnect.error && lastDisconnect.error.output ? lastDisconnect.error.output.statusCode : 0;
      const loggedOut = code === DisconnectReason.loggedOut;
      console.log("Connection closed, code " + code + ", logged out: " + loggedOut);
      if (!loggedOut) {
        console.log("Reconnecting in 5 seconds.");
        setTimeout(() => { start().catch((e) => console.error(e)); }, 5000);
      } else {
        console.log("Logged out. Delete the auth folder and scan the QR code again.");
      }
    }
    if (connection === "open") {
      console.log("Connected to WhatsApp. Bot is live.");
    }
  });

  const sendOwnerAlert = async (text) => {
    try {
      await sock.sendMessage(config.ownerPhone + "@s.whatsapp.net", { text });
    } catch (err) {
      console.log("Owner alert failed: " + err.message);
    }
  };

  sock.ev.on("messages.upsert", async ({ messages }) => {
    for (const msg of messages) {
      if (!msg.message || msg.key.fromMe) continue;
      const phone = jidToPhone(msg.key.remoteJid);
      if (!phone || msg.key.remoteJid.endsWith("@g.us")) continue;
      const text = extractText(msg);
      if (!text) continue;
      try {
        const reply = await handleMessage(phone, text, sendOwnerAlert);
        if (reply) {
          // Try a list for the open menu, fall back to plain text.
          if (text.toLowerCase() === "open") {
            try {
              await sock.sendMessage(msg.key.remoteJid, {
                text: reply,
                footer: config.shopName,
                title: "Main Menu",
                buttonText: "Open",
                sections: [{
                  title: "Shop",
                  rows: [
                    { title: "Products", rowId: "products", description: "Browse and buy premium accounts" },
                    { title: "Wallet", rowId: "wallet", description: "Balance and top up" },
                    { title: "My Orders", rowId: "orders", description: "Purchase history and receipts" },
                    { title: "Profile", rowId: "profile", description: "Your account and stats" },
                    { title: "Settings", rowId: "settings", description: "Currency PKR or USD" },
                    { title: "Support", rowId: "support", description: "Contact admin for help" },
                  ],
                }],
              });
              continue;
            } catch {
              // Fall through to plain text below.
            }
          }
          await sock.sendMessage(msg.key.remoteJid, { text: reply });
        }
      } catch (err) {
        console.log("Message handling failed for " + phone + ": " + err.message);
        try {
          await sock.sendMessage(msg.key.remoteJid, { text: "Sorry, something went wrong. Type store to try again." });
        } catch {}
      }
    }
  });

  // Zurvapay webhook server, plain node http, no extra dependency.
  const server = createServer(async (req, res) => {
    if (req.url === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, shop: config.shopName }));
      return;
    }
    if (req.url === "/zurvapay-webhook" && req.method === "POST") {
      let body = "";
      req.on("data", (chunk) => { body += chunk; });
      req.on("end", async () => {
        let parsed = {};
        try { parsed = JSON.parse(body || "{}"); } catch {}
        const check = verifyWebhook(req.headers, parsed);
        if (!check.ok) {
          console.log("Zurvapay webhook rejected: " + check.error);
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ok: false, error: check.error }));
          return;
        }
        const result = await markPaid(check.orderId, parsed.amount);
        console.log("Zurvapay webhook, order " + check.orderId + ", result ok: " + result.ok);
        if (result.ok && result.order) {
          try {
            await sock.sendMessage(result.order.phone + "@s.whatsapp.net", { text: "Payment received for " + result.order.productName + ".\nOrder: " + result.order.id + "\nDelivery: " + result.delivery });
          } catch {}
          if (result.needsOwner) await sendOwnerAlert("Manual delivery needed\nOrder " + result.order.id + ", product " + result.order.productName + ", customer " + result.order.phone);
        }
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: result.ok }));
      });
      return;
    }
    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: false, error: "Not found" }));
  });
  server.listen(config.port, () => {
    console.log("Webhook server listening on port " + config.port + ", path /zurvapay-webhook, health at /health");
  });

  // Expire waiting orders every minute.
  setInterval(() => {
    const n = expireOrders();
    if (n) console.log("Expired " + n + " waiting orders.");
  }, 60 * 1000);

  // Keep the store file in sync on exit.
  process.on("SIGTERM", () => { store.saveAll(); process.exit(0); });
  process.on("SIGINT", () => { store.saveAll(); process.exit(0); });
}

start().catch((err) => {
  console.error("Bot failed to start: " + err.message);
  process.exit(1);
});
