import { createFileRoute, Link } from "@tanstack/react-router";
import { VoterShell } from "@/components/VoterShell";

export const Route = createFileRoute("/results")({
  head: () => ({
    meta: [
      { title: "Results — Elect Me" },
      { name: "description", content: "Elect Me results page." },
      { property: "og:title", content: "Results — Elect Me" },
      { property: "og:description", content: "Elect Me results page." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <VoterShell>
      <h1 className="text-3xl font-bold">Results</h1>
      <p className="mt-2 text-muted-foreground">This page isn't built yet.</p>
      <Link to="/" className="mt-6 inline-block text-secondary underline">Back home</Link>
    </VoterShell>
  );
}
