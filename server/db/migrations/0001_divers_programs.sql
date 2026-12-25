-- Divers' sheets, and programs with their versions, authors and receivers.
CREATE TABLE "diver" (
	"player_id" text PRIMARY KEY NOT NULL,
	"persona" text NOT NULL,
	"avatar_url" text,
	"specialties" text[] DEFAULT '{}'::text[] NOT NULL,
	"natural_uba" integer DEFAULT 0 NOT NULL,
	"equipment_uba" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "valid_diver_persona" CHECK ((char_length(btrim(persona)) >= 1) AND (char_length(persona) <= 60)),
	CONSTRAINT "valid_diver_avatar_url" CHECK (avatar_url ~ '^https://'::text),
	CONSTRAINT "valid_diver_specialties" CHECK (specialties <@ ARRAY['chef'::text, 'operateur'::text, 'eclaireur'::text, 'offensif'::text, 'defensif'::text, 'soutien'::text, 'mobilite'::text]),
	CONSTRAINT "valid_diver_uba" CHECK ((natural_uba BETWEEN 0 AND 2000) AND (equipment_uba BETWEEN 0 AND 2000))
);
--> statement-breakpoint
ALTER TABLE "diver" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "program" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"type" text NOT NULL,
	"visibility" text DEFAULT 'perso' NOT NULL,
	"image_url" text,
	"source_url" text,
	"created_by" text,
	"import_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "program_import_key_unique" UNIQUE("import_key"),
	CONSTRAINT "valid_program_name" CHECK ((char_length(btrim(name)) >= 1) AND (char_length(name) <= 80)),
	CONSTRAINT "valid_program_type" CHECK (type = ANY (ARRAY['Analyseur'::text, 'Blaster'::text, 'Booster'::text, 'Brouilleur'::text, 'Cloak'::text, 'Conditionner'::text, 'Crippler'::text, 'Curatif'::text, 'Databomb'::text, 'Décrypteur'::text, 'Killer'::text, 'Leurre'::text, 'Mirror'::text, 'Modulaire'::text, 'Pavlov'::text, 'Purge'::text, 'Ripper'::text, 'Shield'::text, 'Sonde'::text, 'Utilitaire'::text])),
	CONSTRAINT "valid_program_visibility" CHECK (visibility = ANY (ARRAY['perso'::text, 'libre'::text])),
	CONSTRAINT "valid_program_image_url" CHECK (image_url ~ '^https://'::text),
	CONSTRAINT "valid_program_source_url" CHECK (source_url ~ '^https://'::text)
);
--> statement-breakpoint
ALTER TABLE "program" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "program_author" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"program_id" uuid NOT NULL,
	"position" smallint NOT NULL,
	"name" text NOT NULL,
	"player_id" text,
	CONSTRAINT "program_author_player_key" UNIQUE("program_id","player_id"),
	CONSTRAINT "valid_author_name" CHECK ((char_length(btrim(name)) >= 1) AND (char_length(name) <= 80))
);
--> statement-breakpoint
ALTER TABLE "program_author" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "program_grant" (
	"program_id" uuid NOT NULL,
	"player_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "program_grant_program_id_player_id_pk" PRIMARY KEY("program_id","player_id")
);
--> statement-breakpoint
ALTER TABLE "program_grant" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "program_version" (
	"program_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"label" text NOT NULL,
	"changes" text DEFAULT '' NOT NULL,
	"class" smallint NOT NULL,
	"class_min" smallint,
	"class_max" smallint,
	"variable_cpu" boolean DEFAULT false NOT NULL,
	"scope" text,
	"description" text DEFAULT '' NOT NULL,
	"effect" text DEFAULT '' NOT NULL,
	"usage" text DEFAULT '' NOT NULL,
	"validated" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "program_version_program_id_number_pk" PRIMARY KEY("program_id","number"),
	CONSTRAINT "valid_version_number" CHECK (number >= 1),
	CONSTRAINT "valid_version_label" CHECK ((char_length(btrim(label)) >= 1) AND (char_length(label) <= 20)),
	CONSTRAINT "valid_version_class" CHECK ((class BETWEEN 1 AND 10) AND ((class_min IS NULL) = (class_max IS NULL)) AND (class_min IS NULL OR (class_min >= 1 AND class_min < class_max AND class_max <= 10))),
	CONSTRAINT "valid_version_scope" CHECK (scope = ANY (ARRAY['soi'::text, 'cible'::text, 'groupe'::text, 'zone'::text])),
	CONSTRAINT "valid_version_texts" CHECK ((char_length(changes) <= 4000) AND (char_length(description) <= 4000) AND (char_length(effect) <= 4000) AND (char_length(usage) <= 4000))
);
--> statement-breakpoint
ALTER TABLE "program_version" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "diver" ADD CONSTRAINT "diver_player_id_player_dreadcast_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."player"("dreadcast_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "program" ADD CONSTRAINT "program_created_by_player_dreadcast_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."player"("dreadcast_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "program_author" ADD CONSTRAINT "program_author_program_id_program_id_fk" FOREIGN KEY ("program_id") REFERENCES "public"."program"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "program_author" ADD CONSTRAINT "program_author_player_id_player_dreadcast_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."player"("dreadcast_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "program_grant" ADD CONSTRAINT "program_grant_program_id_program_id_fk" FOREIGN KEY ("program_id") REFERENCES "public"."program"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "program_grant" ADD CONSTRAINT "program_grant_player_id_player_dreadcast_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."player"("dreadcast_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "program_version" ADD CONSTRAINT "program_version_program_id_program_id_fk" FOREIGN KEY ("program_id") REFERENCES "public"."program"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "program_author_player_id_idx" ON "program_author" USING btree ("player_id");--> statement-breakpoint
CREATE INDEX "program_grant_player_id_idx" ON "program_grant" USING btree ("player_id");--> statement-breakpoint
-- What the caller may do with a program. SECURITY DEFINER: they read the
-- tables outside row level security, whose policies call them.
-- An author linked to the caller.
CREATE FUNCTION private.is_program_author(target uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT EXISTS (
    SELECT FROM public.program_author
    WHERE program_id = target AND player_id = private.user_id()
  )
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.is_program_author(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.is_program_author(uuid) TO authenticated;
--> statement-breakpoint
-- Shared, written by the caller, or given to them.
CREATE FUNCTION private.can_read_program(target uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT EXISTS (
    SELECT FROM public.program WHERE id = target AND visibility = 'libre'
  ) OR private.is_program_author(target) OR EXISTS (
    SELECT FROM public.program_grant
    WHERE program_id = target AND player_id = private.user_id()
  )
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.can_read_program(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.can_read_program(uuid) TO authenticated;
--> statement-breakpoint
-- Its authors, and the admins for a shared one.
CREATE FUNCTION private.can_edit_program(target uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT private.is_program_author(target) OR (
    private.is_admin() AND EXISTS (
      SELECT FROM public.program WHERE id = target AND visibility = 'libre'
    )
  )
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.can_edit_program(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.can_edit_program(uuid) TO authenticated;
--> statement-breakpoint
-- Just created by the caller, who adds themselves as its first author.
CREATE FUNCTION private.is_own_new_program(target uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT EXISTS (
    SELECT FROM public.program
    WHERE id = target AND created_by = private.user_id()
  ) AND NOT EXISTS (
    SELECT FROM public.program_author WHERE program_id = target
  )
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.is_own_new_program(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.is_own_new_program(uuid) TO authenticated;
--> statement-breakpoint
CREATE POLICY "Signed-in players read divers" ON "diver" AS PERMISSIVE FOR SELECT TO "authenticated" USING (true);--> statement-breakpoint
CREATE POLICY "Players create their own sheet" ON "diver" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (player_id = (SELECT private.user_id()));--> statement-breakpoint
CREATE POLICY "Players change their own sheet" ON "diver" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (player_id = (SELECT private.user_id())) WITH CHECK (player_id = (SELECT private.user_id()));--> statement-breakpoint
CREATE POLICY "Players read the programs they can use" ON "program" AS PERMISSIVE FOR SELECT TO "authenticated" USING (visibility = 'libre' OR (SELECT private.can_read_program(id)));--> statement-breakpoint
CREATE POLICY "Players create programs" ON "program" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (created_by = (SELECT private.user_id()) AND import_key IS NULL);--> statement-breakpoint
CREATE POLICY "Authors change their programs, admins the shared ones" ON "program" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((SELECT private.is_program_author(id)) OR (visibility = 'libre' AND (SELECT private.is_admin()))) WITH CHECK ((SELECT private.is_program_author(id)) OR (visibility = 'libre' AND (SELECT private.is_admin())));--> statement-breakpoint
CREATE POLICY "Authors delete their programs, admins the shared ones" ON "program" AS PERMISSIVE FOR DELETE TO "authenticated" USING ((SELECT private.is_program_author(id)) OR (visibility = 'libre' AND (SELECT private.is_admin())));--> statement-breakpoint
CREATE POLICY "Players read the authors of the programs they can use" ON "program_author" AS PERMISSIVE FOR SELECT TO "authenticated" USING (private.can_read_program(program_id));--> statement-breakpoint
CREATE POLICY "Editors add authors" ON "program_author" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (private.can_edit_program(program_id) OR (private.is_own_new_program(program_id) AND player_id = private.user_id()));--> statement-breakpoint
CREATE POLICY "Editors change authors" ON "program_author" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (private.can_edit_program(program_id)) WITH CHECK (private.can_edit_program(program_id));--> statement-breakpoint
CREATE POLICY "Editors remove authors" ON "program_author" AS PERMISSIVE FOR DELETE TO "authenticated" USING (private.can_edit_program(program_id));--> statement-breakpoint
CREATE POLICY "Authors and receivers read grants" ON "program_grant" AS PERMISSIVE FOR SELECT TO "authenticated" USING (player_id = (SELECT private.user_id()) OR private.is_program_author(program_id));--> statement-breakpoint
CREATE POLICY "Authors give their programs" ON "program_grant" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (private.is_program_author(program_id));--> statement-breakpoint
CREATE POLICY "Authors take their programs back" ON "program_grant" AS PERMISSIVE FOR DELETE TO "authenticated" USING (private.is_program_author(program_id));--> statement-breakpoint
CREATE POLICY "Players read the versions of the programs they can use" ON "program_version" AS PERMISSIVE FOR SELECT TO "authenticated" USING (private.can_read_program(program_id));--> statement-breakpoint
CREATE POLICY "Editors publish versions" ON "program_version" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (private.can_edit_program(program_id) OR private.is_own_new_program(program_id));--> statement-breakpoint
CREATE POLICY "Editors correct versions" ON "program_version" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (private.can_edit_program(program_id)) WITH CHECK (private.can_edit_program(program_id));
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "diver" TO authenticated;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "program" TO authenticated;
--> statement-breakpoint
GRANT UPDATE (name, type, visibility, image_url, source_url, updated_at) ON "program" TO authenticated;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "program_version" TO authenticated;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "program_author" TO authenticated;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "program_grant" TO authenticated;
