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
        <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
          <Brand />
          <Link to="/auth" className="text-sm text-primary/70 hover:text-primary">Admin</Link>
        </header>

        <div className="mx-auto max-w-6xl px-6 pb-12 pt-8 md:pt-12">
          {isLoading ? (
            <div className="h-40 animate-pulse rounded-xl bg-primary/10" />
          ) : election ? (
            <div className="max-w-3xl">
              <div className="mb-5 flex flex-wrap items-center gap-3">
                {election.school_name && <span className="text-sm font-medium uppercase tracking-widest text-secondary">{election.school_name}</span>}
                <Badge variant={st === "ongoing" ? "success" : st === "closed" ? "destructive" : "warning"}>{statusLabel[st!]}</Badge>
              </div>
              <h1 className="text-4xl font-extrabold leading-tight md:text-6xl">{election.title}</h1>
              <p className="mt-5 max-w-xl text-lg text-primary/75">
                {election.description ?? "Welcome! Your voice matters — make it count."}
              </p>
              {(election.start_time || election.end_time) && (
                <p className="mt-4 flex items-center gap-2 text-sm text-primary/70">
                  <CalendarClock className="size-4" />
                  {election.start_time && new Date(election.start_time).toLocaleString()}
                  {election.end_time && ` — ${new Date(election.end_time).toLocaleString()}`}
                </p>
              )}
              <div className="mt-10 flex flex-wrap gap-3">
                {st === "ongoing" && (
                  <Button asChild variant="hero" size="xl"><Link to="/vote">Start Voting</Link></Button>
                )}
                {st === "closed" && election.results_published && (
                  <Button asChild variant="hero" size="xl"><Link to="/results">See final results</Link></Button>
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
              <h1 className="text-4xl font-extrabold md:text-6xl">School elections, made simple.</h1>
              <p className="mt-5 text-lg text-primary/75">There's no election running right now. Check back soon.</p>
            </div>
          )}
        </div>

        <img src={heroArt.url} alt={heroAlt} className="w-full" />
      </section>

      <section className="relative z-10 mx-auto mt-6 grid max-w-6xl gap-4 px-6 md:-mt-12 md:grid-cols-3">
        {steps.map((s, i) => (
          <div key={s.title} className="rounded-xl bg-card p-6 shadow-card">
            <div className="mb-4 flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-full bg-muted text-secondary"><s.icon className="size-5" /></span>
              <span className="font-display text-sm font-bold text-muted-foreground">Step {i + 1}</span>
            </div>
            <h3 className="text-lg font-bold">{s.title}</h3>
            <p className="mt-1 text-muted-foreground">{s.text}</p>
          </div>
        ))}
      </section>

      <footer className="mx-auto flex max-w-6xl items-center gap-2 px-6 py-12 text-sm text-muted-foreground">
        <ShieldCheck className="size-4 text-success" /> Your ballot is anonymous. Nobody can see who you voted for.
      </footer>
    </div>
  );
}
