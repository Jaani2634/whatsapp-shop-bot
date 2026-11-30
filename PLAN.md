# WhatsApp Shop Bot — Pheonix Retail Shop (SubPk.Store jaisa)

## Video mein kya tha (SubPk.Store)
- Customer `Products` likhta hai → bot Products menu deta hai
- `Browse` dabao → poori list khulti hai, har item ke sath Price + In Stock / Out of Stock
- Item select karo → Price, Stock, Bulk price, Warranty, Delivery (Automatic instant), Description, How It Works
- Buttons: Buy Now | Buy More than 1 | See Reviews | Products
- See Reviews → 76 verified reviews
- Buy Now → exact amount bhejne ki hidayat, Nayapay / Raast ID, 20 minute mein pay karo, `cancel` likh ke cancel karo
- Payment ke baad koi message mat karo, product khud mil jata hai, auto-verify 10 sec mein
- `cancel` → Order cancelled, dobara `store` likh ke browse karo

## Junaid ke liye yehi flow, apni shop ke sath
- Shop: pheonixshop.store — 42 products, list `products.json` mein save hai (30 Nov 2026 ko website se li hui, Rs prices)
- Telegram bot: @Shop_at_Retail_bot — yehi products, yehi prices, yehi payment, dono ek hi backend se chalenge
- Website payment: JazzCash / Easypaisa / Raast, Zurvapay se auto-verify, koi proof nahi bhejna parta — WhatsApp par bhi yehi hoga

## Flow jo banega
1. Customer `hi` / `store` / `products` likhe → Welcome + Browse button
2. Browse → Interactive List, 42 products, Price + Stock ke sath
3. Product select → Detail: Price, Stock, Bulk price, Warranty (first login only, 30 min mein report), Delivery Automatic (instant), Description
4. Buy Now → Order banta hai → Zurvapay payment link / Raast details → 20 min limit → `cancel` se cancel
5. Payment verify hote hi → account details WhatsApp chat mein hi mil jayenge, website wali tarah order page par nahi jana parega
6. Buy More than 1 → quantity poochhega, bulk price lagayega
7. See Reviews → har product ke reviews (website/Telegram se liye jayenge, abhi website par reviews nahi hain, is liye pehle version mein shop ke general reviews + har product ke liye review jama karne ka system hoga)
8. Support → insan ko handover, tumhare number par alert (tumhara pehla wala WhatsApp AI agent wala handover system hi reuse hoga)

## Tareeqa (safe wala)
- Official WhatsApp Cloud API (Meta) — tumhara pehla wala whatsapp-ai-agent isi par bana hai (wappy-kit, Botkeep par). Is se number ban nahi hota.
- Unofficial tareeqa (Baileys waghera, phone ko bot banana) sasta lagta hai lekin number ban hone ka risk hai, is liye nahi karenge.
- Hosting: Botkeep Founder Free, wahi jahan telegram-shop-bot aur whatsapp-ai-agent hain — Node.js, `npm start`, koi extra kharcha nahi.
- Ek hi product file + orders database, website + Telegram + WhatsApp teeno ke liye.

## Jo cheezein tum se chahiye hongi
1. **Number:** Cloud API ke liye ek number chahiye. Wo number phone wali WhatsApp app par nahi chal sakta. Tumhara shop support number +92 371 6248783 hai — kya yehi bot number banayein, ya ek naya alag number lein?
2. **Payment:** Website wala Zurvapay hi rakhein (JazzCash / Easypaisa / Raast auto-verify), ya SubPk jaisa seedha Nayapay / Raast ID dein?
3. **Delivery stock:** Kaunse products automatic deliver honge (pehle se account details stock mein hain) aur kaunse manual (tum khud bhejte ho)? Muse token wale manual hain (invite code chahiye), baaki ready accounts automatic ho sakte hain.

## Andaza
- Pehla version: 2-3 din ka kaam, pehle Browse + Buy Now + Payment + Delivery, phir Reviews + Bulk + Wallet.
- Koi paid tool nahi, Meta Cloud API 1000 conversations/month free hai.
