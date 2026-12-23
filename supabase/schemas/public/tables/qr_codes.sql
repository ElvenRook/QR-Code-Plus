CREATE TABLE "public"."qr_codes" (
  "id"              uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "user_id"         uuid                     NOT NULL,
  "slug"            text                     NOT NULL,
  "name"            text                     NOT NULL,
  "destination_url" text                     NOT NULL,
  "fg_color"        text                     NOT NULL DEFAULT '#000000'::text,
  "bg_color"        text                     NOT NULL DEFAULT '#ffffff'::text,
  "is_active"       boolean                  NOT NULL DEFAULT true,
  "created_at"      timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at"      timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "qr_codes_bg_color_format" CHECK ((bg_color ~ '^#[0-9a-f]{6}$'::text)),
  CONSTRAINT "qr_codes_destination_length" CHECK (((char_length(destination_url) >= 1) AND (char_length(destination_url) <= 2048))),
  CONSTRAINT "qr_codes_destination_scheme" CHECK ((destination_url ~* '^https?://'::text)),
  CONSTRAINT "qr_codes_fg_color_format" CHECK ((fg_color ~ '^#[0-9a-f]{6}$'::text)),
  CONSTRAINT "qr_codes_name_length" CHECK (((char_length(name) >= 1) AND (char_length(name) <= 100))),
  CONSTRAINT "qr_codes_pkey" PRIMARY KEY (id),
  CONSTRAINT "qr_codes_slug_format" CHECK ((slug ~ '^[A-Za-z0-9_-]{6}$'::text)),
  CONSTRAINT "qr_codes_slug_key" UNIQUE (slug),
  CONSTRAINT "qr_codes_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);

ALTER TABLE "public"."qr_codes"
  ENABLE ROW LEVEL SECURITY;

CREATE INDEX qr_codes_user_created_idx ON public.qr_codes USING btree (user_id, created_at DESC);

CREATE TRIGGER qr_codes_protect_identity
  BEFORE UPDATE ON public.qr_codes
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_qr_identity();

CREATE TRIGGER qr_codes_updated_at
  BEFORE UPDATE ON public.qr_codes
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "qr owner delete" ON "public"."qr_codes"
  FOR DELETE
  TO "authenticated"
  USING ((( SELECT auth.uid() AS uid) = user_id));

CREATE POLICY "qr owner insert" ON "public"."qr_codes"
  FOR INSERT
  TO "authenticated"
  WITH CHECK ((( SELECT auth.uid() AS uid) = user_id));

CREATE POLICY "qr owner select" ON "public"."qr_codes"
  FOR SELECT
  TO "authenticated"
  USING ((( SELECT auth.uid() AS uid) = user_id));

CREATE POLICY "qr owner update" ON "public"."qr_codes"
  FOR UPDATE
  TO "authenticated"
  USING ((( SELECT auth.uid() AS uid) = user_id))
  WITH CHECK ((( SELECT auth.uid() AS uid) = user_id));

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."qr_codes" TO "authenticated";

REVOKE ALL ON TABLE "public"."qr_codes" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."qr_codes" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."qr_codes" TO "service_role";

REVOKE ALL ON TABLE "public"."qr_codes" FROM "anon";
