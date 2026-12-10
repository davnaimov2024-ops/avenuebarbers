import { FormEvent, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { reviewSchema, reviewsKey, submitReview } from "@/lib/reviews";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const ReviewForm = () => {
  const { t } = useLanguage();
  const qc = useQueryClient();
  const f = t.testimonials.form;
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [rating, setRating] = useState(5);
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error" | "invalid">("idle");

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = reviewSchema.safeParse({ name, rating, text });
    if (!parsed.success) { setStatus("invalid"); return; }
    setStatus("sending");
    try { await submitReview(parsed.data); setName(""); setText(""); setRating(5); setStatus("sent"); void qc.invalidateQueries({ queryKey: reviewsKey }); }
    catch { setStatus("error"); }
  };

  return (
    <form onSubmit={onSubmit} className="mt-14 border-t border-border pt-8 max-w-xl flex flex-col gap-4">
      <h3 className="font-display text-xl">{f.title}</h3>
      <label className="text-sm">{f.name}<Input value={name} maxLength={80} onChange={e => setName(e.target.value)} className="mt-1" /></label>
      <div className="text-sm"><span>{f.rating}</span>
        <div className="flex gap-1 mt-1" role="radiogroup" aria-label={f.rating}>
          {[1, 2, 3, 4, 5].map(n => (
            <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n}`} onClick={() => setRating(n)} className="p-1">
              <Star className={`h-6 w-6 ${n <= rating ? "fill-foreground text-foreground" : "text-muted-foreground"}`} />
            </button>
          ))}
        </div>
      </div>
      <label className="text-sm">{f.text}<Textarea value={text} maxLength={1000} onChange={e => setText(e.target.value)} className="mt-1" rows={4} /></label>
      <Button type="submit" variant="outline" disabled={status === "sending"} className="self-start">{status === "sending" ? f.sending : f.submit}</Button>
      {status === "sent" && <p role="status" className="text-sm">{f.sent}</p>}
      {status === "error" && <p role="alert" className="text-sm">{f.error}</p>}
      {status === "invalid" && <p role="alert" className="text-sm">{f.invalid}</p>}
    </form>
  );
};
export default ReviewForm;
