import { useState, type FormEvent } from "react";
import { ArrowUpRight } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/i18n/LanguageContext";
import { Button } from "@/components/ui/button";
import { isValidBooking } from "@/lib/booking";

const BookingSection = () => {
  const { toast } = useToast();
  const { t } = useLanguage();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [service, setService] = useState("");
  const [comment, setComment] = useState("");
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!isValidBooking(name, phone, service)) {
      toast({ title: t.booking.errorFields, variant: "destructive" });
      return;
    }
    toast({ title: t.booking.successTitle, description: t.booking.successBody });
  };
  return (
    <section id="booking" className="py-16 md:py-20 section-padding border-b border-border">
      <div className="max-w-[1120px] mx-auto grid md:grid-cols-[1fr_1.6fr] gap-10 md:gap-20">
        <div><h2 className="section-title">{t.booking.title}</h2><p className="text-muted-foreground mt-4 leading-relaxed max-w-xs">{t.booking.subtitle}</p></div>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid sm:grid-cols-2 gap-5">
            <div><label htmlFor="booking-name" className="block text-sm mb-2">{t.booking.name}</label><input id="booking-name" className="field" autoComplete="name" value={name} onChange={e => setName(e.target.value)} maxLength={100} required /></div>
            <div><label htmlFor="booking-phone" className="block text-sm mb-2">{t.booking.phone}</label><input id="booking-phone" className="field" type="tel" autoComplete="tel" placeholder="+992" value={phone} onChange={e => setPhone(e.target.value)} maxLength={25} required /></div>
          </div>
          <div><label htmlFor="booking-service" className="block text-sm mb-2">{t.booking.service}</label><select id="booking-service" className="field" value={service} onChange={e => setService(e.target.value)} required><option value="">{t.booking.chooseService}</option>{t.services.items.map((s, i) => <option key={i} value={String(i)}>{s.name}</option>)}</select></div>
          <div><label htmlFor="booking-comment" className="block text-sm mb-2">{t.booking.comment} <span className="text-muted-foreground">· {t.booking.optional}</span></label><textarea id="booking-comment" className="field min-h-[100px] resize-y" value={comment} onChange={e => setComment(e.target.value)} maxLength={1000} /></div>
          <Button type="submit" variant="secondary" size="lg" className="bg-accent text-accent-foreground hover:bg-accent/90 rounded-sm w-full sm:w-auto">{t.booking.confirm}<ArrowUpRight /></Button>
          <p className="text-xs text-muted-foreground leading-relaxed">{t.booking.demoNote}</p>
        </form>
      </div>
    </section>
  );
};
export default BookingSection;
