CREATE TABLE public.services (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name_ru text NOT NULL, name_tg text NOT NULL, price numeric, duration_minutes integer NOT NULL DEFAULT 40 CHECK (duration_minutes BETWEEN 1 AND 720), active boolean NOT NULL DEFAULT false, premium boolean NOT NULL DEFAULT false, sort_order integer NOT NULL DEFAULT 0, CHECK (length(btrim(name_ru)) BETWEEN 1 AND 200 AND length(btrim(name_tg)) BETWEEN 1 AND 200), CHECK (price IS NULL OR price > 0), CHECK (NOT active OR price IS NOT NULL));
GRANT SELECT ON public.services TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.services TO authenticated;
GRANT ALL ON public.services TO service_role;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public active services" ON public.services FOR SELECT TO anon, authenticated USING (active);
CREATE POLICY "Admin service catalog" ON public.services FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
INSERT INTO public.services(name_ru,name_tg,price,active,sort_order) VALUES
('Мужская стрижка (обычный зал)','Мӯйсаргирии мардона (толори одӣ)',80,true,1),('Мужская стрижка (VIP-зал)','Мӯйсаргирии мардона (толори VIP)',100,true,2),('Стрижка машинку','Мӯйсаргирӣ бо мошинка',40,true,3),('Профессиональная стрижка бороды','Ислоҳи касбии риш',50,true,4),('Королевское бритье бороды','Тарошидани шоҳонаи риш',50,true,5),('Борода под машинку','Кӯтоҳ кардани риш бо мошинка',25,true,6),('Детская стрижка','Мӯйсаргирии кӯдакона',60,true,7),('Отец и сын','Падар ва писар',120,true,8),('Окантовка головы','Хатгирии мӯйи сар',25,true,9),('Укладка','Оройиши мӯй',30,true,10),('Удаление волос с ниткой','Тоза кардани мӯй бо ришта',40,true,11),('Камуфляж бороды','Камуфляжи риш',50,true,12),('Чистка лица (обычное)','Тозакунии рӯй (одӣ)',50,true,13),('Комплексная чистка лица','Тозакунии маҷмӯии рӯй',100,true,14),('Воск одна точка','Мумгирии як минтақа',20,true,15),('Окрашивание седых волос','Ранг кардани мӯйҳои сафед',80,true,16),('Окрашивание седых волос','Ранг кардани мӯйҳои сафед',100,true,17),('Свадебная услуга','Хизматрасонии тӯйӣ',500,true,18);
INSERT INTO public.services(name_ru,name_tg,premium,sort_order) VALUES ('Профессиональная парфюмерия — премиум','Атри касбӣ — премиум',true,19);
ALTER TABLE public.payment_settings ADD COLUMN home_extra_minutes integer NOT NULL DEFAULT 40 CHECK(home_extra_minutes BETWEEN 0 AND 480);
ALTER TABLE public.bookings ADD COLUMN duration_minutes integer NOT NULL DEFAULT 40, ADD COLUMN total_price numeric, ADD COLUMN is_home boolean NOT NULL DEFAULT false, ADD COLUMN address text, ADD COLUMN service_items jsonb NOT NULL DEFAULT '[]';
CREATE TABLE public.personal_tools (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name_ru text NOT NULL, name_tg text NOT NULL, description_ru text NOT NULL DEFAULT '', description_tg text NOT NULL DEFAULT '', price numeric CHECK(price > 0), image_url text, active boolean NOT NULL DEFAULT false, sort_order integer NOT NULL DEFAULT 0, CHECK(length(btrim(name_ru)) BETWEEN 1 AND 200 AND length(btrim(name_tg)) BETWEEN 1 AND 200), CHECK(length(description_ru)<=2000 AND length(description_tg)<=2000), CHECK(image_url IS NULL OR image_url LIKE 'https://%'), CHECK(NOT active OR price IS NOT NULL));
GRANT SELECT ON public.personal_tools TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.personal_tools TO authenticated;
GRANT ALL ON public.personal_tools TO service_role;
ALTER TABLE public.personal_tools ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public active tools" ON public.personal_tools FOR SELECT TO anon,authenticated USING(active);
CREATE POLICY "Admin tools" ON public.personal_tools FOR ALL TO authenticated USING(public.has_role(auth.uid(),'admin')) WITH CHECK(public.has_role(auth.uid(),'admin'));
CREATE TABLE public.tool_orders (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), product_id uuid REFERENCES public.personal_tools(id) ON DELETE SET NULL, product_name_ru text NOT NULL, product_name_tg text NOT NULL, price numeric NOT NULL, client_name text NOT NULL, client_phone text NOT NULL, status text NOT NULL DEFAULT 'new' CHECK(status IN ('new','completed','cancelled')), created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, UPDATE ON public.tool_orders TO authenticated;
GRANT ALL ON public.tool_orders TO service_role;
ALTER TABLE public.tool_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin order read" ON public.tool_orders FOR SELECT TO authenticated USING(public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admin order update" ON public.tool_orders FOR UPDATE TO authenticated USING(public.has_role(auth.uid(),'admin')) WITH CHECK(public.has_role(auth.uid(),'admin'));
CREATE OR REPLACE FUNCTION public.create_tool_order(_product uuid,_name text,_phone text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p text:=public.normalize_phone(_phone); item public.personal_tools; result uuid;
BEGIN
IF p IS NULL OR length(btrim(_name)) NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'invalid_input'; END IF;
SELECT * INTO item FROM public.personal_tools WHERE id=_product AND active;
IF NOT FOUND THEN RAISE EXCEPTION 'unavailable_product'; END IF;
INSERT INTO public.tool_orders(product_id,product_name_ru,product_name_tg,price,client_name,client_phone) VALUES(item.id,item.name_ru,item.name_tg,item.price,btrim(_name),p) RETURNING id INTO result;
RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.create_tool_order(uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_tool_order(uuid,text,text) TO anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.validate_booking_interval() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE start_min integer; old_lock integer;
BEGIN
IF TG_OP='UPDATE' THEN
 IF NEW.booking_date=OLD.booking_date AND NEW.booking_time=OLD.booking_time AND NEW.duration_minutes=OLD.duration_minutes AND NEW.status=OLD.status THEN RETURN NEW; END IF;
 PERFORM pg_advisory_xact_lock(least(hashtext(OLD.booking_date::text),hashtext(NEW.booking_date::text)));
 PERFORM pg_advisory_xact_lock(greatest(hashtext(OLD.booking_date::text),hashtext(NEW.booking_date::text)));
ELSE PERFORM pg_advisory_xact_lock(hashtext(NEW.booking_date::text)); END IF;
IF NEW.status NOT IN ('active','pending_payment','payment_review','confirmed') THEN RETURN NEW; END IF;
IF NEW.status='pending_payment' AND NEW.expires_at<=now() THEN RETURN NEW; END IF;
IF NEW.booking_time !~ '^(1[0-9]|2[01]):[0-5][0-9]$' THEN RAISE EXCEPTION 'invalid_slot'; END IF;
start_min:=extract(hour FROM NEW.booking_time::time)::integer*60+extract(minute FROM NEW.booking_time::time)::integer;
IF start_min<600 OR (start_min-600)%40<>0 OR NEW.duration_minutes NOT BETWEEN 1 AND 720 OR start_min+NEW.duration_minutes>1320 OR NEW.booking_date>(now() AT TIME ZONE 'Asia/Dushanbe')::date+60 OR NEW.booking_date+NEW.booking_time::time<=now() AT TIME ZONE 'Asia/Dushanbe' THEN RAISE EXCEPTION 'invalid_slot'; END IF;
IF NEW.is_home AND length(btrim(coalesce(NEW.address,''))) NOT BETWEEN 5 AND 500 THEN RAISE EXCEPTION 'address_required'; END IF;
IF EXISTS(SELECT 1 FROM public.bookings b WHERE b.id<>NEW.id AND b.booking_date=NEW.booking_date AND (b.status IN ('active','payment_review','confirmed') OR (b.status='pending_payment' AND b.expires_at>now())) AND b.booking_time::time < NEW.booking_time::time + make_interval(mins=>NEW.duration_minutes) AND NEW.booking_time::time < b.booking_time::time + make_interval(mins=>b.duration_minutes)) THEN RAISE EXCEPTION 'slot_conflict' USING ERRCODE='23505'; END IF;
RETURN NEW;
END $$;
CREATE TRIGGER validate_booking_interval BEFORE INSERT OR UPDATE ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.validate_booking_interval();
CREATE OR REPLACE FUNCTION public.guard_and_log_booking() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); who text;
BEGIN
IF uid IS NULL THEN RETURN NEW; END IF;
IF NOT public.is_staff(uid) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
IF NOT public.has_role(uid,'admin') AND ((NEW.client_name,NEW.client_phone,NEW.service_name,NEW.comment,NEW.deposit_amount,NEW.pay_token,NEW.receipt_path,NEW.expires_at,NEW.total_price,NEW.is_home,NEW.address,NEW.service_items) IS DISTINCT FROM (OLD.client_name,OLD.client_phone,OLD.service_name,OLD.comment,OLD.deposit_amount,OLD.pay_token,OLD.receipt_path,OLD.expires_at,OLD.total_price,OLD.is_home,OLD.address,OLD.service_items) OR NEW.duration_minutes<OLD.duration_minutes) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
SELECT email INTO who FROM auth.users WHERE id=uid;
IF NEW.status IS DISTINCT FROM OLD.status THEN INSERT INTO public.booking_actions(booking_id,actor_id,actor_name,action,from_value,to_value) VALUES(NEW.id,uid,coalesce(who,uid::text),'status',OLD.status,NEW.status); END IF;
IF (NEW.booking_date,NEW.booking_time) IS DISTINCT FROM (OLD.booking_date,OLD.booking_time) THEN INSERT INTO public.booking_actions(booking_id,actor_id,actor_name,action,from_value,to_value) VALUES(NEW.id,uid,coalesce(who,uid::text),'move',OLD.booking_date||' '||OLD.booking_time,NEW.booking_date||' '||NEW.booking_time); END IF;
IF NEW.duration_minutes<>OLD.duration_minutes THEN INSERT INTO public.booking_actions(booking_id,actor_id,actor_name,action,from_value,to_value) VALUES(NEW.id,uid,coalesce(who,uid::text),'extend',OLD.duration_minutes::text,NEW.duration_minutes::text); END IF;
RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.create_catalog_booking(_name text,_phone text,_services uuid[],_date date,_time text,_comment text DEFAULT '',_home boolean DEFAULT false,_address text DEFAULT '') RETURNS TABLE(booking_id uuid,token uuid,expires timestamptz,amount numeric,requisites text) LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p text:=public.normalize_phone(_phone); s public.payment_settings; r public.bookings; cnt integer; duration integer; total numeric; names text; items jsonb;
BEGIN
IF p IS NULL OR length(btrim(_name)) NOT BETWEEN 1 AND 100 OR length(coalesce(_comment,''))>1000 OR cardinality(_services) NOT BETWEEN 1 AND 18 THEN RAISE EXCEPTION 'invalid_input'; END IF;
PERFORM pg_advisory_xact_lock(hashtext(p));
PERFORM pg_advisory_xact_lock(hashtext(_date::text));
IF (SELECT count(*) FROM public.bookings b WHERE public.normalize_phone(b.client_phone)=p AND (b.status IN ('active','payment_review','confirmed') OR (b.status='pending_payment' AND b.expires_at>now())) AND b.booking_date+b.booking_time::time>now() AT TIME ZONE 'Asia/Dushanbe')>=2 THEN RAISE EXCEPTION 'phone_limit'; END IF;
SELECT * INTO s FROM public.payment_settings WHERE id=1;
SELECT count(*),sum(duration_minutes),sum(price),string_agg(name_ru,' + ' ORDER BY sort_order),jsonb_agg(jsonb_build_object('id',id,'name_ru',name_ru,'name_tg',name_tg,'price',price,'duration_minutes',duration_minutes) ORDER BY sort_order) INTO cnt,duration,total,names,items FROM public.services WHERE id=ANY(_services) AND active;
IF cnt<>cardinality(_services) THEN RAISE EXCEPTION 'unavailable_service'; END IF;
IF _home THEN total:=total*2; duration:=duration+s.home_extra_minutes; END IF;
INSERT INTO public.bookings(client_name,client_phone,service_name,booking_date,booking_time,comment,status,expires_at,deposit_amount,duration_minutes,total_price,is_home,address,service_items) VALUES(btrim(_name),p,names,_date,_time,nullif(btrim(_comment),''),'pending_payment',now()+interval '15 minutes',s.deposit_amount,duration,total,_home,CASE WHEN _home THEN btrim(_address) ELSE NULL END,items) RETURNING * INTO r;
RETURN QUERY SELECT r.id,r.pay_token,r.expires_at,r.deposit_amount,s.requisites;
END $$;
REVOKE ALL ON FUNCTION public.create_catalog_booking(text,text,uuid[],date,text,text,boolean,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_catalog_booking(text,text,uuid[],date,text,text,boolean,text) TO anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.create_booking(_name text,_phone text,_service text,_date date,_time text,_comment text) RETURNS TABLE(booking_id uuid,token uuid,expires timestamptz,amount numeric,requisites text) LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE service_id uuid;
BEGIN SELECT id INTO service_id FROM public.services WHERE active AND (name_ru=_service OR name_tg=_service) ORDER BY sort_order LIMIT 1;
IF service_id IS NULL THEN RAISE EXCEPTION 'unavailable_service'; END IF;
RETURN QUERY SELECT * FROM public.create_catalog_booking(_name,_phone,ARRAY[service_id],_date,_time,_comment,false,''); END $$;
CREATE OR REPLACE FUNCTION public.get_busy_intervals(_date date) RETURNS TABLE(booking_time text,duration_minutes integer) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT b.booking_time,b.duration_minutes FROM public.bookings b WHERE b.booking_date=_date AND (b.status IN ('active','payment_review','confirmed') OR (b.status='pending_payment' AND b.expires_at>now())) $$;
REVOKE ALL ON FUNCTION public.get_busy_intervals(date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_busy_intervals(date) TO anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.extend_booking(_id uuid,_minutes integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN IF NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
IF _minutes NOT BETWEEN 1 AND 480 THEN RAISE EXCEPTION 'invalid_duration'; END IF;
UPDATE public.bookings SET duration_minutes=duration_minutes+_minutes WHERE id=_id AND status IN ('active','confirmed','payment_review','pending_payment') AND (status<>'pending_payment' OR expires_at>now());
IF NOT FOUND THEN RAISE EXCEPTION 'unavailable_booking'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.extend_booking(uuid,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.extend_booking(uuid,integer) TO authenticated,service_role;