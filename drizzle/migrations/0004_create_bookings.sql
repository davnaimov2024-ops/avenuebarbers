CREATE TABLE public.bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_name text NOT NULL CHECK (char_length(btrim(client_name)) BETWEEN 1 AND 100),
  client_phone text NOT NULL CHECK (client_phone ~ '^\+?[0-9 ()-]{9,25}$'),
  service_name text NOT NULL CHECK (char_length(service_name) BETWEEN 1 AND 200),
  booking_date date NOT NULL,
  booking_time text NOT NULL CHECK (booking_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  comment text CHECK (comment IS NULL OR char_length(comment) <= 1000),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','completed','cancelled')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX bookings_active_slot_unique ON public.bookings (booking_date, booking_time) WHERE status = 'active';
CREATE INDEX bookings_date_time_idx ON public.bookings (booking_date, booking_time);

GRANT INSERT ON public.bookings TO anon;
GRANT SELECT, INSERT, UPDATE ON public.bookings TO authenticated;
GRANT ALL ON public.bookings TO service_role;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone creates active booking" ON public.bookings FOR INSERT TO anon, authenticated
  WITH CHECK (status = 'active');
CREATE POLICY "Admins read bookings" ON public.bookings FOR SELECT TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'));
CREATE POLICY "Admins update bookings" ON public.bookings FOR UPDATE TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin')) WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'));

CREATE OR REPLACE FUNCTION public.validate_booking_slot()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF (NEW.booking_date + NEW.booking_time::time) < (now() AT TIME ZONE 'Asia/Dushanbe') THEN
    RAISE EXCEPTION 'booking slot is in the past';
  END IF;
  IF NEW.booking_date > (now() AT TIME ZONE 'Asia/Dushanbe')::date + 60 THEN
    RAISE EXCEPTION 'booking date too far ahead';
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER validate_booking_slot BEFORE INSERT ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.validate_booking_slot();

CREATE OR REPLACE FUNCTION public.get_busy_slots(_date date)
RETURNS TABLE (booking_date date, booking_time text, status text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT b.booking_date, b.booking_time, b.status FROM public.bookings b
  WHERE b.booking_date = _date AND b.status = 'active'
$$;
REVOKE ALL ON FUNCTION public.get_busy_slots(date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_busy_slots(date) TO anon, authenticated;