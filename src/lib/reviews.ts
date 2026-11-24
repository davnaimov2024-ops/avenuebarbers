import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import type { Lang } from "@/i18n/translations";

export type Review = Tables<"reviews">;
export const reviewsKey = ["reviews"] as const;

export function localizeReview(review: Review, lang: Lang) {
  return { id: review.id, name: lang === "tg" ? review.name_tg : review.name_ru, text: lang === "tg" ? review.text_tg : review.text_ru };
}

export async function fetchReviews() {
  const rows: Review[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await supabase.from("reviews").select("*").order("sort_order").order("created_at").order("id").range(offset, offset + 499);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 500) return rows;
  }
}

export async function deleteReview(id: string) {
  const { data, error } = await supabase.from("reviews").delete().eq("id", id).select("id");
  if (error) throw error;
  if (data.length !== 1) throw new Error("Review deletion was not authorized or the review no longer exists");
}