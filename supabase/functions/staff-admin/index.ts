import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@3";
import { tg, webhookSecret } from "../_shared/telegram.ts";
import { clientTg, clientWebhookSecret } from "../_shared/client-telegram.ts";

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("list") }),
  z.object({ action: z.literal("create"), email: z.string().trim().email().max(255), password: z.string().min(8).max(72), role: z.enum(["admin", "manager"]).default("manager") }),
  z.object({ action: z.literal("set_role"), user_id: z.string().uuid(), role: z.enum(["admin", "manager"]) }),
  z.object({ action: z.literal("remove"), user_id: z.string().uuid() }),
  z.object({ action: z.literal("telegram_setup") }),
  z.object({ action: z.literal("client_bot_setup") }),
]);

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    if (!jwt) return json({ error: "unauthorized" }, 401);
    const { data: u, error: uErr } = await db.auth.getUser(jwt);
    if (uErr || !u.user) return json({ error: "unauthorized" }, 401);
    const { data: isAdmin } = await db.from("user_roles").select("id").eq("user_id", u.user.id).eq("role", "admin").maybeSingle();
    if (!isAdmin) return json({ error: "forbidden" }, 403);

    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
    const b = parsed.data;

    if (b.action === "list") {
      const { data: roles, error } = await db.from("user_roles").select("user_id, role");
      if (error) throw error;
      const out = [];
      for (const r of roles ?? []) {
        const { data } = await db.auth.admin.getUserById(r.user_id);
        out.push({ user_id: r.user_id, role: r.role, email: data.user?.email ?? "" });
      }
      return json({ staff: out });
    }
    if (b.action === "create") {
      const { data, error } = await db.auth.admin.createUser({ email: b.email, password: b.password, email_confirm: true });
      if (error || !data.user) return json({ error: error?.message ?? "create_failed" }, 400);
      const { error: rErr } = await db.from("user_roles").insert({ user_id: data.user.id, role: b.role });
      if (rErr) throw rErr;
      return json({ ok: true, user_id: data.user.id });
    }
    if (b.action === "set_role") {
      if (b.user_id === u.user.id) return json({ error: "cannot_change_own_role" }, 400);
      const { error: delErr } = await db.from("user_roles").delete().eq("user_id", b.user_id);
      if (delErr) throw delErr;
      const { error: insErr } = await db.from("user_roles").insert({ user_id: b.user_id, role: b.role });
      if (insErr) throw insErr;
      return json({ ok: true });
    }
    if (b.action === "remove") {
      if (b.user_id === u.user.id) return json({ error: "cannot_remove_self" }, 400);
      const { error } = await db.from("user_roles").delete().eq("user_id", b.user_id);
      if (error) throw error;
      return json({ ok: true });
    }
    if (b.action === "client_bot_setup") {
      const clientUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/client-bot-webhook`;
      await clientTg("setWebhook", { url: clientUrl, secret_token: await clientWebhookSecret(), allowed_updates: ["message"] });
      return json({ ok: true });
    }
    const url = `${Deno.env.get("SUPABASE_URL")}/functions/v1/telegram-webhook`;
    await tg("setWebhook", { url, secret_token: await webhookSecret(), allowed_updates: ["callback_query", "message"] });
    return json({ ok: true });
  } catch (e) {
    console.error(e);
    return json({ error: String(e instanceof Error ? e.message : e) }, 500);
  }
});
