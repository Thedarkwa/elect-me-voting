import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fetchAdminElection, friendly, logAction, toCsv } from "@/lib/admin";
import type { ElectionStatus } from "@/lib/election";

export const Route = createFileRoute("/_authenticated/admin/elections/$id")({ component: ElectionPage });

function ElectionPage() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-election", id], queryFn: () => fetchAdminElection(id) });
  const results = useQuery({ queryKey: ["admin-results", id], queryFn: async () => (await supabase.rpc("election_results", { _election_id: id })).data ?? [] });
  const [posName, setPosName] = useState("");
  const [cand, setCand] = useState<Record<string, string>>({});
  const [count, setCount] = useState(10);
  const [codes, setCodes] = useState<{ code: string; label: string }[]>([]);
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-election", id] });

  if (q.isPending) return <p className="text-muted-foreground">Loading…</p>;
  const e = q.data?.election;
  if (!e) return <p>Election not found.</p>;
  const votesFor = (cid: string) => results.data?.find((r) => r.candidate_id === cid)?.votes ?? 0;

  async function setStatus(status: ElectionStatus) {
    const { error } = await supabase.from("elections").update({ status }).eq("id", id);
    if (error) { toast.error(friendly(error)); return; }
    await logAction("set_status", { election_id: id, status });
    void refresh();
  }
  async function addPosition() {
    const { error } = await supabase.from("positions").insert({ election_id: id, position_name: posName, display_order: q.data!.positions.length });
    if (error) { toast.error(friendly(error)); return; }
    setPosName(""); void refresh();
  }
  async function addCandidate(pid: string) {
    const { error } = await supabase.from("candidates").insert({ position_id: pid, full_name: cand[pid] ?? "" });
    if (error) { toast.error(friendly(error)); return; }
    setCand({ ...cand, [pid]: "" }); void refresh();
  }
  async function generate() {
    const { data, error } = await supabase.rpc("generate_voter_codes", { _election_id: id, _count: count });
    if (error) { toast.error(friendly(error)); return; }
    setCodes(data ?? []);
  }
  function download() {
    const url = URL.createObjectURL(new Blob([toCsv(codes)], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: url, download: "voting-codes.csv" }).click();
  }

  return (
    <div className="space-y-10">
      <section>
        <h1 className="text-3xl font-bold">{e.title}</h1>
        <p className="mt-1 text-muted-foreground">Status: <b>{e.status}</b></p>
        <div className="mt-4 flex flex-wrap gap-2">
          {(["draft", "open", "paused", "closed"] as const).map((s) => (
            <Button key={s} variant={e.status === s ? "default" : "outline"} size="sm" onClick={() => void setStatus(s)}>{s}</Button>
          ))}
          <Button size="sm" variant="outline" onClick={async () => { await supabase.from("elections").update({ results_published: !e.results_published }).eq("id", id); void refresh(); }}>
            {e.results_published ? "Unpublish results" : "Publish results"}
          </Button>
        </div>
      </section>
      <section>
        <h2 className="text-xl font-bold">Positions & candidates</h2>
        <div className="mt-4 space-y-4">
          {q.data.positions.map((p) => (
            <div key={p.id} className="rounded-xl border bg-card p-4 shadow-card">
              <p className="font-bold">{p.position_name}</p>
              <ul className="mt-2 space-y-1 text-sm">
                {p.candidates.map((c) => <li key={c.id} className="flex justify-between"><span>{c.full_name}</span><span className="tabular-nums text-muted-foreground">{votesFor(c.id)} votes</span></li>)}
              </ul>
              <div className="mt-3 flex gap-2">
                <Input placeholder="Candidate name" value={cand[p.id] ?? ""} onChange={(ev) => setCand({ ...cand, [p.id]: ev.target.value })} />
                <Button variant="outline" disabled={!cand[p.id]} onClick={() => void addCandidate(p.id)}>Add</Button>
              </div>
            </div>
          ))}
          <div className="flex gap-2">
            <Input placeholder="New position, e.g. Head Prefect" value={posName} onChange={(ev) => setPosName(ev.target.value)} />
            <Button disabled={!posName} onClick={() => void addPosition()}>Add position</Button>
          </div>
        </div>
      </section>
      <section>
        <h2 className="text-xl font-bold">Voting codes</h2>
        <p className="text-sm text-muted-foreground">Codes are shown only once. Download them before leaving this page.</p>
        <div className="mt-3 flex gap-2">
          <Input type="number" min={1} max={500} value={count} onChange={(ev) => setCount(Number(ev.target.value))} className="w-28" />
          <Button onClick={() => void generate()}>Generate codes</Button>
          {codes.length > 0 && <Button variant="outline" onClick={download}>Download CSV</Button>}
        </div>
        {codes.length > 0 && <ul className="mt-3 grid grid-cols-2 gap-1 font-mono text-sm sm:grid-cols-4">{codes.map((c) => <li key={c.code}>{c.label}: {c.code}</li>)}</ul>}
      </section>
    </div>
  );
}
