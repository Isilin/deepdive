-- Teams become groups whose members said yes; a dive asks its divers, unless
-- they trust whoever adds them.
CREATE TABLE "dive_invitation" (
	"dive_id" uuid NOT NULL,
	"player_id" text NOT NULL,
	"invited_by" text,
	"roles" text[] DEFAULT '{}'::text[] NOT NULL,
	"declined" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dive_invitation_dive_id_player_id_pk" PRIMARY KEY("dive_id","player_id"),
	CONSTRAINT "valid_dive_invitation_roles" CHECK ((roles <@ ARRAY['chef'::text, 'operateur'::text, 'eclaireur'::text, 'offensif'::text, 'defensif'::text, 'soutien'::text, 'mobilite'::text]) AND (cardinality(roles) <= 2) AND (cardinality(roles) < 2 OR (roles[1] = 'chef'::text AND roles[2] <> 'chef'::text AND roles[2] <> 'operateur'::text)))
);
--> statement-breakpoint
ALTER TABLE "dive_invitation" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "trusted_player" (
	"player_id" text NOT NULL,
	"trusted_id" text NOT NULL,
	CONSTRAINT "trusted_player_player_id_trusted_id_pk" PRIMARY KEY("player_id","trusted_id"),
	CONSTRAINT "valid_trusted_player" CHECK (player_id <> trusted_id)
);
--> statement-breakpoint
ALTER TABLE "trusted_player" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "crew_preset_member" ADD COLUMN "status" text DEFAULT 'pending' NOT NULL;
--> statement-breakpoint
ALTER TABLE "dive" ADD COLUMN "late_join" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "dive_invitation" ADD CONSTRAINT "dive_invitation_dive_id_dive_id_fk" FOREIGN KEY ("dive_id") REFERENCES "public"."dive"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "dive_invitation" ADD CONSTRAINT "dive_invitation_player_id_player_dreadcast_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."player"("dreadcast_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "dive_invitation" ADD CONSTRAINT "dive_invitation_invited_by_player_dreadcast_id_fk" FOREIGN KEY ("invited_by") REFERENCES "public"."player"("dreadcast_id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "trusted_player" ADD CONSTRAINT "trusted_player_player_id_player_dreadcast_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."player"("dreadcast_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "trusted_player" ADD CONSTRAINT "trusted_player_trusted_id_player_dreadcast_id_fk" FOREIGN KEY ("trusted_id") REFERENCES "public"."player"("dreadcast_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "dive_invitation_player_id_idx" ON "dive_invitation" USING btree ("player_id");
--> statement-breakpoint
ALTER TABLE "crew_preset_member" ADD CONSTRAINT "valid_crew_member_status" CHECK (status = ANY (ARRAY['pending'::text, 'accepted'::text, 'declined'::text]));
--> statement-breakpoint
-- A team is now a group: whoever is in it said yes. Its owner needs no
-- invitation, the others are asked (the default of the column).
UPDATE "crew_preset_member" m SET status = 'accepted'
FROM "crew_preset" c WHERE c.id = m.crew_id AND c.owner_id = m.player_id;
--> statement-breakpoint
-- The answer belongs to the player: only the functions below write it.
REVOKE INSERT, UPDATE ON "crew_preset_member" FROM authenticated;
--> statement-breakpoint
GRANT INSERT (crew_id, player_id, position, roles) ON "crew_preset_member" TO authenticated;
--> statement-breakpoint
GRANT UPDATE (position, roles) ON "crew_preset_member" TO authenticated;
--> statement-breakpoint
GRANT SELECT, DELETE ON "dive_invitation" TO authenticated;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "trusted_player" TO authenticated;
--> statement-breakpoint
GRANT UPDATE (late_join) ON "dive" TO authenticated;
--> statement-breakpoint
-- Its owner, its members, and those asked to join until they decline.
CREATE FUNCTION private.can_read_crew(target uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT private.is_admin() OR EXISTS (
    SELECT FROM public.crew_preset
    WHERE id = target AND owner_id = private.user_id()
  ) OR EXISTS (
    SELECT FROM public.crew_preset_member
    WHERE crew_id = target AND player_id = private.user_id()
      AND status <> 'declined'
  )
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.can_read_crew(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.can_read_crew(uuid) TO authenticated;
--> statement-breakpoint
-- Replaces the members of a team of the caller, in order. Those who stay keep
-- their answer, the newcomers are asked. False: someone else's team.
CREATE FUNCTION private.fill_crew(target uuid, members jsonb) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  owner text := private.user_id();
BEGIN
  PERFORM FROM public.crew_preset
  WHERE id = target AND owner_id = owner FOR UPDATE;
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  DELETE FROM public.crew_preset_member m
  WHERE m.crew_id = target AND NOT EXISTS (
    SELECT FROM jsonb_array_elements(members) e
    WHERE e.value ->> 'dreadcastId' = m.player_id
  );
  -- The lead is freed first: there is one at a time.
  UPDATE public.crew_preset_member SET roles = array_remove(roles, 'chef')
  WHERE crew_id = target;
  INSERT INTO public.crew_preset_member
    (crew_id, player_id, position, roles, status)
  SELECT target, e.value ->> 'dreadcastId', e.ordinality - 1,
    ARRAY(SELECT jsonb_array_elements_text(e.value -> 'roles')),
    CASE e.value ->> 'dreadcastId' WHEN owner THEN 'accepted' ELSE 'pending' END
  FROM jsonb_array_elements(members) WITH ORDINALITY e
  ON CONFLICT (crew_id, player_id)
    DO UPDATE SET position = excluded.position, roles = excluded.roles;
  RETURN true;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.fill_crew(uuid, jsonb) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.fill_crew(uuid, jsonb) TO authenticated;
--> statement-breakpoint
-- The answer of the caller to a team that asked them. False: no such request.
CREATE FUNCTION private.answer_crew(target uuid, accepts boolean) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  UPDATE public.crew_preset_member
  SET status = CASE WHEN accepts THEN 'accepted' ELSE 'declined' END
  WHERE crew_id = target AND player_id = private.user_id()
    AND status = 'pending';
  RETURN FOUND;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.answer_crew(uuid, boolean) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.answer_crew(uuid, boolean) TO authenticated;
--> statement-breakpoint
-- Asks someone who declined once more. False: not the caller's team, or they
-- did not decline.
CREATE FUNCTION private.invite_to_crew_again(target uuid, guest text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  UPDATE public.crew_preset_member SET status = 'pending'
  WHERE crew_id = target AND player_id = guest AND status = 'declined'
    AND EXISTS (
      SELECT FROM public.crew_preset
      WHERE id = target AND owner_id = private.user_id()
    );
  RETURN FOUND;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.invite_to_crew_again(uuid, text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.invite_to_crew_again(uuid, text) TO authenticated;
--> statement-breakpoint
-- Asks a player to join a dive, in these places. Those who trust the caller,
-- and the caller themself, join at once; whoever is already in it keeps their
-- places. True: they are in the dive. Not granted: the two functions below
-- check who asks, once, since a team may take the caller's own place away.
CREATE FUNCTION private.bring_to_dive(
  target uuid, guest text, places text[]
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF EXISTS (
    SELECT FROM public.dive_member WHERE dive_id = target AND player_id = guest
  ) THEN
    RETURN true;
  END IF;
  IF guest = private.user_id() OR EXISTS (
    SELECT FROM public.trusted_player
    WHERE player_id = guest AND trusted_id = private.user_id()
  ) THEN
    DELETE FROM public.dive_invitation
    WHERE dive_id = target AND player_id = guest;
    INSERT INTO public.dive_member (dive_id, player_id, roles)
    VALUES (target, guest, places);
    IF private.is_dive_live(target) THEN
      PERFORM private.join_live(target, guest);
    END IF;
    RETURN true;
  END IF;
  INSERT INTO public.dive_invitation
    (dive_id, player_id, invited_by, roles, created_at)
  VALUES (target, guest, private.user_id(), places, clock_timestamp())
  ON CONFLICT (dive_id, player_id) DO UPDATE SET
    invited_by = excluded.invited_by, roles = excluded.roles,
    created_at = excluded.created_at, declined = false;
  RETURN false;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.bring_to_dive(uuid, text, text[]) FROM PUBLIC;
--> statement-breakpoint
CREATE FUNCTION private.invite_to_dive(
  target uuid, guest text, places text[]
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF NOT private.is_dive_manager(target) THEN
    RAISE EXCEPTION 'Not a manager of this dive' USING ERRCODE = '42501';
  END IF;
  PERFORM FROM public.dive
  WHERE id = target AND ended_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This dive is closed' USING ERRCODE = '42501';
  END IF;
  RETURN private.bring_to_dive(target, guest, places);
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.invite_to_dive(uuid, text, text[]) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.invite_to_dive(uuid, text, text[]) TO authenticated;
--> statement-breakpoint
-- Whether an invitation still holds: until the launch, or until the dive is
-- closed when it was sent after it or when the dive lets latecomers in.
CREATE FUNCTION private.is_invitation_open(target uuid, guest text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT EXISTS (
    SELECT FROM public.dive_invitation i
    JOIN public.dive d ON d.id = i.dive_id
    WHERE i.dive_id = target AND i.player_id = guest AND NOT i.declined
      AND (
        guest = private.user_id() OR private.is_admin()
        OR private.is_dive_manager(target)
      )
      AND d.ended_at IS NULL
      AND (d.started_at IS NULL OR d.late_join OR i.created_at >= d.started_at)
  )
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.is_invitation_open(uuid, text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.is_invitation_open(uuid, text) TO authenticated;
--> statement-breakpoint
-- What the caller is told of the dives that ask them: not the briefing, nor
-- what the others take along.
CREATE FUNCTION private.dive_invitations() RETURNS TABLE (
  id uuid, name text, scheduled_at timestamptz, started_at timestamptz,
  objective text, invited_by text, roles text[], members jsonb
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT d.id, d.name, d.scheduled_at, d.started_at, d.objective, host.name,
    i.roles,
    (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'dreadcastId', p.dreadcast_id, 'name', p.name, 'roles', m.roles
      ) ORDER BY m.arrival), '[]'::jsonb)
      FROM public.dive_member m
      JOIN public.player p ON p.dreadcast_id = m.player_id
      WHERE m.dive_id = d.id
    )
  FROM public.dive_invitation i
  JOIN public.dive d ON d.id = i.dive_id
  LEFT JOIN public.player host ON host.dreadcast_id = i.invited_by
  WHERE i.player_id = private.user_id()
    AND private.is_invitation_open(i.dive_id, i.player_id)
  ORDER BY i.created_at
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.dive_invitations() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.dive_invitations() TO authenticated;
--> statement-breakpoint
-- The answer of the caller. They get the places they were asked for, but the
-- lead once someone else took it. False: the invitation no longer holds.
CREATE FUNCTION private.answer_dive(target uuid, accepts boolean) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  guest text := private.user_id();
  places text[];
BEGIN
  PERFORM FROM public.dive WHERE id = target FOR UPDATE;
  IF NOT private.is_invitation_open(target, guest) THEN
    RETURN false;
  END IF;
  IF NOT accepts THEN
    UPDATE public.dive_invitation SET declined = true
    WHERE dive_id = target AND player_id = guest;
    RETURN true;
  END IF;
  DELETE FROM public.dive_invitation
  WHERE dive_id = target AND player_id = guest RETURNING roles INTO places;
  IF EXISTS (
    SELECT FROM public.dive_member
    WHERE dive_id = target AND 'chef' = ANY (roles)
  ) THEN
    places := array_remove(places, 'chef');
  END IF;
  INSERT INTO public.dive_member (dive_id, player_id, roles)
  VALUES (target, guest, places)
  ON CONFLICT DO NOTHING;
  PERFORM private.join_live(target, guest);
  RETURN true;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.answer_dive(uuid, boolean) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.answer_dive(uuid, boolean) TO authenticated;
--> statement-breakpoint
-- As before, and for whoever has just accepted to come.
CREATE OR REPLACE FUNCTION private.join_live(target uuid, newcomer text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF newcomer <> private.user_id() AND NOT private.is_dive_manager(target) THEN
    RAISE EXCEPTION 'Not a manager of this dive' USING ERRCODE = '42501';
  END IF;
  IF NOT private.lock_live(target) THEN
    RETURN;
  END IF;
  INSERT INTO public.live_member
    (dive_id, player_id, name, avatar_url, natural_uba, equipment_uba)
  SELECT target, m.player_id, coalesce(d.persona, p.name),
    d.avatar_url, d.natural_uba, d.equipment_uba
  FROM public.dive_member m
  JOIN public.player p ON p.dreadcast_id = m.player_id
  LEFT JOIN public.diver d ON d.player_id = m.player_id
  WHERE m.dive_id = target AND m.player_id = newcomer
  ON CONFLICT DO NOTHING;
  IF FOUND THEN
    PERFORM private.log_live(target, 'arrivee', newcomer);
  END IF;
END
$$;
--> statement-breakpoint
-- Adds a team of the caller. Its members join in their places; those who have
-- not answered the team yet are asked to come to this dive, those who
-- declined it are left alone. Its leader relieves the one of the dive;
-- without one, the dive keeps its own. False: no such team, or someone
-- else's.
CREATE OR REPLACE FUNCTION private.join_crew(target uuid, crew uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  former text;
  asked record;
BEGIN
  IF NOT private.is_dive_manager(target) THEN
    RAISE EXCEPTION 'Not a manager of this dive' USING ERRCODE = '42501';
  END IF;
  PERFORM FROM public.dive WHERE id = target AND started_at IS NULL FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS (
    SELECT FROM public.crew_preset
    WHERE id = crew AND owner_id = private.user_id()
  ) THEN
    RETURN false;
  END IF;
  SELECT player_id INTO former FROM public.dive_member
  WHERE dive_id = target AND 'chef' = ANY (roles);
  UPDATE public.dive_member SET roles = array_remove(roles, 'chef')
  WHERE dive_id = target AND player_id = former;
  INSERT INTO public.dive_member (dive_id, player_id, roles)
  SELECT target, m.player_id, m.roles FROM public.crew_preset_member m
  WHERE m.crew_id = crew AND (
    m.status = 'accepted' OR m.player_id = private.user_id() OR EXISTS (
      SELECT FROM public.dive_member d
      WHERE d.dive_id = target AND d.player_id = m.player_id
    )
  )
  ORDER BY m.position
  ON CONFLICT (dive_id, player_id) DO UPDATE SET roles = excluded.roles;
  DELETE FROM public.dive_invitation i USING public.dive_member m
  WHERE i.dive_id = target AND m.dive_id = target
    AND m.player_id = i.player_id;
  FOR asked IN
    SELECT m.player_id, m.roles FROM public.crew_preset_member m
    WHERE m.crew_id = crew AND m.status = 'pending' AND NOT EXISTS (
      SELECT FROM public.dive_member d
      WHERE d.dive_id = target AND d.player_id = m.player_id
    )
    ORDER BY m.position
  LOOP
    PERFORM private.bring_to_dive(target, asked.player_id, asked.roles);
  END LOOP;
  IF NOT EXISTS (
    SELECT FROM public.dive_member
    WHERE dive_id = target AND 'chef' = ANY (roles)
  ) THEN
    UPDATE public.dive_member SET roles = 'chef'::text || roles
    WHERE dive_id = target AND player_id = former
      AND NOT 'operateur' = ANY (roles);
  END IF;
  RETURN true;
END
$$;
--> statement-breakpoint
CREATE POLICY "Members read a crew" ON "crew_preset" AS PERMISSIVE FOR SELECT TO "authenticated" USING (private.can_read_crew(id));
--> statement-breakpoint
CREATE POLICY "Members read their crew" ON "crew_preset_member" AS PERMISSIVE FOR SELECT TO "authenticated" USING (private.can_read_crew(crew_id) AND (status <> 'declined'::text OR private.is_admin()));
--> statement-breakpoint
CREATE POLICY "Members leave their crew" ON "crew_preset_member" AS PERMISSIVE FOR DELETE TO "authenticated" USING (player_id = (SELECT private.user_id()));
--> statement-breakpoint
CREATE POLICY "Managers read the invitations" ON "dive_invitation" AS PERMISSIVE FOR SELECT TO "authenticated" USING (private.is_dive_manager(dive_id) OR private.is_admin());
--> statement-breakpoint
CREATE POLICY "Managers cancel an invitation" ON "dive_invitation" AS PERMISSIVE FOR DELETE TO "authenticated" USING (private.is_dive_manager(dive_id));
--> statement-breakpoint
CREATE POLICY "Players keep their own list" ON "trusted_player" AS PERMISSIVE FOR ALL TO "authenticated" USING (player_id = (SELECT private.user_id())) WITH CHECK (player_id = (SELECT private.user_id()));
