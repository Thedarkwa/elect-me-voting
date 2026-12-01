import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { BallotFrame, BallotLoading, MissingBallot, OpenBallot, useVoterTab } from "@/components/BallotFrame";
import { CandidatePhoto } from "@/components/Brand";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ballotChoices, usePhotoUrls, voterSession, type BallotPosition, type VoterSession } from "@/lib/election";

export const Route = createFileRoute("/ballot")({
  head: () => ({
    meta: [
      { title: "Choose candidates — Elect Me" },
      { name: "description", content: "Choose your candidates for each position on your Elect Me ballot." },
      { property: "og:title", content: "Choose candidates — Elect Me" },
      { property: "og:description", content: "Choose your candidates for each position on your Elect Me ballot." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BallotPage,
});

function BallotPage() {
  const tab = useVoterTab();
  return (
    <BallotFrame step={1}>
      {!tab ? <BallotLoading /> : tab.session ? (
        <OpenBallot session={tab.session}>
          {(ballot) => <CandidateSelection {...ballot} session={tab.session} />}
        </OpenBallot>
      ) : <MissingBallot confirmed={tab.confirmed} />}
    </BallotFrame>
  );
}

function CandidateSelection({ title, positions, session }: { title: string; positions: BallotPosition[]; session: VoterSession | null }) {
  const [selections, setSelections] = useState(session?.selections ?? {});
  const navigate = useNavigate();
  const { rows, completed, complete } = ballotChoices(positions, selections);
  const photos = usePhotoUrls(positions.flatMap((p) => p.candidates.map((c) => c.photograph_url)));

  function choose(positionId: string, candidateId: string) {
    if (!session) return;
    const next = { ...selections, [positionId]: candidateId };
    voterSession.set({ ...session, selections: next });
    setSelections(next);
  }

  return (
    <>
      <header>
        <p className="mb-2 text-sm font-semibold text-secondary">{title}</p>
        <h1 className="text-3xl font-bold tracking-normal sm:text-4xl">Choose your candidates</h1>
        <p className="mt-2 text-muted-foreground">Select one candidate for each position.</p>
      </header>
      <div className="mt-6 space-y-2 border-y py-4">
        <p aria-live="polite" className="text-sm font-semibold tabular-nums">{completed} of {positions.length} positions completed</p>
        <Progress value={(completed / positions.length) * 100} aria-label="Ballot progress" className="h-1.5 motion-reduce:[&>*]:transition-none" />
      </div>
      <form onSubmit={(event) => { event.preventDefault(); if (complete) void navigate({ to: "/ballot/review" }); }} className="mt-8">
        <div className="space-y-8">
          {rows.map(({ position, candidate: selected }, index) => (
            <fieldset key={position.id} className="min-w-0">
              <legend className="flex max-w-full items-center gap-2 text-lg font-bold sm:text-xl">
                <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">{index + 1}</span>
                {position.position_name}
              </legend>
              {position.description && <p className="mt-1 text-sm text-muted-foreground">{position.description}</p>}
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {position.candidates.map((candidate) => {
                  const checked = selected?.id === candidate.id;
                  return (
                    <label key={candidate.id} className={`relative flex min-w-0 cursor-pointer gap-3 rounded-md border p-3 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 hover:border-secondary sm:p-4 ${checked ? "border-secondary bg-secondary/5" : "bg-card shadow-card"}`}>
                      <input className="sr-only" type="radio" name={position.id} value={candidate.id} checked={checked} aria-label={candidate.full_name} onChange={() => choose(position.id, candidate.id)} />
                      <CandidatePhoto name={candidate.full_name} url={candidate.photograph_url ? photos[candidate.photograph_url] : undefined} className="size-12 shrink-0 sm:size-14" />
                      <span className="min-w-0 flex-1 break-words">
                        <span className="block font-bold">{candidate.full_name}</span>
                        {candidate.candidate_number != null && <span className="block text-xs font-semibold text-muted-foreground tabular-nums">No. {candidate.candidate_number}</span>}
                        {candidate.manifesto && <span className="mt-1 block text-sm text-muted-foreground">{candidate.manifesto}</span>}
                      </span>
                      <span aria-hidden="true" className={`grid size-5 shrink-0 place-items-center rounded-full border ${checked ? "border-secondary bg-secondary text-secondary-foreground" : "border-muted-foreground"}`}>
                        {checked && <Check className="size-3.5" />}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </div>
        <div className="mt-8 flex justify-end border-t pt-5">
          <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={!complete}>Review ballot <ArrowRight /></Button>
        </div>
      </form>
    </>
  );
}