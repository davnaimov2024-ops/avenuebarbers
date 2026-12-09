// Telegram helpers for the CLIENT bot (avenue_barbers_bot). The staff bot lives in telegram.ts.
export function clientBotToken(): string {
  const t = Deno.env.get("TELEGRAM_CLIENT_BOT_TOKEN");
  if (!t) throw new Error("TELEGRAM_CLIENT_BOT_TOKEN is not configured");
  return t.trim();
}

export async function clientTg(method: string, payload: Record<string, unknown>) {
  const res = await fetch(`https://api.telegram.org/bot${clientBotToken()}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.ok === false) {
    console.error(`Client bot ${method} failed [${res.status}]: ${JSON.stringify(body)}`);
    throw new Error(`Client bot ${method} failed [${res.status}]: ${body.description ?? ""}`);
  }
  return body.result;
}

/** Webhook secret derived from the client bot token, so no extra secret is needed. */
export async function clientWebhookSecret(): Promise<string> {
  const data = new TextEncoder().encode(`client-webhook:${clientBotToken()}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return btoa(String.fromCharCode(...new Uint8Array(digest))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
