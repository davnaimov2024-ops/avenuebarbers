CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role IN ('admin','manager'))
$$;
REVOKE EXECUTE ON FUNCTION public.is_staff(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_staff(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "Admins read bookings" ON public.bookings;
DROP POLICY IF EXISTS "Admins update bookings" ON public.bookings;
CREATE POLICY "Staff read bookings" ON public.bookings FOR SELECT TO authenticated USING (public.is_staff((SELECT auth.uid())));
CREATE POLICY "Staff update bookings" ON public.bookings FOR UPDATE TO authenticated USING (public.is_staff((SELECT auth.uid()))) WITH CHECK (public.is_staff((SELECT auth.uid())));

ALTER TABLE public.bookings ADD COLUMN tg_new_notified_at timestamptz, ADD COLUMN tg_receipt_notified_at timestamptz;

CREATE TABLE public.booking_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  actor_id uuid,
  actor_name text NOT NULL,
  source text NOT NULL DEFAULT 'admin' CHECK (source IN ('admin','telegram')),
  action text NOT NULL CHECK (action IN ('status','move')),
  from_value text,
  to_value text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX booking_actions_booking_idx ON public.booking_actions (booking_id, created_at DESC);
GRANT SELECT ON public.booking_actions TO authenticated;
GRANT ALL ON public.booking_actions TO service_role;
ALTER TABLE public.booking_actions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read booking actions" ON public.booking_actions FOR SELECT TO authenticated USING (public.is_staff((SELECT auth.uid())));

CREATE OR REPLACE FUNCTION public.guard_and_log_booking() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); who text;
BEGIN
  IF uid IS NULL THEN RETURN NEW; END IF; -- server-side (Telegram) updates log themselves
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = uid AND role = 'admin') AND
     (NEW.client_name, NEW.client_phone, NEW.service_name, NEW.comment, NEW.deposit_amount, NEW.pay_token, NEW.receipt_path, NEW.expires_at)
     IS DISTINCT FROM (OLD.client_name, OLD.client_phone, OLD.service_name, OLD.comment, OLD.deposit_amount, OLD.pay_token, OLD.receipt_path, OLD.expires_at) THEN
    RAISE EXCEPTION 'manager may only change status, date and time' USING ERRCODE = '42501';
  END IF;
  SELECT email INTO who FROM auth.users WHERE id = uid;
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.booking_actions (booking_id, actor_id, actor_name, action, from_value, to_value) VALUES (NEW.id, uid, coalesce(who, uid::text), 'status', OLD.status, NEW.status);
  END IF;
  IF (NEW.booking_date, NEW.booking_time) IS DISTINCT FROM (OLD.booking_date, OLD.booking_time) THEN
    INSERT INTO public.booking_actions (booking_id, actor_id, actor_name, action, from_value, to_value) VALUES (NEW.id, uid, coalesce(who, uid::text), 'move', OLD.booking_date || ' ' || OLD.booking_time, NEW.booking_date || ' ' || NEW.booking_time);
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.guard_and_log_booking() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER guard_and_log_booking BEFORE UPDATE ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.guard_and_log_booking();

DROP POLICY IF EXISTS "Admins read receipts" ON storage.objects;
CREATE POLICY "Staff read receipts" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'receipts' AND public.is_staff((SELECT auth.uid())));

CREATE TABLE public.staff_telegram_ids (
  telegram_user_id bigint PRIMARY KEY,
  label text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 100),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, DELETE ON public.staff_telegram_ids TO authenticated;
GRANT ALL ON public.staff_telegram_ids TO service_role;
ALTER TABLE public.staff_telegram_ids ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read telegram staff" ON public.staff_telegram_ids FOR SELECT TO authenticated USING (public.has_role((SELECT auth.uid()), 'admin'));
CREATE POLICY "Admins add telegram staff" ON public.staff_telegram_ids FOR INSERT TO authenticated WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'));
CREATE POLICY "Admins remove telegram staff" ON public.staff_telegram_ids FOR DELETE TO authenticated USING (public.has_role((SELECT auth.uid()), 'admin'));