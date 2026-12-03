ALTER TABLE public.bookings ADD COLUMN expires_at timestamptz, ADD COLUMN pay_token uuid NOT NULL DEFAULT gen_random_uuid(), ADD COLUMN receipt_path text, ADD COLUMN deposit_amount numeric(10,2);
ALTER TABLE public.bookings DROP CONSTRAINT bookings_status_check;
ALTER TABLE public.bookings ADD CONSTRAINT bookings_status_check CHECK (status = ANY (ARRAY['active','pending_payment','payment_review','confirmed','rejected','completed','cancelled']));
DROP INDEX IF EXISTS public.bookings_active_slot_unique;
CREATE UNIQUE INDEX bookings_held_slot_unique ON public.bookings (booking_date, booking_time) WHERE status IN ('active','pending_payment','payment_review','confirmed');
CREATE INDEX bookings_status_expires_idx ON public.bookings (status, expires_at);
CREATE INDEX bookings_phone_idx ON public.bookings (client_phone);

CREATE TABLE public.payment_settings (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  deposit_amount numeric(10,2) NOT NULL DEFAULT 50 CHECK (deposit_amount > 0 AND deposit_amount <= 10000),
  requisites text NOT NULL DEFAULT '' CHECK (char_length(requisites) <= 500),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.payment_settings TO anon, authenticated;
GRANT UPDATE ON public.payment_settings TO authenticated;
GRANT ALL ON public.payment_settings TO service_role;
ALTER TABLE public.payment_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads payment settings" ON public.payment_settings FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins update payment settings" ON public.payment_settings FOR UPDATE TO authenticated USING (public.has_role((SELECT auth.uid()), 'admin')) WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'));
INSERT INTO public.payment_settings (id) VALUES (1) ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.normalize_phone(_phone text) RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE d text := regexp_replace(coalesce(_phone,''), '\D', '', 'g');
BEGIN
  IF length(d) = 9 THEN RETURN '+992' || d; END IF;
  IF length(d) = 12 AND left(d,3) = '992' THEN RETURN '+' || d; END IF;
  RETURN NULL;
END $$;

-- Only one write path for visitors: the RPC below
DROP POLICY IF EXISTS "Anyone creates active booking" ON public.bookings;
REVOKE INSERT ON public.bookings FROM anon;

CREATE OR REPLACE FUNCTION public.create_booking(_name text, _phone text, _service text, _date date, _time text, _comment text)
RETURNS TABLE (booking_id uuid, token uuid, expires timestamptz, amount numeric, requisites text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p text := public.normalize_phone(_phone); s public.payment_settings; r public.bookings;
BEGIN
  IF p IS NULL THEN RAISE EXCEPTION 'invalid_phone' USING ERRCODE = '22023'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext(p));
  UPDATE public.bookings SET status = 'cancelled' WHERE status = 'pending_payment' AND expires_at <= now();
  IF (SELECT count(*) FROM public.bookings b WHERE public.normalize_phone(b.client_phone) = p
      AND b.status IN ('active','pending_payment','payment_review','confirmed')
      AND (b.booking_date + b.booking_time::time) > (now() AT TIME ZONE 'Asia/Dushanbe')) >= 2 THEN
    RAISE EXCEPTION 'phone_limit' USING ERRCODE = 'P0001';
  END IF;
  SELECT * INTO s FROM public.payment_settings WHERE id = 1;
  INSERT INTO public.bookings (client_name, client_phone, service_name, booking_date, booking_time, comment, status, expires_at, deposit_amount)
  VALUES (btrim(_name), p, btrim(_service), _date, _time, nullif(btrim(coalesce(_comment,'')),''), 'pending_payment', now() + interval '15 minutes', s.deposit_amount)
  RETURNING * INTO r;
  RETURN QUERY SELECT r.id, r.pay_token, r.expires_at, r.deposit_amount, s.requisites;
END $$;
REVOKE EXECUTE ON FUNCTION public.create_booking(text,text,text,date,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_booking(text,text,text,date,text,text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.can_upload_receipt(_id text, _token text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.bookings b WHERE b.id::text = _id AND b.pay_token::text = _token AND b.status = 'pending_payment' AND b.expires_at > now())
$$;
REVOKE EXECUTE ON FUNCTION public.can_upload_receipt(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_upload_receipt(text,text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.submit_payment(_id uuid, _token uuid, _path text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n int;
BEGIN
  IF _path NOT LIKE _id::text || '/' || _token::text || '/%' THEN RETURN false; END IF;
  IF NOT EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id = 'receipts' AND o.name = _path) THEN RETURN false; END IF;
  UPDATE public.bookings SET status = 'payment_review', receipt_path = _path
  WHERE id = _id AND pay_token = _token AND status = 'pending_payment' AND expires_at > now();
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n = 1;
END $$;
REVOKE EXECUTE ON FUNCTION public.submit_payment(uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_payment(uuid,uuid,text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_busy_slots(_date date)
 RETURNS TABLE(booking_date date, booking_time text, status text)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT b.booking_date, b.booking_time, b.status FROM public.bookings b
  WHERE b.booking_date = _date
    AND (b.status IN ('active','payment_review','confirmed') OR (b.status = 'pending_payment' AND b.expires_at > now()))
$$;

CREATE OR REPLACE FUNCTION public.expire_pending_bookings() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n int;
BEGIN
  UPDATE public.bookings SET status = 'cancelled' WHERE status = 'pending_payment' AND expires_at <= now();
  GET DIAGNOSTICS n = ROW_COUNT; RETURN n;
END $$;
REVOKE EXECUTE ON FUNCTION public.expire_pending_bookings() FROM PUBLIC, anon, authenticated;

CREATE POLICY "Visitors upload own receipt" ON storage.objects FOR INSERT TO anon, authenticated
  WITH CHECK (bucket_id = 'receipts' AND public.can_upload_receipt((storage.foldername(name))[1], (storage.foldername(name))[2]));
CREATE POLICY "Admins read receipts" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'receipts' AND public.has_role((SELECT auth.uid()), 'admin'));