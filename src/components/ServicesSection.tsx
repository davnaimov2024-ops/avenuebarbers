import { ArrowUpRight } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { Button } from "@/components/ui/button";

const ServicesSection = () => {
  const { t } = useLanguage();
  return (
    <section id="services" className="py-16 md:py-20 section-padding border-b border-border">
      <div className="max-w-[1120px] mx-auto grid md:grid-cols-[1fr_1.6fr] gap-10 md:gap-20">
        <div><h2 className="section-title">{t.services.title}</h2><p className="text-muted-foreground text-sm mt-4">{t.services.currency}</p></div>
        <div className="border-t border-border">
          {t.services.items.map((service) => (
            <div key={service.name} className="flex items-center justify-between gap-4 py-5 border-b border-border">
              <div><h3 className="font-body text-base md:text-lg">{service.name}</h3><p className="text-muted-foreground text-xs mt-1">{service.duration}</p></div>
              <span className="text-base md:text-lg whitespace-nowrap tabular-nums">{service.price}</span>
            </div>
          ))}
          <Button asChild variant="ghost" className="mt-6 px-0 hover:bg-transparent hover:text-foreground/70"><a href="#booking">{t.services.book}<ArrowUpRight /></a></Button>
        </div>
      </div>
    </section>
  );
};
export default ServicesSection;
