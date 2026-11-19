import { describe, expect, it, vi } from "vitest";
import { ballotChoices, submitVoterBallot, voterSession, type BallotPosition } from "@/lib/election";
import { supabase } from "@/integrations/supabase/client";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: vi.fn() } }));

const positions: BallotPosition[] = [
  ["president", "President", ["Ama Mensah", "Kwame Boateng"]],
  ["secretary", "General Secretary", ["Akosua Darko"]],
].map(([id, position_name, names], display_order) => ({
  id: String(id), election_id: "school", description: null, position_name: String(position_name), display_order,
  candidates: (names as string[]).map((full_name) => ({
    id: full_name, full_name, position_id: String(id), candidate_number: null, photograph_url: null, manifesto: null, status: "eligible",
  })),
}));

const draft = { code: "test-code", electionId: "school", selections: { president: "Ama Mensah", secretary: "Akosua Darko" } };

describe("Learner ballot rules", () => {
  it("requires one candidate for every position", () => {
    expect(ballotChoices(positions, { president: "Ama Mensah" })).toMatchObject({ completed: 1, complete: false });
    expect(ballotChoices(positions, draft.selections)).toMatchObject({ completed: 2, complete: true });
  });

  it("does not count a candidate from another position", () => {
    expect(ballotChoices(positions, { president: "Akosua Darko", secretary: "Akosua Darko" }).completed).toBe(1);
  });

  it("uses the latest choice when a learner changes candidates", () => {
    const changed = ballotChoices(positions, { ...draft.selections, president: "Kwame Boateng" });
    expect(changed.rows.map(({ candidate }) => candidate?.full_name)).toEqual(["Kwame Boateng", "Akosua Darko"]);
  });

  it("keeps the review draft and does not confirm a rejected ballot", async () => {
    voterSession.set(draft);
    vi.mocked(supabase.rpc).mockResolvedValueOnce({ data: { ok: false, error: "Voting is not open right now." }, error: null, count: null, status: 200, statusText: "OK", success: true });
    expect(await submitVoterBallot(draft)).toBe("Voting is not open right now.");
    expect(voterSession.isConfirmed()).toBe(false);
    expect(voterSession.get()).toEqual(draft);
  });

  it("submits both selections together and removes the code and choices after acceptance", async () => {
    voterSession.set(draft);
    vi.mocked(supabase.rpc).mockResolvedValueOnce({ data: { ok: true }, error: null, count: null, status: 200, statusText: "OK", success: true });
    expect(await submitVoterBallot(draft)).toBeNull();
    expect(supabase.rpc).toHaveBeenLastCalledWith("submit_ballot", { _code: draft.code, _selections: draft.selections });
    expect(voterSession.isConfirmed()).toBe(true);
    expect(voterSession.get()).toBeNull();
    expect(sessionStorage.getItem("electme.voter")).toBe('{"submitted":true}');
  });
});