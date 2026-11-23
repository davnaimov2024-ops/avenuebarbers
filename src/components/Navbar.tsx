import { useState } from "react";
import { Menu, X } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import LanguageSwitcher from "./LanguageSwitcher";
import Logo from "./Logo";
import { Button } from "@/components/ui/button";

const Navbar = () => {
  const [open, setOpen] = useState(false);
  const { t } = useLanguage();
  const links = [{ label: t.nav.services, href: "#services" }, { label: t.nav.gallery, href: "#gallery" }, { label: t.nav.testimonials, href: "#testimonials" }, { label: t.nav.contact, href: "#contact" }];
  return (
    <nav className="sticky top-0 z-50 bg-primary border-b border-border">
      <div className="section-padding max-w-[1280px] mx-auto flex items-center justify-between h-20 gap-4">
        <a href="#" aria-label="Avenue Barbers"><Logo className="w-[150px] h-[62px]" /></a>
        <div className="hidden lg:flex items-center gap-7">{links.map(link => <a key={link.href} href={link.href} className="text-sm text-muted-foreground hover:text-foreground">{link.label}</a>)}</div>
        <div className="flex items-center gap-3"><LanguageSwitcher /><Button asChild variant="outline" className="hidden md:inline-flex"><a href="#booking">{t.nav.book}</a></Button><Button variant="ghost" size="icon" onClick={() => setOpen(!open)} aria-label={t.nav.menu} aria-expanded={open} className="lg:hidden">{open ? <X /> : <Menu />}</Button></div>
      </div>
      {open && <div className="lg:hidden section-padding py-5 border-t border-border flex flex-col gap-5">{links.map(link => <a key={link.href} href={link.href} onClick={() => setOpen(false)}>{link.label}</a>)}<a href="#booking" onClick={() => setOpen(false)}>{t.nav.book}</a></div>}
    </nav>
  );
};
export default Navbar;
