import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CalendarClock, CheckCircle2, KeyRound, ListChecks, ShieldCheck } from "lucide-react";
import { Brand } from "@/components/Brand";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { fetchCurrentElection, publicStatus, statusLabel } from "@/lib/election";
import heroArt from "@/assets/school-election-voting.png.asset.json";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Elect Me — Vote in your school election" },
      { name: "description", content: "Enter your voting code and cast your ballot in the school election." },
      { property: "og:title", content: "Elect Me — Vote in your school election" },
      { property: "og:description", content: "Enter your voting code and cast your ballot in the school election." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

const steps = [
  { icon: KeyRound, title: "Enter your code", text: "Use the voting code your election officer gave you." },
  { icon: ListChecks, title: "Pick candidates", text: "Choose one candidate for each position." },
  { icon: CheckCircle2, title: "Review & submit", text: "Check your choices, then submit. Votes are final." },
];

const heroAlt = "Students queue outside a schoolhouse to drop ballots into a voting box.";

function Index() {
  const { data: election, isLoading } = useQuery({ queryKey: ["current-election"], queryFn: fetchCurrentElection });
  const st = election ? publicStatus(election) : null;

  return (
    <div className="min-h-screen bg-background">
      <section className="bg-hero-sky text-primary">
        <header className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-5 py-3 sm:flex sm:justify-between">
          <Brand />
          <Link to="/auth" className="text-sm text-primary/70 hover:text-primary">Admin</Link>
        </header>

        <div className="mx-auto max-w-6xl px-5 pb-3 pt-2">
          {isLoading ? (
            <div className="h-40 animate-pulse rounded-xl bg-primary/10" />
          ) : election ? (
            <div className="max-w-3xl">
              <div className="mb-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:flex">
                {election.school_name && <span className="min-w-0 truncate text-xs font-medium uppercase tracking-widest text-secondary">{election.school_name}</span>}
                {st && <Badge className="shrink-0" variant={st === "ongoing" ? "success" : st === "closed" ? "destructive" : "warning"}>{statusLabel[st]}</Badge>}
              </div>
              <h1 className="text-3xl font-extrabold leading-tight md:text-4xl">{election.title}</h1>
              <p className="mt-2 max-w-xl text-sm text-primary/75">
                {election.description ?? "Welcome! Your voice matters — make it count."}
              </p>
              {(election.start_time || election.end_time) && (
                <p className="mt-2 flex items-center gap-2 text-xs text-primary/70">
                  <CalendarClock className="size-4 shrink-0" />
                  {election.start_time && new Date(election.start_time).toLocaleString()}
                  {election.end_time && ` — ${new Date(election.end_time).toLocaleString()}`}
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-3">
                {st === "ongoing" && (
                  <Button asChild variant="hero" size="lg"><Link to="/vote">Start Voting</Link></Button>
                )}
                {st === "closed" && election.results_published && (
                  <Button asChild variant="hero" size="lg"><Link to="/results">See final results</Link></Button>
                )}
                {st !== "ongoing" && !(st === "closed" && election.results_published) && (
                  <p className="rounded-lg bg-card px-4 py-3 text-card-foreground/80 shadow-card">
                    {st === "closed" ? "Voting has ended. Results will be announced soon." : st === "paused" ? "Voting is paused for now. Please check back shortly." : "Voting hasn't started yet. Check back when it opens."}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="max-w-2xl">
              <h1 className="text-3xl font-extrabold md:text-4xl">School elections, made simple.</h1>
              <p className="mt-2 text-sm text-primary/75">There's no election running right now. Check back soon.</p>
            </div>
          )}
        </div>

        <img src={heroArt.url} alt={heroAlt} className="h-[clamp(7rem,25svh,12rem)] w-full object-contain object-bottom" />
      </section>

      <section className="mx-auto mt-3 grid max-w-6xl gap-2 px-5 sm:grid-cols-3">
        {steps.map((s, i) => (
          <div key={s.title} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 rounded-lg bg-card p-3 shadow-card sm:block">
            <div className="row-span-2 flex items-center gap-2 sm:mb-2">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-secondary"><s.icon className="size-4" /></span>
              <span className="hidden font-display text-xs font-bold text-muted-foreground sm:inline">Step {i + 1}</span>
            </div>
            <h3 className="min-w-0 text-sm font-bold">{s.title}</h3>
            <p className="min-w-0 text-xs text-muted-foreground sm:mt-1">{s.text}</p>
          </div>
        ))}
      </section>

      <footer className="mx-auto flex max-w-6xl items-center gap-2 px-5 py-4 text-xs text-muted-foreground">
        <ShieldCheck className="size-4 shrink-0 text-success" /> Your ballot is anonymous. Nobody can see who you voted for.
      </footer>
    </div>
  );
}
