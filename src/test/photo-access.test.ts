// Live storage regression tests; credentials are read only from the environment.
import { afterAll, describe, expect, it } from "vitest";
import postgres from "postgres";

const connection = process.env["SUPABASE_DB_URL"];
const endpoint = process.env["VITE_SUPABASE_URL"];
const key = process.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
const sql = connection ? postgres(connection, { max: 1, prepare: false }) : null;
afterAll(async () => { if (sql) await sql.end(); });

async function requestPhoto(path: string) {
  if (!endpoint || !key) throw new Error("Storage configuration required");
  return fetch(`${endpoint}/storage/v1/object/sign/candidate-photos/${path}`, {
    method: "POST", headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify({ expiresIn: 60 }),
  });
}

describe.skipIf(!sql || !endpoint || !key)("Candidate photo download permissions", () => {
  it("rejects visitor downloads of unassigned uploads", async () => {
    if (!sql) throw new Error("Database connection required");
    const rows = await sql`select o.name from storage.objects o where o.bucket_id = 'candidate-photos'
      and not exists (select 1 from public.candidates c where c.photograph_url = o.name)`;
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      const response = await requestPhoto(String(row["name"]));
      const body = await response.json() as { signedURL?: string };
      expect(response.ok).toBe(false);
      expect(body.signedURL).toBeUndefined();
    }
  });

  it("retains visitor downloads of eligible photos in visible elections", async () => {
    if (!sql) throw new Error("Database connection required");
    const rows = await sql`select o.name from storage.objects o
      join public.candidates c on c.photograph_url = o.name
      join public.positions p on p.id = c.position_id
      join public.elections e on e.id = p.election_id
      where o.bucket_id = 'candidate-photos' and c.status = 'eligible' and e.status <> 'draft'`;
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      const response = await requestPhoto(String(row["name"]));
      expect(response.ok).toBe(true);
      const body = await response.json() as { signedURL?: string };
      expect(body.signedURL).toEqual(expect.any(String));
    }
  });
});
