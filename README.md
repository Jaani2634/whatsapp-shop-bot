# Pheonix Retail Shop WhatsApp Shop Bot v2

SubPk.Store style shop bot for Pheonix Retail Shop, pheonixshop.store.
Route is Baileys QR. No Facebook Developer setup, no Meta app, no token.

## What v2 adds (4 Dec 2026, after Junaid tested v1 live)

- Buttons and lists that actually render. Root cause found: Baileys 6.7.24
  removed the old `{ text, footer, buttonText, sections }` shorthand, so v1
  sent plain text. v2 builds raw proto messages (listMessage and
  interactiveMessage with nativeFlowMessage quick replies) with
  generateWAMessageFromContent plus relayMessage, see src/interactive.js.
  Main menu is a list, products are a list grouped by category, product
  cards have Buy / How to use / Back buttons, payment choice has
  Zurvapay / Easypaisa / Cancel buttons. Every interactive message also
  prints the text command, so typing still works if a client does not
  render the buttons.
- Product cards: name, price, stock, rating, category, warranty, delivery,
  plus How to use steps. If a product has an `image` URL in products.json,
  the card sends the image first. No product images exist yet.
- How to use: every one of the 42 products has its own steps in
  products.json, written per product type. Shown on the product and again
  after delivery, and in the order receipt.
- Payments: Zurvapay link button (auto verifies by webhook, as before) and
  Easypaisa (manual). Easypaisa flow: bot shows the Easypaisa number and
  exact amount, customer sends the Txn ID, owner gets an Approve / Reject
  button message, approve marks paid and sends delivery plus How to use to
  the customer, reject closes the order and refunds the wallet.
- Reviews with stars: 1 to 5 stars plus short text, average rating on the
  product, Write review button on the product. Bonus PKR 25 kept, locked
  bonus release kept.
- Admin, owner number 0371 only: type `admin` for the admin menu (list).
  Pending orders with approve / reject, products list to change price,
  stock count and on/off, Muse stock add and check, shop status. Every
  admin step checks the owner number. Non-owner gets "for the shop admin
  only". Admin edits save to products.json, so they survive a restart.
- Design: consistent headers, fewer emojis, every reply has a way back
  (Back button or "type store").

## What v1 does

- Store menu, Open list, Products browse, 42 products, website prices
- Product detail: price, stock, bulk, warranty first login only 30 minutes, delivery automatic instant after payment
- Buy Now, Buy More than 1, quantity, See Reviews, Products back
- Search, for example search Muse
- Wallet: balance, locked bonus, top up, auto use ON or OFF, wallet pays first
- Wallet bonus kept: review bonus PKR 25, inside the promised 10-50 range, locked bonus released on review, 3 plus paid orders in a day over Rs 200, plus 20 extra
- My Orders: history, receipt, resend delivery, warranty claim
- Profile: ID PHX-1001 style, currency, wallet, locked, orders, spent, since
- Settings: currency PKR or USD, USD rate is fixed in env, USD RATE, default 280, update it when the rate moves
- Support: wa.me/923716248783, human handover, owner alert
- Reseller API: NOT in v1, Junaid said not for now, placeholder text only
- Stock alert: type notify on a product, alert is saved in data/alerts.json
- Admin alert: new order, manual delivery needed, warranty claim, all go to the owner number
- Owner commands, only from the owner number: admin, admin pending,
  admin products, admin stock, approve ORD-1001, reject ORD-1001,
  paid ORD-1001, price P26 500, toggle P26, stock P26 5,
  addstock P26 code, status, help

## Decisions used in v1, 30 Nov 2026

