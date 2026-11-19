import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Check, LoaderCircle, LockKeyhole } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { VoterShell } from "@/components/VoterShell";
import { Button } from "@/components/ui/button";
import { fetchElectionBallot, publicStatus, voterSession, type BallotPosition, type VoterSession } from "@/lib/election";

const steps = ["Choose", "Review", "Done"];

export function BallotFrame({ step, children }: { step: 1 | 2 | 3; children: ReactNode }) {
  return (
    <VoterShell aside={<span className="flex items-center gap-2 text-xs font-semibold text-muted-foreground sm:text-sm"><LockKeyhole className="size-4" /> Private ballot</span>}>
      <div className="mx-auto max-w-3xl">
        <ol aria-label="Ballot steps" className="mb-8 grid grid-cols-3 gap-2 sm:mb-10 sm:gap-4">
          {steps.map((label, index) => {
            const active = step === index + 1;
            const done = step > index + 1;
            return (
              <li key={label} aria-current={active ? "step" : undefined} className={`flex min-w-0 items-center gap-2 border-b-2 pb-3 text-sm font-semibold ${active ? "border-secondary text-secondary" : done ? "border-accent text-foreground" : "border-border text-muted-foreground"}`}>
                <span className={`grid size-6 shrink-0 place-items-center rounded-full text-xs ${active ? "bg-secondary text-secondary-foreground" : done ? "bg-accent/20 text-foreground" : "bg-muted"}`}>
                  {done ? <Check className="size-3.5" aria-label="Complete" /> : index + 1}
                </span>
                {label}
              </li>
            );
          })}
        </ol>
        {children}
      </div>
    </VoterShell>
  );
}

export function useVoterTab() {
  const [tab, setTab] = useState<{ session: VoterSession | null; confirmed: boolean }>();
  useEffect(() => setTab({ session: voterSession.get(), confirmed: voterSession.isConfirmed() }), []);
  return tab;
}

export function BallotLoading() {
  return <p role="status" className="flex items-center gap-2 py-6 text-muted-foreground"><LoaderCircle className="size-4 motion-safe:animate-spin" /> Loading ballot…</p>;
}

export function BallotNotice({ title, children, action }: { title: string; children: ReactNode; action: ReactNode }) {
  return (
    <section className="mx-auto max-w-xl py-6 text-center sm:py-10">
      <h1 className="text-2xl font-bold tracking-normal sm:text-3xl">{title}</h1>
      <div className="mt-3 text-muted-foreground">{children}</div>
      <div className="mt-6">{action}</div>
    </section>
  );
}

export function MissingBallot({ confirmed }: { confirmed?: boolean }) {
  return confirmed ? (
    <BallotNotice title="Ballot already submitted" action={<Button asChild><Link to="/ballot/confirmation">View confirmation</Link></Button>}>
      A submitted ballot can’t be changed.
    </BallotNotice>
  ) : (
    <BallotNotice title="Enter your voting code" action={<Button asChild><Link to="/vote">Enter voting code</Link></Button>}>
      You need a verified voting code to open your ballot.
    </BallotNotice>
  );
}

export function OpenBallot({ session, children }: {
  session: VoterSession;
  children: (ballot: { title: string; positions: BallotPosition[] }) => ReactNode;
}) {
  const ballot = useQuery({
    queryKey: ["voter-ballot", session.electionId],
    queryFn: () => fetchElectionBallot(session.electionId),
    retry: false,
  });
  if (ballot.isPending) return <BallotLoading />;
  if (ballot.isError) return (
    <BallotNotice title="We couldn’t load your ballot" action={<Button onClick={() => void ballot.refetch()}>Try again</Button>}>
      Check your connection and try again. Your choices are kept in this tab.
    </BallotNotice>
  );
  if (!ballot.data.election || publicStatus(ballot.data.election) !== "ongoing") return (
    <BallotNotice title="Voting isn’t open" action={<Button asChild><Link to="/">Back to home</Link></Button>}>
      Check with your election officer if you think voting should be open.
    </BallotNotice>
  );
  if (ballot.data.positions.length === 0) return (
    <BallotNotice title="No candidates are available" action={<Button asChild><Link to="/">Back to home</Link></Button>}>
      Contact your election officer for help with this ballot.
    </BallotNotice>
  );
  return children({ title: ballot.data.election.title, positions: ballot.data.positions });
}