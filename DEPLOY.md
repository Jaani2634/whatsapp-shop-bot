# Deploy checklist, WhatsApp Shop Bot

Bot ka naam: Pheonix Retail Shop
Bot ka number, confirm ho gaya hai: +923716248783
Route: Baileys QR, Facebook Developer ki zaroorat nahi hai

## Pehle, GitHub par repo banao, Junaid ka kaam

Repo abhi GitHub par nahi hai. Pehle khaali repo banao, phir code us mein jayega.

1. GitHub kholo, github.com par jao, sign in karo, Jaani2634 account se
2. Upar plus wale button se New repository dabao
3. Repository name likho: whatsapp-shop-bot
4. Description likho: Pheonix Retail Shop WhatsApp shop bot
5. Public rakho, Add a README file par tick mat lagao, khaali repo chahiye
6. Create repository dabao
7. Bas, ab repo khaali tayyar hai. Code push karne ka kaam Muse karega, tum ko kuch aur nahi karna

Agar repo banane mein mushkil ho to bata dena, Muse step by step bata dega.

## Phir, Botkeep par server banao, Junaid ka kaam

1. Botkeep kholo, botkeep.cloud par jao, sign in karo
2. New server dabao
3. Import from GitHub dabao
4. Repo chuno: Jaani2634/whatsapp-shop-bot, branch main
5. Runtime chuno: Node.js 22
6. Start command likho: npm start
7. Deploy se pehle Environment Secrets mein ye values dalo, .env.sample wali list se, koi asli key abhi nahi hai, khaali wali khaali chhor do

Environment Secrets, yehi naam use karo:
- OWNER_PHONE, 923716248783
- SUPPORT_PHONE, 923716248783
- SHOP_NAME, Pheonix Retail Shop
- DEFAULT_CURRENCY, PKR
- USD_RATE, 280
- PORT, 3000
- ZURVAPAY_MERCHANT_ID, khaali chhor do, baad mein milega
- ZURVAPAY_WEBHOOK_SECRET, khaali chhor do, baad mein milega
- ZURVAPAY_PAYMENT_URL, khaali chhor do, baad mein milega
- EASYPAISA_NUMBER, khaali chhor do, baad mein milega
- EASYPAISA_NAME, khaali chhor do, baad mein milega
- SUBSTORE_API_URL, khaali chhor do, baad mein milega
- SUBSTORE_API_KEY, khaali chhor do, baad mein milega

8. Deploy dabao. Pehli dafa npm install chalega, 2 se 4 minute lagenge.

## Phir, QR scan karo, Junaid ka kaam, ye sab se zaroori step hai

1. Botkeep ke server ke logs kholo, wahan QR code dikhega
2. Apne phone par WhatsApp kholo, wo phone jis mein +923716248783 wala number hai
3. WhatsApp mein Linked devices par jao, Link a device dabao
4. Phone ka camera QR code par rakho, scan karo
5. QR code 20 second mein expire ho jata hai. Agar miss ho jaye to ghabrao mat, Botkeep logs mein naya QR code aa jayega, dobara scan kar lo
6. Scan ho jaye to bot connect ho jayega. Tumhara number phone wali WhatsApp app par bhi chalta rahega, linked device ki tarah

Scan ke baad phone ko online rakhna, aur Botkeep server ko band mat karna.

## Phir, test karo, Junaid ka kaam

1. Apne kisi aur phone se, ya dost ke phone se, shop number +923716248783 par store likh ke bhejo
2. Bot ko menu bhejna chahiye, Products, Wallet, My Orders, Profile, Settings, Support ke sath
3. Products dabao, Browse dabao, list aani chahiye, 42 products
4. Ek chhota order test karo, Outlook IMAP, Rs 58 wala
5. Order bane to payment ke liye manual Easypaisa likha aayega, kyunke Zurvapay abhi connect nahi hai. Tum owner number se paid aur order id likh ke confirm karoge, jaise paid ORD-1001, phir delivery manual milegi
6. Agar menu na aaye to Botkeep logs check karo, aur dobara QR scan karo

## Agar QR expire ho jaye ya WhatsApp logout kar de

1. Botkeep logs mein naya QR code dekho, dobara scan karo
2. Agar bar bar logout ho to auth folder delete karna parta hai, Botkeep par server ko restart karo, naya QR aayega, dobara scan karo
3. Shop ka data, orders aur wallet, data folder mein save hota hai, logout se wo delete nahi hota
4. Bulk broadcast mat bhejo, sirf un customers ko message bhejo jo pehle se order kar chuke hain, warna WhatsApp number ko limit kar sakta hai

## Abhi kya tayyar hai, aur kya baad mein hoga

Tayyar hai: bot ka code, 42 products website wali prices par, menu, wallet, orders, profile, settings PKR aur USD, support, search, warranty claim, stock alert, delivery dobara mangna. Test pass hai, npm test mein DRY RUN PASSED aata hai.

Baad mein hoga: Substore API aur Zurvapay connect karna, jab Junaid details dega. Tab tak manual mode chalega, order aayega to owner ko alert milega.

Muse stock: 6 mails Junaid ne diye hain, list data/muse-mails.json mein save hai, wo file GitHub par nahi jayegi, aur us mein koi code save nahi hai. Stock Junaid khud add karega.
