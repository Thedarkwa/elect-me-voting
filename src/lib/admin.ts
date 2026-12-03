import { supabase } from "@/integrations/supabase/client";
import type { Candidate, Position } from "@/lib/election";

export async function fetchIsAdmin() {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return false;
  const { data } = await supabase.rpc("has_role", { _user_id: u.user.id, _role: "admin" });
  return data === true;
}

export async function fetchAdminSignupOpen() {
  const { data, error } = await supabase.rpc("election_admin_signup_open");
  if (error) throw error;
  return data === true;
}

export async function fetchAdminElections() {
  const { data, error } = await supabase.from("elections").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}

export async function fetchAdminElection(id: string) {
  const [e, p] = await Promise.all([
    supabase.from("elections").select("*").eq("id", id).maybeSingle(),
    supabase.from("positions").select("*, candidates(*)").eq("election_id", id).order("display_order"),
  ]);
  if (e.error) throw e.error;
  if (p.error) throw p.error;
  const positions = (p.data ?? []).map((pos) => ({
    ...pos,
    candidates: [...(pos.candidates as Candidate[])].sort((a, b) => (a.candidate_number ?? 99) - (b.candidate_number ?? 99)),
  })) as (Position & { candidates: Candidate[] })[];
  return { election: e.data, positions };
}

export async function logAction(action: string, details: Record<string, unknown>) {
  const { data } = await supabase.auth.getUser();
  if (data.user) await supabase.from("audit_logs").insert({ actor_id: data.user.id, action, details: details as never });
}

/** Turn Postgres errors into officer-friendly messages. */
export function friendly(error: { message?: string } | null | undefined) {
  const m = error?.message ?? "Something went wrong.";
  if (m.includes("locked once voting")) return "Positions and candidates are locked once voting has started.";
  if (m.includes("All three election admin places")) return "All three election admin places are filled. New admin sign-ups are closed.";
  return m;
}

export function toCsv(rows: { code: string; label: string }[]) {
  return ["label,code", ...rows.map((r) => `"${r.label}",${r.code}`)].join("\n");
}
