import { createFileRoute, Link } from "@tanstack/react-router";
import { VoterShell } from "@/components/VoterShell";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Auth — Elect Me" },
      { name: "description", content: "Elect Me auth page." },
      { property: "og:title", content: "Auth — Elect Me" },
      { property: "og:description", content: "Elect Me auth page." },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <VoterShell>
      <h1 className="text-3xl font-bold">Auth</h1>
      <p className="mt-2 text-muted-foreground">This page isn't built yet.</p>
      <Link to="/" className="mt-6 inline-block text-secondary underline">Back home</Link>
    </VoterShell>
  );
}
