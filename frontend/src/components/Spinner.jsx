import { Loader2 } from "lucide-react";
import Logo from "./Logo";

export function Spinner({ className = "h-5 w-5" }) {
  return <Loader2 className={`animate-spin ${className}`} aria-hidden="true" />;
}

export function PageLoader({ label = "Loading…" }) {
  return (
    <div className="flex min-h-[45vh] flex-col items-center justify-center gap-4 text-slate-500">
      <Spinner className="h-7 w-7 text-primary-600" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

export function FullPageLoader() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-slate-50">
      <Logo />
      <Spinner className="h-6 w-6 text-primary-600" />
      <p className="text-sm font-medium text-slate-500">Preparing your campus portal…</p>
    </div>
  );
}
