ALTER TABLE public.reviews ADD COLUMN approved boolean NOT NULL DEFAULT false;
UPDATE public.reviews SET approved = true;
ALTER TABLE public.reviews ADD CONSTRAINT reviews_rating_range CHECK (rating BETWEEN 1 AND 5);
ALTER TABLE public.reviews ADD CONSTRAINT reviews_lengths CHECK (char_length(name_ru) BETWEEN 1 AND 80 AND char_length(name_tg) BETWEEN 1 AND 80 AND char_length(text_ru) BETWEEN 1 AND 1000 AND char_length(text_tg) BETWEEN 1 AND 1000);

GRANT SELECT, INSERT ON public.reviews TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reviews TO authenticated;
GRANT ALL ON public.reviews TO service_role;

DROP POLICY IF EXISTS "Public reviews" ON public.reviews;
CREATE POLICY "Read approved reviews" ON public.reviews FOR SELECT TO anon, authenticated USING (approved = true);
CREATE POLICY "Admins read all reviews" ON public.reviews FOR SELECT TO authenticated USING (public.has_role((SELECT auth.uid()), 'admin'));
CREATE POLICY "Anyone submits pending review" ON public.reviews FOR INSERT TO anon, authenticated WITH CHECK (approved = false AND sort_order = 0);
CREATE POLICY "Admins update reviews" ON public.reviews FOR UPDATE TO authenticated USING (public.has_role((SELECT auth.uid()), 'admin')) WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'));

CREATE OR REPLACE FUNCTION public.assign_review_owner() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.email_confirmed_at IS NOT NULL AND lower(NEW.email) = 'admin@avenue.tj' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin') ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
  RETURN NEW;
END; $$;
REVOKE EXECUTE ON FUNCTION public.assign_review_owner() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS assign_verified_review_owner ON auth.users;
CREATE TRIGGER assign_verified_review_owner AFTER INSERT OR UPDATE OF email_confirmed_at, email ON auth.users FOR EACH ROW EXECUTE FUNCTION public.assign_review_owner();
INSERT INTO public.user_roles (user_id, role) SELECT id, 'admin' FROM auth.users WHERE lower(email) = 'admin@avenue.tj' AND email_confirmed_at IS NOT NULL ON CONFLICT DO NOTHING;