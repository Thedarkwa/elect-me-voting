import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { KeyRound, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { VoterShell } from "@/components/VoterShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { voterSession } from "@/lib/election";

export const Route = createFileRoute("/vote")({
  head: () => ({
    meta: [
      { title: "Enter your voting code — Elect Me" },
      { name: "description", content: "Verify your voting code to open your ballot." },
      { property: "og:title", content: "Enter your voting code — Elect Me" },
      { property: "og:description", content: "Verify your voting code to open your ballot." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: VotePage,
});

function VotePage() {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const { data, error } = await supabase.rpc("verify_voter_code", { _code: code });
    setBusy(false);
    const res = data as { ok: boolean; error?: string; election_id?: string } | null;
    if (error || !res) return setError("Something went wrong. Please try again.");
    if (!res.ok) return setError(res.error ?? "That code can't be used.");
    if (!res.election_id) return setError("We couldn't open your ballot. Please try again.");
    const saved = voterSession.get();
    const normalize = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    const selections = saved && saved.electionId === res.election_id && normalize(saved.code) === normalize(code) ? saved.selections : {};
    voterSession.set({ code, electionId: res.election_id, selections });
    navigate({ to: "/ballot" });
  }

  return (
    <VoterShell>
      <div className="mx-auto max-w-md rounded-2xl bg-card p-8 shadow-card">
        <span className="grid size-12 place-items-center rounded-full bg-muted text-secondary"><KeyRound className="size-6" /></span>
        <h1 className="mt-5 text-3xl font-bold">Enter your voting code</h1>
        <p className="mt-2 text-muted-foreground">Type the code printed on your voting slip. Each code works only once.</p>
        <form onSubmit={verify} className="mt-6 space-y-4">
          <Input
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="XXXX-XXXX"
            aria-label="Voting code"
            className="h-14 text-center font-display text-2xl tracking-[0.3em]"
            maxLength={12}
          />
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
          <Button type="submit" size="xl" className="w-full" disabled={busy || code.replace(/[^A-Z0-9]/g, "").length < 8}>
            {busy && <Loader2 className="animate-spin" />} Verify code
          </Button>
        </form>
      </div>
    </VoterShell>
  );
}
