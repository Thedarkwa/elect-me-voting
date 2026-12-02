import { describe, expect, it } from "vitest";
import { tallyResults, turnoutPercent } from "@/lib/results";
import type { BallotPosition } from "@/lib/election";

const cand = (id: string) => ({ id, full_name: id, position_id: "p", status: "eligible", candidate_number: null, manifesto: null, photograph_url: null });
const pos = (ids: string[]) => ({ id: "p", position_name: "Head", candidates: ids.map(cand) }) as unknown as BallotPosition;

describe("results tally", () => {
  it("ranks by votes and marks the top candidate winner with percentages", () => {
    const t = tallyResults([pos(["a", "b"])], [{ position_id: "p", candidate_id: "a", votes: 1 }, { position_id: "p", candidate_id: "b", votes: 3 }])[0]!;
    expect(t.total).toBe(4);
    expect(t.candidates.map((c) => [c.candidate.id, c.percent, c.winner])).toEqual([["b", 75, true], ["a", 25, false]]);
  });
  it("marks every tied leader as winner", () => {
    const t = tallyResults([pos(["a", "b"])], [{ position_id: "p", candidate_id: "a", votes: 2 }, { position_id: "p", candidate_id: "b", votes: 2 }])[0]!;
    expect(t.candidates.every((c) => c.winner)).toBe(true);
  });
  it("names no winner when nobody voted", () => {
    const t = tallyResults([pos(["a"])], [])[0]!;
    expect(t.candidates[0]!.winner).toBe(false);
  });
  it("computes turnout", () => expect(turnoutPercent({ registered: 8, ballots: 2 })).toBe(25));
});
