// Client bot (avenue_barbers_bot): links a Telegram chat to a booking's phone via /start <pay_token>_<lang>, and handles /stop.
import { createClient } from "npm:@supabase/supabase-js@2";
import { clientTg, clientWebhookSecret } from "../_shared/client-telegram.ts";
import { safeEqual } from "../_shared/telegram.ts";
import { TEXTS, type Lang } from "../_shared/reminder-texts.ts";

const ok = () => new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  if (!safeEqual(req.headers.get("X-Telegram-Bot-Api-Secret-Token"), await clientWebhookSecret())) return new Response("Unauthorized", { status: 401 });

  const update = await req.json().catch(() => null);
  const msg = update?.message;
  if (!msg?.chat?.id || msg.chat.type !== "private" || typeof msg.text !== "string") return ok();

  const chatId: number = msg.chat.id;
  const text: string = msg.text.trim();
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const say = (message: string) => clientTg("sendMessage", { chat_id: chatId, text: message });

  const { data: known } = await db.from("client_reminders").select("lang").eq("chat_id", chatId).limit(1).maybeSingle();
  const knownLang: Lang = known?.lang === "tg" ? "tg" : "ru";

  const start = /^\/start(?:@\w+)?(?:\s+([0-9a-f-]{36})(?:_(ru|tg))?)?$/i.exec(text);
  if (start) {
    const token = start[1]?.toLowerCase();
    const lang: Lang = start[2] === "tg" ? "tg" : "ru";
    if (!token) { await say(TEXTS[knownLang].help); return ok(); }
    const { data: booking, error: findError } = await db.from("bookings").select("client_phone").eq("pay_token", token).maybeSingle();
    if (findError) console.error("booking lookup failed:", JSON.stringify(findError));
    if (!booking) { await say(TEXTS[lang].badLink); return ok(); }
    const { error: saveError } = await db.from("client_reminders").upsert({ phone: booking.client_phone, chat_id: chatId, lang, opted_in: true }, { onConflict: "phone" });
    if (saveError) {
      console.error("client_reminders upsert failed:", JSON.stringify(saveError));
      await say(TEXTS[lang].saveFailed);
      return ok();
    }
    await say(TEXTS[lang].linked);
    return ok();
  }

  if (/^\/stop(?:@\w+)?$/i.test(text)) {
    await db.from("client_reminders").update({ opted_in: false }).eq("chat_id", chatId);
    await say(TEXTS[knownLang].stopped);
    return ok();
  }

  await say(TEXTS[knownLang].help);
  return ok();
});
