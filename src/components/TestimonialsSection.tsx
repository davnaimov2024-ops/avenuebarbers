import { useLanguage } from "@/i18n/LanguageContext";
import { useReviews } from "@/hooks/use-reviews";
import { localizeReview } from "@/lib/reviews";
import ReviewForm from "./ReviewForm";
import { Button } from "@/components/ui/button";

const TestimonialsSection = () => {
  const { t, lang } = useLanguage();
  const { data: reviews = [], isPending, isError, refetch } = useReviews();
  return (
    <section id="testimonials" className="py-16 md:py-20 section-padding border-b border-border">
      <div className="max-w-[1120px] mx-auto"><h2 className="section-title">{t.testimonials.title}</h2>{isPending ? <p className="mt-10 text-muted-foreground" role="status">{t.testimonials.loading}</p> : isError ? <div className="mt-10" role="alert"><p>{t.testimonials.loadError}</p><Button variant="ghost" onClick={() => void refetch()}>{t.testimonials.retry}</Button></div> : reviews.length === 0 ? <p className="mt-10 text-muted-foreground">{t.testimonials.empty}</p> : <div className="grid md:grid-cols-2 gap-x-16 gap-y-8 mt-10">{reviews.map(review => { const item = localizeReview(review, lang); return <figure key={item.id} className="border-t border-border pt-6"><blockquote className="font-display text-lg leading-relaxed">«{item.text}»</blockquote><figcaption className="text-sm text-muted-foreground mt-4">{item.name}</figcaption></figure>; })}</div>}<ReviewForm /></div>
    </section>
  );
};
export default TestimonialsSection;
