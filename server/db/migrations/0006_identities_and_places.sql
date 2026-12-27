-- Places: one per diver, the lead on top of it, the operator apart. Personas:
-- a secret between a diver and the operator of a dive under way.
ALTER TABLE "crew_preset_member" DROP CONSTRAINT "valid_crew_member_roles";--> statement-breakpoint
ALTER TABLE "dive_member" DROP CONSTRAINT "valid_dive_member_roles";
--> statement-breakpoint
-- Two places at most became one, and the lead on top of it.
UPDATE "dive_member" SET roles = CASE
  WHEN 'operateur' = ANY (roles) THEN ARRAY['operateur'::text]
  WHEN 'chef' = ANY (roles) THEN ARRAY['chef'::text] || array_remove(roles, 'chef')
  ELSE roles[1:1]
END
WHERE cardinality(roles) = 2;
--> statement-breakpoint
-- One leader: the first who came.
UPDATE "dive_member" m SET roles = array_remove(m.roles, 'chef')
WHERE 'chef' = ANY (m.roles) AND EXISTS (
  SELECT FROM "dive_member" other
  WHERE other.dive_id = m.dive_id AND 'chef' = ANY (other.roles)
    AND other.arrival < m.arrival
);
--> statement-breakpoint
-- Two places at most became one, and the lead on top of it.
UPDATE "crew_preset_member" SET roles = CASE
  WHEN 'operateur' = ANY (roles) THEN ARRAY['operateur'::text]
  WHEN 'chef' = ANY (roles) THEN ARRAY['chef'::text] || array_remove(roles, 'chef')
  ELSE roles[1:1]
END
WHERE cardinality(roles) = 2;
--> statement-breakpoint
-- One leader: the first who came.
UPDATE "crew_preset_member" m SET roles = array_remove(m.roles, 'chef')
WHERE 'chef' = ANY (m.roles) AND EXISTS (
  SELECT FROM "crew_preset_member" other
  WHERE other.crew_id = m.crew_id AND 'chef' = ANY (other.roles)
    AND other.position < m.position
);
--> statement-breakpoint
CREATE UNIQUE INDEX "crew_preset_member_leader_key" ON "crew_preset_member" USING btree ("crew_id") WHERE 'chef'::text = ANY (roles);--> statement-breakpoint
CREATE UNIQUE INDEX "dive_member_leader_key" ON "dive_member" USING btree ("dive_id") WHERE 'chef'::text = ANY (roles);--> statement-breakpoint
ALTER TABLE "crew_preset_member" ADD CONSTRAINT "valid_crew_member_roles" CHECK ((roles <@ ARRAY['chef'::text, 'operateur'::text, 'eclaireur'::text, 'offensif'::text, 'defensif'::text, 'soutien'::text, 'mobilite'::text]) AND (cardinality(roles) <= 2) AND (cardinality(roles) < 2 OR (roles[1] = 'chef'::text AND roles[2] <> 'chef'::text AND roles[2] <> 'operateur'::text)));--> statement-breakpoint
ALTER TABLE "dive_member" ADD CONSTRAINT "valid_dive_member_roles" CHECK ((roles <@ ARRAY['chef'::text, 'operateur'::text, 'eclaireur'::text, 'offensif'::text, 'defensif'::text, 'soutien'::text, 'mobilite'::text]) AND (cardinality(roles) <= 2) AND (cardinality(roles) < 2 OR (roles[1] = 'chef'::text AND roles[2] <> 'chef'::text AND roles[2] <> 'operateur'::text)));
--> statement-breakpoint
-- An admin reads every dive and every program, and acts in none they are not in.
CREATE FUNCTION private.is_in_dive(target uuid) RETURNS boolean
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
REVOKE ALL ON FUNCTION private.is_in_dive(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.is_in_dive(uuid) TO authenticated;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION private.can_read_dive(target uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT private.is_admin() OR private.is_in_dive(target)
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION private.can_read_program(target uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT private.is_admin() OR EXISTS (
    SELECT FROM public.program WHERE id = target AND visibility = 'libre'
  ) OR private.is_program_author(target) OR EXISTS (
    SELECT FROM public.program_grant
    WHERE program_id = target AND player_id = private.user_id()
  )
$$;
--> statement-breakpoint
-- Personas: the API reads them through the two functions below, never in the
-- tables. The columns stay readable so that the previous version still runs;
-- a later migration takes them back.
-- One's own; every one for an admin.
CREATE FUNCTION private.personas() RETURNS TABLE (
  player_id text, persona text, avatar_url text
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT d.player_id, d.persona, d.avatar_url FROM public.diver d
  WHERE d.player_id = private.user_id() OR private.is_admin()
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.personas() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.personas() TO authenticated;
--> statement-breakpoint
-- As they were when the dive started: the team's for its operator, while the
-- dive is under way. No persona for a player without a sheet.
CREATE FUNCTION private.live_personas(target uuid) RETURNS TABLE (
  player_id text, persona text, avatar_url text
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT l.player_id, nullif(l.name, p.name), l.avatar_url
  FROM public.live_member l
  JOIN public.player p ON p.dreadcast_id = l.player_id
  WHERE l.dive_id = target AND private.is_dive_live(target) AND (
      l.player_id = private.user_id()
      OR private.is_admin()
      OR private.is_dive_operator(target)
    )
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.live_personas(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.live_personas(uuid) TO authenticated;
--> statement-breakpoint
-- The journal said the personas: it says the names of the players.
UPDATE "dive_event" e SET actor_name = p.name
FROM "player" p WHERE p.dreadcast_id = e.actor_id;
--> statement-breakpoint
UPDATE "dive_event" e SET member_name = p.name
FROM "player" p WHERE p.dreadcast_id = e.member_id;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION private.log_live(
  target uuid, event text, member text DEFAULT NULL, program uuid DEFAULT NULL,
  other uuid DEFAULT NULL, amount integer DEFAULT NULL, places text[] DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF NOT private.is_in_dive(target) THEN
    RAISE EXCEPTION 'Not in this dive' USING ERRCODE = '42501';
  END IF;
  UPDATE public.dive SET revision = revision + 1
  WHERE id = target AND started_at IS NOT NULL AND ended_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This dive is not under way' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.dive_event
    (dive_id, kind, actor_id, actor_name, member_id, member_name,
     program_name, other_program_name, value, roles)
  SELECT target, event, private.user_id(),
    (SELECT name FROM public.player WHERE dreadcast_id = private.user_id()),
    member,
    (SELECT name FROM public.player WHERE dreadcast_id = member),
    (SELECT name FROM public.live_program
      WHERE dive_id = target AND player_id = member AND program_id = program),
    (SELECT name FROM public.live_program
      WHERE dive_id = target AND player_id = member AND program_id = other),
    amount, places;
END
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION private.dive_record(target uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
  WITH team AS (
    SELECT l.player_id, p.name, l.pv, m.roles,
      (row_number() OVER (ORDER BY m.arrival))::integer AS key
    FROM public.live_member l
    JOIN public.dive_member m
      ON m.dive_id = l.dive_id AND m.player_id = l.player_id
    JOIN public.player p ON p.dreadcast_id = l.player_id
    WHERE l.dive_id = target
  )
  SELECT jsonb_build_object(
    'name', d.name,
    'objective', d.objective,
    'report', d.report,
    'startedAt', d.started_at,
    'endedAt', d.ended_at,
    'members', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'key', key, 'name', name, 'roles', roles, 'pv', pv
      ) ORDER BY key), '[]'::jsonb) FROM team
    ),
    'events', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'at', e.at,
        'kind', e.kind,
        'actorName', e.actor_name,
        'isOwn', coalesce(e.actor_id = e.member_id, false),
        'memberKey', team.key,
        'memberName', e.member_name,
        'programName', e.program_name,
        'otherProgramName', e.other_program_name,
        'value', e.value,
        'roles', e.roles
      ) ORDER BY e.id), '[]'::jsonb)
      FROM public.dive_event e
      LEFT JOIN team ON team.player_id = e.member_id
      WHERE e.dive_id = target
    )
  )
  FROM public.dive d
  WHERE d.id = target AND d.ended_at IS NOT NULL
