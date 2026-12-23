// Twenty Three Forty Seven -- Telegram bot, runs on GitHub Actions (long polling, no local PC needed).
// Env: BOT_TOKEN
// Behaviour: on /start (and any message) sends the hidden-message hint.

const START_TEXT = "обратный виженера ключ те самые 4 цифры алдёмдйз рш етгхш жг пьё";

const token = (process.env.BOT_TOKEN || "").trim();
if (!token) {
  console.error("BOT_TOKEN is not set");
  process.exit(1);
}
const API = `https://api.telegram.org/bot${token}`;

const log = (...a) => console.log(new Date().toISOString(), ...a);

function isStartCommand(text) {
  const parts = String(text).trim().split(/\s+/);
  if (!parts.length) return false;
  const cmd = parts[0].toLowerCase();
  return cmd === "/start" || cmd.startsWith("/start@");
}

async function api(method, body, timeoutMs = 20000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(`${API}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

async function handle(upd) {
  const msg = upd.message || upd.edited_message;
  if (!msg || typeof msg.text !== "string" || !msg.chat) return;
  if (!isStartCommand(msg.text)) return;
  log("incoming /start:", JSON.stringify(msg.text));
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const r = await api("sendMessage", { chat_id: msg.chat.id, text: START_TEXT });
      if (r.ok) {
        log("sent:", "ok");
        return;
      }
      log("sendMessage not ok:", JSON.stringify(r).slice(0, 200));
    } catch (e) {
      log("send failed:", String(e));
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
}

let offset = 0;
const hardStopAt = Date.now() + 5.5 * 60 * 60 * 1000; // exit after ~5.5h -> workflow restarts
let backoff = 1000;

(async () => {
  log("bot started");
  try {
    await api("deleteWebhook", { drop_pending_updates: false });
  } catch (e) {
    log("deleteWebhook failed:", String(e));
  }
  while (Date.now() < hardStopAt) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 40000);
      let data;
      try {
        const r = await fetch(`${API}/getUpdates`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            offset,
            timeout: 30,
            limit: 50,
            allowed_updates: ["message"],
          }),
          signal: ctrl.signal,
        });
        data = await r.json();
      } finally {
        clearTimeout(t);
      }
      if (!data.ok) {
        const desc = String(data.description || "");
        log("getUpdates not ok:", desc.slice(0, 200));
        if (desc.toLowerCase().includes("conflict")) {
          // Another poller owns the bot (local PC copy). Stay alive but idle.
          log("conflict: another instance owns the bot - backing off 120s");
          await new Promise((r) => setTimeout(r, 120000));
          backoff = 1000;
          continue;
        }
        await new Promise((r) => setTimeout(r, backoff));
        backoff = Math.min(backoff * 2, 60000);
        continue;
      }
      backoff = 1000;
      for (const upd of data.result || []) {
        offset = Math.max(offset, Number(upd.update_id) + 1);
        await handle(upd);
      }
    } catch (e) {
      log("poll error:", String(e));
      await new Promise((r) => setTimeout(r, backoff));
      backoff = Math.min(backoff * 2, 60000);
    }
  }
  log("time limit reached, exiting");
  process.exit(0);
})();
