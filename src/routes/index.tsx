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
  { icon: KeyRound, title: "Enter your code", text: "From your election officer." },
  { icon: ListChecks, title: "Pick candidates", text: "Choose one candidate per position." },
  { icon: CheckCircle2, title: "Review & submit", text: "Check your choices, then submit." },
];

const heroAlt = "Students queue outside a schoolhouse to drop ballots into a voting box.";

function Index() {
  const { data: election, isLoading } = useQuery({ queryKey: ["current-election"], queryFn: fetchCurrentElection });
  const st = election ? publicStatus(election) : null;

  return (
    <div className="min-h-screen bg-background">
      <section className="bg-hero-sky text-primary">
        <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-2">
          <Brand />
          <Link to="/auth" className="text-sm font-bold text-primary/80 hover:text-primary">Admin</Link>
        </header>

        <div className="mx-auto max-w-6xl px-5 pb-1">
          {isLoading ? (
            <div className="h-24 animate-pulse rounded-xl bg-primary/10" />
          ) : election ? (
            <div className="max-w-3xl">
              <div className="mb-1 flex flex-wrap items-center gap-2">
                {election.school_name && <span className="min-w-0 truncate text-[11px] font-extrabold uppercase tracking-widest text-secondary">{election.school_name}</span>}
                {st && <Badge className="shrink-0" variant={st === "ongoing" ? "success" : st === "closed" ? "destructive" : "warning"}>{statusLabel[st]}</Badge>}
              </div>
              <h1 className="font-display text-2xl font-extrabold leading-tight md:text-3xl">{election.title}</h1>
              <p className="mt-1 max-w-xl text-sm font-semibold text-primary/80">
                {election.description ?? "Welcome! Your voice matters — make it count."}
              </p>
              {(election.start_time || election.end_time) && (
                <p className="mt-1 flex items-center gap-1.5 text-[11px] font-semibold text-primary/75">
                  <CalendarClock className="size-3.5 shrink-0" />
                  {election.start_time && new Date(election.start_time).toLocaleString()}
                  {election.end_time && ` — ${new Date(election.end_time).toLocaleString()}`}
                </p>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {st === "ongoing" && (
                  <Button asChild variant="hero" className="h-14 rounded-xl px-9 text-lg font-extrabold"><Link to="/vote">Start Voting</Link></Button>
                )}
                {st === "closed" && election.results_published && (
                  <Button asChild variant="hero" className="h-14 rounded-xl px-9 text-lg font-extrabold"><Link to="/results">See final results</Link></Button>
                )}
                {st !== "ongoing" && !(st === "closed" && election.results_published) && (
                  <p className="rounded-lg bg-card px-3 py-2 text-xs font-semibold text-card-foreground/90 shadow-card">
                    {st === "closed" ? "Voting has ended. Results will be announced soon." : st === "paused" ? "Voting is paused for now. Please check back shortly." : "Voting hasn't started yet. Check back when it opens."}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="max-w-2xl">
              <h1 className="font-display text-2xl font-extrabold md:text-3xl">School elections, made simple.</h1>
              <p className="mt-1 text-sm font-semibold text-primary/80">There's no election running right now. Check back soon.</p>
            </div>
          )}
        </div>

        <div className="hero-band relative w-full overflow-hidden">
          <img src={heroArt.url} alt={heroAlt} className="absolute bottom-0 left-0 h-auto w-full" />
        </div>
      </section>

      <section className="mx-auto mt-2 grid max-w-6xl gap-2 px-5 sm:grid-cols-3">
        {steps.map((s) => (
          <div key={s.title} className="group grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl bg-card p-3 shadow-card ring-1 ring-transparent transition-[transform,box-shadow,ring-color] duration-200 hover:-translate-y-1 hover:shadow-card-hover hover:ring-secondary/40">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-secondary transition-colors group-hover:bg-secondary/25 group-hover:text-secondary"><s.icon className="size-5" /></span>
            <div className="min-w-0">
              <h3 className="min-w-0 text-base font-extrabold leading-tight">{s.title}</h3>
              <p className="min-w-0 text-[13px] font-semibold leading-snug text-foreground/80">{s.text}</p>
            </div>
          </div>
        ))}
      </section>

      <footer className="mx-auto flex max-w-6xl items-center gap-2 px-5 py-2 text-[11px] font-semibold text-muted-foreground">
        <ShieldCheck className="size-3.5 shrink-0 text-success" /> Your ballot is anonymous. Nobody can see who you voted for.
      </footer>
    </div>
  );
}