1. Number: CONFIRMED 30 Nov 22:01 PKT, +923716248783.
2. Prices: website prices, products.json, 42 products.
3. Payment: Zurvapay plus Easypaisa, deferred to later by Junaid, manual mode for now.
4. Shop name: Pheonix Retail Shop, pheonixshop.
5. Currency: both PKR and USD.
6. Reseller API: not for now.
7. Wallet bonus: kept, as above.
8. Stock: Substore API deferred to later. Muse stock: Junaid will add stock himself, and will give one mail plus its https URL where the code goes and Muse login happens. See Stock below.
9. Extra functions: Search, Warranty claim, Stock alert notify, Delivery resend from My Orders, Admin alert. All included.

## Stock, read this before live use

- Other products: Substore API. src/substore.js is a placeholder. It reads SUBSTORE API URL and SUBSTORE API KEY from env. Until those are set, it returns not configured, and no request is made. Paid orders for those products go to manual delivery and the owner gets an alert.
- Muse products: local stock file, or manual by Junaid. Copy data/muse-stock.sample.json to data/muse-stock.json and fill it, one entry per token. Format: product name must match products.json exactly, value is the invite code or token detail, used is false. If the file is empty or missing, Muse orders go to manual delivery and the owner gets an alert. That is the safe default.
- Do not put real account passwords or tokens in git. data/muse-stock.json is in .gitignore.

## Technology

- Node.js 22, type module, npm start
- Baileys, @whiskeysockets/baileys, QR login, Linked devices
- pino for logging, dotenv, qrcode-terminal and qrcode for the QR code
- JSON file store in data/, users, orders, reviews, alerts, counters. No better-sqlite3, no native build, so it installs cleanly on this VM and on Botkeep.
- Plain node http server for the Zurvapay webhook, POST /zurvapay-webhook, health at /health
- No Meta Cloud API code in this bot. The earlier official bot in gimi-context is a different bot, not copied here.

## Files

- package.json, start script node src/index.js, test script node test/dry-run.js
- .env.sample, no real values, copy to .env
- src/config.js, shop, owner, support, currency, USD rate, payment and Substore env
- src/store.js, JSON store and user records
- src/shop.js, products loader from products.json, search, price format
- src/stock.js, Muse local stock helper
- src/substore.js, Substore API adapter placeholder
- src/payment.js, Zurvapay webhook check, payment method choice, Zurvapay
  and Easypaisa instructions, Txn ID flow
- src/orders.js, order create, 20 minute expiry, cancel, wallet reserve and refund, mark paid, daily bonus, delivery, Txn submit, payment reject, delivery message with How to use
- src/wallet.js, wallet text, top up, auto use
- src/menu.js, store menu, open menu, browse, product detail, profile, settings, support, search
- src/profile.js, profile wrapper
- src/settings.js, currency change
- src/support.js, support and owner alert text
- src/reviews.js, see reviews with stars and average, write review with stars, bonus release
- src/router.js, message router, text, list reply and button reply all normalised to the same commands, rich replies (list or buttons plus text), admin menu and flows, payment method and Txn states, review stars flow
- src/index.js, Baileys connect, QR print and qr.png save, message handling, rich reply rendering with text fallback, webhook server, order expiry sweep
- test/dry-run.js, no WhatsApp connection, no external call, loads products and runs a full buy, pay, wallet, review flow, plus v2 checks: Baileys payload construction, howToUse coverage, payment choice and Easypaisa approve/reject, admin gate and edits, reviews with stars
- data/muse-stock.sample.json, stock format example, no real values

## Run locally

1. Copy .env.sample to .env, fill OWNER PHONE and the rest, leave Zurvapay and Substore blank until you have them.
2. Run npm install
3. Run npm start
4. Scan the QR code in the terminal, or open qr.png in this folder, with WhatsApp, Linked devices, Link a device.
5. The number stays on the phone app, it works as a linked device.
6. If WhatsApp logs the bot out, delete the auth folder and scan again.

## Pairing code se link karein (QR ki jagah)

QR scan karne ki jagah WhatsApp me 8 digit code likh kar bhi link kar sakte hain. Ye tareeqa us waqt asaan hai jab QR scan karna mushkil ho, kyunke code ko parh kar likhna scan karne se asaan hai.

