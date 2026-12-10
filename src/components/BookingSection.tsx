import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/i18n/LanguageContext";
import { Button } from "@/components/ui/button";
import { bookingSchema, busySlotsKey, createBooking, notifyTelegram, submitReceipt, type PendingPayment } from "@/lib/bookings";
import { useServices, quoteServices, formatPrice } from "@/lib/catalog";
import { supabase } from "@/integrations/supabase/client";
import { Checkbox } from "@/components/ui/checkbox";
import { fetchPublicPaymentInfo, publicPaymentKey } from "@/lib/bookings";
import { freeIntervals, nowInShop } from "@/lib/slots";
import { BANKS, bankLink } from "@/lib/banks";
import { CLIENT_BOT_ENABLED, clientBotLink } from "@/lib/telegram";

const BookingSection = () => {
  const { toast } = useToast();
  const { t, lang } = useLanguage();
  const catalog = useServices();
  const settings = useQuery({ queryKey: publicPaymentKey, queryFn: fetchPublicPaymentInfo, refetchInterval: 10000 });
  const queryClient = useQueryClient();
  const today = nowInShop().date;
  const maxDate = useMemo(() => {
    const value = new Date(`${today}T12:00:00Z`);
    value.setUTCDate(value.getUTCDate() + 60);
    return value.toISOString().slice(0, 10);
  }, [today]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [serviceIds, setServiceIds] = useState<string[]>([]);
  const [home, setHome] = useState(false);
  const [address, setAddress] = useState("");
  const chosen = (catalog.data ?? []).filter(s => serviceIds.includes(s.id));
  const quote = quoteServices(chosen, home, settings.data?.home_extra_minutes ?? 180);
  const [date, setDate] = useState(today);
  const [time, setTime] = useState("");
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);
  const [booked, setBooked] = useState("");
  const [now, setNow] = useState(() => new Date());
  const [payment, setPayment] = useState<(PendingPayment & { date: string; time: string }) | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [left, setLeft] = useState(0);
  const [reviewed, setReviewed] = useState(false);

  useEffect(() => {
    if (!payment) return;
    const tick = () => setLeft(Math.max(0, Math.floor((new Date(payment.expiresAt).getTime() - Date.now()) / 1000)));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [payment]);

  const [copied, setCopied] = useState(false);
  const copyRequisites = async () => {
    if (!payment) return;
    try {
      await navigator.clipboard.writeText(`${payment.amount} TJS\n${payment.requisites}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard unavailable */ }
  };

  const sendReceipt = async () => {
    if (!payment) return;
    if (!file) { toast({ title: t.booking.payNeedFile, variant: "destructive" }); return; }
    setSending(true);
    try {
      if (await submitReceipt(payment, file)) { setReviewed(true); void notifyTelegram(payment, "receipt"); }
      else toast({ title: t.booking.payExpired, variant: "destructive" });
    } catch { toast({ title: t.booking.payError, variant: "destructive" }); }
    finally { setSending(false); }
  };

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  const slotsQuery = useQuery({
    queryKey: busySlotsKey(date),
    queryFn: async () => { const { data, error } = await supabase.rpc("get_busy_intervals", { _date: date }); if (error) throw error; return data ?? []; },
    enabled: /^\d{4}-\d{2}-\d{2}$/.test(date),
    refetchInterval: 10000,
  });
  const slots = useMemo(() => freeIntervals(date, slotsQuery.data ?? [], quote.duration, now), [date, slotsQuery.data, quote.duration, now]);

  useEffect(() => {
    if (time && slotsQuery.data && !slots.includes(time)) setTime("");
  }, [time, slots, slotsQuery.data]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setBooked("");
    const parsed = bookingSchema.safeParse({
      client_name: name,
      client_phone: phone,
      service_name: chosen.map(s => s.name_ru).join(" + "),
      service_ids: chosen.map(s => s.id), is_home: home, address,
      booking_date: date,
      booking_time: time,
      comment,
    });
    if (!parsed.success || !slots.includes(time) || (home && address.trim().length < 5) || settings.isError || (home && !settings.data)) {
      toast({ title: t.booking.errorFields, variant: "destructive" });
      return;
    }

    setSending(true);
    try {
      const result = await createBooking(parsed.data);
      if (result.kind === "taken") {
        setTime("");
        toast({ title: t.booking.taken, variant: "destructive" });
      } else if (result.kind === "limit") {
        toast({ title: t.booking.limit, variant: "destructive" });
      } else {
        void notifyTelegram(result.payment, "new");
        setPayment({ ...result.payment, date: parsed.data.booking_date, time: parsed.data.booking_time });
        setFile(null); setReviewed(false);
        setName("");
        setPhone("");
        setServiceIds([]); setHome(false); setAddress("");
        setTime("");
        setComment("");
        toast({ title: t.booking.payTitle, description: t.booking.payBody.replace("{date}", parsed.data.booking_date).replace("{time}", parsed.data.booking_time) });
      }
      await queryClient.invalidateQueries({ queryKey: busySlotsKey(date) });
    } catch {
      toast({ title: t.booking.sendError, variant: "destructive" });
    } finally {
      setSending(false);
    }
  };

  return (
    <section id="booking" className="py-16 md:py-20 section-padding border-b border-border">
      <div className="max-w-[1120px] mx-auto grid md:grid-cols-[1fr_1.6fr] gap-10 md:gap-20">
        <div>
          <h2 className="section-title">{t.booking.title}</h2>
          <p className="text-muted-foreground mt-4 leading-relaxed max-w-xs">{t.booking.subtitle}</p>
        </div>
        {payment ? (
          <div className="space-y-5" aria-live="polite">
            {reviewed ? (<>
              <h3 className="font-display text-2xl">{t.booking.payReviewTitle}</h3>
              <p>{t.booking.payReviewBody.replace("{date}", payment.date).replace("{time}", payment.time)}</p>
              {CLIENT_BOT_ENABLED && (
                <div className="space-y-3 pt-2">
                  <p>{t.booking.remindAfterPay}</p>
                  <Button asChild size="lg" className="bg-accent text-accent-foreground hover:bg-accent/90 rounded-sm"><a href={clientBotLink(payment.token, lang)} target="_blank" rel="noopener">{t.booking.remindButton}</a></Button>
                  <p className="text-xs text-muted-foreground">{t.booking.remindStartHint}</p>
                </div>
              )}
            </>) : left === 0 ? <p role="alert">{t.booking.payExpired}</p> : (<>
              <h3 className="font-display text-2xl">{t.booking.payTitle}</h3>
              <p className="text-muted-foreground">{t.booking.payBody.replace("{date}", payment.date).replace("{time}", payment.time)}</p>
              <p>{t.booking.payAmount}: <strong>{payment.amount} TJS</strong></p>
              <div><p className="text-sm text-muted-foreground">{t.booking.payRequisites}</p><p className="whitespace-pre-line break-words">{payment.requisites || t.booking.payNoRequisites}</p></div>
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">{t.booking.payBankTitle}</p>
                <div className="flex flex-wrap gap-2">
                  {BANKS.map(bank => <Button key={bank.id} asChild variant="outline" className="rounded-sm"><a href={bankLink(bank)} rel="noopener">{bank.name}</a></Button>)}
                  <Button type="button" variant="outline" className="rounded-sm" onClick={() => void copyRequisites()}>{copied ? t.booking.payCopied : t.booking.payCopy}</Button>
                </div>
                <p className="text-xs text-muted-foreground">{t.booking.payBankHint}</p>
              </div>
              {CLIENT_BOT_ENABLED && (
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">{t.booking.remindHint}</p>
                  <Button asChild variant="outline" className="rounded-sm"><a href={clientBotLink(payment.token, lang)} target="_blank" rel="noopener">{t.booking.remindButton}</a></Button>
                </div>
              )}
              <p role="timer">{t.booking.payTimer}: <strong>{String(Math.floor(left / 60)).padStart(2, "0")}:{String(left % 60).padStart(2, "0")}</strong></p>
              <label className="block text-sm">{t.booking.payReceipt}<input type="file" accept="image/*" className="field mt-2" onChange={e => setFile(e.target.files?.[0] ?? null)} /></label>
              <Button type="button" variant="secondary" size="lg" disabled={sending} onClick={() => void sendReceipt()} className="bg-accent text-accent-foreground hover:bg-accent/90 rounded-sm">{sending ? t.booking.payUploading : t.booking.payPaid}</Button>
            </>)}
            <Button type="button" variant="ghost" onClick={() => setPayment(null)}>{t.booking.payNew}</Button>
          </div>
        ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid sm:grid-cols-2 gap-5">
            <div>
              <label htmlFor="booking-name" className="block text-sm mb-2">{t.booking.name}</label>
              <input id="booking-name" className="field" autoComplete="name" value={name} onChange={event => setName(event.target.value)} maxLength={100} required />
            </div>
            <div>
              <label htmlFor="booking-phone" className="block text-sm mb-2">{t.booking.phone}</label>
              <input id="booking-phone" className="field" type="tel" autoComplete="tel" placeholder="+992" value={phone} onChange={event => setPhone(event.target.value)} maxLength={25} required />
            </div>
          </div>
          <div>
            <fieldset><legend className="block text-sm mb-2">{t.commerce.services}</legend>
              {catalog.isError && <p role="alert">{t.commerce.error}</p>}
              {catalog.isPending && <p role="status">{t.commerce.loading}</p>}
              <div className="max-h-72 overflow-auto border-y border-border">
              {(catalog.data ?? []).map(item => <label key={item.id} className="flex gap-3 items-start py-3 border-b border-border text-sm">
                <Checkbox checked={serviceIds.includes(item.id)} onCheckedChange={checked => setServiceIds(ids => checked ? [...ids, item.id] : ids.filter(id => id !== item.id))} />
                <span className="flex-1">{lang === 'ru' ? item.name_ru : item.name_tg}</span><span className="shrink-0">{formatPrice(item.price)} · {item.duration_minutes} {t.commerce.minutes}</span>
              </label>)}
              </div>
            </fieldset>
            <p className="text-sm text-muted-foreground mt-3">{t.commerce.addOnSite}</p>
            <label className="flex gap-3 items-center mt-4"><Checkbox checked={home} onCheckedChange={v => setHome(v === true)} />{t.commerce.home}</label>
            {home && <label className="block text-sm mt-3">{t.commerce.address}<input className="field mt-2" required minLength={5} maxLength={500} value={address} onChange={e => setAddress(e.target.value)} autoComplete="street-address" /></label>}
            {chosen.length > 0 && <p className="mt-4">{t.commerce.total}: <strong>{formatPrice(quote.price)}</strong> · {quote.duration} {t.commerce.minutes}</p>}
            {settings.isError && <p role="alert">{t.commerce.error}</p>}
          </div>
          <div>
            <label htmlFor="booking-date" className="block text-sm mb-2">{t.booking.date}</label>
            <input id="booking-date" className="field" type="date" min={today} max={maxDate} value={date} onChange={event => { setDate(event.target.value); setTime(""); setBooked(""); }} required />
          </div>
          <fieldset>
            <legend className="text-sm mb-2">{t.booking.time}</legend>
            {!date ? <p className="text-sm text-muted-foreground">{t.booking.chooseDate}</p> :
              slotsQuery.isPending ? <p role="status" className="text-sm text-muted-foreground">{t.booking.loadingSlots}</p> :
              slotsQuery.isError ? <p role="alert" className="text-sm">{t.booking.slotsError}</p> :
              slots.length === 0 ? <p role="status" className="text-sm text-muted-foreground">{t.booking.noSlots}</p> : (
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {slots.map(slot => (
                    <Button key={slot} type="button" variant={time === slot ? "secondary" : "outline"} aria-pressed={time === slot} onClick={() => { setTime(slot); setBooked(""); }} className="px-2">
                      {slot}
                    </Button>
                  ))}
                </div>
              )}
          </fieldset>
          <div>
            <label htmlFor="booking-comment" className="block text-sm mb-2">{t.booking.comment} <span className="text-muted-foreground">· {t.booking.optional}</span></label>
            <textarea id="booking-comment" className="field min-h-[100px] resize-y" value={comment} onChange={event => setComment(event.target.value)} maxLength={1000} />
          </div>
          <Button type="submit" variant="secondary" size="lg" disabled={sending} className="bg-accent text-accent-foreground hover:bg-accent/90 rounded-sm w-full sm:w-auto">
            {sending ? t.booking.sending : t.booking.confirm}
          </Button>
          {booked && <p role="status" className="text-sm">{t.booking.bookedTitle} {booked}</p>}
          <p className="text-xs text-muted-foreground leading-relaxed">{t.booking.demoNote}</p>
        </form>
        )}
      </div>
    </section>
  );
};

export default BookingSection;
