-- Run with psql -X -v ON_ERROR_STOP=1 -f supabase/tests/client_reminders.sql.
-- Eligibility uses the live function body against temporary fixture tables only.
-- Production access is checked separately; no real booking or contact is changed.
DO $test$
DECLARE
  ids uuid[] := ARRAY[]::uuid[];
  phones text[] := ARRAY[]::text[];
  base integer := 900000000 + floor(random() * 9000000)::integer;
  local_now timestamp := now() AT TIME ZONE 'Asia/Dushanbe';
  start_at timestamp;
  phone_value text;
  state text;
  extra_id uuid := gen_random_uuid();
  i integer;
  definition text;
BEGIN
  IF has_table_privilege('anon', 'public.client_reminders', 'SELECT') OR
     has_table_privilege('authenticated', 'public.client_reminders', 'INSERT,UPDATE,DELETE') OR
     has_table_privilege('anon', 'public.reminder_sent', 'SELECT,INSERT,UPDATE,DELETE') OR
     has_table_privilege('authenticated', 'public.reminder_sent', 'SELECT,INSERT,UPDATE,DELETE') THEN
    RAISE EXCEPTION 'Client reminder table access is too broad';
  END IF;
  IF NOT has_table_privilege('authenticated', 'public.client_reminders', 'SELECT') OR
     NOT has_table_privilege('service_role', 'public.client_reminders', 'SELECT,INSERT,UPDATE,DELETE') OR
     NOT has_table_privilege('service_role', 'public.reminder_sent', 'SELECT,INSERT,UPDATE,DELETE') THEN
    RAISE EXCEPTION 'Required reminder table grants are missing';
  END IF;
  IF has_function_privilege('anon', 'public.due_client_reminders()', 'EXECUTE') OR
     has_function_privilege('authenticated', 'public.due_client_reminders()', 'EXECUTE') OR
     NOT has_function_privilege('service_role', 'public.due_client_reminders()', 'EXECUTE') THEN
    RAISE EXCEPTION 'Reminder function must be service-role-only';
  END IF;
  IF (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='public' AND c.relname IN ('client_reminders','reminder_sent') AND c.relrowsecurity) <> 2 THEN
    RAISE EXCEPTION 'Both reminder tables must have RLS';
  END IF;
  IF (SELECT count(*) FROM pg_policies WHERE schemaname='public' AND tablename='client_reminders'
      AND cmd='SELECT' AND roles=ARRAY['authenticated']::name[] AND qual LIKE '%has_role%admin%') <> 1 OR
     EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='reminder_sent') THEN
    RAISE EXCEPTION 'Admin read-only and service-only policies do not match';
  END IF;
  BEGIN
    CREATE TEMP TABLE bookings (LIKE public.bookings INCLUDING DEFAULTS INCLUDING CONSTRAINTS);
    CREATE TEMP TABLE client_reminders (LIKE public.client_reminders INCLUDING DEFAULTS INCLUDING CONSTRAINTS);
    CREATE TEMP TABLE reminder_sent (LIKE public.reminder_sent INCLUDING DEFAULTS INCLUDING CONSTRAINTS);
    SELECT pg_get_functiondef('public.due_client_reminders()'::regprocedure) INTO definition;
    definition := replace(definition, 'public.due_client_reminders', 'pg_temp.due_client_reminders');
    definition := replace(definition, 'public.bookings', 'pg_temp.bookings');
    definition := replace(definition, 'public.client_reminders', 'pg_temp.client_reminders');
    definition := replace(definition, 'public.reminder_sent', 'pg_temp.reminder_sent');
    EXECUTE definition;
    FOR i IN 1..17 LOOP
      ids := array_append(ids, gen_random_uuid());
      phones := array_append(phones, '+992' || (base + i)::text);
      IF EXISTS (SELECT 1 FROM pg_temp.bookings WHERE public.normalize_phone(client_phone)=phones[i]) OR
         EXISTS (SELECT 1 FROM pg_temp.client_reminders WHERE public.normalize_phone(phone)=phones[i]) THEN
        RAISE EXCEPTION 'Fixture phone collision: retry test';
      END IF;
      state := CASE WHEN i IN (2,10) THEN 'confirmed' WHEN i IN (5,12) THEN 'payment_review'
                    WHEN i=11 THEN 'pending_payment' WHEN i IN (1,3,4,14,16) THEN 'active' ELSE 'completed' END;
      start_at := CASE WHEN i=2 THEN local_now + interval '2 hours'
                       WHEN i=3 THEN local_now + interval '121 minutes'
                       WHEN i=4 THEN local_now - interval '1 minute'
                       WHEN i=7 THEN local_now - interval '13 days'
                       WHEN state='completed' THEN local_now - interval '14 days'
                       ELSE local_now + interval '1 hour' END;
      phone_value := CASE WHEN i=17 THEN (base+i)::text ELSE phones[i] END;
      INSERT INTO pg_temp.bookings (id,client_name,client_phone,service_name,booking_date,booking_time,status,expires_at)
      VALUES (ids[i],'Reminder SQL test',phone_value,'Test',start_at::date,to_char(start_at,'HH24:MI'),state,now()-interval '1 minute');
      INSERT INTO pg_temp.client_reminders(phone,chat_id,lang,opted_in)
      VALUES(phones[i],-1000000-i,CASE WHEN i=17 THEN 'tg' ELSE 'ru' END,i NOT IN (13,14));
    END LOOP;
    -- Latest completed visit wins even when an older visit was not notified.
    INSERT INTO pg_temp.bookings(id,client_name,client_phone,service_name,booking_date,booking_time,status)
    VALUES(extra_id,'Reminder SQL test',phones[8],'Older test',local_now::date-20,'10:00','completed');
    -- Each future status suppresses repeat-visit reminders (including expired pending_payment, as requested).
    FOR i IN 9..12 LOOP
      UPDATE pg_temp.bookings SET status='completed',booking_date=local_now::date-14,booking_time='10:00' WHERE id=ids[i];
      INSERT INTO pg_temp.bookings(client_name,client_phone,service_name,booking_date,booking_time,status,expires_at)
      VALUES('Reminder SQL test',phones[i],'Future test',(local_now+interval '3 days')::date,'10:00',
        CASE i WHEN 9 THEN 'active' WHEN 10 THEN 'confirmed' WHEN 11 THEN 'pending_payment' ELSE 'payment_review' END,
        now()-interval '1 minute');
    END LOOP;
    INSERT INTO pg_temp.reminder_sent(booking_id,kind) VALUES(ids[15],'rebook'),(ids[16],'before');
    IF NOT EXISTS(SELECT 1 FROM pg_temp.due_client_reminders() WHERE booking_id=ids[1] AND kind='before' AND days_since=0) THEN
      RAISE EXCEPTION 'Active booking within 2 hours must be due'; END IF;
    IF NOT EXISTS(SELECT 1 FROM pg_temp.due_client_reminders() WHERE booking_id=ids[2] AND kind='before' AND days_since=0) THEN
      RAISE EXCEPTION 'Confirmed booking at 2 hours must be due'; END IF;
    IF EXISTS(SELECT 1 FROM pg_temp.due_client_reminders() WHERE booking_id=ids[3]) THEN
      RAISE EXCEPTION 'Booking beyond 2 hours must not be due'; END IF;
    IF EXISTS(SELECT 1 FROM pg_temp.due_client_reminders() WHERE booking_id=ids[4]) THEN
      RAISE EXCEPTION 'Past booking must not produce before reminder'; END IF;
    IF EXISTS(SELECT 1 FROM pg_temp.due_client_reminders() WHERE booking_id=ids[5]) THEN
      RAISE EXCEPTION 'Unconfirmed booking must not produce before reminder'; END IF;
    IF NOT EXISTS(SELECT 1 FROM pg_temp.due_client_reminders() WHERE booking_id=ids[6] AND kind='rebook' AND days_since=14) THEN
      RAISE EXCEPTION 'Completed visit at 14 days must be due'; END IF;
    IF EXISTS(SELECT 1 FROM pg_temp.due_client_reminders() WHERE booking_id=ids[7]) THEN
      RAISE EXCEPTION 'Completed visit at 13 days must not be due'; END IF;
    IF EXISTS(SELECT 1 FROM pg_temp.due_client_reminders() WHERE booking_id=extra_id) OR
       NOT EXISTS(SELECT 1 FROM pg_temp.due_client_reminders() WHERE booking_id=ids[8] AND kind='rebook') THEN
      RAISE EXCEPTION 'Only latest completed visit must be used'; END IF;
    FOR i IN 9..12 LOOP
      IF EXISTS(SELECT 1 FROM pg_temp.due_client_reminders() WHERE booking_id=ids[i] AND kind='rebook') THEN
        RAISE EXCEPTION 'Future status case % must suppress rebook reminder',i; END IF;
    END LOOP;
    FOR i IN 13..16 LOOP
      IF EXISTS(SELECT 1 FROM pg_temp.due_client_reminders() WHERE booking_id=ids[i]) THEN
        RAISE EXCEPTION 'Opt-out / already-sent case % must not be due',i; END IF;
    END LOOP;
    IF NOT EXISTS(SELECT 1 FROM pg_temp.due_client_reminders() WHERE booking_id=ids[17] AND kind='rebook' AND lang='tg' AND days_since=14) THEN
      RAISE EXCEPTION 'Normalized phone matching and Tajik language must be preserved'; END IF;
    RAISE EXCEPTION USING ERRCODE='ZX001',MESSAGE='Rollback successful test fixtures';
  EXCEPTION WHEN SQLSTATE 'ZX001' THEN NULL;
  END;
  IF to_regclass('pg_temp.bookings') IS NOT NULL OR
     to_regclass('pg_temp.client_reminders') IS NOT NULL OR
     to_regclass('pg_temp.reminder_sent') IS NOT NULL THEN
    RAISE EXCEPTION 'Test fixtures must not persist';
  END IF;
  RAISE NOTICE 'Client reminder eligibility, access and rollback tests passed';
END;
$test$;
