// Telegram Bot API helpers shared by notify, webhook and staff-admin functions.
export function botToken(): string {
  const t = Deno.env.get("TELEGRAM_BOT_TOKEN");
  if (!t) throw new Error("TELEGRAM_BOT_TOKEN is not configured");
  return t;
}

export async function tg(method: string, payload: Record<string, unknown>) {
  const res = await fetch(`https://api.telegram.org/bot${botToken()}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.ok === false) {
    console.error(`Telegram ${method} failed [${res.status}]: ${JSON.stringify(body)}`);
    throw new Error(`Telegram ${method} failed [${res.status}]: ${body.description ?? ""}`);
  }
  return body.result;
}

/** Webhook secret derived from the bot token so no extra secret is needed. */
export async function webhookSecret(): Promise<string> {
  const data = new TextEncoder().encode(`telegram-webhook:${botToken()}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return btoa(String.fromCharCode(...new Uint8Array(digest))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function safeEqual(a: string | null, b: string): boolean {
  if (!a || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function decisionKeyboard(bookingId: string) {
  return { inline_keyboard: [[{ text: "✅ Подтвердить", callback_data: `c:${bookingId}` }, { text: "❌ Отклонить", callback_data: `r:${bookingId}` }]] };
}
