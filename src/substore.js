import { config } from "./config.js";

// Substore API adapter. Placeholder in v1, on purpose.
// Junaid said: sell via Substore API for now, decide stock later.
// Until he gives SUBSTORE API URL and SUBSTORE API KEY, every call
// returns configured false with a clear message, and no request is made.
// No real key is in this file. Read from env only.

export function substoreConfigured() {
  return Boolean(config.substoreApiUrl && config.substoreApiKey);
}

export async function substoreStock(productName) {
  if (!substoreConfigured()) {
    return { configured: false, ok: false, error: "Substore API not configured yet. Give SUBSTORE API URL and SUBSTORE API KEY, then stock will come from Substore." };
  }
  try {
    const url = config.substoreApiUrl.replace(/\/$/, "") + "/stock?product=" + encodeURIComponent(productName);
    const res = await fetch(url, {
      headers: { Authorization: "Bearer " + config.substoreApiKey, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(10000),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) return { configured: true, ok: false, error: "Substore replied with HTTP " + res.status };
    return { configured: true, ok: true, data };
  } catch (err) {
    return { configured: true, ok: false, error: "Substore request failed: " + err.message };
  }
}

export async function substoreBuy(productName, quantity) {
  if (!substoreConfigured()) {
    return { configured: false, ok: false, error: "Substore API not configured yet. Give SUBSTORE API URL and SUBSTORE API KEY, then orders will go to Substore." };
  }
  try {
    const url = config.substoreApiUrl.replace(/\/$/, "") + "/buy";
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: "Bearer " + config.substoreApiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ product: productName, quantity }),
      signal: AbortSignal.timeout(15000),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) return { configured: true, ok: false, error: "Substore replied with HTTP " + res.status };
    return { configured: true, ok: true, data };
  } catch (err) {
    return { configured: true, ok: false, error: "Substore request failed: " + err.message };
  }
}
