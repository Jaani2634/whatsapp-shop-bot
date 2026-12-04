import "dotenv/config";
import { createServer } from "node:http";
import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import makeWASocket, { DisconnectReason, useMultiFileAuthState, fetchLatestBaileysVersion } from "@whiskeysockets/baileys";
import pino from "pino";
import qrcodeTerminal from "qrcode-terminal";
import QRCode from "qrcode";
import { config, supportLink } from "./config.js";
import { savePairingCode, pairingCodeMessage } from "./pairing.js";
import { handleMessage } from "./router.js";
import { verifyWebhook } from "./payment.js";
import { markPaid, expireOrders, deliveryMessage } from "./orders.js";
import { store } from "./store.js";
import { sendList, sendButtons, sendProductCard, extractInteractiveId } from "./interactive.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const logger = pino({ level: "silent" });

// The live Baileys socket, replaced on every (re)connect. The webhook server
// and the owner alert use this, so they keep working after a reconnect.
let liveSock = null;
let webhookStarted = false;

const sendOwnerAlert = async (text) => {
  if (!liveSock) return;
  try {
    await liveSock.sendMessage(config.ownerPhone + "@s.whatsapp.net", { text });
  } catch (err) {
    console.log("Owner alert failed: " + err.message);
  }
};

function jidToPhone(jid) {
  return String(jid || "").split("@")[0].replace(/\D/g, "");
}

// Unwrap disappearing-message and view-once layers to reach the real message.
function unwrapMessage(m) {
  if (!m) return m;
  if (m.ephemeralMessage && m.ephemeralMessage.message) m = m.ephemeralMessage.message;
  if (m.viewOnceMessage && m.viewOnceMessage.message) m = m.viewOnceMessage.message;
  if (m.viewOnceMessageV2 && m.viewOnceMessageV2.message) m = m.viewOnceMessageV2.message;
  return m;
}

function extractText(msg) {
  if (!msg || !msg.message) return "";
  // Disappearing-message chats wrap the real message in ephemeralMessage,
  // and view-once messages in viewOnceMessage / viewOnceMessageV2. Without
  // unwrapping, every message in such a chat reads as empty and is ignored.
  let m = unwrapMessage(msg.message);
  if (m.imageMessage && m.imageMessage.caption) return m.imageMessage.caption;
  if (m.videoMessage && m.videoMessage.caption) return m.videoMessage.caption;
  if (m.documentMessage && m.documentMessage.caption) return m.documentMessage.caption;
  if (m.conversation) return m.conversation;
  if (m.extendedTextMessage && m.extendedTextMessage.text) return m.extendedTextMessage.text;
  if (m.listResponseMessage) return m.listResponseMessage.singleSelectReply ? m.listResponseMessage.singleSelectReply.selectedRowId : "";
  if (m.buttonsResponseMessage) return m.buttonsResponseMessage.selectedButtonId || "";
  if (m.templateButtonReplyMessage) return m.templateButtonReplyMessage.selectedId || "";
  if (m.interactiveResponseMessage) return extractInteractiveId(msg);
  return "";
}

