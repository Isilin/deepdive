-- After the dive: closing, report, read-only link.
ALTER TABLE "dive_event" DROP CONSTRAINT "valid_dive_event_kind";--> statement-breakpoint
ALTER TABLE "dive" ADD COLUMN "ended_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "dive" ADD COLUMN "report" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "dive" ADD COLUMN "share_token" text;--> statement-breakpoint
ALTER TABLE "dive" ADD CONSTRAINT "dive_share_token_unique" UNIQUE("share_token");--> statement-breakpoint
ALTER TABLE "dive" ADD CONSTRAINT "valid_dive_report" CHECK (char_length(report) <= 8000);--> statement-breakpoint
ALTER TABLE "dive" ADD CONSTRAINT "valid_dive_end" CHECK ((ended_at IS NULL OR started_at IS NOT NULL) AND (share_token IS NULL OR ended_at IS NOT NULL));--> statement-breakpoint
ALTER TABLE "dive_event" ADD CONSTRAINT "valid_dive_event_kind" CHECK (kind = ANY (ARRAY['debut'::text, 'blessure'::text, 'soin'::text, 'active'::text, 'coupe'::text, 'echange'::text, 'poste'::text, 'fin'::text, 'reprise'::text]));
--> statement-breakpoint
-- Started and not closed: the only time the team acts.
CREATE FUNCTION private.is_dive_live(target uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT EXISTS (
    SELECT FROM public.dive
    WHERE id = target AND started_at IS NOT NULL AND ended_at IS NULL
  )
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.is_dive_live(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.is_dive_live(uuid) TO authenticated;
--> statement-breakpoint
ALTER POLICY "Divers and operator count the wounds" ON "live_member" TO authenticated USING ((player_id = (SELECT private.user_id()) OR private.is_dive_operator(dive_id)) AND private.is_dive_live(dive_id)) WITH CHECK ((player_id = (SELECT private.user_id()) OR private.is_dive_operator(dive_id)) AND private.is_dive_live(dive_id));--> statement-breakpoint
ALTER POLICY "Divers and operator run the programs" ON "live_program" TO authenticated USING ((player_id = (SELECT private.user_id()) OR private.is_dive_operator(dive_id)) AND private.is_dive_live(dive_id)) WITH CHECK ((player_id = (SELECT private.user_id()) OR private.is_dive_operator(dive_id)) AND private.is_dive_live(dive_id));
--> statement-breakpoint
CREATE OR REPLACE FUNCTION private.lock_live(target uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF NOT private.can_read_dive(target) THEN
    RETURN false;
  END IF;
  PERFORM FROM public.dive
  WHERE id = target AND started_at IS NOT NULL AND ended_at IS NULL FOR UPDATE;
  RETURN FOUND;
END
$$;
--> statement-breakpoint
-- As before, and the journal of a closed dive takes no more lines.
CREATE OR REPLACE FUNCTION private.log_live(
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
  UPDATE public.dive SET revision = revision + 1
  WHERE id = target AND started_at IS NOT NULL AND ended_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This dive is not under way' USING ERRCODE = '42501';
  END IF;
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
-- As before, but never on a closed dive: its journal is kept.
CREATE OR REPLACE FUNCTION private.reset_dive(target uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF NOT private.is_dive_manager(target) THEN
    RAISE EXCEPTION 'Not a manager of this dive' USING ERRCODE = '42501';
  END IF;
  UPDATE public.dive SET started_at = NULL, revision = revision + 1
  WHERE id = target AND started_at IS NOT NULL AND ended_at IS NULL;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  DELETE FROM public.live_member WHERE dive_id = target;
  DELETE FROM public.dive_event WHERE dive_id = target;
END
$$;
--> statement-breakpoint
-- Stops the clock: wounds, programs and journal stay as they are. Already
-- closed: nothing changes.
CREATE FUNCTION private.end_dive(target uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF NOT private.is_dive_manager(target) THEN
    RAISE EXCEPTION 'Not a manager of this dive' USING ERRCODE = '42501';
  END IF;
  IF NOT private.lock_live(target) THEN
    RETURN;
  END IF;
  PERFORM private.log_live(target, 'fin');
  UPDATE public.dive SET ended_at = clock_timestamp() WHERE id = target;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.end_dive(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.end_dive(uuid) TO authenticated;
--> statement-breakpoint
-- Closed by mistake: the clock goes on as if it had not stopped. The link is
-- cut, a dive under way is for its team alone.
CREATE FUNCTION private.reopen_dive(target uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF NOT private.is_dive_manager(target) THEN
    RAISE EXCEPTION 'Not a manager of this dive' USING ERRCODE = '42501';
  END IF;
  UPDATE public.dive SET ended_at = NULL, share_token = NULL
  WHERE id = target AND ended_at IS NOT NULL;
  IF FOUND THEN
    PERFORM private.log_live(target, 'reprise');
  END IF;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.reopen_dive(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.reopen_dive(uuid) TO authenticated;
--> statement-breakpoint
-- What is left of a closed dive: team as it dived, and the whole journal in
-- the order it happened. No player id: it may go out through a link. Called
-- by the two functions below, never by a role.
CREATE FUNCTION private.dive_record(target uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
  WITH team AS (
    SELECT l.player_id, l.name, l.pv, m.roles,
      (row_number() OVER (ORDER BY m.arrival))::integer AS key
    FROM public.live_member l
    JOIN public.dive_member m
      ON m.dive_id = l.dive_id AND m.player_id = l.player_id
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
REVOKE ALL ON FUNCTION private.dive_record(uuid) FROM PUBLIC;
--> statement-breakpoint
-- For the team. Null: not closed, or not theirs.
CREATE FUNCTION private.team_record(target uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT private.dive_record(target) WHERE private.can_read_dive(target)
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.team_record(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.team_record(uuid) TO authenticated;
--> statement-breakpoint
-- For whoever holds the link, without an account: the only thing a visitor
-- can read. Null: no such link, or it was cut.
CREATE FUNCTION private.shared_record(token text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT private.dive_record(id) FROM public.dive WHERE share_token = token
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.shared_record(text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.shared_record(text) TO anon;
--> statement-breakpoint
GRANT UPDATE (report, share_token) ON "dive" TO authenticated;
