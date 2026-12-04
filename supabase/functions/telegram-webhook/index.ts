// Telegram button callbacks. Accepts only requests carrying the webhook secret and only staff listed in staff_telegram_ids.
import { createClient } from "npm:@supabase/supabase-js@2";
import { safeEqual, tg, webhookSecret } from "../_shared/telegram.ts";

const ok = () => new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  if (!safeEqual(req.headers.get("X-Telegram-Bot-Api-Secret-Token"), await webhookSecret())) return new Response("Unauthorized", { status: 401 });

  const update = await req.json().catch(() => null);
  const cq = update?.callback_query;
  if (!cq?.id || !cq.from?.id || typeof cq.data !== "string") return ok();
  const m = /^([cr]):([0-9a-f-]{36})$/.exec(cq.data);
  if (!m) { await tg("answerCallbackQuery", { callback_query_id: cq.id }); return ok(); }

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: staff } = await db.from("staff_telegram_ids").select("label").eq("telegram_user_id", cq.from.id).maybeSingle();
  if (!staff) {
    await tg("answerCallbackQuery", { callback_query_id: cq.id, text: "Нет доступа", show_alert: true });
    return ok();
  }

  const to = m[1] === "c" ? "confirmed" : "rejected";
  const { data: before } = await db.from("bookings").select("status").eq("id", m[2]).maybeSingle();
  const { data: b } = await db.from("bookings").update({ status: to }).eq("id", m[2])
    .in("status", ["pending_payment", "payment_review"]).select("id, booking_date, booking_time").maybeSingle();
  if (!b) {
    await tg("answerCallbackQuery", { callback_query_id: cq.id, text: "Запись уже обработана", show_alert: true });
    return ok();
  }
  const who = `${staff.label} (Telegram${cq.from.username ? " @" + cq.from.username : ""})`;
  await db.from("booking_actions").insert({ booking_id: b.id, actor_name: who, source: "telegram", action: "status", from_value: before?.status ?? null, to_value: to });

  await tg("answerCallbackQuery", { callback_query_id: cq.id, text: to === "confirmed" ? "Подтверждено" : "Отклонено" });
  if (cq.message?.chat?.id) {
    await tg("editMessageReplyMarkup", { chat_id: cq.message.chat.id, message_id: cq.message.message_id, reply_markup: { inline_keyboard: [] } }).catch(() => {});
    await tg("sendMessage", { chat_id: cq.message.chat.id, reply_to_message_id: cq.message.message_id, text: `${to === "confirmed" ? "✅ Подтвердил(а)" : "❌ Отклонил(а)"}: ${staff.label}` }).catch(() => {});
  }
  return ok();
});
