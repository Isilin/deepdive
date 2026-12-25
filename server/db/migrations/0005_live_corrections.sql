-- Corrections during the dive: team, loadouts, start of the clock.
ALTER TABLE "dive_event" DROP CONSTRAINT "valid_dive_event_kind";--> statement-breakpoint
ALTER TABLE "dive_event" ADD CONSTRAINT "valid_dive_event_kind" CHECK (kind = ANY (ARRAY['debut'::text, 'blessure'::text, 'soin'::text, 'active'::text, 'coupe'::text, 'echange'::text, 'poste'::text, 'fin'::text, 'reprise'::text, 'arrivee'::text, 'depart'::text, 'stocke'::text, 'retrait'::text, 'heure'::text]));
--> statement-breakpoint
-- After a new member of a dive under way: they enter it with their sheet of
-- the moment. Nothing to do while the dive is being prepared.
CREATE FUNCTION private.join_live(target uuid, newcomer text) RETURNS void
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
REVOKE ALL ON FUNCTION private.join_live(uuid, text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.join_live(uuid, text) TO authenticated;
--> statement-breakpoint
-- Adds a program that was forgotten, in its current version. It corrects the
-- preparation too: a reset does not lose it. Beside the implant for the
-- diver, anywhere for the operator.
CREATE FUNCTION private.load_live(
  target uuid, member text, loaded uuid, place text
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF NOT private.is_dive_live(target)
    OR NOT private.can_use_program(loaded, member)
    OR NOT private.can_read_program(loaded)
    OR NOT (
      private.is_dive_operator(target)
      OR (member = private.user_id() AND place = 'stocke')
    )
  THEN
    RAISE EXCEPTION 'May not load this program' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.dive_program (dive_id, player_id, program_id, location)
  VALUES (target, member, loaded, place)
  ON CONFLICT (dive_id, player_id, program_id)
    DO UPDATE SET location = excluded.location;
  INSERT INTO public.live_program
    (dive_id, player_id, program_id, location, name, type, version_label,
     class, class_min, class_max, variable_cpu, scope, validated)
  SELECT target, l.player_id, l.id, l.location, l.name, l.type,
    l.version_label, l.class, l.class_min, l.class_max, l.variable_cpu,
    l.scope, l.validated
  FROM private.dive_programs(target) l
  WHERE l.player_id = member AND l.id = loaded;
  -- "Embarque" is said as a swap that takes nothing out.
  PERFORM private.log_live(
    target,
    CASE place WHEN 'embarque' THEN 'echange' ELSE 'stocke' END,
    member, loaded
  );
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.load_live(uuid, text, uuid, text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.load_live(uuid, text, uuid, text) TO authenticated;
--> statement-breakpoint
-- Takes a program out of the dive, and out of the preparation. Same rule.
CREATE FUNCTION private.unload_live(
  target uuid, member text, unloaded uuid
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  place text;
BEGIN
  SELECT location INTO place FROM public.live_program
  WHERE dive_id = target AND player_id = member AND program_id = unloaded;
  IF NOT private.is_dive_live(target) OR NOT (
    private.is_dive_operator(target)
    OR (member = private.user_id() AND place = 'stocke')
  ) THEN
    RAISE EXCEPTION 'May not unload this program' USING ERRCODE = '42501';
  END IF;
  -- First: the journal takes its name there.
  PERFORM private.log_live(target, 'retrait', member, unloaded);
  DELETE FROM public.live_program
  WHERE dive_id = target AND player_id = member AND program_id = unloaded;
  DELETE FROM public.dive_program
  WHERE dive_id = target AND player_id = member AND program_id = unloaded;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.unload_live(uuid, text, uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.unload_live(uuid, text, uuid) TO authenticated;
--> statement-breakpoint
-- The clock was started too late, or too early. The journal keeps the hours
-- it wrote, and tells how many minutes the clock gained.
CREATE FUNCTION private.set_dive_start(target uuid, start timestamptz) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  before timestamptz;
BEGIN
  IF NOT private.is_dive_manager(target) OR NOT private.is_dive_live(target)
    OR start > clock_timestamp()
  THEN
    RAISE EXCEPTION 'May not start this dive then' USING ERRCODE = '42501';
  END IF;
  SELECT started_at INTO before FROM public.dive WHERE id = target;
  IF before = start THEN
    RETURN;
  END IF;
  UPDATE public.dive SET started_at = start WHERE id = target;
  PERFORM private.log_live(
    target, 'heure',
    amount => round(extract(epoch FROM before - start) / 60)::integer
  );
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.set_dive_start(uuid, timestamptz) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.set_dive_start(uuid, timestamptz) TO authenticated;
