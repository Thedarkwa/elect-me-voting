import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { VoterShell } from "@/components/VoterShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { fetchAdminSignupOpen, friendly } from "@/lib/admin";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Election officer sign in — Elect Me" },
      { name: "description", content: "Election officers sign in to manage elections, candidates and voting codes." },
      { property: "og:title", content: "Election officer sign in — Elect Me" },
      { property: "og:description", content: "Election officers sign in to manage elections, candidates and voting codes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const signupOpen = useQuery({ queryKey: ["admin-signup-open"], queryFn: fetchAdminSignupOpen });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (mode === "up" && signupOpen.data === false) {
      setError("All three election admin places are filled.");
      return;
    }
    setBusy(true);
    if (mode === "in") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (error) return setError(error.message);
      void navigate({ to: "/admin" });
    } else {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: name } },
      });
      if (error) {
        setBusy(false);
        setError(friendly(error));
        if (error.message.includes("All three election admin places")) void signupOpen.refetch();
        return;
      }
      if (!data.session) {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) {
          setBusy(false);
          setMode("in");
          setError("Your account was created. Please sign in to continue.");
          return;
        }
      }
      setBusy(false);
      void navigate({ to: "/admin" });
    }
  }

  return (
    <VoterShell>
      <div className="mx-auto max-w-md rounded-2xl bg-card p-8 shadow-card">
        <span className="grid size-12 place-items-center rounded-full bg-muted text-secondary"><ShieldCheck className="size-6" /></span>
        <h1 className="mt-5 text-3xl font-bold">{mode === "in" ? "Officer sign in" : "Create officer account"}</h1>
        <p className="mt-2 text-muted-foreground">
          {mode === "in"
            ? "For election officers only. Learners vote with a voting code."
            : "Three admin places in total. Join while a place is free—no email confirmation or approval needed."}
        </p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          {mode === "up" && (
            <div className="space-y-1.5"><Label htmlFor="name">Full name</Label><Input id="name" required value={name} onChange={(e) => setName(e.target.value)} /></div>
          )}
          <div className="space-y-1.5"><Label htmlFor="email">Email</Label><Input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <div className="space-y-1.5"><Label htmlFor="password">Password</Label><Input id="password" type="password" required minLength={8} autoComplete={mode === "in" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} /></div>
          {mode === "up" && signupOpen.data === false && (
            <Alert><AlertDescription>All three election admin places are filled. New admin sign-ups are closed.</AlertDescription></Alert>
          )}
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
          <Button type="submit" size="lg" className="w-full" disabled={busy || (mode === "up" && signupOpen.data === false)}>
            {busy && <Loader2 className="animate-spin" />}{mode === "in" ? "Sign in" : "Create admin account"}
          </Button>
        </form>
        <button type="button" className="mt-4 text-sm text-secondary underline" onClick={() => { setMode(mode === "in" ? "up" : "in"); setError(null); }}>
          {mode === "in" ? "New officer? Create an account" : "Already have an account? Sign in"}
        </button>
      </div>
    </VoterShell>
  );
}
