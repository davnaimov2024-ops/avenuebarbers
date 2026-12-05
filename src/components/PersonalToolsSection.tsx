import { useState, type FormEvent } from 'react';
import { useTools, formatPrice, type Tool } from '@/lib/catalog';
import { useLanguage } from '@/i18n/LanguageContext';
import { supabase } from '@/integrations/supabase/client';
import { normalizePhone } from '@/lib/bookings';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';

export default function PersonalToolsSection() {
  const { t, lang } = useLanguage(); const c = t.commerce;
  const query = useTools();
  const [product, setProduct] = useState<Tool | null>(null);
  const [name, setName] = useState(''); const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false); const [sent, setSent] = useState(false); const [error, setError] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault(); if (!product || !name.trim() || !normalizePhone(phone)) { setError(true); return; }
    setBusy(true); setError(false);
    try { const { data, error } = await supabase.rpc('create_tool_order', { _product: product.id, _name: name.trim(), _phone: phone }); if (error || !data) throw error; setSent(true); }
    catch { setError(true); } finally { setBusy(false); }
  }
  return <section id="personal-tools" className="py-16 md:py-20 section-padding border-b border-border">
    <div className="max-w-[1120px] mx-auto">
      <h2 className="section-title">{c.tools}</h2><p className="text-muted-foreground mt-4 mb-8">{c.stored}</p>
      {query.isPending ? <p role="status">{c.loading}</p> : query.isError ? <p role="alert">{c.error}</p> : !query.data?.length ? <p className="text-muted-foreground">{c.empty}</p> :
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">{query.data.map(item => <article key={item.id} className="border border-border rounded-sm overflow-hidden">
          {item.image_url && <img src={item.image_url} alt={lang === 'ru' ? item.name_ru : item.name_tg} className="w-full aspect-square object-contain" loading="lazy" />}
          <div className="p-5"><h3 className="font-display text-xl break-words">{lang === 'ru' ? item.name_ru : item.name_tg}</h3><p className="text-sm text-muted-foreground mt-2 break-words">{lang === 'ru' ? item.description_ru : item.description_tg}</p><p className="my-4">{formatPrice(item.price)}</p><Button variant="outline" onClick={() => { setProduct(item); setName(''); setPhone(''); setSent(false); setError(false); }}>{c.order}</Button></div>
        </article>)}</div>}
      <Dialog open={!!product} onOpenChange={open => { if (!open) setProduct(null); }}><DialogContent><DialogTitle>{sent ? c.orderSent : c.orderTitle}</DialogTitle><DialogDescription>{sent ? c.orderBody : product ? `${lang === 'ru' ? product.name_ru : product.name_tg} · ${formatPrice(product.price)}` : ''}</DialogDescription>
        {sent ? <Button variant="outline" onClick={() => setProduct(null)}>{c.close}</Button> : <form onSubmit={submit} className="space-y-4"><label className="block">{t.booking.name}<Input required maxLength={100} autoComplete="name" value={name} onChange={e => setName(e.target.value)} /></label><label className="block">{t.booking.phone}<Input required type="tel" maxLength={25} autoComplete="tel" value={phone} onChange={e => setPhone(e.target.value)} /></label>{error && <p role="alert">{c.error}</p>}<Button disabled={busy} type="submit" variant="outline">{busy ? t.booking.sending : c.order}</Button></form>}
      </DialogContent></Dialog>
    </div>
  </section>;
}
