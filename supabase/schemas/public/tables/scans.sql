CREATE TABLE "public"."scans" (
  "id"          uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "qr_code_id"  uuid                     NOT NULL,
  "scanned_at"  timestamp with time zone NOT NULL DEFAULT now(),
  "device_type" text                     NOT NULL DEFAULT 'Unknown'::text,
  "country"     text                     NOT NULL DEFAULT 'Unknown'::text,
  "referrer"    text,
  CONSTRAINT "scans_country_length" CHECK (((char_length(country) >= 1) AND (char_length(country) <= 56))),
  CONSTRAINT "scans_device_type_valid" CHECK ((device_type = ANY (ARRAY['Mobile'::text, 'Tablet'::text, 'Desktop'::text, 'Unknown'::text]))),
  CONSTRAINT "scans_pkey" PRIMARY KEY (id),
  CONSTRAINT "scans_qr_code_id_fkey" FOREIGN KEY (qr_code_id) REFERENCES public.qr_codes(id) ON DELETE CASCADE,
  CONSTRAINT "scans_referrer_length" CHECK (((referrer IS NULL) OR (char_length(referrer) <= 500)))
);

ALTER TABLE "public"."scans"
  ENABLE ROW LEVEL SECURITY;

CREATE INDEX scans_qr_scanned_idx ON public.scans USING btree (qr_code_id, scanned_at DESC);

CREATE POLICY "scan owner select" ON "public"."scans"
  FOR SELECT
  TO "authenticated"
  USING ((EXISTS ( SELECT 1
   FROM public.qr_codes q
  WHERE ((q.id = scans.qr_code_id) AND (q.user_id = ( SELECT auth.uid() AS uid))))));

REVOKE ALL ON TABLE "public"."scans" FROM "authenticated";

GRANT SELECT ON TABLE "public"."scans" TO "authenticated";

REVOKE ALL ON TABLE "public"."scans" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."scans" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."scans" TO "service_role";

REVOKE ALL ON TABLE "public"."scans" FROM "anon";
