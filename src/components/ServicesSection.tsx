import { useLanguage } from "@/i18n/LanguageContext";
import { useServices, formatPrice } from "@/lib/catalog";
import { Button } from "@/components/ui/button";

const ServicesSection = () => {
  const { t, lang } = useLanguage();
  const query = useServices();
  return (
    <section id="services" className="py-16 md:py-20 section-padding border-b border-border">
      <div className="max-w-[1120px] mx-auto grid md:grid-cols-[1fr_1.6fr] gap-10 md:gap-20">
        <div><h2 className="section-title">{t.services.title}</h2><p className="text-muted-foreground text-sm mt-4">{t.services.currency}</p></div>
        <div className="border-t border-border">
          {query.isError && <p role="alert">{t.commerce.error}</p>}
          {query.isPending && <p role="status">{t.commerce.loading}</p>}
          {query.data?.length === 0 && <p>{t.commerce.serviceEmpty}</p>}
          {(query.data ?? []).map(service => (
            <div key={service.id} className="flex items-center justify-between gap-4 py-5 border-b border-border">
              <div className="min-w-0"><h3 className="font-body text-base md:text-lg break-words">{lang === "ru" ? service.name_ru : service.name_tg}</h3></div>
              <span className="text-base md:text-lg whitespace-nowrap tabular-nums shrink-0">{formatPrice(service.price)}</span>
            </div>
          ))}
          <Button asChild variant="ghost" className="mt-6 px-0 hover:bg-transparent hover:text-foreground/70"><a href="#booking">{t.services.book}</a></Button>
        </div>
      </div>
    </section>
  );
};
export default ServicesSection;
