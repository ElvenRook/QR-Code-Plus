CREATE OR REPLACE FUNCTION public.get_qr_codes_with_stats()
  RETURNS TABLE (
    id              uuid,
    name            text,
    slug            text,
    destination_url text,
    fg_color        text,
    bg_color        text,
    is_active       boolean,
    created_at      timestamp with time zone,
    updated_at      timestamp with time zone,
    scan_count      bigint,
    last_scan_at    timestamp with time zone
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
  select
    q.id,
    q.name,
    q.slug,
    q.destination_url,
    q.fg_color,
    q.bg_color,
    q.is_active,
    q.created_at,
    q.updated_at,
    coalesce(s.scan_count, 0)::bigint as scan_count,
    s.last_scan_at
  from public.qr_codes q
  left join lateral (
    select count(*)::bigint as scan_count, max(sc.scanned_at) as last_scan_at
    from public.scans sc
    where sc.qr_code_id = q.id
  ) s on true
  where q.user_id = (select auth.uid())
  order by q.created_at desc;
$function$;

REVOKE ALL ON FUNCTION "public"."get_qr_codes_with_stats"() FROM PUBLIC, "anon";

GRANT EXECUTE ON FUNCTION "public"."get_qr_codes_with_stats"() TO "authenticated";

REVOKE ALL ON FUNCTION "public"."get_qr_codes_with_stats"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."get_qr_codes_with_stats"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."get_qr_codes_with_stats"() TO "service_role";
