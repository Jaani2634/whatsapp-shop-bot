// Unit test for src/lid.js (Baileys 7 LID phone resolution).
// No Baileys import, no network, no side effects.
// Run: node test/lid-unit.js
import { jidToPhone, resolvePhone } from "../src/lid.js";

let pass = 0, fail = 0;
const check = (name, got, want) => {
  if (got === want) { pass++; console.log("PASS " + name + " => " + JSON.stringify(got)); }
  else { fail++; console.log("FAIL " + name + " => got " + JSON.stringify(got) + ", want " + JSON.stringify(want)); }
};

// jidToPhone cases
check("PN plain", jidToPhone("923706462990@s.whatsapp.net"), "923706462990");
check("PN with :device suffix", jidToPhone("923706462990:12@s.whatsapp.net"), "923706462990");
check("LID digits fallback", jidToPhone("123456789012345@lid"), "123456789012345");
check("empty", jidToPhone(""), "");
check("null", jidToPhone(null), "");

const fakeSock7 = {
  signalRepository: {
    lidMapping: {
      // Baileys 7.0.2 returns PN with a ":0" device suffix.
      getPNForLID: async (lid) => lid === "123456789012345@lid" ? "923706462990:0@s.whatsapp.net" : null,
    },
  },
};
const fakeSock6 = {}; // Baileys 6.7.24 shape: no signalRepository.lidMapping

// resolvePhone cases (async)
check("PN DM", await resolvePhone(fakeSock7, { key: { remoteJid: "923706462990@s.whatsapp.net" } }), "923706462990");
check("LID + remoteJidAlt PN", await resolvePhone(fakeSock7, { key: { remoteJid: "123456789012345@lid", remoteJidAlt: "923716248783@s.whatsapp.net" } }), "923716248783");
check("LID via getPNForLID (:0 strip)", await resolvePhone(fakeSock7, { key: { remoteJid: "123456789012345@lid" } }), "923706462990");
check("LID unknown mapping -> LID digits", await resolvePhone(fakeSock7, { key: { remoteJid: "999999999999999@lid" } }), "999999999999999");
check("LID on 6.7.24 sock (no lidMapping) -> LID digits", await resolvePhone(fakeSock6, { key: { remoteJid: "123456789012345@lid" } }), "123456789012345");
check("PN on 6.7.24 sock", await resolvePhone(fakeSock6, { key: { remoteJid: "923706462990@s.whatsapp.net" } }), "923706462990");
check("group jid -> digits", await resolvePhone(fakeSock7, { key: { remoteJid: "120363270304590488@g.us" } }), "120363270304590488");
check("no key -> empty", await resolvePhone(fakeSock7, {}), "");

console.log(`\nlid.js unit: ${pass} PASS, ${fail} FAIL`);
if (fail) process.exit(1);
