ALTER TABLE "dive_invitation" ADD COLUMN "source_id" uuid;--> statement-breakpoint
ALTER TABLE "dive_invitation" ADD CONSTRAINT "dive_invitation_source_id_dive_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."dive"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dive_invitation_source_id_idx" ON "dive_invitation" USING btree ("source_id");
--> statement-breakpoint
-- Gives a member what they took along to another dive, corrections made during
-- it included, but not its swaps. What they may no longer use stays behind.
-- Not granted: those who call it check who asks. Nothing changes for whoever
-- was not in that dive.
CREATE FUNCTION private.copy_loadout(
  target uuid, source uuid, member text
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  UPDATE public.dive_member m SET profile_id = former.profile_id
  FROM public.dive_member former
  WHERE m.dive_id = target AND m.player_id = member
    AND former.dive_id = source AND former.player_id = member;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  DELETE FROM public.dive_program
  WHERE dive_id = target AND player_id = member;
  INSERT INTO public.dive_program (dive_id, player_id, program_id, location)
  SELECT target, member, l.program_id, l.location
  FROM public.dive_program l
  WHERE l.dive_id = source AND l.player_id = member
    AND private.can_use_program(l.program_id, member);
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.copy_loadout(uuid, uuid, text) FROM PUBLIC;
--> statement-breakpoint
-- Brings the team of a dive to another one, in the same places. As for any
-- dive, those who do not trust the caller are asked first: their loadout waits
-- for their answer. False: no such dive, or not one the caller runs.
CREATE FUNCTION private.join_former_team(target uuid, source uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  former record;
BEGIN
  IF NOT private.is_dive_manager(target) THEN
    RAISE EXCEPTION 'Not a manager of this dive' USING ERRCODE = '42501';
  END IF;
  IF NOT private.is_dive_manager(source) THEN
    RETURN false;
  END IF;
  PERFORM FROM public.dive WHERE id = target AND started_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  FOR former IN
    SELECT player_id, roles FROM public.dive_member
    WHERE dive_id = source ORDER BY arrival
  LOOP
    IF private.bring_to_dive(target, former.player_id, former.roles) THEN
      PERFORM private.copy_loadout(target, source, former.player_id);
    ELSE
      UPDATE public.dive_invitation SET source_id = source
      WHERE dive_id = target AND player_id = former.player_id;
    END IF;
  END LOOP;
  RETURN true;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.join_former_team(uuid, uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.join_former_team(uuid, uuid) TO authenticated;
--> statement-breakpoint
-- As before, and whoever comes back finds what they took along.
CREATE OR REPLACE FUNCTION private.answer_dive(target uuid, accepts boolean) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  guest text := private.user_id();
  places text[];
  watches boolean;
  former uuid;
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
  RETURNING roles, observer, source_id INTO places, watches, former;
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
  IF FOUND AND former IS NOT NULL THEN
    PERFORM private.copy_loadout(target, former, guest);
  END IF;
  PERFORM private.join_live(target, guest);
  RETURN true;
END
$$;
