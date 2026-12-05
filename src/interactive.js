// Interactive messages for Baileys 7.0.2.
//
// WHY THIS FILE EXISTS
// Baileys 6.x/7.x removed the old shorthand: sock.sendMessage(jid, { text, footer,
// title, buttonText, sections }) now sends PLAIN TEXT. The 'text' branch wins
// in generateWAMessageContent and the sections are silently ignored. That is
// why v1 had no buttons even though index.js tried to send a list.
// The way that actually works in 7.0.2 is raw proto: build the message with
// generateWAMessageFromContent and send it with sock.relayMessage. Verified
// locally against the installed Baileys (listMessage and interactiveMessage
// with nativeFlowMessage quick_reply both construct cleanly).
//
// RENDERING NOTES (WhatsApp limits, not our choice)
// - List message: max 10 sections, max 10 rows per section. Row title max
//   24 chars, row description max 72 chars. We truncate, never crash.
// - Quick reply buttons: max 3 per message, display text max 20 chars.
// - CTA URL button: opens a link, sends no reply back. We always also print
//   the link in the text, so the flow works even if the button is not shown.
// - If a client does not render the interactive message, every body also
//   prints the text command (for example "Type buy"), so typing still works.
//   The router treats button taps and typed text as the same commands.
// - Every send here catches its own error and reports false, so index.js
//   can fall back to plain text. Interactive must never break the shop.

import { generateWAMessageFromContent } from "@whiskeysockets/baileys";

export const MAX_LIST_SECTIONS = 10;
export const MAX_ROWS_PER_SECTION = 10;
export const MAX_QUICK_REPLIES = 3;
export const MAX_ROW_TITLE = 24;
export const MAX_ROW_DESC = 72;
export const MAX_BUTTON_LABEL = 20;

function trunc(s, n) {
  const t = String(s || "");
  return t.length > n ? t.slice(0, n - 1) + "…" : t;
}

function chunkRows(rows) {
  const out = [];
  for (let i = 0; i < rows.length; i += MAX_ROWS_PER_SECTION) {
    out.push(rows.slice(i, i + MAX_ROWS_PER_SECTION));
  }
  return out;
}

// Build a list message proto object. Sections: [{ title, rows: [{ title, description, rowId }] }]
export function buildListMessage({ title, body, buttonText, footer, sections }) {
  const cleanSections = [];
  for (const section of sections || []) {
    const rows = (section.rows || []).map((r) => ({
      title: trunc(r.title, MAX_ROW_TITLE),
      description: r.description ? trunc(r.description, MAX_ROW_DESC) : "",
      rowId: String(r.rowId),
    }));
    for (const part of chunkRows(rows)) {
      if (cleanSections.length >= MAX_LIST_SECTIONS) break;
      cleanSections.push({ title: trunc(section.title || "Products", MAX_ROW_TITLE), rows: part });
    }
    if (cleanSections.length >= MAX_LIST_SECTIONS) break;
  }
  if (!cleanSections.length) throw new Error("List needs at least one row");
  return {
    listMessage: {
      title: trunc(title || "Menu", 60),
      description: String(body || ""),
      buttonText: trunc(buttonText || "Open", MAX_BUTTON_LABEL),
      footerText: footer || "Pheonix Retail Shop",
      listType: 1,
      sections: cleanSections,
    },
  };
}

// Build a quick-reply button message proto object.
// buttons: [{ id, label }] (max 3) and/or [{ id, label, url }] for a CTA link button.
export function buildButtonsMessage({ body, footer, buttons }) {
  const list = (buttons || []).slice(0, MAX_QUICK_REPLIES);
  if (!list.length) throw new Error("Buttons need at least one button");
  const native = list.map((b) => {
    if (b.url) {
      return {
        name: "cta_url",
        buttonParamsJson: JSON.stringify({ display_text: trunc(b.label, MAX_BUTTON_LABEL), url: b.url, merchant_url: b.url }),
      };
    }
    return {
      name: "quick_reply",
      buttonParamsJson: JSON.stringify({ id: String(b.id), display_text: trunc(b.label, MAX_BUTTON_LABEL) }),
    };
  });
  return {
    interactiveMessage: {
      body: { text: String(body || "") },
      footer: { text: footer || "Pheonix Retail Shop" },
      nativeFlowMessage: { buttons: native },
    },
  };
}

// Send a raw proto content object through the socket. Returns true on success.
export async function sendProto(sock, jid, content) {
  try {
    const userJid = (sock.user && sock.user.id) || undefined;
    const waMsg = generateWAMessageFromContent(jid, content, { userJid, timestamp: new Date() });
    await sock.relayMessage(jid, waMsg.message, { messageId: waMsg.key.id });
    return true;
  } catch (err) {
    console.log("Interactive send failed, falling back to text: " + err.message);
    return false;
  }
}

// Send a list message, with plain-text fallback handled by the caller.
export async function sendList(sock, jid, opts) {
  try {
    return await sendProto(sock, jid, buildListMessage(opts));
  } catch (err) {
    console.log("List build failed, falling back to text: " + err.message);
    return false;
  }
}

// Send quick-reply buttons, with plain-text fallback handled by the caller.
export async function sendButtons(sock, jid, opts) {
  try {
    return await sendProto(sock, jid, buildButtonsMessage(opts));
  } catch (err) {
    console.log("Buttons build failed, falling back to text: " + err.message);
    return false;
  }
}

// Product card: if the product has an image, send the image first with the
// detail as caption, then the action buttons. Without an image it is just
// the buttons message. Returns true if the buttons were sent.
export async function sendProductCard(sock, jid, { image, body, footer, buttons }) {
  if (image) {
    try {
      await sock.sendMessage(jid, { image: { url: image }, caption: body });
    } catch (err) {
      console.log("Product image send failed, sending text card instead: " + err.message);
    }
  }
  return sendButtons(sock, jid, { body, footer, buttons });
}

// Read the id back from a tapped quick-reply button.
// WhatsApp sends interactiveResponseMessage with nativeFlowResponseMessage.paramsJson.
export function extractInteractiveId(msg) {
  try {
    const m = msg && msg.message;
    if (!m) return "";
    const resp = m.interactiveResponseMessage;
    if (resp && resp.nativeFlowResponseMessage && resp.nativeFlowResponseMessage.paramsJson) {
      const parsed = JSON.parse(resp.nativeFlowResponseMessage.paramsJson);
      return String(parsed.id || "");
    }
    if (resp && resp.body && resp.body.text) return String(resp.body.text);
  } catch {}
  return "";
}