$$;
--> statement-breakpoint
-- Gives a member their places. The lead goes from hand to hand: whoever takes
-- it relieves the former leader, and whoever gives it up may name a successor.
-- One statement for the caller, who may be giving up the very place that lets
-- them do this. False when the player is not in the dive.
CREATE FUNCTION private.give_places(
  target uuid, member text, places text[], successor text DEFAULT NULL
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  former text;
  changed text;
BEGIN
  IF NOT private.is_dive_manager(target) THEN
    RAISE EXCEPTION 'Not a manager of this dive' USING ERRCODE = '42501';
  END IF;
  PERFORM FROM public.dive
  WHERE id = target AND ended_at IS NULL FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS (
    SELECT FROM public.dive_member WHERE dive_id = target AND player_id = member
  ) THEN
    RETURN false;
  END IF;
  SELECT player_id INTO former FROM public.dive_member
  WHERE dive_id = target AND 'chef' = ANY (roles);
  IF former <> member AND 'chef' = ANY (places) THEN
    UPDATE public.dive_member SET roles = array_remove(roles, 'chef')
    WHERE dive_id = target AND player_id = former;
  ELSE
    former := NULL;
  END IF;
  UPDATE public.dive_member SET roles = places
  WHERE dive_id = target AND player_id = member;
  IF successor IS NOT NULL THEN
    UPDATE public.dive_member SET roles = 'chef'::text || roles
    WHERE dive_id = target AND player_id = successor
      AND NOT roles && ARRAY['chef'::text, 'operateur'::text];
    IF NOT FOUND THEN
      RAISE EXCEPTION 'This player cannot lead' USING ERRCODE = '23514';
    END IF;
  END IF;
  IF private.is_dive_live(target) THEN
    FOREACH changed IN ARRAY array_remove(ARRAY[member, former, successor], NULL)
    LOOP
      PERFORM private.log_live_roles(target, changed);
    END LOOP;
  END IF;
  RETURN true;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.give_places(uuid, text, text[], text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.give_places(uuid, text, text[], text) TO authenticated;
--> statement-breakpoint
-- Adds a saved team of the caller and gives its members its places. Its leader
-- relieves the one of the dive; without one, the dive keeps its own. False:
-- no such team, or someone else's.
CREATE FUNCTION private.join_crew(target uuid, crew uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  former text;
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
  SELECT target, player_id, roles FROM public.crew_preset_member
  WHERE crew_id = crew ORDER BY position
  ON CONFLICT (dive_id, player_id) DO UPDATE SET roles = excluded.roles;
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
REVOKE ALL ON FUNCTION private.join_crew(uuid, uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.join_crew(uuid, uuid) TO authenticated;
