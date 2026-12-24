-- Players, sign-in sessions, and what row level security needs: the anon and
-- authenticated roles, and the caller of the transaction (private.user_id(),
-- private.is_admin(), set by server/db/client.ts).

-- The roles are cluster-wide: creating them needs CREATEROLE (Neon), on
-- forge-pg the database admin created them beforehand.
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN
    CREATE ROLE anon NOLOGIN NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN NOINHERIT;
  END IF;
END
$$;
--> statement-breakpoint
-- The server connects as the owner of the schema and switches to one of these
-- roles in each transaction (SET LOCAL ROLE), which needs the SET option. A
-- role that creates another one without being superuser only gets ADMIN.
DO $$
BEGIN
  IF NOT pg_has_role(current_user, 'anon', 'SET') THEN
    GRANT anon TO CURRENT_USER WITH SET TRUE;
  END IF;
  IF NOT pg_has_role(current_user, 'authenticated', 'SET') THEN
    GRANT authenticated TO CURRENT_USER WITH SET TRUE;
  END IF;
END
$$;
--> statement-breakpoint
CREATE SCHEMA "private";
--> statement-breakpoint
GRANT USAGE ON SCHEMA public, private TO anon, authenticated;
--> statement-breakpoint
-- Dreadcast id of the signed-in caller (null for visitors).
CREATE FUNCTION private.user_id() RETURNS text
LANGUAGE sql STABLE
SET search_path TO ''
AS $$
  SELECT nullif(current_setting('app.user_id', true), '')
$$;
--> statement-breakpoint
CREATE FUNCTION private.is_admin() RETURNS boolean
LANGUAGE sql STABLE
SET search_path TO ''
AS $$
  SELECT coalesce(current_setting('app.role', true) = 'admin', false)
$$;
--> statement-breakpoint
CREATE TABLE "player" (
	"dreadcast_id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"role" text DEFAULT 'user' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone,
	CONSTRAINT "valid_player_dreadcast_id" CHECK (dreadcast_id ~ '^[0-9]{5}$'::text),
	CONSTRAINT "valid_player_name" CHECK ((char_length(btrim(name)) >= 1) AND (char_length(name) <= 80)),
	CONSTRAINT "valid_player_role" CHECK (role = ANY (ARRAY['admin'::text, 'user'::text]))
);
--> statement-breakpoint
ALTER TABLE "player" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "private"."session" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"subject" text NOT NULL,
	"id_token" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "private"."session" ADD CONSTRAINT "session_user_id_player_dreadcast_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."player"("dreadcast_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "session_subject_idx" ON "private"."session" USING btree ("subject");--> statement-breakpoint
CREATE INDEX "session_expires_at_idx" ON "private"."session" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "session_user_id_idx" ON "private"."session" USING btree ("user_id");--> statement-breakpoint
CREATE POLICY "Signed-in players read players" ON "player" AS PERMISSIVE FOR SELECT TO "authenticated" USING (true);
--> statement-breakpoint
-- No default privileges: every table grants what its callers need, nothing
-- else. Players are written by the sign-in only (the server's own role).
GRANT SELECT ON "player" TO authenticated;
--> statement-breakpoint
REVOKE ALL ON "private"."session" FROM PUBLIC, anon, authenticated;
