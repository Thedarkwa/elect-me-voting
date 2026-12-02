import { supabase } from "@/integrations/supabase/client";
import { fetchBallot, fetchCurrentElection, type BallotPosition, type Candidate } from "@/lib/election";

export type VoteRow = { position_id: string; candidate_id: string; votes: number };
export type Turnout = { registered: number; ballots: number };

export type TallyCandidate = { candidate: Candidate; votes: number; percent: number; winner: boolean };
export type TallyPosition = { position: BallotPosition; total: number; candidates: TallyCandidate[] };

/** Rank candidates per position; every candidate sharing the top (non-zero) count is a winner. */
export function tallyResults(positions: BallotPosition[], rows: VoteRow[]): TallyPosition[] {
  const counts = new Map(rows.map((r) => [r.candidate_id, Number(r.votes)]));
  return positions.map((position) => {
    const list = position.candidates.map((candidate) => ({ candidate, votes: counts.get(candidate.id) ?? 0 }));
    const total = list.reduce((s, c) => s + c.votes, 0);
    const top = Math.max(0, ...list.map((c) => c.votes));
    return {
      position,
      total,
      candidates: list
        .sort((a, b) => b.votes - a.votes)
        .map((c) => ({
          ...c,
          percent: total ? Math.round((c.votes / total) * 1000) / 10 : 0,
          winner: top > 0 && c.votes === top,
        })),
    };
  });
}

export function turnoutPercent(t: Turnout) {
  return t.registered ? Math.round((t.ballots / t.registered) * 1000) / 10 : 0;
}

export async function fetchPublicResults() {
  const election = await fetchCurrentElection();
  if (!election) return { election: null } as const;
  if (election.status !== "closed" || !election.results_published) return { election, published: false } as const;
  const [positions, results, turnout] = await Promise.all([
    fetchBallot(election.id),
    supabase.rpc("election_results", { _election_id: election.id }),
    supabase.rpc("election_turnout", { _election_id: election.id }),
  ]);
  if (results.error) throw results.error;
  if (turnout.error) throw turnout.error;
  const t = turnout.data as unknown as Turnout;
  return {
    election,
    published: true,
    tally: tallyResults(positions, (results.data ?? []) as VoteRow[]),
    turnout: { registered: Number(t?.registered ?? 0), ballots: Number(t?.ballots ?? 0) },
  } as const;
}
