// Scheduled every 10 minutes by Lovable cron: "booking soon" and "time for a new haircut" reminders.
import { createClient } from "npm:@supabase/supabase-js@2";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";
import { clientTg } from "../_shared/client-telegram.ts";
import { serviceKind, shouldRemind } from "../_shared/reminder-rules.ts";
import { TEXTS } from "../_shared/reminder-texts.ts";

const SITE_URL = "https://davnaimov2024-ops-avenuebarbers.vercel.app";
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  const denied = authenticateCronRequest(req);
  if (denied) return denied;

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  // "Time for a haircut" goes out only during the day, Dushanbe time.
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dushanbe", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
  const daytime = hour >= 9 && hour < 20;

  // Rows: booking_id, kind ('before' | 'rebook'), chat_id, lang, booking_time, service_name, days_since
  const { data: due, error } = await db.rpc("due_client_reminders");
  if (error) return json({ error: error.message }, 500);

  let sent = 0;
  for (const r of due ?? []) {
    if (r.kind === "rebook" && (!daytime || !shouldRemind(r.days_since, serviceKind(r.service_name)))) continue;

    // Claim first: the (booking_id, kind) primary key guarantees one message per reminder.
    const { error: claimError } = await db.from("reminder_sent").insert({ booking_id: r.booking_id, kind: r.kind });
    if (claimError) continue;

    const t = TEXTS[r.lang === "tg" ? "tg" : "ru"];
    const text = r.kind === "before" ? t.before(r.booking_time, r.service_name) : t.rebook(r.days_since, SITE_URL);
    try {
      await clientTg("sendMessage", { chat_id: r.chat_id, text });
      sent++;
    } catch (e) {
      await db.from("reminder_sent").delete().eq("booking_id", r.booking_id).eq("kind", r.kind); // allow a retry
      if (String(e).includes("[403]")) await db.from("client_reminders").update({ opted_in: false }).eq("chat_id", r.chat_id); // client blocked the bot
    }
  }
  return json({ ok: true, sent });
});
