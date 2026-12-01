import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, LoaderCircle, Send } from "lucide-react";
import { useRef, useState } from "react";
import { BallotFrame, BallotLoading, BallotNotice, MissingBallot, OpenBallot, useVoterTab } from "@/components/BallotFrame";
import { CandidatePhoto } from "@/components/Brand";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { ballotChoices, submitVoterBallot, usePhotoUrls, type BallotPosition, type VoterSession } from "@/lib/election";

export const Route = createFileRoute("/ballot_/review")({
  head: () => ({
    meta: [
      { title: "Review your ballot — Elect Me" },
      { name: "description", content: "Review your choices before submitting your school election ballot." },
      { property: "og:title", content: "Review your ballot — Elect Me" },
      { property: "og:description", content: "Review your choices before submitting your school election ballot." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BallotReviewPage,
});

function BallotReviewPage() {
  const tab = useVoterTab();
  return (
    <BallotFrame step={2}>
      {!tab ? <BallotLoading /> : tab.session ? (
        <OpenBallot session={tab.session}>
          {(ballot) => <Review {...ballot} session={tab.session} />}
        </OpenBallot>
      ) : <MissingBallot confirmed={tab.confirmed} />}
    </BallotFrame>
  );
}

function EditBallot() {
  return <Button asChild variant="outline" size="lg"><Link to="/ballot"><ArrowLeft /> Edit selections</Link></Button>;
}

function Review({ title, positions, session }: { title: string; positions: BallotPosition[]; session: VoterSession | null }) {
  const navigate = useNavigate();
  const submitting = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { rows, complete } = ballotChoices(positions, session?.selections ?? {});
  const photos = usePhotoUrls(rows.map(({ candidate }) => candidate?.photograph_url));

  async function submit() {
    if (submitting.current || !session || !complete) return;
    submitting.current = true;
    setBusy(true);
    setError(null);
    const selections = Object.fromEntries(rows.flatMap(({ position, candidate }) => candidate ? [[position.id, candidate.id]] : []));
    const failure = await submitVoterBallot({ ...session, selections });
    if (failure) {
      setError(failure);
      setBusy(false);
      submitting.current = false;
      return;
    }
    await navigate({ to: "/ballot/confirmation", replace: true });
  }

  if (!complete) return (
    <BallotNotice title="Your ballot isn’t complete" action={<EditBallot />}>
      Choose one candidate for every position before submitting.
    </BallotNotice>
  );

  return (
    <>
      <p className="mb-2 text-sm font-semibold text-secondary">{title}</p>
      <h1 className="text-3xl font-bold tracking-normal sm:text-4xl">Review your ballot</h1>
      <p className="mt-2 text-muted-foreground">Check that each choice is correct before you submit.</p>
      <dl className="mt-7 divide-y border-y">
        {rows.map(({ position, candidate }) => candidate && (
          <div key={position.id} className="grid items-center gap-2 py-4 sm:grid-cols-2 sm:gap-5">
            <dt className="text-sm font-semibold text-muted-foreground">{position.position_name}</dt>
            <dd className="flex min-w-0 items-center gap-3 font-bold">
              <CandidatePhoto name={candidate.full_name} url={candidate.photograph_url ? photos[candidate.photograph_url] : undefined} className="size-10 shrink-0" />
              <span className="min-w-0 break-words">{candidate.full_name}</span>
            </dd>
          </div>
        ))}
      </dl>
      {error && <Alert variant="destructive" className="mt-5"><AlertDescription>{error}</AlertDescription></Alert>}
      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        {busy ? <Button variant="outline" size="lg" disabled><ArrowLeft /> Edit selections</Button> : <EditBallot />}
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button size="lg" disabled={busy}>
              {busy ? <><LoaderCircle className="motion-safe:animate-spin" /> Submitting…</> : <><Send /> Submit ballot</>}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent className="w-[calc(100%-2rem)] rounded-md">
            <AlertDialogHeader>
              <AlertDialogTitle>Are you sure you want to submit your ballot?</AlertDialogTitle>
              <AlertDialogDescription>You cannot change your selections after submission.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep reviewing</AlertDialogCancel>
              <AlertDialogAction onClick={() => void submit()}>Confirm and submit</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </>
  );
}