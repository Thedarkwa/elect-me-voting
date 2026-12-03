// @vitest-environment node
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { afterEach, describe, expect, it } from "vitest";

const EXISTING_ADMIN = "00000000-0000-4000-8000-000000000001";
const WAITING_OFFICER = "00000000-0000-4000-8000-000000000002";
const THIRD_ADMIN = "00000000-0000-4000-8000-000000000003";
const FOURTH_OFFICER = "00000000-0000-4000-8000-000000000004";

const openDatabases: PGlite[] = [];
afterEach(async () => {
  await Promise.all(openDatabases.splice(0).map((db) => db.close()));
});

async function setupDatabase() {
  const db = new PGlite();
  openDatabases.push(db);
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE SCHEMA auth;
    CREATE TYPE public.app_role AS ENUM ('admin', 'user');
    CREATE TABLE auth.users (
      id uuid PRIMARY KEY,
      email text,
      raw_user_meta_data jsonb
    );
    CREATE TABLE public.admin_profiles (
      auth_user_id uuid PRIMARY KEY,
      full_name text,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE public.user_roles (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL,
      role public.app_role NOT NULL,
      UNIQUE (user_id, role)
    );
    CREATE FUNCTION public.approve_election_admin(_user_id uuid)
    RETURNS void LANGUAGE plpgsql AS 'BEGIN END';

    INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES
      ('${EXISTING_ADMIN}', 'owner@example.com', '{"full_name":"Existing admin"}'),
      ('${WAITING_OFFICER}', 'waiting@example.com', '{"full_name":"Waiting officer"}');
    INSERT INTO public.admin_profiles(auth_user_id, full_name, created_at) VALUES
      ('${EXISTING_ADMIN}', 'Existing admin', '2026-01-01T00:00:00Z'),
      ('${WAITING_OFFICER}', 'Waiting officer', '2026-01-02T00:00:00Z');
    INSERT INTO public.user_roles(user_id, role) VALUES ('${EXISTING_ADMIN}', 'admin');
  `);
  const migration = await readFile(new URL("../../drizzle/migrations/0003_automatic_three_admin_signups.sql", import.meta.url), "utf8");
  await db.exec(migration);
  await db.exec(`
    CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
  `);
  return db;
}

async function signUp(db: PGlite, id: string, email: string) {
  await db.query(
    "INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES ($1, $2, $3)",
    [id, email, JSON.stringify({ full_name: "New officer" })],
  );
}

describe("automatic election admin sign-ups", () => {
  it("keeps the existing admin and automatically approves the waiting officer within the three-place total", async () => {
    const db = await setupDatabase();

    const result = await db.query<{ user_id: string }>(
      "SELECT user_id FROM public.user_roles WHERE role = 'admin' ORDER BY user_id",
    );

    expect(result.rows.map((row) => row.user_id).sort()).toEqual([EXISTING_ADMIN, WAITING_OFFICER].sort());
  });

  it("grants admin access immediately on signup without a separate approval call", async () => {
    const db = await setupDatabase();
    const before = await db.query<{ election_admin_signup_open: boolean }>("SELECT public.election_admin_signup_open()");
    expect(before.rows[0]?.election_admin_signup_open).toBe(true);

    await signUp(db, THIRD_ADMIN, "third@example.com");

    const role = await db.query<{ role: string }>(
      "SELECT role FROM public.user_roles WHERE user_id = $1 AND role = 'admin'",
      [THIRD_ADMIN],
    );
    expect(role.rows).toEqual([{ role: "admin" }]);
    const after = await db.query<{ election_admin_signup_open: boolean }>("SELECT public.election_admin_signup_open()");
    expect(after.rows[0]?.election_admin_signup_open).toBe(false);
  });

  it("rejects a fourth admin signup and rolls back its officer profile", async () => {
    const db = await setupDatabase();
    await signUp(db, THIRD_ADMIN, "third@example.com");

    await expect(signUp(db, FOURTH_OFFICER, "fourth@example.com")).rejects.toThrow(
      "All three election admin places are filled",
    );

    const admins = await db.query<{ count: number }>(
      "SELECT count(*)::int AS count FROM public.user_roles WHERE role = 'admin'",
    );
    expect(admins.rows[0]?.count).toBe(3);
    const profile = await db.query<{ count: number }>(
      "SELECT count(*)::int AS count FROM public.admin_profiles WHERE auth_user_id = $1",
      [FOURTH_OFFICER],
    );
    expect(profile.rows[0]?.count).toBe(0);
  });
});
