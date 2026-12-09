import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { staffCall, type StaffMember } from "@/lib/bookings";
import { useLanguage } from "@/i18n/LanguageContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const staffKey = ["staff"] as const;
const tgKey = ["staff_telegram_ids"] as const;

export default function AdminStaff() {
  const { t } = useLanguage(); const a = t.admin; const qc = useQueryClient();
  const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  const me = useQuery({ queryKey: ["me"], queryFn: async () => (await supabase.auth.getUser()).data.user?.id ?? null });
  const staff = useQuery({ queryKey: staffKey, queryFn: async () => (await staffCall<{ staff: StaffMember[] }>({ action: "list" })).staff });
  const tg = useQuery({ queryKey: tgKey, queryFn: async () => { const { data, error } = await supabase.from("staff_telegram_ids").select("*").order("created_at"); if (error) throw error; return data; } });
  async function run(fn: () => Promise<unknown>, ok: string = a.settingsSaved) {
    setBusy(true); setMsg("");
    try { await fn(); setMsg(ok); await qc.invalidateQueries({ queryKey: staffKey }); await qc.invalidateQueries({ queryKey: tgKey }); }
    catch { setMsg(a.staffError); } finally { setBusy(false); }
  }
  function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget); const form = e.currentTarget;
    void run(async () => { await staffCall({ action: "create", email: String(f.get("email")), password: String(f.get("password")), role: String(f.get("role")) === "admin" ? "admin" : "manager" }); form.reset(); }, a.staffCreated);
  }
  function addTg(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget); const form = e.currentTarget;
    void run(async () => { const { error } = await supabase.from("staff_telegram_ids").insert({ telegram_user_id: Number(f.get("id")), label: String(f.get("label")).trim() }); if (error) throw error; form.reset(); });
  }
  return <section className="space-y-10">
    <div>
      <h2 className="font-display text-2xl mb-4">{a.staffTitle}</h2>
      {staff.isPending ? <p role="status">{a.loading}</p> : staff.isError ? <p role="alert">{a.staffError}</p> :
        <ul>{staff.data.map(m => <li key={m.user_id + m.role} className="border-t border-border py-3 flex flex-wrap justify-between gap-3 items-center">
          <span className="break-all">{m.email} · {m.role === "admin" ? a.roleAdmin : a.roleManager}</span>
          {m.user_id !== me.data && <span className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={busy} onClick={() => void run(() => staffCall({ action: "set_role", user_id: m.user_id, role: m.role === "admin" ? "manager" : "admin" }))}>{m.role === "admin" ? a.staffMakeManager : a.staffMakeAdmin}</Button>
            <Button variant="outline" disabled={busy} onClick={() => void run(() => staffCall({ action: "remove", user_id: m.user_id }))}>{a.staffRemove}</Button>
          </span>}
        </li>)}</ul>}
      <form onSubmit={create} className="mt-6 space-y-3 max-w-sm"><h3 className="font-medium">{a.staffCreateTitle}</h3>
        <label className="block text-sm">{a.email}<Input name="email" type="email" required maxLength={255} /></label>
        <label className="block text-sm">{a.staffPassword}<Input name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" /></label>
        <label className="block text-sm">{a.staffRole}<select name="role" className="field mt-1" defaultValue="manager"><option value="manager">{a.roleManagerHint}</option><option value="admin">{a.roleAdminHint}</option></select></label>
        <Button type="submit" variant="outline" disabled={busy}>{a.staffCreate}</Button></form>
    </div>
    <div>
      <h2 className="font-display text-2xl mb-2">{a.tgTitle}</h2><p className="text-sm text-muted-foreground mb-4">{a.tgHint}</p>
      {tg.isError && <p role="alert">{a.staffError}</p>}
      <ul>{tg.data?.map(r => <li key={r.telegram_user_id} className="border-t border-border py-3 flex flex-wrap justify-between gap-3 items-center"><span>{r.label} · {r.telegram_user_id}</span><Button variant="outline" disabled={busy} onClick={() => void run(async () => { const { error } = await supabase.from("staff_telegram_ids").delete().eq("telegram_user_id", r.telegram_user_id); if (error) throw error; })}>{a.staffRemove}</Button></li>)}</ul>
      <form onSubmit={addTg} className="mt-4 flex flex-wrap gap-3 items-end">
        <label className="text-sm">{a.tgId}<Input name="id" type="number" required min="1" /></label>
        <label className="text-sm">{a.tgLabel}<Input name="label" required maxLength={100} /></label>
        <Button type="submit" variant="outline" disabled={busy}>{a.tgAdd}</Button></form>
      <Button className="mt-4" variant="outline" disabled={busy} onClick={() => void run(() => staffCall({ action: "telegram_setup" }), a.tgSetupDone)}>{a.tgSetup}</Button>
      <Button className="mt-4 ml-3" variant="outline" disabled={busy} onClick={() => void run(() => staffCall({ action: "client_bot_setup" }), a.tgSetupDone)}>{a.clientBotSetup}</Button>
    </div>
    {msg && <p role="status">{msg}</p>}
  </section>;
}
