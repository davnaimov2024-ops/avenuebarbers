import { ArrowUpRight, MapPin, Phone } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { contacts } from "@/lib/contacts";
import { Button } from "@/components/ui/button";

const ContactSection = () => {
  const { t } = useLanguage();
  return (
    <section id="contact" className="py-16 md:py-20 section-padding border-b border-border">
      <div className="max-w-[1120px] mx-auto grid md:grid-cols-[1fr_1.6fr] gap-10 md:gap-20">
        <h2 className="section-title">{t.contact.title}</h2>
        <div className="space-y-8">
          <div className="flex items-start gap-4"><MapPin size={20} className="mt-1 shrink-0 text-muted-foreground" /><div><p className="text-lg">{t.contact.address1}</p><p className="text-muted-foreground mt-2 text-sm">{t.contact.address2}</p><Button asChild variant="ghost" className="px-0 mt-3 hover:bg-transparent hover:text-muted-foreground"><a href={contacts.map} target="_blank" rel="noopener noreferrer">{t.contact.mapLink}<ArrowUpRight /></a></Button></div></div>
          <div className="flex items-start gap-4"><Phone size={20} className="mt-1 shrink-0 text-muted-foreground" /><div className="space-y-2">{contacts.phones.map(phone => <a key={phone.href} href={phone.href} className="block text-xl hover:underline">{phone.label}</a>)}<p className="text-muted-foreground text-sm">{t.contact.phoneNote}</p></div></div>
          <div className="flex flex-wrap gap-x-8 gap-y-3 text-sm"><a href={contacts.instagram} target="_blank" rel="noopener noreferrer" className="hover:underline">Instagram · @avenuebarbers_tj</a><a href={contacts.facebook} target="_blank" rel="noopener noreferrer" className="hover:underline">Facebook · Avenuebarbers</a></div>
        </div>
      </div>
    </section>
  );
};
export default ContactSection;
