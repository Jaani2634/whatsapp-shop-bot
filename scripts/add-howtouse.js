// One-off migration: add a per-product howToUse to products.json (v2).
// Run once with: node scripts/add-howtouse.js
// Writes products.json back with the same order, keys: name, price_rs, category, howToUse.
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const path = join(root, "products.json");
const products = JSON.parse(readFileSync(path, "utf8"));

const HOW = {
  "Amazon Prime 6 Months": "1. After payment, login details will come in this chat. 2. Open Amazon Prime Video app or website. 3. Sign in with the given email and password. 4. Use your own profile, do not change the email or password. 5. If first login fails, report within 30 minutes with a screenshot.",
  "Udemy Personal Plan 1M": "1. After payment, account details or invite will come in this chat. 2. Open Udemy app or website and sign in. 3. Open any course in the Personal Plan and start learning. 4. Do not change the account email or password.",
  "Capcut Pro 1 Month": "1. After payment, login details will come in this chat. 2. Open CapCut app and sign in with the given account. 3. Pro tools and export without watermark will be unlocked. 4. Do not log out or change the password.",
  "HMA Vpn Monthly": "1. After payment, login details will come in this chat. 2. Download HMA VPN app on your device. 3. Sign in with the given email and password. 4. Choose a server and tap Connect.",
  "Microsoft 365 Plus 1 Year": "1. After payment, account details will come in this chat. 2. Go to office.com and sign in. 3. Download Word, Excel and PowerPoint apps. 4. OneDrive storage comes with the account. 5. Do not change the account password.",
  "Muse Ai 1B Credits": "1. After payment, your credits detail will come in this chat. 2. Open Muse and go to the credits or token section. 3. Use the given credits on your account. 4. Credits are for your use only, do not share them.",
  "Windows 10/11 Pro": "1. After payment, your product key will come in this chat. 2. Go to Settings, System, Activation. 3. Tap Change product key and enter the key. 4. Windows will activate as Pro. 5. Keep the key safe, it is for one PC.",
  "Muse Ai 31B Token (NW)": "1. After payment, your token detail will come in this chat. 2. Open Muse and add the token in settings. 3. Start using it on your account. 4. This plan has no warranty, so check it right after delivery.",
  "Capcut Pro 7D 500 credits": "1. After payment, login details and credits will come in this chat. 2. Open CapCut and sign in with the given account. 3. Your 500 credits are ready to use for 7 days. 4. Do not change the account password.",
  "500$ API CLAUDE 30D (FW)": "1. After payment, your API key and details will come in this chat. 2. Add the key in your app, for example Claude Code or your API client. 3. Use up to 500 dollars of API for 30 days. 4. Full warranty is included, report any problem quickly.",
  "100$ API Claude 30D (FW)": "1. After payment, your API key and details will come in this chat. 2. Add the key in your app, for example Claude Code or your API client. 3. Use up to 100 dollars of API for 30 days. 4. Full warranty is included, report any problem quickly.",
  "Adobe Express 12M": "1. After payment, account details will come in this chat. 2. Go to adobe.com/express and sign in. 3. Premium templates and tools will be unlocked for 12 months. 4. Do not change the account email or password.",
  "Gemini Plus 6m Links (No Card Required)": "1. After payment, your Gemini Plus link will come in this chat. 2. Open the link and join with your Google account. 3. Gemini Advanced features will unlock for 6 months. 4. No card is needed, do not add payment details.",
  "MUSE AI 1B TOKEN (W2D)": "1. After payment, your token detail will come in this chat. 2. Open Muse and add the token in settings. 3. Warranty is 2 days, so test it on the same day. 4. If it does not work, report within 2 days.",
  "Outlook IMAP": "1. After payment, email and password will come in this chat. 2. Add the account in Outlook or any mail app with IMAP. 3. Incoming server: outlook.office365.com, port 993, SSL on. 4. Outgoing server: smtp.office365.com, port 587. 5. Use it for your mails, do not change the password.",
  "Hotmail Mail Accounts": "1. After payment, email and password will come in this chat. 2. Sign in at outlook.com or in your mail app. 3. The account is ready to send and receive mail. 4. Do not change the recovery details.",
  "Owl Proxy 200 Mb": "1. After payment, proxy host, port, username and password will come in this chat. 2. Add them in your app or browser proxy settings. 3. You get 200 MB of proxy traffic. 4. Traffic ends when the 200 MB is used.",
  "iLovePdf Premium 1 Yr": "1. After payment, account details will come in this chat. 2. Go to ilovepdf.com and sign in. 3. Premium tools like merge, split and compress are unlocked for 1 year. 4. Do not change the account password.",
  "Chatgpt Plus 1M (25DW)": "1. After payment, account details will come in this chat. 2. Open chatgpt.com and sign in. 3. Plus features like GPT-4o and file upload will be unlocked for 1 month. 4. Warranty is 25 days, report any problem quickly. 5. Do not change the email or password.",
  "Coursera Plus 7 Days Trial": "1. After payment, account details or invite will come in this chat. 2. Open coursera.org and sign in. 3. You get 7 days of Coursera Plus, open any course and start. 4. The trial ends after 7 days, it does not renew by itself.",
  "Bolt .new Pro 1 Month": "1. After payment, account details will come in this chat. 2. Open bolt.new and sign in. 3. Pro plan is active for 1 month, build apps with AI. 4. Do not change the account email or password.",
  "3 in 1 VIP Group": "1. After payment, your group invite will come in this chat. 2. Open the invite link and join the VIP group. 3. All 3 services inside the group are ready to use. 4. Follow the group rules, do not share the invite link.",
  "Canva Edu 3 Years Invite On Client Mail": "1. After payment, the invite will be sent to your own email. 2. Open the invite mail and tap Join. 3. Canva Education features unlock for 3 years. 4. Use your own Canva account, the invite comes on your email.",
  "CrunchyRoll 1 Year Mega Fan Profile (FW)": "1. After payment, login details will come in this chat. 2. Open Crunchyroll app or website and sign in. 3. Use your own Mega Fan profile, do not use other profiles. 4. Full warranty is included for 1 year. 5. Do not change the email or password.",
  "Hostinger Unlimited Plan 12 Months (FW)": "1. After payment, hosting account details will come in this chat. 2. Go to hpanel.hostinger.com and sign in. 3. Your Unlimited plan is active for 12 months. 4. Add your domain and upload your website from the panel. 5. Full warranty is included.",
  "Muse Ai Token On Client Account": "1. After payment, tell us your Muse account email if asked. 2. The token will be added on your own account. 3. Open Muse and check your credits. 4. The token is for your account only.",
  "Capcut Pro 6 Months": "1. After payment, login details will come in this chat. 2. Open CapCut and sign in with the given account. 3. Pro tools are unlocked for 6 months. 4. Do not log out or change the password.",
  "Figma Professional": "1. After payment, account details or invite will come in this chat. 2. Open figma.com and sign in. 3. Professional plan features are unlocked for your team. 4. Do not change the account email or password.",
  "Gemini Plus 12m Links": "1. After payment, your Gemini Plus link will come in this chat. 2. Open the link and join with your Google account. 3. Gemini Advanced features will unlock for 12 months. 4. Do not add payment details.",
  "Linkedin Career 3M": "1. After payment, account details will come in this chat. 2. Open linkedin.com and sign in. 3. Career features like job insights are unlocked for 3 months. 4. Do not change the account email or password.",
  "LinkedIn Sales Navigator": "1. After payment, account details will come in this chat. 2. Open linkedin.com/sales and sign in. 3. Sales Navigator search and leads are unlocked. 4. Do not change the account email or password.",
  "Notion Plus 12M": "1. After payment, account details or invite will come in this chat. 2. Open notion.so and sign in. 3. Plus features like unlimited file upload are unlocked for 12 months. 4. Do not change the account email or password.",
  "Super Duolingo": "1. After payment, account details will come in this chat. 2. Open Duolingo app and sign in. 3. Super features like unlimited hearts and no ads are unlocked. 4. Do not change the account email or password.",
  "Amazon Prime Video 1m": "1. After payment, login details will come in this chat. 2. Open Prime Video app or website and sign in. 3. Use your own profile for 1 month. 4. Do not change the email or password.",
  "Bolt.new Pro Plan 12 Month": "1. After payment, account details will come in this chat. 2. Open bolt.new and sign in. 3. Pro plan is active for 12 months. 4. Do not change the account email or password.",
  "Elevenlab Creator 3 Months": "1. After payment, account details will come in this chat. 2. Open elevenlabs.io and sign in. 3. Creator plan voices and credits are ready for 3 months. 4. Do not change the account email or password.",
  "Google Drive Unlimited Storage": "1. After payment, account details or invite will come in this chat. 2. Open drive.google.com and sign in. 3. Unlimited storage is ready on the account. 4. Upload your files, do not change the account password.",
  "Kling Standard 1M - 1k1 Credits": "1. After payment, account details will come in this chat. 2. Open klingai.com and sign in. 3. Your 1k1 credits are ready for 1 month of video generation. 4. Do not change the account email or password.",
  "Muse Ai 25-38B": "1. After payment, your credits detail will come in this chat. 2. Open Muse and use the credits on your account. 3. You get 25 to 38 billion credits as per the plan. 4. Credits are for your use only, do not share them.",
  "MUSE AI 31B Stable": "1. After payment, your token detail will come in this chat. 2. Open Muse and add the token in settings. 3. Stable 31B tokens are ready to use. 4. Check it right after delivery.",
  "Nord VPN 3M": "1. After payment, login details will come in this chat. 2. Download NordVPN app on your device. 3. Sign in with the given email and password. 4. Choose a server and tap Connect, protection is on for 3 months.",
  "Surfshark 2 Month Account (FW)": "1. After payment, login details will come in this chat. 2. Download Surfshark app on your device. 3. Sign in with the given account. 4. Choose a server and tap Connect for 2 months. 5. Full warranty is included.",
};

let missing = [];
const out = products.map((p) => {
  const howToUse = HOW[p.name];
  if (!howToUse) missing.push(p.name);
  return { name: p.name, price_rs: p.price_rs, category: p.category, howToUse: howToUse || "" };
});
if (missing.length) {
  console.log("MISSING howToUse for: " + missing.join(", "));
  process.exit(1);
}
writeFileSync(path, JSON.stringify(out, null, 2) + "\n", "utf8");
console.log("products.json updated: " + out.length + " products, all with howToUse.");
