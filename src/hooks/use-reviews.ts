import { useQuery } from "@tanstack/react-query";
import { fetchReviews, reviewsKey } from "@/lib/reviews";

export function useReviews(enabled = true) {
  return useQuery({ queryKey: reviewsKey, queryFn: fetchReviews, enabled, staleTime: 0, refetchInterval: 5000, refetchOnWindowFocus: true });
}