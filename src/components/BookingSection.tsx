import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/i18n/LanguageContext";
import { Button } from "@/components/ui/button";
import { bookingSchema, busySlotsKey, createBooking, fetchBusySlots } from "@/lib/bookings";
import { freeSlots, nowInShop } from "@/lib/slots";

const BookingSection = () => {
  const { toast } = useToast();
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const today = nowInShop().date;
  const maxDate = useMemo(() => {
    const value = new Date(`${today}T12:00:00Z`);
    value.setUTCDate(value.getUTCDate() + 60);
    return value.toISOString().slice(0, 10);
  }, [today]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [service, setService] = useState("");
  const [date, setDate] = useState(today);
  const [time, setTime] = useState("");
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);
  const [booked, setBooked] = useState("");
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  const slotsQuery = useQuery({
    queryKey: busySlotsKey(date),
    queryFn: () => fetchBusySlots(date),
    enabled: /^\d{4}-\d{2}-\d{2}$/.test(date),
    refetchInterval: 10000,
  });
  const slots = useMemo(() => freeSlots(date, slotsQuery.data ?? [], now), [date, slotsQuery.data, now]);

  useEffect(() => {
    if (time && slotsQuery.data && !slots.includes(time)) setTime("");
  }, [time, slots, slotsQuery.data]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setBooked("");
    const parsed = bookingSchema.safeParse({
      client_name: name,
      client_phone: phone,
      service_name: service,
      booking_date: date,
      booking_time: time,
      comment,
    });
    if (!parsed.success || !slots.includes(time)) {
      toast({ title: t.booking.errorFields, variant: "destructive" });
      return;
    }

    setSending(true);
    try {
      const result = await createBooking(parsed.data);
      if (result === "taken") {
        setTime("");
        toast({ title: t.booking.taken, variant: "destructive" });
      } else {
        const description = t.booking.bookedBody
          .replace("{date}", parsed.data.booking_date)
          .replace("{time}", parsed.data.booking_time);
        setBooked(description);
        setName("");
        setPhone("");
        setService("");
        setTime("");
        setComment("");
        toast({ title: t.booking.bookedTitle, description });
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
            <label htmlFor="booking-service" className="block text-sm mb-2">{t.booking.service}</label>
            <select id="booking-service" className="field" value={service} onChange={event => setService(event.target.value)} required>
              <option value="">{t.booking.chooseService}</option>
              {t.services.items.map((item, index) => <option key={index} value={item.name}>{item.name}</option>)}
            </select>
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
            {sending ? t.booking.sending : t.booking.confirm}<ArrowUpRight />
          </Button>
          {booked && <p role="status" className="text-sm">{t.booking.bookedTitle} {booked}</p>}
          <p className="text-xs text-muted-foreground leading-relaxed">{t.booking.demoNote}</p>
        </form>
      </div>
    </section>
  );
};

export default BookingSection;
