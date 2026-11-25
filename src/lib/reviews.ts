import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import type { Lang } from "@/i18n/translations";

export type Review = Tables<"reviews">;
export const reviewsKey = ["reviews"] as const;
export const adminReviewsKey = ["reviews", "admin"] as const;

export const reviewSchema = z.object({
  name: z.string().trim().min(1).max(80),
  rating: z.number().int().min(1).max(5),
  text: z.string().trim().min(1).max(1000),
});
export type ReviewInput = z.infer<typeof reviewSchema>;

export function localizeReview(review: Review, lang: Lang) {
  return { id: review.id, name: lang === "tg" ? review.name_tg : review.name_ru, text: lang === "tg" ? review.text_tg : review.text_ru, rating: review.rating };
}

async function fetchAll(onlyApproved: boolean) {
  const rows: Review[] = [];
  for (let offset = 0; ; offset += 500) {
    let q = supabase.from("reviews").select("*");
    if (onlyApproved) q = q.eq("approved", true);
    const { data, error } = await q.order("sort_order").order("created_at").order("id").range(offset, offset + 499);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 500) return rows;
  }
}
export const fetchReviews = () => fetchAll(true);
export const fetchAllReviews = () => fetchAll(false);

export async function submitReview(input: ReviewInput) {
  const v = reviewSchema.parse(input);
  const { error } = await supabase.from("reviews").insert({ name_ru: v.name, name_tg: v.name, text_ru: v.text, text_tg: v.text, rating: v.rating, approved: false });
  if (error) throw error;
}

export async function approveReview(id: string) {
  const { data, error } = await supabase.from("reviews").update({ approved: true }).eq("id", id).select("id");
  if (error) throw error;
  if (data.length !== 1) throw new Error("Not authorized");
}

export async function deleteReview(id: string) {
  const { data, error } = await supabase.from("reviews").delete().eq("id", id).select("id");
  if (error) throw error;
  if (data.length !== 1) throw new Error("Review deletion was not authorized or the review no longer exists");
}
