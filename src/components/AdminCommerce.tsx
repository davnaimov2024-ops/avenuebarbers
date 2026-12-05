import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useServices, useTools, servicesKey, toolsKey, ordersKey, formatPrice, type Service, type Tool } from '@/lib/catalog';
import { fetchPaymentSettings, paymentSettingsKey } from '@/lib/bookings';
import { useLanguage } from '@/i18n/LanguageContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';

type Mode = 'services' | 'tools' | 'orders' | 'settings';
type Editor = { id?: string; name_ru: string; name_tg: string; price: string; duration_minutes: number; active: boolean; premium: boolean; sort_order: number; description_ru: string; description_tg: string; image_url: string };
const blank: Editor = { name_ru: '', name_tg: '', price: '', duration_minutes: 40, active: false, premium: false, sort_order: 20, description_ru: '', description_tg: '', image_url: '' };
export default function AdminCommerce({ mode }: { mode: Mode }) {
  const { t, lang } = useLanguage(); const c = t.commerce; const qc = useQueryClient();
  const services = useServices(true); const tools = useTools(true);
  const [editor, setEditor] = useState<Editor | null>(null); const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
  const orders = useQuery({ queryKey: ordersKey, enabled: mode === 'orders', queryFn: async () => { const { data, error } = await supabase.from('tool_orders').select('*').order('created_at', { ascending: false }); if (error) throw error; return data; }, refetchInterval: 10000 });
  const settings = useQuery({ queryKey: paymentSettingsKey, queryFn: fetchPaymentSettings });
  function open(item?: Service | Tool) {
    setMessage(''); setEditor(item ? { ...blank, ...item, price: item.price?.toString() ?? '', ...('image_url' in item ? { image_url: item.image_url ?? '' } : {}) } : { ...blank });
  }
  async function save(e: FormEvent) {
    e.preventDefault(); if (!editor) return; setBusy(true); setMessage('');
    try {
      const common = { name_ru: editor.name_ru.trim(), name_tg: editor.name_tg.trim(), price: editor.price === '' ? null : Number(editor.price), active: editor.active, sort_order: editor.sort_order };
      if (common.active && (!common.price || common.price <= 0)) throw new Error('invalid_price');
      if (mode === 'services') {
        const row = { ...common, duration_minutes: editor.duration_minutes, premium: editor.premium };
        const { error } = editor.id ? await supabase.from('services').update(row).eq('id', editor.id) : await supabase.from('services').insert(row); if (error) throw error;
        await qc.invalidateQueries({ queryKey: servicesKey });
      } else {
        const row = { ...common, description_ru: editor.description_ru, description_tg: editor.description_tg, image_url: editor.image_url || null };
        const { error } = editor.id ? await supabase.from('personal_tools').update(row).eq('id', editor.id) : await supabase.from('personal_tools').insert(row); if (error) throw error;
        await qc.invalidateQueries({ queryKey: toolsKey });
      }
      setEditor(null); setMessage(c.saved);
    } catch { setMessage(c.error); } finally { setBusy(false); }
  }
  async function saveSettings(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form = new FormData(e.currentTarget); setBusy(true);
    try { const { error } = await supabase.from('payment_settings').update({ deposit_amount: Number(form.get('amount')), requisites: String(form.get('requisites')), home_extra_minutes: Number(form.get('extra')) }).eq('id', 1); if (error) throw error; await qc.invalidateQueries({ queryKey: paymentSettingsKey }); setMessage(c.saved); }
    catch { setMessage(c.error); } finally { setBusy(false); }
  }
  const rows = mode === 'services' ? services.data : tools.data;
  const query = mode === 'services' ? services : tools;
  return <section>
    <h2 className="font-display text-2xl mb-5">{mode === 'services' ? c.services : mode === 'tools' ? c.tools : mode === 'orders' ? c.orders : t.admin.settingsTitle}</h2>
    {mode === 'settings' ? settings.isError ? <p role="alert">{c.error}</p> : !settings.data ? <p>{c.loading}</p> : <form key={`${settings.data.deposit_amount}-${settings.data.home_extra_minutes}-${settings.data.requisites}`} onSubmit={saveSettings} className="space-y-4 max-w-lg">
      <label className="block">{t.admin.settingsAmount}<Input name="amount" type="number" min="1" step="0.01" required defaultValue={settings.data.deposit_amount} /></label><label className="block">{t.admin.settingsRequisites}<textarea name="requisites" className="field" maxLength={2000} defaultValue={settings.data.requisites} /></label><label className="block">{c.homeExtra}<Input name="extra" type="number" min="0" max="480" required defaultValue={settings.data.home_extra_minutes} /></label><Button type="submit" variant="outline" disabled={busy}>{c.save}</Button>
    </form> : mode === 'orders' ? <>
      {orders.isError && <p role="alert">{c.error}</p>}{orders.isPending && <p>{c.loading}</p>}
      {orders.data?.length === 0 && <p>{t.admin.bookingsEmpty}</p>}
      {orders.data?.map(order => <article key={order.id} className="border-t border-border py-5 space-y-3"><p>{new Date(order.created_at).toLocaleString(lang === 'ru' ? 'ru-RU' : 'tg-TJ', { timeZone: 'Asia/Dushanbe' })}</p><p>{order.client_name} · <a className="underline" href={`tel:${order.client_phone}`}>{order.client_phone}</a></p><p>{lang === 'ru' ? order.product_name_ru : order.product_name_tg} · {formatPrice(order.price)}</p><p>{order.status === 'new' ? c.newOrder : order.status === 'completed' ? c.completedOrder : c.cancelledOrder}</p>{order.status === 'new' && <div className="flex gap-2">{(['completed', 'cancelled'] as const).map(status => <Button key={status} variant="outline" disabled={busy} onClick={async () => { setBusy(true); const { error } = await supabase.from('tool_orders').update({ status }).eq('id', order.id); setMessage(error ? c.error : c.saved); await qc.invalidateQueries({ queryKey: ordersKey }); setBusy(false); }}>{status === 'completed' ? t.admin.complete : t.admin.cancelBooking}</Button>)}</div>}</article>)}
    </> : <>
      <Button variant="outline" onClick={() => open()}>{c.add}</Button>
      {query.isError && <p role="alert">{c.error}</p>}{query.isPending && <p>{c.loading}</p>}
      {(rows ?? []).map(item => <div key={item.id} className="flex flex-wrap items-center justify-between gap-4 py-4 border-b border-border"><div className="min-w-0 flex-1"><p className="break-words">{lang === 'ru' ? item.name_ru : item.name_tg}</p><p className="text-sm text-muted-foreground">{item.price === null ? c.draft : formatPrice(item.price)} · {item.active ? c.active : c.draft}{'duration_minutes' in item && ` · ${item.duration_minutes} ${c.minutes}`}</p></div><Button variant="outline" onClick={() => open(item)}>{c.edit}</Button></div>)}
    </>}
    {message && <p role="status" className="mt-4">{message}</p>}
    <Dialog open={!!editor} onOpenChange={open => { if (!open) setEditor(null); }}><DialogContent className="max-h-[90vh] overflow-auto"><DialogTitle>{mode === 'services' ? c.services : c.tools}</DialogTitle><DialogDescription>{c.nameRu} / {c.nameTg}</DialogDescription>{editor && <form onSubmit={save} className="space-y-3">
      <label className="block text-sm">{c.nameRu}<Input required maxLength={200} value={editor.name_ru} onChange={e => setEditor({ ...editor, name_ru: e.target.value })} /></label><label className="block text-sm">{c.nameTg}<Input required maxLength={200} value={editor.name_tg} onChange={e => setEditor({ ...editor, name_tg: e.target.value })} /></label><label className="block text-sm">{c.price}<Input type="number" min="0.01" step="0.01" required={editor.active} value={editor.price} onChange={e => setEditor({ ...editor, price: e.target.value })} /></label>
      {mode === 'services' ? <><label className="block text-sm">{c.duration}<Input type="number" min="1" max="720" required value={editor.duration_minutes} onChange={e => setEditor({ ...editor, duration_minutes: Number(e.target.value) })} /></label><label className="flex gap-3 items-center"><Checkbox checked={editor.premium} onCheckedChange={v => setEditor({ ...editor, premium: v === true })} />{c.premium}</label></> : <><label className="block text-sm">{c.descriptionRu}<textarea className="field" maxLength={2000} value={editor.description_ru} onChange={e => setEditor({ ...editor, description_ru: e.target.value })} /></label><label className="block text-sm">{c.descriptionTg}<textarea className="field" maxLength={2000} value={editor.description_tg} onChange={e => setEditor({ ...editor, description_tg: e.target.value })} /></label><label className="block text-sm">{c.image}<Input type="url" pattern="https://.*" value={editor.image_url} onChange={e => setEditor({ ...editor, image_url: e.target.value })} /></label></>}
      <label className="block text-sm">{c.sort}<Input type="number" required value={editor.sort_order} onChange={e => setEditor({ ...editor, sort_order: Number(e.target.value) })} /></label><label className="flex gap-3 items-center"><Checkbox checked={editor.active} onCheckedChange={v => setEditor({ ...editor, active: v === true })} />{c.active}</label><Button type="submit" variant="outline" disabled={busy}>{c.save}</Button>{message && <p role="alert">{message}</p>}
    </form>}</DialogContent></Dialog>
  </section>;
}
