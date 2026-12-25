-- The live dive: clock, wounds, running programs and journal.
CREATE TABLE "dive_event" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "dive_event_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"dive_id" uuid NOT NULL,
	"at" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
	"kind" text NOT NULL,
	"actor_id" text,
	"actor_name" text NOT NULL,
	"member_id" text,
	"member_name" text,
	"program_name" text,
	"other_program_name" text,
	"value" smallint,
	"roles" text[],
	CONSTRAINT "valid_dive_event_kind" CHECK (kind = ANY (ARRAY['debut'::text, 'blessure'::text, 'soin'::text, 'active'::text, 'coupe'::text, 'echange'::text, 'poste'::text]))
);
--> statement-breakpoint
ALTER TABLE "dive_event" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "live_member" (
	"dive_id" uuid NOT NULL,
	"player_id" text NOT NULL,
	"name" text NOT NULL,
	"avatar_url" text,
	"natural_uba" integer,
	"equipment_uba" integer,
	"pv" smallint DEFAULT 3 NOT NULL,
	CONSTRAINT "live_member_dive_id_player_id_pk" PRIMARY KEY("dive_id","player_id"),
	CONSTRAINT "valid_live_pv" CHECK (pv BETWEEN 0 AND 3)
);
--> statement-breakpoint
ALTER TABLE "live_member" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "live_program" (
	"dive_id" uuid NOT NULL,
	"player_id" text NOT NULL,
	"program_id" uuid NOT NULL,
	"location" text NOT NULL,
	"active_cpu" smallint,
	"name" text NOT NULL,
	"type" text NOT NULL,
	"version_label" text NOT NULL,
	"class" smallint NOT NULL,
	"class_min" smallint,
	"class_max" smallint,
	"variable_cpu" boolean NOT NULL,
	"scope" text,
	"validated" boolean NOT NULL,
	CONSTRAINT "live_program_dive_id_player_id_program_id_pk" PRIMARY KEY("dive_id","player_id","program_id"),
	CONSTRAINT "valid_live_program_state" CHECK ((location = 'embarque'::text) OR (location = 'stocke'::text AND active_cpu IS NULL)),
	CONSTRAINT "valid_live_program_cpu" CHECK (active_cpu BETWEEN 1 AND 10)
);
--> statement-breakpoint
ALTER TABLE "live_program" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "dive" ADD COLUMN "started_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "dive" ADD COLUMN "revision" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "dive_event" ADD CONSTRAINT "dive_event_dive_id_dive_id_fk" FOREIGN KEY ("dive_id") REFERENCES "public"."dive"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dive_event" ADD CONSTRAINT "dive_event_actor_id_player_dreadcast_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."player"("dreadcast_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "live_member" ADD CONSTRAINT "live_member_member_fk" FOREIGN KEY ("dive_id","player_id") REFERENCES "public"."dive_member"("dive_id","player_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "live_program" ADD CONSTRAINT "live_program_member_fk" FOREIGN KEY ("dive_id","player_id") REFERENCES "public"."live_member"("dive_id","player_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dive_event_dive_id_idx" ON "dive_event" USING btree ("dive_id","id");--> statement-breakpoint
CREATE POLICY "Members and creator read the journal" ON "dive_event" AS PERMISSIVE FOR SELECT TO "authenticated" USING (private.can_read_dive(dive_id));--> statement-breakpoint
CREATE POLICY "Members and creator follow the divers" ON "live_member" AS PERMISSIVE FOR SELECT TO "authenticated" USING (private.can_read_dive(dive_id));--> statement-breakpoint
CREATE POLICY "Divers and operator count the wounds" ON "live_member" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (player_id = (SELECT private.user_id()) OR private.is_dive_operator(dive_id)) WITH CHECK (player_id = (SELECT private.user_id()) OR private.is_dive_operator(dive_id));--> statement-breakpoint
CREATE POLICY "Members and creator follow the programs" ON "live_program" AS PERMISSIVE FOR SELECT TO "authenticated" USING (private.can_read_dive(dive_id));--> statement-breakpoint
CREATE POLICY "Divers and operator run the programs" ON "live_program" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (player_id = (SELECT private.user_id()) OR private.is_dive_operator(dive_id)) WITH CHECK (player_id = (SELECT private.user_id()) OR private.is_dive_operator(dive_id));
--> statement-breakpoint
-- The live dive. SECURITY DEFINER: a manager freezes loadouts they cannot
-- read, and a diver moves the revision of a dive they do not manage.
--
-- Freezes the team and its loadouts, and starts the clock. Already started:
-- nothing changes, two managers may press at once.
CREATE FUNCTION private.start_dive(target uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF NOT private.is_dive_manager(target) THEN
    RAISE EXCEPTION 'Not a manager of this dive' USING ERRCODE = '42501';
  END IF;
  PERFORM FROM public.dive WHERE id = target AND started_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  UPDATE public.dive SET started_at = clock_timestamp() WHERE id = target;
  INSERT INTO public.live_member
    (dive_id, player_id, name, avatar_url, natural_uba, equipment_uba)
  SELECT target, m.player_id, coalesce(d.persona, p.name),
    d.avatar_url, d.natural_uba, d.equipment_uba
  FROM public.dive_member m
  JOIN public.player p ON p.dreadcast_id = m.player_id
  LEFT JOIN public.diver d ON d.player_id = m.player_id
  WHERE m.dive_id = target;
  INSERT INTO public.live_program
    (dive_id, player_id, program_id, location, name, type, version_label,
     class, class_min, class_max, variable_cpu, scope, validated)
  SELECT target, l.player_id, l.id, l.location, l.name, l.type,
    l.version_label, l.class, l.class_min, l.class_max, l.variable_cpu,
    l.scope, l.validated
  FROM private.dive_programs(target) l;
  PERFORM private.log_live(target, 'debut');
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.start_dive(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.start_dive(uuid) TO authenticated;
--> statement-breakpoint
-- Back to the preparation: clock, wounds, programs and journal are lost.
CREATE FUNCTION private.reset_dive(target uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF NOT private.is_dive_manager(target) THEN
    RAISE EXCEPTION 'Not a manager of this dive' USING ERRCODE = '42501';
  END IF;
  UPDATE public.dive SET started_at = NULL, revision = revision + 1
  WHERE id = target AND started_at IS NOT NULL;
  DELETE FROM public.live_member WHERE dive_id = target;
  DELETE FROM public.dive_event WHERE dive_id = target;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.reset_dive(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.reset_dive(uuid) TO authenticated;
--> statement-breakpoint
-- First step of each action: they go one after the other, so that the
-- journal tells what happened. False when the dive is not under way.
CREATE FUNCTION private.lock_live(target uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF NOT private.can_read_dive(target) THEN
    RETURN false;
  END IF;
  PERFORM FROM public.dive
  WHERE id = target AND started_at IS NOT NULL FOR UPDATE;
  RETURN FOUND;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.lock_live(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.lock_live(uuid) TO authenticated;
--> statement-breakpoint
-- Writes a line of the journal in the name of the caller, and tells the
-- screens that something changed.
CREATE FUNCTION private.log_live(
  target uuid, event text, member text DEFAULT NULL, program uuid DEFAULT NULL,
  other uuid DEFAULT NULL, amount integer DEFAULT NULL, places text[] DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF NOT private.can_read_dive(target) THEN
    RAISE EXCEPTION 'Not in this dive' USING ERRCODE = '42501';
  END IF;
  UPDATE public.dive SET revision = revision + 1 WHERE id = target;
  INSERT INTO public.dive_event
    (dive_id, kind, actor_id, actor_name, member_id, member_name,
     program_name, other_program_name, value, roles)
  SELECT target, event, private.user_id(),
    coalesce(
      (SELECT name FROM public.live_member
        WHERE dive_id = target AND player_id = private.user_id()),
      (SELECT name FROM public.player WHERE dreadcast_id = private.user_id())
    ),
    member,
    (SELECT name FROM public.live_member
      WHERE dive_id = target AND player_id = member),
    (SELECT name FROM public.live_program
      WHERE dive_id = target AND player_id = member AND program_id = program),
    (SELECT name FROM public.live_program
      WHERE dive_id = target AND player_id = member AND program_id = other),
    amount, places;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.log_live(uuid, text, text, uuid, uuid, integer, text[]) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.log_live(uuid, text, text, uuid, uuid, integer, text[]) TO authenticated;
--> statement-breakpoint
-- Puts a stored program in the implant, in the place of another one if any.
-- Only the operator: the diver has no right on `location`. False when it is
-- already done.
CREATE FUNCTION private.swap_program(
  target uuid, member text, entering uuid, leaving uuid
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF NOT private.is_dive_operator(target) THEN
    RAISE EXCEPTION 'Not the operator of this dive' USING ERRCODE = '42501';
  END IF;
  UPDATE public.live_program SET location = 'embarque'
  WHERE dive_id = target AND player_id = member AND program_id = entering
    AND location = 'stocke';
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  UPDATE public.live_program SET location = 'stocke', active_cpu = NULL
  WHERE dive_id = target AND player_id = member AND program_id = leaving;
  PERFORM private.log_live(target, 'echange', member, entering, leaving);
  RETURN true;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.swap_program(uuid, text, uuid, uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.swap_program(uuid, text, uuid, uuid) TO authenticated;
--> statement-breakpoint
-- After new places during the dive: whoever becomes the operator leaves the
-- Matrix, their programs stop.
CREATE FUNCTION private.log_live_roles(target uuid, member text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  places text[];
BEGIN
  SELECT roles INTO places FROM public.dive_member
  WHERE dive_id = target AND player_id = member;
  IF 'operateur' = ANY (places) THEN
    UPDATE public.live_program SET active_cpu = NULL
    WHERE dive_id = target AND player_id = member;
  END IF;
  PERFORM private.log_live(target, 'poste', member, places => places);
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.log_live_roles(uuid, text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.log_live_roles(uuid, text) TO authenticated;
--> statement-breakpoint
GRANT UPDATE (revision) ON "dive" TO authenticated;
--> statement-breakpoint
GRANT SELECT ON "live_member" TO authenticated;
--> statement-breakpoint
GRANT UPDATE (pv) ON "live_member" TO authenticated;
--> statement-breakpoint
GRANT SELECT ON "live_program" TO authenticated;
--> statement-breakpoint
GRANT UPDATE (active_cpu) ON "live_program" TO authenticated;
--> statement-breakpoint
GRANT SELECT ON "dive_event" TO authenticated;
