import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, Clock, Trophy, Users } from "lucide-react";
import { VoterShell } from "@/components/VoterShell";
import { CandidatePhoto } from "@/components/Brand";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { publicStatus, usePhotoUrls } from "@/lib/election";
import { fetchPublicResults, turnoutPercent } from "@/lib/results";

export const Route = createFileRoute("/results")({
  head: () => ({
    meta: [
      { title: "Election Results — Elect Me" },
      { name: "description", content: "Official published results of the school election on Elect Me." },
      { property: "og:title", content: "Election Results — Elect Me" },
      { property: "og:description", content: "Official published results of the school election on Elect Me." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  const q = useQuery({ queryKey: ["public-results"], queryFn: fetchPublicResults });
  const tally = q.data && "tally" in q.data ? q.data.tally : [];
  const photos = usePhotoUrls(tally.flatMap((p) => p.candidates.map((c) => c.candidate.photograph_url)));

  if (q.isLoading) return <VoterShell><p className="text-muted-foreground">Loading results…</p></VoterShell>;
  if (q.isError) return <Notice title="Results couldn’t load" body="Please refresh the page to try again." />;
  const data = q.data!;
  if (!data.election) return <Notice title="No election yet" body="There is no election to show results for." />;
  if (!data.published || !("tally" in data)) {
    const s = publicStatus(data.election);
    return (
      <Notice
        title={s === "closed" ? "Results not published yet" : "Voting is still in progress"}
        body={s === "closed"
          ? "Voting has ended. Results will appear here once the election committee publishes them."
          : "Results are shown only after voting closes and the election committee publishes them."}
        vote={s === "ongoing"}
      />
    );
  }

  const { election, turnout } = data;
  return (
    <VoterShell aside={<Link to="/" className="text-sm text-secondary underline">Home</Link>}>
      <div className="space-y-2">
        <Badge variant="success">Official results</Badge>
        <h1 className="text-3xl font-bold">{election.title}</h1>
        {election.school_name && <p className="text-muted-foreground">{election.school_name}</p>}
      </div>

      <section className="mt-8 grid gap-4 sm:grid-cols-3">
        <Stat icon={<Users className="size-5" />} label="Ballots cast" value={turnout.ballots.toLocaleString()} />
        <Stat icon={<BarChart3 className="size-5" />} label="Voting codes issued" value={turnout.registered.toLocaleString()} />
        <Stat icon={<Clock className="size-5" />} label="Turnout" value={`${turnoutPercent(turnout)}%`} />
      </section>

      <div className="mt-10 space-y-6">
        {tally.filter((p) => p.candidates.length > 0).map(({ position, total, candidates }) => (
          <section key={position.id} className="rounded-xl border bg-card p-6 shadow-card">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-4">
              <h2 className="truncate text-xl font-semibold">{position.position_name}</h2>
              <span className="shrink-0 text-sm text-muted-foreground">{total} {total === 1 ? "vote" : "votes"}</span>
            </div>
            <ul className="mt-5 space-y-4">
              {candidates.map(({ candidate, votes, percent, winner }) => (
                <li key={candidate.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
                  <CandidatePhoto url={candidate.photograph_url ? photos[candidate.photograph_url] : undefined} name={candidate.full_name} className="size-12" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-medium">{candidate.full_name}</span>
                      {candidate.candidate_number != null && <span className="text-xs text-muted-foreground">#{candidate.candidate_number}</span>}
                      {winner && <Badge variant="accent"><Trophy className="mr-1 size-3" />Winner</Badge>}
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
                        <div className={winner ? "h-full bg-secondary" : "h-full bg-primary/40"} style={{ width: `${percent}%` }} />
                      </div>
                      <span className="w-28 shrink-0 text-right text-sm tabular-nums">{votes} · {percent}%</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </VoterShell>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-xl border bg-card p-5 shadow-card">
      <div className="flex items-center gap-2 text-muted-foreground">{icon}<span className="text-sm">{label}</span></div>
      <p className="mt-2 text-3xl font-bold tabular-nums">{value}</p>
    </div>
  );
}

function Notice({ title, body, vote }: { title: string; body: string; vote?: boolean }) {
  return (
    <VoterShell>
      <div className="mx-auto max-w-lg rounded-xl border bg-card p-8 text-center shadow-card">
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="mt-3 text-muted-foreground">{body}</p>
        <div className="mt-6 flex justify-center gap-3">
          {vote && <Button asChild variant="hero"><Link to="/vote">Vote now</Link></Button>}
          <Button asChild variant="outline"><Link to="/">Back home</Link></Button>
        </div>
      </div>
    </VoterShell>
  );
}
