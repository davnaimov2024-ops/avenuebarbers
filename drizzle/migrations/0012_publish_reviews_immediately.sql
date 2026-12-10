ALTER TABLE public.reviews ALTER COLUMN approved SET DEFAULT true;

DROP POLICY IF EXISTS "Anyone submits pending review" ON public.reviews;
CREATE POLICY "Anyone submits review"
ON public.reviews
FOR INSERT TO anon, authenticated
WITH CHECK (approved = true AND sort_order = 0);

UPDATE public.reviews SET approved = true WHERE approved = false;