async function start() {
  console.log("Pheonix Retail Shop bot starting");
  console.log("Shop: " + config.shopName);
  console.log("Owner: " + config.ownerPhone);
  console.log("Support: wa.me/" + config.supportPhone);
  const pairingMode = config.usePairingCode;
  if (pairingMode) {
    console.log("Route: Baileys pairing code, no Facebook Developer setup needed.");
    console.log("Pairing code ke liye phone number: " + config.pairingPhone);
  } else {
    console.log("Route: Baileys QR, no Facebook Developer setup needed.");
    console.log("Scan the QR code with WhatsApp, Linked devices, Link a device.");
  }

  const { state, saveCreds } = await useMultiFileAuthState(join(root, "auth"));
  const { version } = await fetchLatestBaileysVersion();
  const sock = makeWASocket({ version, auth: state, logger, printQRInTerminal: false });
  liveSock = sock;

  sock.ev.on("creds.update", saveCreds);

  // Pairing code: sirf tab jab pairing mode on ho aur bot pehle se linked na ho.
  // Code expire ho jaye to 20 second baad naya code manga jata hai, jab tak
  // connection open na ho jaye. Reconnect par start() dobara chalta hai aur
  // naya code manga jata hai. QR mode is se bilkul alag hai, us me ye code
  // kabhi nahi chalta.
  let pairingRequestBusy = false;
  let pairingRefreshTimer = null;
  const requestPairingCodeNow = async (reason) => {
    if (!pairingMode || state.creds.registered || pairingRequestBusy) return;
    pairingRequestBusy = true;
    try {
      const code = await sock.requestPairingCode(config.pairingPhone);
      const savedPath = savePairingCode(root, code, config.pairingPhone);
      console.log(pairingCodeMessage(code, config.pairingPhone));
      console.log("Pairing code save ho gaya: " + savedPath + " (" + reason + ")");
    } catch (err) {
      console.log("Pairing code nahi mila (" + reason + "): " + err.message);
      console.log("Service restart kar ke naya code le sakte hain: sudo systemctl restart whatsapp-shop-bot");
    } finally {
      pairingRequestBusy = false;
    }
  };
  if (pairingMode && !state.creds.registered) {
    // Pehla code turant mango, Baileys andar hi connection ka intezar karta hai.
    requestPairingCodeNow("pehla code");
    pairingRefreshTimer = setInterval(() => {
      if (!state.creds.registered) requestPairingCodeNow("code refresh, 20 second");
    }, 20 * 1000);
  } else if (pairingMode) {
    console.log("Bot pehle se linked hai, pairing code ki zaroorat nahi.");
  }

  sock.ev.on("connection.update", async (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr && !pairingMode) {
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
      if (pairingRefreshTimer) { clearInterval(pairingRefreshTimer); pairingRefreshTimer = null; }
      const code = lastDisconnect && lastDisconnect.error && lastDisconnect.error.output ? lastDisconnect.error.output.statusCode : 0;
      const loggedOut = code === DisconnectReason.loggedOut;
      console.log("Connection closed, code " + code + ", logged out: " + loggedOut);
      if (!loggedOut) {
        console.log("Reconnecting in 5 seconds.");
        if (pairingMode) console.log("Pairing mode on hai, restart par naya code milega.");
        setTimeout(() => { start().catch((e) => console.error(e)); }, 5000);
      } else {
        console.log("Logged out. Delete the auth folder and link again (QR scan ya pairing code).");
      }
    }
    if (connection === "open") {
      if (pairingRefreshTimer) { clearInterval(pairingRefreshTimer); pairingRefreshTimer = null; }
      console.log("Connected to WhatsApp. Bot is live.");
    }
  });

  // Rich replies from the router: list messages and quick-reply buttons.
  // If the interactive send fails, the plain text is sent instead, so
  // the customer can always type the command.
  const sendRich = async (toJid, reply) => {
    if (typeof reply === "string") {
      await sock.sendMessage(toJid, { text: reply });
      return;
    }
    let sent = false;
    try {
      if (reply.list) {
        sent = await sendList(sock, toJid, reply.list);
      } else if (reply.buttons) {
        if (reply.image) {
          sent = await sendProductCard(sock, toJid, { image: reply.image, body: reply.text, footer: config.shopName, buttons: reply.buttons });
        } else {
          sent = await sendButtons(sock, toJid, { body: reply.text, footer: config.shopName, buttons: reply.buttons });
        }
      }
    } catch (err) {
      console.log("Rich send failed, falling back to text: " + err.message);
    }
    if (!sent) {
      await sock.sendMessage(toJid, { text: reply.text });
    }
  };

  const sendOwnerRich = async (richMsg) => {
    await sendRich(config.ownerPhone + "@s.whatsapp.net", richMsg);
  };

  const sendCustomer = async (toPhone, msgText) => {
    try {
      await sock.sendMessage(String(toPhone).replace(/\D/g, "") + "@s.whatsapp.net", { text: msgText });
    } catch (err) {
      console.log("Customer message failed: " + err.message);
    }
  };

  sock.ev.on("messages.upsert", async ({ messages }) => {
    for (const msg of messages) {
      if (!msg.message || msg.key.fromMe) continue;
      const phone = jidToPhone(msg.key.remoteJid);
      if (!phone || msg.key.remoteJid.endsWith("@g.us")) continue;
      const text = extractText(msg);
      console.log("Incoming from " + phone + ", text: " + JSON.stringify(text) + ", keys: " + Object.keys(msg.message || {}).join(","));
      if (!text) {
        // Photo, video, document or voice note without a caption still gets
        // an answer, so no customer is ever left on read. Stickers and
        // reactions stay silent.
        const inner = unwrapMessage(msg.message);
        if (inner && (inner.imageMessage || inner.videoMessage || inner.documentMessage || inner.audioMessage)) {
          const ack = inner.audioMessage
            ? "Voice note mil gaya hai, lekin main sun nahi sakta. Please apna message likh kar bhejein.\nMenu ke liye 'store' likhein."
            : "Mil gaya hai. Please apna order number aur masla likh kar bhi bhej dein, taake hum madad kar sakein.\nMenu ke liye 'store' likhein.\nSupport: " + supportLink();
          try {
            await sock.sendMessage(msg.key.remoteJid, { text: ack });
          } catch {}
        }
        continue;
      }
      try {
        const reply = await handleMessage(phone, text, sendOwnerAlert, { sendOwnerRich, sendCustomer });
        if (reply) {
          await sendRich(msg.key.remoteJid, reply);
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
  // Sirf aik dafa start hota hai. WhatsApp disconnect par start() dobara
  // chalta hai; dobara listen karna EADDRINUSE se process crash kar deta
  // hai (yehi v2 se pehle 842 restarts ki wajah thi).
  if (!webhookStarted) {
    webhookStarted = true;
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
            if (liveSock) await liveSock.sendMessage(result.order.phone + "@s.whatsapp.net", { text: "Payment received for " + result.order.productName + ".\nOrder: " + result.order.id + "\n" + deliveryMessage(result.order) });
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
  }
}

// Expire waiting orders every minute. Once per process, not per reconnect.
setInterval(() => {
  const n = expireOrders();
  if (n) console.log("Expired " + n + " waiting orders.");
}, 60 * 1000);

// Keep the store file in sync on exit.
process.on("SIGTERM", () => { store.saveAll(); process.exit(0); });
process.on("SIGINT", () => { store.saveAll(); process.exit(0); });

start().catch((err) => {
  console.error("Bot failed to start: " + err.message);
  process.exit(1);
});
