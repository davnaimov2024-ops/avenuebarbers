import heroImage from "@/assets/hero-barber.jpg";
import { useLanguage } from "@/i18n/LanguageContext";

const HeroSection = () => {
  const { t } = useLanguage();

  const scrollToBooking = () => {
    document.getElementById("booking")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section className="relative min-h-screen flex flex-col bg-primary overflow-hidden">
      {/* Background Image — subject anchored bottom-left */}
      <div className="absolute inset-0">
        <img
          src={heroImage}
          alt={t.hero.alt}
          className="w-full h-full object-cover opacity-60"
          style={{ objectPosition: "left bottom" }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-primary/30 to-primary/80" />
        <div className="absolute inset-0 bg-gradient-to-t from-primary/60 via-transparent to-primary/30" />
      </div>

      {/* Title — spanning full width, right-aligned */}
      <div className="relative z-10 section-padding pt-32 md:pt-40">
        <div className="max-w-[1400px] mx-auto">
          <h1 className="font-display text-primary-foreground text-5xl sm:text-7xl md:text-[8rem] lg:text-[10rem] leading-[0.9] tracking-tight uppercase text-right">
            {t.hero.title.map((line, i) => (
              <span key={i} className="block">
                {line}
              </span>
            ))}
          </h1>
        </div>
      </div>

      {/* Price list — right-aligned in lower portion */}
      <div className="relative z-10 mt-auto section-padding pb-16 md:pb-24">
        <div className="max-w-[1400px] mx-auto flex justify-end">
          <div className="w-full max-w-md">
            {t.hero.services.map((service) => (
              <div
                key={service.name}
                className="flex justify-between items-center py-3 border-b border-primary-foreground/20"
              >
                <span className="font-display text-primary-foreground text-xl md:text-2xl uppercase tracking-wide">
                  {service.name}
                </span>
                {service.price ? (
                  <span className="font-display text-primary-foreground text-xl md:text-2xl">
                    {service.price}
                  </span>
                ) : (
                  <button
                    onClick={scrollToBooking}
                    className="font-body text-accent font-semibold text-sm uppercase tracking-widest hover:opacity-80 transition-opacity"
                  >
                    {t.hero.book}
                  </button>
                )}
              </div>
            ))}

            <button
              onClick={scrollToBooking}
              className="mt-8 w-full bg-accent text-accent-foreground font-body font-semibold text-sm uppercase tracking-widest py-4 hover:opacity-90 transition-opacity duration-200"
            >
              {t.hero.bookNow}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
