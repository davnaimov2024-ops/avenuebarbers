import { Clock, ArrowRight } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";

const ServicesSection = () => {
  const { t } = useLanguage();

  const scrollToBooking = () => {
    document.getElementById("booking")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section id="services" className="py-24 section-padding bg-secondary">
      <div className="max-w-[1400px] mx-auto">
        <h2 className="font-display text-foreground text-5xl md:text-7xl uppercase tracking-tight">
          {t.services.title}
        </h2>
        <p className="font-body text-muted-foreground mt-4 max-w-lg">{t.services.subtitle}</p>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-px mt-16 bg-muted-foreground/20">
          {t.services.items.map((service) => (
            <div
              key={service.name}
              className="bg-secondary p-8 group hover:bg-muted transition-colors duration-200"
            >
              <div className="flex justify-between items-start mb-4">
                <h3 className="font-display text-foreground text-2xl uppercase tracking-wide">
                  {service.name}
                </h3>
                <span className="font-display text-accent text-2xl whitespace-nowrap ml-3">
                  {service.price}
                </span>
              </div>
              <div className="flex items-center gap-2 mb-4">
                <Clock size={14} className="text-muted-foreground" />
                <span className="font-body text-muted-foreground text-sm">{service.duration}</span>
              </div>
              <p className="font-body text-muted-foreground text-sm leading-relaxed mb-6">
                {service.description}
              </p>
              <button
                onClick={scrollToBooking}
                className="flex items-center gap-2 font-body text-sm font-medium text-foreground hover:text-accent transition-colors duration-200 uppercase tracking-wider"
              >
                {t.services.book} <ArrowRight size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default ServicesSection;
