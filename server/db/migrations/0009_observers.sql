CREATE TABLE "dive_observer" (
	"dive_id" uuid NOT NULL,
	"player_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dive_observer_dive_id_player_id_pk" PRIMARY KEY("dive_id","player_id")
);
--> statement-breakpoint
ALTER TABLE "dive_observer" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "dive" DROP CONSTRAINT "valid_dive_end";--> statement-breakpoint
ALTER TABLE "dive_invitation" ADD COLUMN "observer" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "dive_observer" ADD CONSTRAINT "dive_observer_dive_id_dive_id_fk" FOREIGN KEY ("dive_id") REFERENCES "public"."dive"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dive_observer" ADD CONSTRAINT "dive_observer_player_id_player_dreadcast_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."player"("dreadcast_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dive_observer_player_id_idx" ON "dive_observer" USING btree ("player_id");--> statement-breakpoint
ALTER TABLE "dive" ADD CONSTRAINT "valid_dive_end" CHECK (ended_at IS NULL OR started_at IS NOT NULL);
--> statement-breakpoint
GRANT SELECT, DELETE ON "dive_observer" TO authenticated;
--> statement-breakpoint
-- The caller watches this dive, without being in it.
CREATE FUNCTION private.is_observer(target uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT EXISTS (
    SELECT FROM public.dive_observer
    WHERE dive_id = target AND player_id = private.user_id()
  )
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.is_observer(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.is_observer(uuid) TO authenticated;
--> statement-breakpoint
-- As before, and an observer reads what the team reads. Every action goes
-- through is_in_dive, is_dive_manager or the caller's own place: none is
-- opened to them.
CREATE OR REPLACE FUNCTION private.can_read_dive(target uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT private.is_admin() OR private.is_in_dive(target)
    OR private.is_observer(target)
$$;
--> statement-breakpoint
-- The live screen names who watches: it is told when that changes.
CREATE FUNCTION private.tell_observers() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  UPDATE public.dive SET revision = revision + 1
  WHERE id = coalesce(NEW.dive_id, OLD.dive_id);
  RETURN NULL;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.tell_observers() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER "tell_observers" AFTER INSERT OR DELETE ON "dive_observer"
FOR EACH ROW EXECUTE FUNCTION private.tell_observers();
--> statement-breakpoint
-- Whoever joins the team, by any way, no longer only watches it.
CREATE FUNCTION private.stop_observing() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  DELETE FROM public.dive_observer
  WHERE dive_id = NEW.dive_id AND player_id = NEW.player_id;
  RETURN NULL;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.stop_observing() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER "stop_observing" AFTER INSERT ON "dive_member"
FOR EACH ROW EXECUTE FUNCTION private.stop_observing();
--> statement-breakpoint
-- As before; asking someone to dive replaces asking them to watch.
CREATE OR REPLACE FUNCTION private.bring_to_dive(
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
    created_at = excluded.created_at, declined = false, observer = false;
  RETURN false;
END
$$;
--> statement-breakpoint
-- Asks a player to watch a dive; those who trust the caller do at once.
-- False: they are in the dive, or it is closed.
CREATE FUNCTION private.invite_observer(target uuid, guest text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF NOT private.is_dive_manager(target) THEN
    RAISE EXCEPTION 'Not a manager of this dive' USING ERRCODE = '42501';
  END IF;
  PERFORM FROM public.dive
  WHERE id = target AND ended_at IS NULL
    AND created_by IS DISTINCT FROM guest FOR UPDATE;
  IF NOT FOUND OR EXISTS (
    SELECT FROM public.dive_member WHERE dive_id = target AND player_id = guest
  ) THEN
    RETURN false;
  END IF;
  IF EXISTS (
    SELECT FROM public.dive_observer
    WHERE dive_id = target AND player_id = guest
  ) THEN
    RETURN true;
  END IF;
  IF EXISTS (
    SELECT FROM public.trusted_player
    WHERE player_id = guest AND trusted_id = private.user_id()
  ) THEN
    DELETE FROM public.dive_invitation
    WHERE dive_id = target AND player_id = guest;
    INSERT INTO public.dive_observer (dive_id, player_id)
    VALUES (target, guest);
    RETURN true;
  END IF;
  INSERT INTO public.dive_invitation
    (dive_id, player_id, invited_by, observer, created_at)
  VALUES (target, guest, private.user_id(), true, clock_timestamp())
  ON CONFLICT (dive_id, player_id) DO UPDATE SET
    invited_by = excluded.invited_by, roles = excluded.roles,
    created_at = excluded.created_at, declined = false, observer = true;
  RETURN true;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.invite_observer(uuid, text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.invite_observer(uuid, text) TO authenticated;
--> statement-breakpoint
-- As before; the launch does not end an invitation to watch.
CREATE OR REPLACE FUNCTION private.is_invitation_open(target uuid, guest text) RETURNS boolean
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
      AND (
        d.started_at IS NULL OR d.late_join OR i.observer
        OR i.created_at >= d.started_at
      )
  )
$$;
--> statement-breakpoint
-- As before, and says when it is only to watch.
DROP FUNCTION private.dive_invitations();
--> statement-breakpoint
CREATE FUNCTION private.dive_invitations() RETURNS TABLE (
  id uuid, name text, scheduled_at timestamptz, started_at timestamptz,
  objective text, invited_by text, roles text[], members jsonb,
  observer boolean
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
    ),
    i.observer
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
-- As before, and whoever was asked to watch does not join the team.
CREATE OR REPLACE FUNCTION private.answer_dive(target uuid, accepts boolean) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  guest text := private.user_id();
  places text[];
  watches boolean;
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
  WHERE dive_id = target AND player_id = guest
  RETURNING roles, observer INTO places, watches;
  IF watches THEN
    INSERT INTO public.dive_observer (dive_id, player_id)
    VALUES (target, guest)
    ON CONFLICT DO NOTHING;
    RETURN true;
  END IF;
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
-- As before, but the link stays: it now shows a dive under way.
CREATE OR REPLACE FUNCTION private.reopen_dive(target uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF NOT private.is_dive_manager(target) THEN
    RAISE EXCEPTION 'Not a manager of this dive' USING ERRCODE = '42501';
  END IF;
  UPDATE public.dive SET ended_at = NULL
  WHERE id = target AND ended_at IS NOT NULL;
  IF FOUND THEN
    PERFORM private.log_live(target, 'reprise');
  END IF;
END
$$;
--> statement-breakpoint
-- For whoever holds the link, without an account: the dive under way with
-- the last `lines` of its journal, then its record; neither before the launch.
-- Names of the players only: no id, no persona, no briefing. `seen` is the
-- revision they already have. Null: no such link, or it was cut.
-- private.shared_record stays for the previous version of the app.
CREATE FUNCTION private.shared_dive(token text, lines integer, seen integer DEFAULT NULL) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
  WITH shared AS (
    SELECT id, name, revision, started_at,
      started_at IS NOT NULL AND ended_at IS NULL AS is_live
    FROM public.dive WHERE share_token = token
  ), team AS (
    SELECT l.player_id, p.name, l.pv, m.roles, l.natural_uba, l.equipment_uba,
      (row_number() OVER (ORDER BY m.arrival))::integer AS key
    FROM shared d
    JOIN public.live_member l ON l.dive_id = d.id
    JOIN public.dive_member m
      ON m.dive_id = l.dive_id AND m.player_id = l.player_id
    JOIN public.player p ON p.dreadcast_id = l.player_id
  )
  SELECT CASE WHEN d.revision = seen THEN jsonb_build_object('unchanged', true)
  ELSE jsonb_build_object(
    'revision', d.revision,
    'record', private.dive_record(d.id),
    'live', CASE WHEN d.is_live THEN jsonb_build_object(
      'name', d.name,
      'startedAt', d.started_at,
      'members', (
        SELECT coalesce(jsonb_agg(jsonb_build_object(
          'key', t.key, 'name', t.name, 'roles', t.roles, 'pv', t.pv,
          'naturalUba', t.natural_uba, 'equipmentUba', t.equipment_uba,
          'programs', CASE WHEN 'operateur' = ANY (t.roles) THEN '[]'::jsonb ELSE (
            SELECT coalesce(jsonb_agg(jsonb_build_object(
              'id', g.program_id, 'location', g.location, 'name', g.name,
              'type', g.type, 'versionLabel', g.version_label,
              'class', g.class, 'classMin', g.class_min,
              'classMax', g.class_max, 'variableCpu', g.variable_cpu,
              'scope', g.scope, 'validated', g.validated,
              'activeCpu', g.active_cpu
            )), '[]'::jsonb)
            FROM public.live_program g
            WHERE g.dive_id = d.id AND g.player_id = t.player_id
          ) END
        ) ORDER BY t.key), '[]'::jsonb) FROM team t
      ),
      'events', (
        SELECT coalesce(jsonb_agg(jsonb_build_object(
          'id', e.id,
          'at', e.at,
          'kind', e.kind,
          'actorName', e.actor_name,
          'isOwn', coalesce(e.actor_id = e.member_id, false),
          'memberKey', t.key,
          'memberName', e.member_name,
          'programName', e.program_name,
          'otherProgramName', e.other_program_name,
          'value', e.value,
          'roles', e.roles
        ) ORDER BY e.id DESC), '[]'::jsonb)
        FROM (
          SELECT * FROM public.dive_event WHERE dive_id = d.id
          ORDER BY id DESC LIMIT lines
        ) e
        LEFT JOIN team t ON t.player_id = e.member_id
      )
    ) END
  ) END
  FROM shared d
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.shared_dive(text, integer, integer) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.shared_dive(text, integer, integer) TO anon;
--> statement-breakpoint
CREATE POLICY "Those who read a dive know who watches it" ON "dive_observer" AS PERMISSIVE FOR SELECT TO "authenticated" USING (private.can_read_dive(dive_id));
--> statement-breakpoint
CREATE POLICY "Managers remove observers, who may also leave" ON "dive_observer" AS PERMISSIVE FOR DELETE TO "authenticated" USING (private.is_dive_manager(dive_id) OR player_id = (SELECT private.user_id()));
