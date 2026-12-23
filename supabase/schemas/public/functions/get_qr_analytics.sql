CREATE OR REPLACE FUNCTION public.get_qr_analytics (
  p_qr_code_id uuid,
  p_tz         text DEFAULT 'UTC'::text
)
  RETURNS jsonb
  LANGUAGE plpgsql
  STABLE
  SET search_path TO ''
  AS $function$
declare
  v_tz text := coalesce(nullif(trim(p_tz), ''), 'UTC');
  v_now timestamp;
  v_today date;
  v_week_start date;
  v_total bigint;
  v_today_count bigint;
  v_week_count bigint;
  v_last timestamptz;
  v_devices jsonb;
  v_countries jsonb;
  v_daily jsonb;
begin
  -- Ownership check first: never reveal whether someone else's QR exists.
  if not exists (
    select 1 from public.qr_codes q
    where q.id = p_qr_code_id and q.user_id = (select auth.uid())
  ) then
    return null;
  end if;

  if not exists (select 1 from pg_catalog.pg_timezone_names tz where tz.name = v_tz) then
    v_tz := 'UTC';
  end if;

  v_now := now() at time zone v_tz;
  v_today := v_now::date;
  v_week_start := date_trunc('week', v_now)::date; -- Monday

  select
    count(*),
    count(*) filter (where (s.scanned_at at time zone v_tz)::date = v_today),
    count(*) filter (
      where (s.scanned_at at time zone v_tz)::date >= v_week_start
        and (s.scanned_at at time zone v_tz)::date <= v_today
    ),
    max(s.scanned_at)
  into v_total, v_today_count, v_week_count, v_last
  from public.scans s
  where s.qr_code_id = p_qr_code_id;

  select coalesce(
    jsonb_agg(jsonb_build_object('device', d.device_type, 'count', d.cnt) order by d.cnt desc, d.device_type),
    '[]'::jsonb
  )
  into v_devices
  from (
    select s.device_type, count(*)::bigint as cnt
    from public.scans s
    where s.qr_code_id = p_qr_code_id
    group by s.device_type
  ) d;

  select coalesce(
    jsonb_agg(jsonb_build_object('country', c.country, 'count', c.cnt) order by c.cnt desc, c.country),
    '[]'::jsonb
  )
  into v_countries
  from (
    select coalesce(nullif(s.country, ''), 'Unknown') as country, count(*)::bigint as cnt
    from public.scans s
    where s.qr_code_id = p_qr_code_id
    group by 1
  ) c;

  select coalesce(
    jsonb_agg(
      jsonb_build_object('date', to_char(days.day, 'YYYY-MM-DD'), 'count', coalesce(sc.cnt, 0))
      order by days.day
    ),
    '[]'::jsonb
  )
  into v_daily
  from generate_series(v_today - 6, v_today, interval '1 day') as days(day)
  left join (
    select (s.scanned_at at time zone v_tz)::date as day, count(*)::bigint as cnt
    from public.scans s
    where s.qr_code_id = p_qr_code_id
      and (s.scanned_at at time zone v_tz)::date between v_today - 6 and v_today
    group by 1
  ) sc on sc.day = days.day::date;

  return jsonb_build_object(
    'totalScans', v_total,
    'scansToday', v_today_count,
    'scansThisWeek', v_week_count,
    'lastScanAt', v_last,
    'devices', v_devices,
    'countries', v_countries,
    'daily', v_daily,
    'timezone', v_tz,
    'today', to_char(v_today, 'YYYY-MM-DD')
  );
end;
$function$;

REVOKE ALL ON FUNCTION "public"."get_qr_analytics"(uuid, text) FROM PUBLIC, "anon";

GRANT EXECUTE ON FUNCTION "public"."get_qr_analytics"(uuid, text) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."get_qr_analytics"(uuid, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."get_qr_analytics"(uuid, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."get_qr_analytics"(uuid, text) TO "service_role";
