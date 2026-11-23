import heroImage from "@/assets/hero-barber.jpg";
import { useLanguage } from "@/i18n/LanguageContext";
import { Button } from "@/components/ui/button";
import { ArrowUpRight } from "lucide-react";

const HeroSection = () => {
  const { t } = useLanguage();
  return (
    <section className="relative min-h-[530px] md:min-h-[480px] flex items-center bg-primary overflow-hidden">
      <img src={heroImage} alt={t.hero.alt} className="absolute inset-0 w-full h-full object-cover object-left-bottom" />
      <div className="absolute inset-0 hero-surface" />
      <div className="relative section-padding w-full max-w-[1280px] mx-auto py-20 md:py-14">
        <p className="text-sm text-primary-foreground/70 mb-6">{t.hero.location}</p>
        <h1 className="font-display text-5xl md:text-7xl leading-[1.08] text-primary-foreground">Avenue<br />Barbers</h1>
        <blockquote className="max-w-[440px] text-xl md:text-2xl leading-relaxed font-display text-primary-foreground/90 mt-8">«{t.hero.quote}»</blockquote>
        <Button asChild variant="secondary" size="lg" className="mt-9 bg-accent text-accent-foreground hover:bg-accent/90 rounded-sm">
          <a href="#booking">{t.hero.bookNow}<ArrowUpRight /></a>
        </Button>
      </div>
    </section>
  );
};
export default HeroSection;
