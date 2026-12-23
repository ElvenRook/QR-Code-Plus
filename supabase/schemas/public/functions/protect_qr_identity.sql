CREATE OR REPLACE FUNCTION public.protect_qr_identity()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
begin
  if new.id is distinct from old.id
     or new.user_id is distinct from old.user_id
     or new.slug is distinct from old.slug
     or new.created_at is distinct from old.created_at then
    raise exception 'QR identity columns cannot be changed' using errcode = '42501';
  end if;
  return new;
end;
$function$;

REVOKE ALL ON FUNCTION "public"."protect_qr_identity"() FROM PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."protect_qr_identity"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."protect_qr_identity"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."protect_qr_identity"() TO "service_role";
