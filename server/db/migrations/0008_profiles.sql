-- Profiles replace the specialties and the equipment bonus of a sheet. A sheet
-- is also written by the operator of a dive under way or to come, and by an
-- admin: each change is signed.
CREATE TABLE "diver_change" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "diver_change_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"player_id" text NOT NULL,
	"at" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
	"kind" text NOT NULL,
	"editor_name" text NOT NULL,
	"profile_name" text,
	"by_admin" boolean DEFAULT false NOT NULL,
	CONSTRAINT "valid_diver_change_kind" CHECK (kind = ANY (ARRAY['fiche'::text, 'profil_ajoute'::text, 'profil'::text, 'profil_retire'::text]))
);
--> statement-breakpoint
ALTER TABLE "diver_change" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "diver_profile" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"player_id" text NOT NULL,
	"name" text NOT NULL,
	"role" text,
	"equipment_uba" integer DEFAULT 0 NOT NULL,
	"favorite" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "valid_diver_profile_name" CHECK ((char_length(btrim(name)) >= 1) AND (char_length(name) <= 40)),
	CONSTRAINT "valid_diver_profile_role" CHECK (role = ANY (ARRAY['operateur'::text, 'eclaireur'::text, 'offensif'::text, 'defensif'::text, 'soutien'::text, 'mobilite'::text])),
	CONSTRAINT "valid_diver_profile_uba" CHECK (equipment_uba BETWEEN 0 AND 2000)
);
--> statement-breakpoint
ALTER TABLE "diver_profile" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "diver_profile_program" (
	"profile_id" uuid NOT NULL,
	"program_id" uuid NOT NULL,
	"location" text NOT NULL,
	CONSTRAINT "diver_profile_program_profile_id_program_id_pk" PRIMARY KEY("profile_id","program_id"),
	CONSTRAINT "valid_diver_profile_program_location" CHECK (location = ANY (ARRAY['embarque'::text, 'stocke'::text]))
);
--> statement-breakpoint
ALTER TABLE "diver_profile_program" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "diver" ALTER COLUMN "persona" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "dive_member" ADD COLUMN "profile_id" uuid;--> statement-breakpoint
ALTER TABLE "diver_change" ADD CONSTRAINT "diver_change_player_id_diver_player_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."diver"("player_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "diver_profile" ADD CONSTRAINT "diver_profile_player_id_diver_player_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."diver"("player_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "diver_profile_program" ADD CONSTRAINT "diver_profile_program_profile_id_diver_profile_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."diver_profile"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "diver_profile_program" ADD CONSTRAINT "diver_profile_program_program_id_program_id_fk" FOREIGN KEY ("program_id") REFERENCES "public"."program"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "diver_change_player_id_idx" ON "diver_change" USING btree ("player_id");--> statement-breakpoint
CREATE INDEX "diver_profile_player_id_idx" ON "diver_profile" USING btree ("player_id");--> statement-breakpoint
CREATE UNIQUE INDEX "diver_profile_favorite_key" ON "diver_profile" USING btree ("player_id") WHERE favorite;--> statement-breakpoint
CREATE INDEX "diver_profile_program_program_id_idx" ON "diver_profile_program" USING btree ("program_id");--> statement-breakpoint
ALTER TABLE "dive_member" ADD CONSTRAINT "dive_member_profile_id_diver_profile_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."diver_profile"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dive_member_profile_id_idx" ON "dive_member" USING btree ("profile_id");
--> statement-breakpoint
-- The bonus and the first post of each sheet become its first profile.
INSERT INTO "diver_profile" (player_id, name, role, equipment_uba, favorite)
SELECT player_id, 'Profil principal', (array_remove(specialties, 'chef'))[1],
  equipment_uba, true
