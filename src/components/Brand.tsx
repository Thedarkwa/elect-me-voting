import { Link } from "@tanstack/react-router";
import logo from "@/assets/elect-me-logo.png.asset.json";

export function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link to="/" className={`flex items-center gap-2 font-display text-lg font-bold ${light ? "text-primary-foreground" : "text-primary"}`}>
      <img src={logo.url} alt="" className="h-9 w-14 shrink-0 object-contain" />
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
