import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CircleCheck } from "lucide-react";
import { BallotFrame, BallotLoading, BallotNotice, useVoterTab } from "@/components/BallotFrame";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/ballot_/confirmation")({
  head: () => ({
    meta: [
      { title: "Voting confirmation — Elect Me" },
      { name: "description", content: "See whether your Elect Me ballot was submitted." },
      { property: "og:title", content: "Voting confirmation — Elect Me" },
      { property: "og:description", content: "See whether your Elect Me ballot was submitted." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ConfirmationPage,
});

function ConfirmationPage() {
  const tab = useVoterTab();
  return (
    <BallotFrame step={3}>
      {!tab ? <BallotLoading /> : tab.confirmed ? (
        <div className="text-center">
          <span className="mx-auto mt-6 grid size-16 place-items-center rounded-full bg-success/15 text-foreground">
            <CircleCheck className="size-8" aria-hidden="true" />
          </span>
          <BallotNotice title="Your ballot was submitted" action={<Button asChild size="lg"><Link to="/">Back to home <ArrowRight /></Link></Button>}>
            Thank you for voting. Your choices remain private, and your voting code has been used.
          </BallotNotice>
        </div>
      ) : (
        <BallotNotice title="No submission to confirm" action={<Button asChild><Link to={tab.session ? "/ballot" : "/vote"}>{tab.session ? "Return to ballot" : "Enter voting code"}</Link></Button>}>
          A confirmation appears here after you submit your ballot.
        </BallotNotice>
      )}
    </BallotFrame>
  );
}