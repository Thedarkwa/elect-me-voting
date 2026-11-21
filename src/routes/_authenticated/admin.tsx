import { createFileRoute, Link, Outlet, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle, LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Brand } from "@/components/Brand";
import { Button } from "@/components/ui/button";
import { fetchIsAdmin } from "@/lib/admin";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Admin dashboard — Elect Me" },
      { name: "description", content: "Manage elections, candidates, voting codes and results." },
      { property: "og:title", content: "Admin dashboard — Elect Me" },
      { property: "og:description", content: "Manage elections, candidates, voting codes and results." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminLayout,
});

function AdminLayout() {
  const admin = useQuery({ queryKey: ["is-admin"], queryFn: fetchIsAdmin });
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-6">
            <Brand />
            <Link to="/admin" className="text-sm font-semibold text-muted-foreground hover:text-foreground" activeOptions={{ exact: true }} activeProps={{ className: "text-foreground" }}>Elections</Link>
          </div>
          <Button variant="ghost" size="sm" onClick={() => void signOut()}><LogOut /> Sign out</Button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-10">
        {admin.isPending ? (
          <p className="flex items-center gap-2 text-muted-foreground"><LoaderCircle className="size-4 animate-spin" /> Checking access…</p>
        ) : admin.data ? <Outlet /> : (
          <div className="mx-auto max-w-lg py-10 text-center">
            <h1 className="text-2xl font-bold">No admin access</h1>
            <p className="mt-2 text-muted-foreground">Your account isn’t an election officer. Ask the main officer to grant you access.</p>
          </div>
        )}
      </main>
    </div>
  );
}