FROM "diver"
WHERE equipment_uba > 0 OR cardinality(array_remove(specialties, 'chef')) > 0;
--> statement-breakpoint
GRANT SELECT ON "diver_profile" TO authenticated;
--> statement-breakpoint
GRANT SELECT ON "diver_profile_program" TO authenticated;
--> statement-breakpoint
GRANT SELECT ON "diver_change" TO authenticated;
--> statement-breakpoint
-- The caller is the operator of a dive this player came to, until it is
-- closed; or, for their persona, while it is under way.
CREATE FUNCTION private.is_operator_of(target text, live_only boolean) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
SELECT EXISTS (
    SELECT FROM public.dive_member operator
    JOIN public.dive_member diver ON diver.dive_id = operator.dive_id
    JOIN public.dive d ON d.id = operator.dive_id
    WHERE operator.player_id = private.user_id()
      AND 'operateur' = ANY (operator.roles)
      AND diver.player_id = target AND diver.player_id <> operator.player_id
      AND d.ended_at IS NULL
      AND (d.started_at IS NOT NULL OR NOT live_only)
  )
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.is_operator_of(text, boolean) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.is_operator_of(text, boolean) TO authenticated;
--> statement-breakpoint
-- Also who reads the profiles and the changes of a sheet.
CREATE FUNCTION private.can_edit_diver(target text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
SELECT target = private.user_id() OR private.is_admin()
    OR private.is_operator_of(target, false)
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.can_edit_diver(text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.can_edit_diver(text) TO authenticated;
--> statement-breakpoint
CREATE FUNCTION private.can_edit_persona(target text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
SELECT target = private.user_id() OR private.is_admin()
    OR private.is_operator_of(target, true)
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.can_edit_persona(text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.can_edit_persona(text) TO authenticated;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION private.personas() RETURNS TABLE (
  player_id text, persona text, avatar_url text
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT d.player_id, d.persona, d.avatar_url FROM public.diver d
  WHERE private.can_edit_persona(d.player_id)
$$;
--> statement-breakpoint
-- What the profiles of a diver take along, as private.dive_programs says it.
CREATE FUNCTION private.profile_programs(target text) RETURNS TABLE (
  profile_id uuid, id uuid, location text, name text, type text,
  version_label text, class smallint, class_min smallint, class_max smallint,
  variable_cpu boolean, scope text, validated boolean,
  usable boolean, readable boolean
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
SELECT loaded.profile_id, p.id, loaded.location, p.name, p.type,
    v.label, v.class, v.class_min, v.class_max,
    v.variable_cpu, v.scope, v.validated,
    private.can_use_program(p.id, target),
    private.can_read_program(p.id)
  FROM public.diver_profile_program loaded
  JOIN public.diver_profile profile ON profile.id = loaded.profile_id
  JOIN public.program p ON p.id = loaded.program_id
  JOIN LATERAL (
    SELECT * FROM public.program_version
    WHERE program_id = p.id ORDER BY number DESC LIMIT 1
  ) v ON true
  WHERE profile.player_id = target AND private.can_edit_diver(target)
  ORDER BY lower(p.name), p.id
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.profile_programs(text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.profile_programs(text) TO authenticated;
--> statement-breakpoint
-- Bonus a member brings to a dive: that of their profile, or their favorite.
CREATE FUNCTION private.equipment_of(target uuid, member text) RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
SELECT coalesce(chosen.equipment_uba, favorite.equipment_uba, 0)
  FROM public.dive_member m
  LEFT JOIN public.diver_profile chosen ON chosen.id = m.profile_id
  LEFT JOIN public.diver_profile favorite
    ON favorite.player_id = m.player_id AND favorite.favorite
  WHERE m.dive_id = target AND m.player_id = member
    AND private.can_read_dive(target)
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.equipment_of(uuid, text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.equipment_of(uuid, text) TO authenticated;
--> statement-breakpoint
-- Gives a member what a profile takes along, in place of what they had: the
-- chosen one, or the one for their post, or their favorite. Not granted, as
-- the next one: those who call them check who asks.
CREATE FUNCTION private.equip_member(
  target uuid, member text, chosen uuid DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF chosen IS NULL THEN
    SELECT p.id INTO chosen
    FROM public.dive_member m
    JOIN public.diver_profile p ON p.player_id = m.player_id
    WHERE m.dive_id = target AND m.player_id = member AND (
      p.favorite OR p.role = ANY (array_remove(m.roles, 'chef'))
    )
    ORDER BY p.role IS NOT NULL
      AND p.role = ANY (array_remove(m.roles, 'chef')) DESC,
      p.favorite DESC, p.created_at, p.id
    LIMIT 1;
  END IF;
  UPDATE public.dive_member SET profile_id = chosen
  WHERE dive_id = target AND player_id = member;
  DELETE FROM public.dive_program
  WHERE dive_id = target AND player_id = member;
  INSERT INTO public.dive_program (dive_id, player_id, program_id, location)
  SELECT target, member, l.program_id, l.location
  FROM public.diver_profile_program l
  WHERE l.profile_id = chosen
    AND private.can_use_program(l.program_id, member);
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.equip_member(uuid, text, uuid) FROM PUBLIC;
--> statement-breakpoint
-- Nobody changed the loadout by hand: it may follow the post and the profile.
CREATE FUNCTION private.is_as_profiled(target uuid, member text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
WITH taken AS (
    SELECT program_id, location FROM public.dive_program
    WHERE dive_id = target AND player_id = member
  ), planned AS (
    SELECT l.program_id, l.location
    FROM public.dive_member m
    JOIN public.diver_profile_program l ON l.profile_id = m.profile_id
    WHERE m.dive_id = target AND m.player_id = member
      AND private.can_use_program(l.program_id, member)
  )
  SELECT NOT EXISTS (SELECT * FROM taken EXCEPT SELECT * FROM planned)
    AND NOT EXISTS (SELECT * FROM planned EXCEPT SELECT * FROM taken)
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.is_as_profiled(uuid, text) FROM PUBLIC;
--> statement-breakpoint
-- However they come: alone, invited or with a team. A new post before the
-- launch brings its profile, unless the loadout was changed by hand.
CREATE FUNCTION private.equip_on_arrival() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM private.equip_member(NEW.dive_id, NEW.player_id)
    FROM public.dive WHERE id = NEW.dive_id AND ended_at IS NULL;
  ELSIF array_remove(OLD.roles, 'chef') <> array_remove(NEW.roles, 'chef')
    AND private.is_as_profiled(NEW.dive_id, NEW.player_id)
  THEN
    PERFORM private.equip_member(NEW.dive_id, NEW.player_id)
    FROM public.dive WHERE id = NEW.dive_id AND started_at IS NULL;
  END IF;
  RETURN NULL;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.equip_on_arrival() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER equip_on_arrival
AFTER INSERT OR UPDATE OF roles ON "dive_member"
FOR EACH ROW EXECUTE FUNCTION private.equip_on_arrival();
--> statement-breakpoint
-- The diver or the operator picks another profile before the launch. False: not
-- one of theirs.
CREATE FUNCTION private.apply_profile(
  target uuid, member text, chosen uuid
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF member <> private.user_id() AND NOT private.is_dive_operator(target) THEN
    RAISE EXCEPTION 'May not choose this loadout' USING ERRCODE = '42501';
  END IF;
  PERFORM FROM public.dive WHERE id = target AND started_at IS NULL FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS (
    SELECT FROM public.dive_member m
    JOIN public.diver_profile p ON p.player_id = m.player_id
    WHERE m.dive_id = target AND m.player_id = member AND p.id = chosen
  ) THEN
    RETURN false;
  END IF;
  PERFORM private.equip_member(target, member, chosen);
  RETURN true;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.apply_profile(uuid, text, uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.apply_profile(uuid, text, uuid) TO authenticated;
--> statement-breakpoint
-- A sheet corrected during a dive counts at once. Not granted, as the next one.
CREATE FUNCTION private.refresh_live(target text) RETURNS void
LANGUAGE sql SECURITY DEFINER
SET search_path TO ''
AS $$
WITH changed AS (
    UPDATE public.live_member l
    SET name = coalesce(d.persona, p.name), avatar_url = d.avatar_url,
      natural_uba = d.natural_uba,
      equipment_uba = private.equipment_of(l.dive_id, l.player_id)
    FROM public.diver d
    JOIN public.player p ON p.dreadcast_id = d.player_id
    WHERE d.player_id = target AND l.player_id = target
      AND private.is_dive_live(l.dive_id)
      AND private.can_read_dive(l.dive_id)
      AND (l.name, l.avatar_url, l.natural_uba, l.equipment_uba)
        IS DISTINCT FROM (
          coalesce(d.persona, p.name), d.avatar_url, d.natural_uba,
          private.equipment_of(l.dive_id, l.player_id)
        )
    RETURNING l.dive_id
  )
  UPDATE public.dive SET revision = revision + 1
  WHERE id IN (SELECT dive_id FROM changed)
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.refresh_live(text) FROM PUBLIC;
--> statement-breakpoint
CREATE FUNCTION private.sign_change(
  target text, change text, profile text DEFAULT NULL
) RETURNS void
LANGUAGE sql SECURITY DEFINER
SET search_path TO ''
AS $$
INSERT INTO public.diver_change
    (player_id, kind, editor_name, profile_name, by_admin)
  SELECT target, change, name, profile,
    target <> private.user_id() AND NOT private.is_operator_of(target, false)
  FROM public.player WHERE dreadcast_id = private.user_id()
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.sign_change(text, text, text) FROM PUBLIC;
--> statement-breakpoint
-- Creates or replaces a sheet. Without the persona, that part stays as it is.
CREATE FUNCTION private.save_diver(
  target text, uba integer, with_persona boolean,
  new_persona text DEFAULT NULL, new_avatar text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF NOT private.can_edit_diver(target)
    OR (with_persona AND NOT private.can_edit_persona(target))
  THEN
    RAISE EXCEPTION 'May not change this sheet' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.diver (player_id, natural_uba, persona, avatar_url)
  VALUES (target, uba, new_persona, new_avatar)
  ON CONFLICT (player_id) DO UPDATE SET
    natural_uba = excluded.natural_uba,
    persona = CASE WHEN with_persona
      THEN excluded.persona ELSE diver.persona END,
    avatar_url = CASE WHEN with_persona
      THEN excluded.avatar_url ELSE diver.avatar_url END;
  PERFORM private.sign_change(target, 'fiche');
  PERFORM private.refresh_live(target);
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.save_diver(text, integer, boolean, text, text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.save_diver(text, integer, boolean, text, text) TO authenticated;
--> statement-breakpoint
-- Dives to come whose loadout follows a profile of this player. Not granted, as
-- the next one.
CREATE FUNCTION private.profiled_dives(target text) RETURNS uuid[]
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
SELECT coalesce(array_agg(m.dive_id), '{}')
  FROM public.dive_member m
  JOIN public.dive d ON d.id = m.dive_id
  WHERE m.player_id = target AND d.started_at IS NULL
    AND private.is_as_profiled(m.dive_id, m.player_id)
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.profiled_dives(text) FROM PUBLIC;
--> statement-breakpoint
CREATE FUNCTION private.equip_again(target text, dives uuid[]) RETURNS void
LANGUAGE sql SECURITY DEFINER
SET search_path TO ''
AS $$
SELECT private.equip_member(m.dive_id, m.player_id, m.profile_id)
  FROM public.dive_member m
  WHERE m.player_id = target AND m.dive_id = ANY (dives)
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.equip_again(text, uuid[]) FROM PUBLIC;
--> statement-breakpoint
-- Creates a profile (no id) or replaces one, with its programs. A program that
-- is not in it yet must be known to the caller and open to the diver. The
-- dives to come that follow this profile follow it still. Null: no such
-- profile, or no sheet to put it in.
CREATE FUNCTION private.save_profile(
  target text, saved uuid, label text, post text, bonus integer,
  preferred boolean, programs jsonb
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  dives uuid[];
  is_new boolean := saved IS NULL;
BEGIN
  IF NOT private.can_edit_diver(target) THEN
    RAISE EXCEPTION 'May not change this sheet' USING ERRCODE = '42501';
  END IF;
  PERFORM FROM public.diver WHERE player_id = target FOR UPDATE;
  IF NOT FOUND OR (NOT is_new AND NOT EXISTS (
    SELECT FROM public.diver_profile WHERE id = saved AND player_id = target
  )) THEN
    RETURN NULL;
  END IF;
  IF EXISTS (
    SELECT FROM jsonb_array_elements(programs) e
    WHERE NOT EXISTS (
      SELECT FROM public.diver_profile_program l
      WHERE l.profile_id = saved AND l.program_id = (e.value ->> 'id')::uuid
    ) AND NOT (
      private.can_use_program((e.value ->> 'id')::uuid, target)
      AND private.can_read_program((e.value ->> 'id')::uuid)
    )
  ) THEN
    RAISE EXCEPTION 'May not take this program' USING ERRCODE = '42501';
  END IF;
  dives := private.profiled_dives(target);
  -- There is always one favorite, and only one.
  preferred := preferred OR NOT EXISTS (
    SELECT FROM public.diver_profile
    WHERE player_id = target AND favorite AND id IS DISTINCT FROM saved
  );
  IF preferred THEN
    UPDATE public.diver_profile SET favorite = false
    WHERE player_id = target AND favorite;
  END IF;
  IF is_new THEN
    INSERT INTO public.diver_profile
      (player_id, name, role, equipment_uba, favorite)
    VALUES (target, label, post, bonus, preferred) RETURNING id INTO saved;
  ELSE
    UPDATE public.diver_profile SET name = label, role = post,
      equipment_uba = bonus, favorite = preferred
    WHERE id = saved;
    DELETE FROM public.diver_profile_program WHERE profile_id = saved;
  END IF;
  INSERT INTO public.diver_profile_program (profile_id, program_id, location)
  SELECT saved, (e.value ->> 'id')::uuid, e.value ->> 'location'
  FROM jsonb_array_elements(programs) e;
  PERFORM private.sign_change(
    target, CASE WHEN is_new THEN 'profil_ajoute' ELSE 'profil' END, label
  );
  PERFORM private.equip_again(target, dives);
  PERFORM private.refresh_live(target);
  RETURN saved;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.save_profile(text, uuid, text, text, integer, boolean, jsonb) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.save_profile(text, uuid, text, text, integer, boolean, jsonb) TO authenticated;
--> statement-breakpoint
-- The oldest one left takes over as the favorite.
CREATE FUNCTION private.remove_profile(target text, removed uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  dives uuid[];
  gone public.diver_profile;
BEGIN
  IF NOT private.can_edit_diver(target) THEN
    RAISE EXCEPTION 'May not change this sheet' USING ERRCODE = '42501';
  END IF;
  PERFORM FROM public.diver WHERE player_id = target FOR UPDATE;
  dives := private.profiled_dives(target);
  DELETE FROM public.diver_profile WHERE id = removed AND player_id = target
  RETURNING * INTO gone;
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  IF gone.favorite THEN
    UPDATE public.diver_profile SET favorite = true WHERE id = (
      SELECT id FROM public.diver_profile WHERE player_id = target
      ORDER BY created_at, id LIMIT 1
    );
  END IF;
  PERFORM private.sign_change(target, 'profil_retire', gone.name);
  PERFORM private.equip_again(target, dives);
  PERFORM private.refresh_live(target);
  RETURN true;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION private.remove_profile(text, uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION private.remove_profile(text, uuid) TO authenticated;
--> statement-breakpoint
-- As before, with the bonus of the profile, and what the newcomer takes along.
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
    d.avatar_url, d.natural_uba, private.equipment_of(target, m.player_id)
  FROM public.dive_member m
  JOIN public.player p ON p.dreadcast_id = m.player_id
  LEFT JOIN public.diver d ON d.player_id = m.player_id
  WHERE m.dive_id = target AND m.player_id = newcomer
  ON CONFLICT DO NOTHING;
  IF FOUND THEN
    INSERT INTO public.live_program
      (dive_id, player_id, program_id, location, name, type, version_label,
       class, class_min, class_max, variable_cpu, scope, validated)
    SELECT target, l.player_id, l.id, l.location, l.name, l.type,
      l.version_label, l.class, l.class_min, l.class_max, l.variable_cpu,
      l.scope, l.validated
    FROM private.dive_programs(target) l
    WHERE l.player_id = newcomer;
    PERFORM private.log_live(target, 'arrivee', newcomer);
  END IF;
END
$$;
--> statement-breakpoint
-- As before, with the bonus of the profile.
CREATE OR REPLACE FUNCTION private.start_dive(target uuid) RETURNS void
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
    d.avatar_url, d.natural_uba, private.equipment_of(target, m.player_id)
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
CREATE POLICY "Those who may edit a sheet read its changes" ON "diver_change" AS PERMISSIVE FOR SELECT TO "authenticated" USING (private.can_edit_diver(player_id) AND (NOT by_admin OR private.is_admin()));
--> statement-breakpoint
CREATE POLICY "Players read the favorites, and what they may edit" ON "diver_profile" AS PERMISSIVE FOR SELECT TO "authenticated" USING (favorite OR private.can_edit_diver(player_id));
--> statement-breakpoint
CREATE POLICY "Those who may edit a sheet read its loadouts" ON "diver_profile_program" AS PERMISSIVE FOR SELECT TO "authenticated" USING (EXISTS (SELECT FROM public.diver_profile p WHERE p.id = profile_id AND private.can_edit_diver(p.player_id)));
