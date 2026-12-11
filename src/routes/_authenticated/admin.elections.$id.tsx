import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CandidatePhoto } from "@/components/Brand";
import { fetchAdminElection, friendly, logAction, toCsv } from "@/lib/admin";
import { PHOTO_BUCKET, usePhotoUrls, type Candidate, type ElectionStatus } from "@/lib/election";

export const Route = createFileRoute("/_authenticated/admin/elections/$id")({
  head: () => ({ meta: [
    { title: "Election settings — Elect Me" },
    { name: "description", content: "Manage candidates, voting schedules and turnout for your Elect Me election." },
    { property: "og:title", content: "Election settings — Elect Me" },
    { property: "og:description", content: "Manage candidates, voting schedules and turnout for your Elect Me election." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: ElectionPage,
});

const toLocal = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");

function ElectionPage() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-election", id], queryFn: () => fetchAdminElection(id) });
  const results = useQuery({ queryKey: ["admin-results", id], queryFn: async () => (await supabase.rpc("election_results", { _election_id: id })).data ?? [], refetchInterval: 15000 });
  const turnout = useQuery({ queryKey: ["admin-turnout", id], queryFn: async () => (await supabase.rpc("election_turnout", { _election_id: id })).data as Record<string, number> | null, refetchInterval: 15000 });
  const [posName, setPosName] = useState("");
  const [cand, setCand] = useState<Record<string, string>>({});
  const [count, setCount] = useState(10);
  const [codes, setCodes] = useState<{ code: string; label: string }[]>([]);
  const photos = usePhotoUrls(q.data?.positions.flatMap((p) => p.candidates.map((c) => c.photograph_url)) ?? []);
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-election", id] });

  if (q.isPending) return <p className="text-muted-foreground">Loading…</p>;
  const e = q.data?.election;
  if (!e) return <p>Election not found.</p>;
  const locked = e.status !== "draft";
  const votesFor = (cid: string) => Number(results.data?.find((r) => r.candidate_id === cid)?.votes ?? 0);

  async function run(p: PromiseLike<{ error: { message?: string } | null }>, action?: string, details: Record<string, unknown> = {}) {
    const { error } = await p;
    if (error) { toast.error(friendly(error)); return false; }
    if (action) await logAction(action, { election_id: id, ...details });
    void refresh();
    return true;
  }
  async function generate() {
    const { data, error } = await supabase.rpc("generate_voter_codes", { _election_id: id, _count: count });
    if (error) { toast.error(friendly(error)); return; }
    setCodes(data ?? []);
    void turnout.refetch();
  }
  function download() {
    const url = URL.createObjectURL(new Blob([toCsv(codes)], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: url, download: "voting-codes.csv" }).click();
  }

  return (
    <div className="space-y-10">
      <Link to="/admin" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> All elections</Link>
      <section>
        <h1 className="text-3xl font-bold">{e.title}</h1>
        <p className="mt-1 text-muted-foreground">Status: <b>{e.status}</b>{e.results_published && " · results published"}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {(["draft", "open", "paused", "closed"] as const).map((s: ElectionStatus) => (
            <Button key={s} variant={e.status === s ? "default" : "outline"} size="sm" onClick={() => void run(supabase.from("elections").update({ status: s }).eq("id", id), "set_status", { status: s })}>{s}</Button>
          ))}
          <Button size="sm" variant="outline" onClick={() => void run(supabase.from("elections").update({ results_published: !e.results_published }).eq("id", id), "toggle_results", { published: !e.results_published })}>
            {e.results_published ? "Unpublish results" : "Publish results"}
          </Button>
        </div>
        {!locked && (
          <form key={`${e.title}|${e.school_name}|${e.description}`} className="mt-5 grid gap-3 rounded-xl border bg-card p-4 shadow-card"
            onSubmit={(ev) => {
              ev.preventDefault();
              const f = new FormData(ev.currentTarget);
              const title = String(f.get("title") ?? "").trim();
              if (!title) { toast.error("Please give the election a title."); return; }
              const text = (k: string) => String(f.get(k) ?? "").trim() || null;
              void run(supabase.from("elections").update({ title, school_name: text("school"), description: text("description") }).eq("id", id), "edit_election").then((ok) => ok && toast.success("Election details saved"));
            }}>
            <p className="font-bold">Election details</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5"><Label htmlFor="title">Title</Label><Input id="title" name="title" defaultValue={e.title} required /></div>
              <div className="space-y-1.5"><Label htmlFor="school">School name</Label><Input id="school" name="school" defaultValue={e.school_name ?? ""} /></div>
            </div>
            <div className="space-y-1.5"><Label htmlFor="description">Description</Label><Textarea id="description" name="description" rows={3} defaultValue={e.description ?? ""} /></div>
            <Button type="submit" variant="outline" className="justify-self-start">Save details</Button>
          </form>
        )}
        {locked && <p className="mt-3 text-sm text-muted-foreground">Set the status to draft to edit the election details, positions and candidates.</p>}
        <form key={`${e.start_time}${e.end_time}`} className="mt-5 grid gap-3 rounded-xl border bg-card p-4 shadow-card sm:grid-cols-[1fr_1fr_auto] sm:items-end"
          onSubmit={(ev) => {
            ev.preventDefault();
            const f = new FormData(ev.currentTarget);
            const iso = (k: string) => (f.get(k) ? new Date(String(f.get(k))).toISOString() : null);
            void run(supabase.from("elections").update({ start_time: iso("start"), end_time: iso("end") }).eq("id", id), "set_times").then((ok) => ok && toast.success("Voting times saved"));
          }}>
          <div className="space-y-1.5"><Label htmlFor="start">Voting opens</Label><Input id="start" name="start" type="datetime-local" defaultValue={toLocal(e.start_time)} /></div>
          <div className="space-y-1.5"><Label htmlFor="end">Voting closes</Label><Input id="end" name="end" type="datetime-local" defaultValue={toLocal(e.end_time)} /></div>
          <Button type="submit" variant="outline">Save times</Button>
        </form>
      </section>

      <section>
        <h2 className="text-xl font-bold">Turnout</h2>
        <div className="mt-3 grid grid-cols-3 gap-3">
          {[["Codes issued", turnout.data?.["registered"]], ["Voted", turnout.data?.["ballots"]], ["Turnout", turnout.data?.["registered"] ? `${Math.round(((turnout.data["ballots"] ?? 0) / turnout.data["registered"]) * 100)}%` : "—"]].map(([l, v]) => (
            <div key={String(l)} className="rounded-xl border bg-card p-4 shadow-card"><p className="text-sm text-muted-foreground">{l}</p><p className="text-2xl font-bold tabular-nums">{v ?? 0}</p></div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-xl font-bold">Positions & candidates</h2>
        <div className="mt-4 space-y-4">
          {q.data!.positions.map((p) => (
            <div key={p.id} className="rounded-xl border bg-card p-4 shadow-card">
              <div className="flex items-center justify-between">
                <p className="font-bold">{p.position_name}</p>
                {!locked && <Button size="sm" variant="ghost" aria-label={`Remove ${p.position_name}`} onClick={() => confirm(`Remove ${p.position_name} and its candidates?`) && void run(supabase.from("candidates").delete().eq("position_id", p.id).then(() => supabase.from("positions").delete().eq("id", p.id)), "remove_position")}><Trash2 /></Button>}
              </div>
              <ul className="mt-3 space-y-3">
                {p.candidates.map((c) => <CandidateRow key={c.id} c={c} photo={c.photograph_url ? photos[c.photograph_url] : undefined} votes={votesFor(c.id)} locked={locked} run={run} />)}
              </ul>
              {!locked && (
                <div className="mt-3 flex gap-2">
                  <Input placeholder="Candidate name" value={cand[p.id] ?? ""} onChange={(ev) => setCand({ ...cand, [p.id]: ev.target.value })} />
                  <Button variant="outline" disabled={!cand[p.id]} onClick={() => void run(supabase.from("candidates").insert({ position_id: p.id, full_name: cand[p.id] ?? "", candidate_number: p.candidates.length + 1 }), "add_candidate").then((ok) => ok && setCand({ ...cand, [p.id]: "" }))}>Add</Button>
                </div>
              )}
            </div>
          ))}
          {!locked && (
            <div className="flex gap-2">
              <Input placeholder="New position, e.g. Head Prefect" value={posName} onChange={(ev) => setPosName(ev.target.value)} />
              <Button disabled={!posName} onClick={() => void run(supabase.from("positions").insert({ election_id: id, position_name: posName, display_order: q.data!.positions.length }), "add_position").then((ok) => ok && setPosName(""))}>Add position</Button>
            </div>
          )}
        </div>
      </section>

      <section>
        <h2 className="text-xl font-bold">Voting codes</h2>
        <p className="text-sm text-muted-foreground">Codes are shown only once. Download them before leaving this page.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Input type="number" min={1} max={500} value={count} onChange={(ev) => setCount(Number(ev.target.value))} className="w-28" />
          <Button onClick={() => void generate()}>Generate codes</Button>
          {codes.length > 0 && <><Button variant="outline" onClick={download}>Download CSV</Button><Button variant="outline" onClick={() => window.print()}>Print slips</Button></>}
        </div>
        {codes.length > 0 && <ul className="mt-3 grid grid-cols-2 gap-2 font-mono text-sm sm:grid-cols-4">{codes.map((c) => <li key={c.code} className="rounded border border-dashed p-2">{c.label}<br /><b>{c.code}</b></li>)}</ul>}
        {codes.length > 0 && typeof document !== "undefined" && createPortal(
          <div id="voting-code-slips">
            <ul>
              {codes.map((c) => (
                <li key={c.code}>
                  <span className="slip-label">{c.label}</span>
                  <span className="slip-code">{c.code}</span>
                </li>
              ))}
            </ul>
          </div>,
          document.body,
        )}
      </section>
    </div>
  );
}

function CandidateRow({ c, photo, votes, locked, run }: {
  c: Candidate; photo: string | undefined; votes: number; locked: boolean;
  run: (p: PromiseLike<{ error: { message?: string } | null }>, action?: string, d?: Record<string, unknown>) => Promise<boolean>;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(c.full_name);
  const [num, setNum] = useState(c.candidate_number ?? "");
  const [manifesto, setManifesto] = useState(c.manifesto ?? "");

  async function upload(file: File) {
    const path = `${c.id}/${Date.now()}-${file.name.replace(/[^\w.]/g, "_")}`;
    const { error } = await supabase.storage.from(PHOTO_BUCKET).upload(path, file, { upsert: true });
    if (error) { toast.error(error.message); return; }
    await run(supabase.from("candidates").update({ photograph_url: path }).eq("id", c.id), "candidate_photo", { candidate_id: c.id });
  }

  return (
    <li className="rounded-lg border p-3">
      <div className="flex items-center gap-3">
        <CandidatePhoto url={photo} name={c.full_name} className="size-12" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{c.candidate_number ? `#${c.candidate_number} ` : ""}{c.full_name}</p>
          {c.manifesto && !editing && <p className="line-clamp-1 text-sm text-muted-foreground">{c.manifesto}</p>}
        </div>
        <span className="text-sm tabular-nums text-muted-foreground">{votes} votes</span>
        {!locked && <Button size="sm" variant="ghost" onClick={() => setEditing(!editing)}>{editing ? "Close" : "Edit"}</Button>}
      </div>
      {editing && (
        <div className="mt-3 space-y-3">
          <div className="grid gap-3 sm:grid-cols-[1fr_7rem]">
            <div className="space-y-1.5"><Label>Full name</Label><Input value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Number</Label><Input type="number" min={1} value={num} onChange={(e) => setNum(e.target.value)} /></div>
          </div>
          <div className="space-y-1.5"><Label>Manifesto</Label><Textarea rows={3} value={manifesto} onChange={(e) => setManifesto(e.target.value)} /></div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => void run(supabase.from("candidates").update({ full_name: name, candidate_number: num === "" ? null : Number(num), manifesto: manifesto || null }).eq("id", c.id), "edit_candidate", { candidate_id: c.id }).then((ok) => ok && setEditing(false))}>Save</Button>
            <Button size="sm" variant="outline" asChild><label className="cursor-pointer"><Upload /> Photo<input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && void upload(e.target.files[0])} /></label></Button>
            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => confirm(`Remove ${c.full_name}?`) && void run(supabase.from("candidates").delete().eq("id", c.id), "remove_candidate", { candidate_id: c.id })}><Trash2 /> Remove</Button>
          </div>
        </div>
      )}
    </li>
  );
}
