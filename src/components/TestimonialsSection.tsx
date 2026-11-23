import { useLanguage } from "@/i18n/LanguageContext";

const TestimonialsSection = () => {
  const { t } = useLanguage();
  return (
    <section id="testimonials" className="py-16 md:py-20 section-padding border-b border-border">
      <div className="max-w-[1120px] mx-auto"><h2 className="section-title">{t.testimonials.title}</h2><div className="grid md:grid-cols-2 gap-x-16 gap-y-8 mt-10">{t.testimonials.items.map(item => <figure key={item.name} className="border-t border-border pt-6"><blockquote className="font-display text-lg leading-relaxed">«{item.text}»</blockquote><figcaption className="text-sm text-muted-foreground mt-4">{item.name}</figcaption></figure>)}</div></div>
    </section>
  );
};
export default TestimonialsSection;
