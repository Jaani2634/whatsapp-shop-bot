# Baileys 7.0.2 update — 5 Dec 2026

## Version
- Old: `@whiskeysockets/baileys` **6.7.24** (6.7.x line ended there; npm dist-tag `legacy`)
- New: **7.0.2** (npm `latest`, released 2026-12-04; 7.0.0 released 2026-12-01)
- `package.json` bumped to `^7.0.2`. `package-lock.json` NOT regenerated yet — `npm install` on the VPS will do it.

## Why 7.0.2 may fix the silent death
The bot's sessions die ~30–45 min after re-link: zero incoming, zero errors,
connection "live". Strongest upstream leads in the 7.x line:
- **7.0.2: "An error in one stanza handler, sync or async, is logged and no
  longer stops the socket."** In 6.7.x a handler error could silently kill the
  message pipeline while the socket stayed "connected" — exactly our symptom.
- **7.x concurrency rewrite** (LockManager, collapsed dual prekey queues)
  fixing a session-establishment race; plus an `append`-upsert-during-reconnect
  drop fixed by downstream projects on 7.x.
- **7.0.2 is a security release** (6 advisories, incl. retry receipts and media
  downloads) and requires **libsignal 6.0.1**, which stops logging session key
  material — the giant "Closing session" log floods will stop.
- **ACKs no longer sent** (WhatsApp was banning accounts that sent them).
- Honest caveat: this is the strongest available upstream lead, NOT a proven
  fix for our case. Only a live test after deploy proves it.

## Breaking changes checked (migration guide whiskey.so/migrate-latest + 7.0.2 notes)
- **LIDs**: new Signal sessions are created in LID format; a DM's `remoteJid`
  can be `xxx@lid` instead of `xxx@s.whatsapp.net`. New key fields
  `remoteJidAlt` / `participantAlt` / `addressingMode`. `isJidUser` removed
  (bot does not use it). `onWhatsApp` no longer returns LIDs (bot does not
  use it). Auth must support `lid-mapping` / `device-list` / `tctoken` —
  `useMultiFileAuthState` handles these generically, no custom auth in the bot.
- **ESM only**: bot already has `"type": "module"`. No change.
- **Slimmer protobufs**: only `.create()` / `.encode()` / `.decode()` remain.
  Bot uses `generateWAMessageFromContent` (signature unchanged in 7.0.2),
  so list/button protos still build. No change.
- **Media downloads stricter**: bot downloads no media. No impact.
- **Retry receipts**: bot passes no `getMessage`. No impact.
- **`printQRInTerminal` deprecated/removed** in 7.x: removed from socket config.
- **Multi-file auth file names**: 7.0.2 only adds `\` → `__` (Windows-only).
  On Linux the names are identical to 6.7.24, so the existing VPS `auth`
  folder stays readable and sessions migrate automatically per the guide.
  No forced re-link is expected from the format (if the bot prints a QR
  after restart, scan once).

## Code changes (local files only)
- `package.json`: baileys `^6.7.0` → `^7.0.2`.
- `src/lid.js` (NEW): `jidToPhone` (now also strips a `:device` suffix) and
  `resolvePhone(sock, msg)` — PN → `remoteJidAlt` → `lidMapping.getPNForLID`
  → LID-digits fallback. All 7.x calls are `?.`-guarded, so it also works on
  6.7.24. NOTE: `getPNForLID` returns the PN with a `:0` device suffix
  (verified in Baileys source), which is why the strip matters.
- `src/index.js`: imports `resolvePhone`; upsert handler now does
  `await resolvePhone(sock, msg)` instead of `jidToPhone(msg.key.remoteJid)`;
  removed `printQRInTerminal: false`.
- `src/interactive.js`: header comment 6.7.24 → 7.0.2 only. No logic change.
- `test/lid-unit.js` (NEW): 13 unit cases for the LID resolution.
- NOT touched: router, menu, shop, products, prices, payment, webhook,
  `extractText` (unchanged, so its cases need no re-run), `.env`.
  `products.json` verified clean after the dry-runs (42 products, P26 Rs 131,
  0 hidden).

## Test results (this VM, against installed 6.7.24)
- `node --check` on all 21 files (src + test + scripts): **21/21 OK**.
- `node test/lid-unit.js`: **13/13 PASS** (incl. `:0` strip and 6.7.24
  backward-compat cases).
- `node test/dry-run.js`: **PASSED** (no env).
- `EASYPAISA_NUMBER=03706462990 node test/dry-run.js`: **PASSED**.
- `extractText`: not modified, not re-tested.

## BLOCKER — npm install NOT run here
The Baileys 7.0.2 package content failed an execution-risk check in this
environment (its `preinstall` script runs code on install), so I did NOT run
`npm install`, and the **7.0.2 dry-run has NOT run yet**. The 7.0.2
compatibility proof must happen on the VPS before restart.

## Deploy steps (parent / browser task)
1. Upload to GitHub (repo `Jaani2634/whatsapp-shop-bot`): `package.json`,
   `src/index.js`, `src/interactive.js`, `src/lid.js` (new),
   `test/lid-unit.js` (new), this note. Suggested commit message:
   `Baileys 7.0.2: LID-aware phone resolution, remove deprecated printQRInTerminal`
2. VPS: `git pull`, then `npm install` (runs the package preinstall script).
3. Gate (ALL must pass before restart):
   `node test/dry-run.js`
   `EASYPAISA_NUMBER=03706462990 node test/dry-run.js`
   `node test/lid-unit.js`
4. `sudo systemctl restart whatsapp-shop-bot`, watch logs for `Connected to
   WhatsApp. Bot is live.` — no new QR is expected (auth carries over).
5. Junaid tests `Hi` from a user number AND the admin number; verify fresh
   `Incoming from` lines appear in the log. If the session still goes silent
   after ~45 min, the cause is NOT the Baileys version — report it, do not
   re-link blindly.
