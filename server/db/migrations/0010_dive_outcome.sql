ALTER TABLE "dive" ADD COLUMN "outcome" text;--> statement-breakpoint
ALTER TABLE "dive" ADD CONSTRAINT "valid_dive_outcome" CHECK (outcome IS NULL OR (ended_at IS NOT NULL AND outcome = ANY (ARRAY['reussite'::text, 'partielle'::text, 'echec'::text, 'repli'::text, 'interrompue'::text, 'sans_objectif'::text])));
--> statement-breakpoint
-- As before, and says how the dive turned out: null, nobody said. Already
-- closed: nothing changes. The default keeps the previous version of the app
-- working.
DROP FUNCTION private.end_dive(uuid);
--> statement-breakpoint
CREATE FUNCTION private.end_dive(target uuid, result text DEFAULT NULL) RETURNS void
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
  UPDATE public.dive SET ended_at = clock_timestamp(), outcome = result
  WHERE id = target;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.end_dive(uuid, text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.end_dive(uuid, text) TO authenticated;
--> statement-breakpoint
-- As before; the dive goes on, how it turns out is to be said again.
CREATE OR REPLACE FUNCTION private.reopen_dive(target uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF NOT private.is_dive_manager(target) THEN
    RAISE EXCEPTION 'Not a manager of this dive' USING ERRCODE = '42501';
  END IF;
  UPDATE public.dive SET ended_at = NULL, outcome = NULL
  WHERE id = target AND ended_at IS NOT NULL;
  IF FOUND THEN
    PERFORM private.log_live(target, 'reprise');
  END IF;
END
$$;
--> statement-breakpoint
-- As before, with how it turned out.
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
    'outcome', d.outcome,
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
GRANT UPDATE (outcome) ON "dive" TO authenticated;
