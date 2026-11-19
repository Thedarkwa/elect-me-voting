import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type Election = Database["public"]["Tables"]["elections"]["Row"];
export type Position = Database["public"]["Tables"]["positions"]["Row"];
export type Candidate = Database["public"]["Tables"]["candidates"]["Row"];
export type ElectionStatus = Database["public"]["Enums"]["election_status"];

export const PHOTO_BUCKET = "candidate-photos";

/** What voters see: upcoming (draft / not yet started), ongoing, paused, or closed. */
export function publicStatus(e: Pick<Election, "status" | "start_time" | "end_time">, now = new Date()) {
  if (e.status === "closed") return "closed" as const;
  if (e.end_time && now > new Date(e.end_time)) return "closed" as const;
  if (e.status === "paused") return "paused" as const;
  if (e.status === "open" && (!e.start_time || now >= new Date(e.start_time))) return "ongoing" as const;
  return "upcoming" as const;
}

export const statusLabel = { upcoming: "Upcoming", ongoing: "Voting open", paused: "Paused", closed: "Closed" };

export async function fetchCurrentElection() {
  const { data, error } = await supabase
    .from("elections")
    .select("*")
    .neq("status", "draft")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function fetchBallot(electionId: string) {
  const { data: positions, error } = await supabase
    .from("positions")
    .select("*, candidates(*)")
    .eq("election_id", electionId)
    .order("display_order");
  if (error) throw error;
  return (positions ?? []).map((p) => ({
    ...p,
    candidates: (p.candidates as Candidate[])
      .filter((c) => c.status === "eligible")
      .sort((a, b) => (a.candidate_number ?? 99) - (b.candidate_number ?? 99)),
  }));
}
export type BallotPosition = Awaited<ReturnType<typeof fetchBallot>>[number];

export async function fetchElectionBallot(electionId: string) {
  const [election, positions] = await Promise.all([
    supabase.from("elections").select("*").eq("id", electionId).maybeSingle(),
    fetchBallot(electionId),
  ]);
  if (election.error) throw election.error;
  return { election: election.data, positions: positions.filter((p) => p.candidates.length > 0) };
}

export function ballotChoices(positions: BallotPosition[], selections: Record<string, string>) {
  const rows = positions.map((position) => ({
    position,
    candidate: position.candidates.find((candidate) => candidate.id === selections[position.id]),
  }));
  const completed = rows.filter(({ candidate }) => candidate).length;
  return { rows, completed, complete: rows.length > 0 && completed === rows.length };
}

/** Photos live in a private bucket; resolve stored paths to signed URLs. */
export function usePhotoUrls(paths: (string | null | undefined)[]) {
  const key = paths.filter(Boolean).join("|");
  const [urls, setUrls] = useState<Record<string, string>>({});
  useEffect(() => {
    const list = key ? key.split("|") : [];
    if (!list.length) return;
    supabase.storage
      .from(PHOTO_BUCKET)
      .createSignedUrls(list, 60 * 60 * 6)
      .then(({ data }) => {
        const m: Record<string, string> = {};
        data?.forEach((d) => d.path && d.signedUrl && (m[d.path] = d.signedUrl));
        setUrls(m);
      });
  }, [key]);
  return urls;
}

export function initials(name: string) {
  return name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
}

// Voter session (code kept only in this tab until the ballot is submitted)
const KEY = "electme.voter";
export type VoterSession = { code: string; electionId: string; selections: Record<string, string> };
export const voterSession = {
  get(): VoterSession | null {
    if (typeof window === "undefined") return null;
    try {
      const value = JSON.parse(sessionStorage.getItem(KEY) || "null");
      return typeof value?.code === "string" && typeof value.electionId === "string" &&
        value.selections && typeof value.selections === "object" ? value : null;
    } catch { return null; }
  },
  set(v: VoterSession) { sessionStorage.setItem(KEY, JSON.stringify(v)); },
  confirm() { sessionStorage.setItem(KEY, JSON.stringify({ submitted: true })); },
  isConfirmed() {
    try { return JSON.parse(sessionStorage.getItem(KEY) || "null")?.submitted === true; }
    catch { return false; }
  },
};

export async function submitVoterBallot(session: VoterSession) {
  let response;
  try {
    response = await supabase.rpc("submit_ballot", {
      _code: session.code,
      _selections: session.selections,
    });
  } catch {
    return "We couldn’t confirm your submission. Please try again with the same code.";
  }
  const result = response.data as { ok?: boolean; error?: string } | null;
  if (response.error || !result) return "We couldn’t confirm your submission. Please try again with the same code.";
  if (!result.ok) return result.error ?? "Your ballot was not accepted. Please try again.";
  voterSession.confirm();
  return null;
}
