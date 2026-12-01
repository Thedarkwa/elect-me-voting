import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ChevronRight, Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fetchAdminElections, friendly, logAction } from "@/lib/admin";
import { publicStatus, statusLabel } from "@/lib/election";

export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => ({ meta: [
    { title: "Manage elections — Elect Me" },
    { name: "description", content: "Manage school elections and issue learner voting codes in Elect Me." },
    { property: "og:title", content: "Manage elections — Elect Me" },
    { property: "og:description", content: "Manage school elections and issue learner voting codes in Elect Me." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: ElectionsPage,
});

function ElectionsPage() {
  const elections = useQuery({ queryKey: ["admin-elections"], queryFn: fetchAdminElections });
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Elections</h1>
          <p className="mt-1 text-muted-foreground">Create an election, add candidates, then issue voting codes.</p>
        </div>
        <NewElection />
      </div>
      <div className="mt-8 divide-y rounded-xl border bg-card shadow-card">
        {elections.isPending && <p className="p-6 text-muted-foreground">Loading…</p>}
        {elections.data?.length === 0 && <p className="p-6 text-muted-foreground">No elections yet. Create your first one.</p>}
        {elections.data?.map((e) => (
          <Link key={e.id} to="/admin/elections/$id" params={{ id: e.id }} className="flex items-center justify-between gap-4 p-5 hover:bg-muted/50">
            <div className="min-w-0">
              <p className="font-bold">{e.title}</p>
              <p className="text-sm text-muted-foreground">{e.school_name || "No school set"}</p>
            </div>
            <div className="flex items-center gap-3">
              <Badge variant={e.status === "draft" ? "outline" : "secondary"}>{e.status === "draft" ? "Draft" : statusLabel[publicStatus(e)]}</Badge>
              <ChevronRight className="size-4 text-muted-foreground" />
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}

function NewElection() {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [school, setSchool] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { data, error } = await supabase.from("elections").insert({ title, school_name: school || null }).select().single();
    setBusy(false);
    if (error) { toast.error(friendly(error)); return; }
    await logAction("create_election", { election_id: data.id });
    setOpen(false);
    void navigate({ to: "/admin/elections/$id", params: { id: data.id } });
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button><Plus /> New election</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>New election</DialogTitle></DialogHeader>
        <form onSubmit={create} className="space-y-4">
          <div className="space-y-1.5"><Label htmlFor="t">Title</Label><Input id="t" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Student Council Election 2027" /></div>
          <div className="space-y-1.5"><Label htmlFor="s">School name</Label><Input id="s" value={school} onChange={(e) => setSchool(e.target.value)} /></div>
          <Button type="submit" className="w-full" disabled={busy}>Create election</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
