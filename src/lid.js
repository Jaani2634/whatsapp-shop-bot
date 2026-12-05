// Baileys 7 LID handling.
//
// WhatsApp finalized its LID rollout: in Baileys 7.x a direct message can
// arrive with remoteJid on the @lid server instead of the phone number
// (@s.whatsapp.net). All shop data (users, wallets, orders) is keyed by
// phone number, so the phone must be resolved from the message key:
//   1. remoteJid is a PN -> use it directly.
//   2. remoteJid is a LID and remoteJidAlt is a PN -> use the alt.
//   3. Otherwise ask Baileys' LID mapping store (7.x only; guarded, so
//      this file also works on Baileys 6.7.24 where the store is absent).
//   4. Fallback: the LID digits (a new user record, better than dropping
//      the message).
// Note: getPNForLID returns the PN with a ":0" device suffix
// (e.g. "92370...:0@s.whatsapp.net"), so the device part is stripped
// before the digits are taken. jidToPhone strips it for every input.

export function jidToPhone(jid) {
  return String(jid || "").split("@")[0].split(":")[0].replace(/\D/g, "");
}

export async function resolvePhone(sock, msg) {
  const key = (msg && msg.key) || {};
  const remote = key.remoteJid || "";
  if (remote.endsWith("@s.whatsapp.net")) return jidToPhone(remote);
  if (remote.endsWith("@lid") || remote.endsWith("@hosted.lid")) {
    const alt = key.remoteJidAlt;
    if (alt && alt.endsWith("@s.whatsapp.net")) return jidToPhone(alt);
    try {
      const pn = await sock?.signalRepository?.lidMapping?.getPNForLID?.(remote);
      if (pn) return jidToPhone(pn);
    } catch {}
    return jidToPhone(remote);
  }
  return jidToPhone(remote);
}
