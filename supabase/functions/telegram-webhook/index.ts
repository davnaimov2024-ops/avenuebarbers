// Staff bot: button callbacks in the channel, plus private commands /start, /id, /today, /tomorrow.
// Accepts only requests carrying the webhook secret; bookings are shown only to staff listed in staff_telegram_ids.
import { createClient } from "npm:@supabase/supabase-js@2";
import { safeEqual, tg, webhookSecret } from "../_shared/telegram.ts";
import { clientTg } from "../_shared/client-telegram.ts";
import { TEXTS } from "../_shared/reminder-texts.ts";

const ok = () => new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json" } });

const STATUS: Record<string, string> = {
  pending_payment: "ждёт оплаты", payment_review: "чек на проверке", confirmed: "подтверждена", active: "активна",
};

function shopDate(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dushanbe" }).format(d); // YYYY-MM-DD
}

// deno-lint-ignore no-explicit-any
async function handleMessage(db: any, msg: any) {
  const chatId: number = msg.chat.id;
  const userId: number = msg.from.id;
  const text = String(msg.text).trim();
  const say = (t: string) => tg("sendMessage", { chat_id: chatId, text: t });
  const { data: staff } = await db.from("staff_telegram_ids").select("label").eq("telegram_user_id", userId).maybeSingle();

  if (/^\/id(@\w+)?$/i.test(text)) return say(`Ваш Telegram ID: ${userId}`);

  const day = /^\/(today|tomorrow)(@\w+)?$/i.exec(text);
  if (day) {
    if (!staff) return say(`Нет доступа. Ваш Telegram ID: ${userId}. Передайте его админу, чтобы он добавил вас в «Сотрудники → Telegram».`);
    const date = shopDate(day[1].toLowerCase() === "tomorrow" ? 1 : 0);
    const { data: rows, error } = await db.from("bookings")
      .select("booking_time, client_name, client_phone, service_name, status, duration_minutes")
      .eq("booking_date", date).in("status", Object.keys(STATUS)).order("booking_time");
    if (error) return say("Не удалось загрузить записи. Попробуйте ещё раз.");
    if (!rows?.length) return say(`${date}: записей нет.`);
    const lines = rows.map((r: Record<string, unknown>) =>
      `${r.booking_time} · ${r.client_name} · ${r.client_phone}\n   ${r.service_name}${r.duration_minutes ? ` (${r.duration_minutes} мин)` : ""} · ${STATUS[String(r.status)] ?? r.status}`);
    return say(`Записи на ${date} (${rows.length}):\n\n${lines.join("\n\n")}`);
  }

  // /start, /help and anything else
  return say(staff
    ? `Привет, ${staff.label}! Это рабочий бот Avenue Barbers.\n\n/today: записи на сегодня\n/tomorrow: записи на завтра\n/id: ваш Telegram ID\n\nНовые записи и чеки приходят в канал сотрудников с кнопками «Подтвердить» и «Отклонить».`
    : `Это рабочий бот Avenue Barbers для сотрудников.\n\nВаш Telegram ID: ${userId}\nПередайте его админу, чтобы он добавил вас в «Сотрудники → Telegram». После этого здесь будут доступны записи на сегодня и завтра.`);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  if (!safeEqual(req.headers.get("X-Telegram-Bot-Api-Secret-Token"), await webhookSecret())) return new Response("Unauthorized", { status: 401 });

  const update = await req.json().catch(() => null);

  const msg = update?.message;
  if (msg?.chat?.type === "private" && msg.from?.id && typeof msg.text === "string") {
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    await handleMessage(db, msg).catch((e) => console.error(e));
    return ok();
  }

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
    .in("status", ["pending_payment", "payment_review"]).select("id, booking_date, booking_time, client_phone").maybeSingle();
  if (!b) {
    await tg("answerCallbackQuery", { callback_query_id: cq.id, text: "Запись уже обработана", show_alert: true });
    return ok();
  }
  const who = `${staff.label} (Telegram${cq.from.username ? " @" + cq.from.username : ""})`;
  await db.from("booking_actions").insert({ booking_id: b.id, actor_name: who, source: "telegram", action: "status", from_value: before?.status ?? null, to_value: to });

  await tg("answerCallbackQuery", { callback_query_id: cq.id, text: to === "confirmed" ? "Подтверждено" : "Отклонено" });

  // Tell the client, if they connected the client bot.
  const { data: link } = await db.from("client_reminders").select("chat_id, lang").eq("phone", b.client_phone).eq("opted_in", true).maybeSingle();
  if (link) {
    const t = TEXTS[link.lang === "tg" ? "tg" : "ru"];
    const text = to === "confirmed" ? t.confirmed(b.booking_date, b.booking_time) : t.rejected(b.booking_date, b.booking_time);
    await clientTg("sendMessage", { chat_id: link.chat_id, text }).catch((e) => console.error("client notify failed", e));
  }
  if (cq.message?.chat?.id) {
    await tg("editMessageReplyMarkup", { chat_id: cq.message.chat.id, message_id: cq.message.message_id, reply_markup: { inline_keyboard: [] } }).catch(() => {});
    await tg("sendMessage", { chat_id: cq.message.chat.id, reply_to_message_id: cq.message.message_id, text: `${to === "confirmed" ? "✅ Подтвердил(а)" : "❌ Отклонил(а)"}: ${staff.label}` }).catch(() => {});
  }
  return ok();
});
