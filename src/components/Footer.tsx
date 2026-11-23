import { useLanguage } from "@/i18n/LanguageContext";
import Logo from "./Logo";
import { contacts } from "@/lib/contacts";

const Footer = () => {
  const { t } = useLanguage();
  return (
    <footer className="section-padding pt-12 pb-28 md:pb-12 bg-primary">
      <div className="max-w-[1120px] mx-auto grid md:grid-cols-[1fr_1.6fr] gap-8 md:gap-20">
        <a href="#" aria-label="Avenue Barbers"><Logo className="w-[190px] h-[79px]" /></a>
        <div className="text-sm space-y-3 text-muted-foreground"><p>{t.contact.address1}</p><p>{t.contact.address2}</p><div className="flex flex-wrap gap-x-6 gap-y-2">{contacts.phones.map(phone => <a key={phone.href} href={phone.href} className="hover:text-foreground">{phone.label}</a>)}</div><div className="flex flex-wrap gap-x-6 gap-y-2"><a href={contacts.instagram} target="_blank" rel="noopener noreferrer" className="hover:text-foreground">@avenuebarbers_tj</a><a href={contacts.facebook} target="_blank" rel="noopener noreferrer" className="hover:text-foreground">Facebook · Avenuebarbers</a></div></div>
      </div>
      <div className="max-w-[1120px] mx-auto border-t border-border mt-10 pt-6 text-xs text-muted-foreground">© {new Date().getFullYear()} Avenue Barbers. {t.footer.rights}</div>
    </footer>
  );
};
export default Footer;
