-- Dives being prepared (team, places, loadouts), and teams kept for later.
CREATE TABLE "crew_preset" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" text NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "valid_crew_name" CHECK ((char_length(btrim(name)) >= 1) AND (char_length(name) <= 80))
);
--> statement-breakpoint
ALTER TABLE "crew_preset" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "crew_preset_member" (
	"crew_id" uuid NOT NULL,
	"player_id" text NOT NULL,
	"position" smallint NOT NULL,
	"roles" text[] DEFAULT '{}'::text[] NOT NULL,
	CONSTRAINT "crew_preset_member_crew_id_player_id_pk" PRIMARY KEY("crew_id","player_id"),
	CONSTRAINT "valid_crew_member_roles" CHECK ((roles <@ ARRAY['chef'::text, 'operateur'::text, 'eclaireur'::text, 'offensif'::text, 'defensif'::text, 'soutien'::text, 'mobilite'::text]) AND (cardinality(roles) <= 2) AND (cardinality(roles) < 2 OR roles[1] <> roles[2]))
);
--> statement-breakpoint
ALTER TABLE "crew_preset_member" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "dive" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"scheduled_at" timestamp with time zone,
	"objective" text DEFAULT '' NOT NULL,
	"briefing" text DEFAULT '' NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "valid_dive_name" CHECK ((char_length(btrim(name)) >= 1) AND (char_length(name) <= 80)),
	CONSTRAINT "valid_dive_texts" CHECK ((char_length(objective) <= 200) AND (char_length(briefing) <= 4000))
);
--> statement-breakpoint
ALTER TABLE "dive" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "dive_member" (
	"dive_id" uuid NOT NULL,
	"player_id" text NOT NULL,
	"roles" text[] DEFAULT '{}'::text[] NOT NULL,
	"arrival" integer GENERATED ALWAYS AS IDENTITY NOT NULL,
	CONSTRAINT "dive_member_dive_id_player_id_pk" PRIMARY KEY("dive_id","player_id"),
	CONSTRAINT "valid_dive_member_roles" CHECK ((roles <@ ARRAY['chef'::text, 'operateur'::text, 'eclaireur'::text, 'offensif'::text, 'defensif'::text, 'soutien'::text, 'mobilite'::text]) AND (cardinality(roles) <= 2) AND (cardinality(roles) < 2 OR roles[1] <> roles[2]))
);
--> statement-breakpoint
ALTER TABLE "dive_member" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "dive_program" (
	"dive_id" uuid NOT NULL,
	"player_id" text NOT NULL,
	"program_id" uuid NOT NULL,
	"location" text NOT NULL,
	CONSTRAINT "dive_program_dive_id_player_id_program_id_pk" PRIMARY KEY("dive_id","player_id","program_id"),
	CONSTRAINT "valid_dive_program_location" CHECK (location = ANY (ARRAY['embarque'::text, 'stocke'::text]))
);
--> statement-breakpoint
ALTER TABLE "dive_program" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "crew_preset" ADD CONSTRAINT "crew_preset_owner_id_player_dreadcast_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."player"("dreadcast_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crew_preset_member" ADD CONSTRAINT "crew_preset_member_crew_id_crew_preset_id_fk" FOREIGN KEY ("crew_id") REFERENCES "public"."crew_preset"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crew_preset_member" ADD CONSTRAINT "crew_preset_member_player_id_player_dreadcast_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."player"("dreadcast_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dive" ADD CONSTRAINT "dive_created_by_player_dreadcast_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."player"("dreadcast_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dive_member" ADD CONSTRAINT "dive_member_dive_id_dive_id_fk" FOREIGN KEY ("dive_id") REFERENCES "public"."dive"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dive_member" ADD CONSTRAINT "dive_member_player_id_player_dreadcast_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."player"("dreadcast_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dive_program" ADD CONSTRAINT "dive_program_program_id_program_id_fk" FOREIGN KEY ("program_id") REFERENCES "public"."program"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dive_program" ADD CONSTRAINT "dive_program_member_fk" FOREIGN KEY ("dive_id","player_id") REFERENCES "public"."dive_member"("dive_id","player_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "crew_preset_owner_id_idx" ON "crew_preset" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "crew_preset_member_player_id_idx" ON "crew_preset_member" USING btree ("player_id");--> statement-breakpoint
CREATE INDEX "dive_created_by_idx" ON "dive" USING btree ("created_by");--> statement-breakpoint
CREATE INDEX "dive_member_player_id_idx" ON "dive_member" USING btree ("player_id");--> statement-breakpoint
CREATE INDEX "dive_program_program_id_idx" ON "dive_program" USING btree ("program_id");--> statement-breakpoint
-- What the caller is to a dive. SECURITY DEFINER: they read the tables
-- outside row level security, whose policies call them.
-- Its members, and who created it.
CREATE FUNCTION private.can_read_dive(target uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT EXISTS (
    SELECT FROM public.dive
    WHERE id = target AND created_by = private.user_id()
  ) OR EXISTS (
    SELECT FROM public.dive_member
    WHERE dive_id = target AND player_id = private.user_id()
  )
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.can_read_dive(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.can_read_dive(uuid) TO authenticated;
--> statement-breakpoint
CREATE FUNCTION private.is_dive_operator(target uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT EXISTS (
    SELECT FROM public.dive_member
    WHERE dive_id = target AND player_id = private.user_id()
      AND 'operateur' = ANY (roles)
  )
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.is_dive_operator(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.is_dive_operator(uuid) TO authenticated;
--> statement-breakpoint
-- Creator, leader and operator.
CREATE FUNCTION private.is_dive_manager(target uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT EXISTS (
    SELECT FROM public.dive
    WHERE id = target AND created_by = private.user_id()
  ) OR EXISTS (
    SELECT FROM public.dive_member
    WHERE dive_id = target AND player_id = private.user_id()
      AND roles && ARRAY['chef'::text, 'operateur'::text]
  )
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.is_dive_manager(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.is_dive_manager(uuid) TO authenticated;
--> statement-breakpoint
-- Same rule as can_read_program, for any player: who may take a program
-- along.
CREATE FUNCTION private.can_use_program(target uuid, diver text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT EXISTS (
    SELECT FROM public.program WHERE id = target AND visibility = 'libre'
  ) OR EXISTS (
    SELECT FROM public.program_author
    WHERE program_id = target AND player_id = diver
  ) OR EXISTS (
    SELECT FROM public.program_grant
    WHERE program_id = target AND player_id = diver
  )
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.can_use_program(uuid, text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.can_use_program(uuid, text) TO authenticated;
--> statement-breakpoint
-- What the team takes along. A member sees the name, type and class of every
-- program loaded, personal ones included, but opens (readable) only those
-- they may read. Nothing for whoever is not in the dive.
CREATE FUNCTION private.dive_programs(target uuid) RETURNS TABLE (
  player_id text, id uuid, location text, name text, type text,
  version_label text, class smallint, class_min smallint, class_max smallint,
  variable_cpu boolean, scope text, validated boolean,
  usable boolean, readable boolean
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT loaded.player_id, p.id, loaded.location, p.name, p.type,
    v.label, v.class, v.class_min, v.class_max,
    v.variable_cpu, v.scope, v.validated,
    private.can_use_program(p.id, loaded.player_id),
    private.can_read_program(p.id)
  FROM public.dive_program loaded
  JOIN public.program p ON p.id = loaded.program_id
  JOIN LATERAL (
    SELECT * FROM public.program_version
    WHERE program_id = p.id ORDER BY number DESC LIMIT 1
  ) v ON true
  WHERE loaded.dive_id = target AND private.can_read_dive(target)
  ORDER BY lower(p.name), p.id
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.dive_programs(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.dive_programs(uuid) TO authenticated;
--> statement-breakpoint
CREATE POLICY "Owners keep their crews" ON "crew_preset" AS PERMISSIVE FOR ALL TO "authenticated" USING (owner_id = (SELECT private.user_id())) WITH CHECK (owner_id = (SELECT private.user_id()));--> statement-breakpoint
CREATE POLICY "Owners fill their crews" ON "crew_preset_member" AS PERMISSIVE FOR ALL TO "authenticated" USING (EXISTS (SELECT FROM public.crew_preset c WHERE c.id = crew_id AND c.owner_id = (SELECT private.user_id()))) WITH CHECK (EXISTS (SELECT FROM public.crew_preset c WHERE c.id = crew_id AND c.owner_id = (SELECT private.user_id())));--> statement-breakpoint
CREATE POLICY "Members and creator read a dive" ON "dive" AS PERMISSIVE FOR SELECT TO "authenticated" USING (created_by = (SELECT private.user_id()) OR private.can_read_dive(id));--> statement-breakpoint
CREATE POLICY "Players create dives" ON "dive" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (created_by = (SELECT private.user_id()));--> statement-breakpoint
CREATE POLICY "Managers change a dive" ON "dive" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (private.is_dive_manager(id)) WITH CHECK (private.is_dive_manager(id));--> statement-breakpoint
CREATE POLICY "Creators delete their dives" ON "dive" AS PERMISSIVE FOR DELETE TO "authenticated" USING (created_by = (SELECT private.user_id()));--> statement-breakpoint
CREATE POLICY "Members and creator read the team" ON "dive_member" AS PERMISSIVE FOR SELECT TO "authenticated" USING (private.can_read_dive(dive_id));--> statement-breakpoint
CREATE POLICY "Managers add members" ON "dive_member" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (private.is_dive_manager(dive_id));--> statement-breakpoint
CREATE POLICY "Managers give places" ON "dive_member" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (private.is_dive_manager(dive_id)) WITH CHECK (private.is_dive_manager(dive_id));--> statement-breakpoint
CREATE POLICY "Managers remove members, who may also leave" ON "dive_member" AS PERMISSIVE FOR DELETE TO "authenticated" USING (player_id = (SELECT private.user_id()) OR private.is_dive_manager(dive_id));--> statement-breakpoint
CREATE POLICY "Members and creator read the loadouts" ON "dive_program" AS PERMISSIVE FOR SELECT TO "authenticated" USING (private.can_read_dive(dive_id));--> statement-breakpoint
CREATE POLICY "Divers and operator load programs" ON "dive_program" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((player_id = (SELECT private.user_id()) OR private.is_dive_operator(dive_id)) AND private.can_use_program(program_id, player_id) AND private.can_read_program(program_id));--> statement-breakpoint
CREATE POLICY "Divers and operator move programs" ON "dive_program" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (player_id = (SELECT private.user_id()) OR private.is_dive_operator(dive_id)) WITH CHECK (player_id = (SELECT private.user_id()) OR private.is_dive_operator(dive_id));--> statement-breakpoint
CREATE POLICY "Divers and operator unload programs" ON "dive_program" AS PERMISSIVE FOR DELETE TO "authenticated" USING (player_id = (SELECT private.user_id()) OR private.is_dive_operator(dive_id));
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "dive" TO authenticated;
--> statement-breakpoint
GRANT UPDATE (name, scheduled_at, objective, briefing, updated_at) ON "dive" TO authenticated;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "dive_member" TO authenticated;
--> statement-breakpoint
GRANT UPDATE (roles) ON "dive_member" TO authenticated;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "dive_program" TO authenticated;
--> statement-breakpoint
GRANT UPDATE (location) ON "dive_program" TO authenticated;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "crew_preset" TO authenticated;
--> statement-breakpoint
GRANT UPDATE (name, updated_at) ON "crew_preset" TO authenticated;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "crew_preset_member" TO authenticated;
