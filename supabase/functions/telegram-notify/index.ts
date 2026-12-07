// Called by the booking form after a booking or receipt; proves ownership with pay_token, sends once per event.
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@3";
import { decisionKeyboard, esc, tg } from "../_shared/telegram.ts";

const Body = z.object({ booking_id: z.string().uuid(), token: z.string().uuid(), kind: z.enum(["new", "receipt"]) });
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
    const { booking_id, token, kind } = parsed.data;
    const chatId = Deno.env.get("TELEGRAM_CHAT_ID");
    if (!chatId) throw new Error("TELEGRAM_CHAT_ID is not configured");
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    const col = kind === "new" ? "tg_new_notified_at" : "tg_receipt_notified_at";
    const status = kind === "new" ? "pending_payment" : "payment_review";
    const { data: b, error } = await db.from("bookings").update({ [col]: new Date().toISOString() })
      .eq("id", booking_id).eq("pay_token", token).eq("status", status).is(col, null).select().maybeSingle();
    if (error) throw error;
    if (!b) return json({ ok: true, skipped: true });

    const text = [
      kind === "new" ? "🆕 <b>Новая запись</b> (ждёт оплаты)" : "🧾 <b>Новый чек на проверку</b>",
      `📅 ${esc(b.booking_date)} в ${esc(b.booking_time)}`,
      `✂️ ${esc(b.service_name)}`,
      `👤 ${esc(b.client_name)} · ${esc(b.client_phone)}`,
      b.deposit_amount ? `💵 Предоплата: ${esc(b.deposit_amount)} TJS` : "",
      b.comment ? `💬 ${esc(b.comment)}` : "",
    ].filter(Boolean).join("\n");
    const reply_markup = decisionKeyboard(b.id);

    try {
      if (kind === "receipt" && b.receipt_path) {
        const { data: signed } = await db.storage.from("receipts").createSignedUrl(b.receipt_path, 600);
        if (signed?.signedUrl) {
          try {
            await tg("sendPhoto", { chat_id: chatId, photo: signed.signedUrl, caption: text, parse_mode: "HTML", reply_markup });
            return json({ ok: true });
          } catch { /* fall back to text */ }
        }
      }
      await tg("sendMessage", { chat_id: chatId, text, parse_mode: "HTML", reply_markup });
      return json({ ok: true });
    } catch (sendError) {
      // Telegram refused the message: release the once-only marker so the event can be retried,
      // and keep the reason in booking_actions so it can be read without the function logs.
      const reason = String(sendError instanceof Error ? sendError.message : sendError).slice(0, 300);
      await db.from("bookings").update({ [col]: null }).eq("id", booking_id);
      await db.from("booking_actions").insert({ booking_id, actor_name: "telegram-notify", source: "telegram", action: "status", from_value: "notify_error", to_value: reason });
      throw sendError;
    }
  } catch (e) {
    console.error(e);
    return json({ error: String(e instanceof Error ? e.message : e) }, 500);
  }
});
