import { Link } from "@tanstack/react-router";
import { Vote } from "lucide-react";

export function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link to="/" className={`flex items-center gap-2 font-display text-lg font-bold ${light ? "text-primary-foreground" : "text-primary"}`}>
      <span className="grid size-9 place-items-center rounded-lg bg-accent text-accent-foreground">
        <Vote className="size-5" />
      </span>
      Elect Me
    </Link>
  );
}

export function CandidatePhoto({ url, name, className = "size-20" }: { url?: string | undefined; name: string; className?: string }) {
  return url ? (
    <img src={url} alt={name} className={`${className} rounded-full object-cover`} />
  ) : (
    <div className={`${className} grid place-items-center rounded-full bg-muted font-display text-xl font-bold text-primary`}>
      {name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase()}
    </div>
  );
}
