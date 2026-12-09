CREATE TABLE public.client_reminders (
  phone text PRIMARY KEY,
  chat_id bigint NOT NULL,
  lang text NOT NULL DEFAULT 'ru' CHECK (lang IN ('ru', 'tg')),
  opted_in boolean NOT NULL DEFAULT true,
  created_at timestamptz DEFAULT now()
);
GRANT SELECT ON public.client_reminders TO authenticated;
GRANT ALL ON public.client_reminders TO service_role;
REVOKE ALL ON public.client_reminders FROM anon;
ALTER TABLE public.client_reminders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read client reminders" ON public.client_reminders
  FOR SELECT TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE INDEX client_reminders_chat_id_idx ON public.client_reminders (chat_id);

CREATE TABLE public.reminder_sent (
  booking_id uuid REFERENCES public.bookings(id) ON DELETE CASCADE,
  kind text CHECK (kind IN ('before', 'rebook')),
  sent_at timestamptz DEFAULT now(),
  PRIMARY KEY (booking_id, kind)
);
GRANT ALL ON public.reminder_sent TO service_role;
REVOKE ALL ON public.reminder_sent FROM anon, authenticated;
ALTER TABLE public.reminder_sent ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.due_client_reminders()
RETURNS TABLE (booking_id uuid, kind text, chat_id bigint, lang text, booking_time text, service_name text, days_since integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  WITH clock AS (
    SELECT now() AS instant, (now() AT TIME ZONE 'Asia/Dushanbe')::date AS today
  ), subscribers AS (
    SELECT public.normalize_phone(c.phone) AS phone, c.chat_id, c.lang
    FROM public.client_reminders c WHERE c.opted_in
  ), latest_completed AS (
    SELECT DISTINCT ON (public.normalize_phone(b.client_phone))
      b.id, public.normalize_phone(b.client_phone) AS phone,
      b.booking_date, b.booking_time, b.service_name
    FROM public.bookings b
    WHERE b.status = 'completed'
    ORDER BY public.normalize_phone(b.client_phone), b.booking_date DESC, b.booking_time DESC, b.created_at DESC, b.id DESC
  )
  SELECT b.id, 'before'::text, c.chat_id, c.lang, b.booking_time, b.service_name, 0::integer
  FROM public.bookings b
  JOIN subscribers c ON c.phone = public.normalize_phone(b.client_phone)
  CROSS JOIN clock t
  WHERE b.status IN ('confirmed', 'active')
    AND (b.booking_date + b.booking_time::time) AT TIME ZONE 'Asia/Dushanbe' > t.instant
    AND (b.booking_date + b.booking_time::time) AT TIME ZONE 'Asia/Dushanbe' <= t.instant + interval '2 hours'
    AND NOT EXISTS (SELECT 1 FROM public.reminder_sent s WHERE s.booking_id = b.id AND s.kind = 'before')
  UNION ALL
  SELECT b.id, 'rebook'::text, c.chat_id, c.lang, b.booking_time, b.service_name, (t.today - b.booking_date)::integer
  FROM latest_completed b
  JOIN subscribers c ON c.phone = b.phone
  CROSS JOIN clock t
  WHERE t.today - b.booking_date >= 14
    AND NOT EXISTS (
      SELECT 1 FROM public.bookings future
      WHERE public.normalize_phone(future.client_phone) = b.phone
        AND future.status IN ('active', 'confirmed', 'pending_payment', 'payment_review')
        AND (future.booking_date + future.booking_time::time) AT TIME ZONE 'Asia/Dushanbe' > t.instant
    )
    AND NOT EXISTS (SELECT 1 FROM public.reminder_sent s WHERE s.booking_id = b.id AND s.kind = 'rebook');
$$;
REVOKE EXECUTE ON FUNCTION public.due_client_reminders() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.due_client_reminders() TO service_role;

CREATE OR REPLACE FUNCTION public.get_public_payment_info()
RETURNS TABLE (deposit_amount numeric, home_extra_minutes integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT deposit_amount::numeric, home_extra_minutes::integer FROM public.payment_settings WHERE id = 1
$$;
REVOKE EXECUTE ON FUNCTION public.get_public_payment_info() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_payment_info() TO anon, authenticated, service_role;

DROP POLICY IF EXISTS "Staff read payment settings" ON public.payment_settings;
CREATE POLICY "Staff read payment settings" ON public.payment_settings
  FOR SELECT TO authenticated USING (public.is_staff((SELECT auth.uid())));
DROP POLICY IF EXISTS "Admins delete closed bookings" ON public.bookings;
CREATE POLICY "Admins delete closed bookings" ON public.bookings
  FOR DELETE TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin') AND status IN ('cancelled', 'rejected'));
GRANT DELETE ON public.bookings TO authenticated;
DROP POLICY IF EXISTS "Admins delete receipts" ON storage.objects;
CREATE POLICY "Admins delete receipts" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'receipts' AND public.has_role((SELECT auth.uid()), 'admin'));