1. `.env` me ye do lines set karein:
   `USE_PAIRING_CODE=true`
   `PAIRING_PHONE=923716248783`
   PAIRING_PHONE wohi number hai jis par WhatsApp hai, digits only, plus sign nahi.
2. Bot chalao: `npm start`
3. Terminal me 8 digit code dikhega, aur wohi code `pairing-code.txt` file me bhi save hoga.
4. Phone par WhatsApp kholo, Linked devices par jao, Link with phone number dabao, apna number dalo, phir ye 8 digit code likho.
5. Code likhte hi bot connect ho jayega, aur dobara code nahi mangega. Agar code expire ho jaye to bot 60 second baad khud naya code mangta hai, aur service restart par bhi naya code milta hai: `sudo systemctl restart whatsapp-shop-bot`
6. QR mode wapas chahiye to `.env` me `USE_PAIRING_CODE=false` kar ke service restart karein. QR wala code bilkul waisa hi hai, us ko kuch nahi hua.
7. Sirf ek dafa code mangne ke liye, bot chalaye baghair, ye script hai: `npm run pairing` ya `node scripts/get-pairing-code.js`. Ye code mang kar file me likhti hai aur linked hone ka 3 minute intezar karti hai.

Yaad rakhein: code sirf usi number par kaam karta hai jo PAIRING_PHONE me hai, aur code kisi ko mat bhejein, yehi code bot ko aap ke WhatsApp se link karta hai. `pairing-code.txt` git me nahi jati, woh .gitignore me hai.

## Deploy on Botkeep

1. Push this folder to GitHub, new repo, for example Jaani2634/whatsapp-shop-bot. Do not commit .env, auth, qr.png, or data/muse-stock.json.
2. Botkeep, New server, Import from GitHub, pick the repo, branch main.
3. Runtime Node.js 22, Start command npm start.
4. In Environment Secrets, set every var from .env.sample. Values stay in Botkeep, never in git.
5. Deploy. On first boot, npm install runs, then the QR code appears in the Botkeep logs. Scan it quickly, QR codes expire in about 20 seconds, a new one will appear if it expires.
6. Test with your own phone first, then with one small order, for example Outlook IMAP, Rs 58.

## Test

Run npm test
It runs test/dry-run.js. It loads 42 products, opens the store menu, browses, opens product 26, buys it, marks it paid, checks wallet, profile, orders, and review bonus. It does not connect to WhatsApp and does not call any external service.

## What is NOT done yet, needs Junaid

1. Shop number CONFIRMED 30 Nov 22:01 PKT: +923716248783. This is the number to scan the QR code with, see DEPLOY.md.
2. Substore API URL and SUBSTORE API KEY. Until then, non Muse orders are manual delivery.
3. Zurvapay merchant ID, webhook secret, payment URL, and Easypaisa number and name. Until then, the bot shows manual Easypaisa instructions and the owner confirms with paid ORD-1001.
4. Muse stock file, data/muse-stock.json, if you want Muse tokens to deliver automatically. Otherwise they are manual by you, which is the current decision.
5. QR scan step. The bot cannot connect until you scan the QR code from the shop phone.
6. USD rate. USD RATE is 280 in .env.sample. Update it when the rate moves, or the USD prices will be wrong.
7. Live test with a real small order, after the QR scan, before telling customers.

## Risks, honest

- Baileys is unofficial. WhatsApp can log it out or, in rare cases, limit the number, especially with bulk broadcast or spam. Use the shop number only, not a personal number, do not broadcast to people who never messaged you, and keep the phone online sometimes.
- If it logs out, delete auth and scan again. Shop data in data/ is not lost.
- Prices in USD use a fixed rate, not a live rate.
- Substore and Zurvapay are placeholders until the details above arrive. The bot says so clearly to the owner, it does not pretend to be connected.
