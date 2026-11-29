import { GraduationCap } from "lucide-react";
import { Link } from "react-router-dom";

export default function Logo({ to = "/", light = false, compact = false }) {
  return (
    <Link to={to} className="group inline-flex items-center gap-2.5" aria-label="Campus Lost & Found home">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary-600 text-white shadow-md shadow-primary-600/20 transition group-hover:bg-primary-500">
        <GraduationCap className="h-5 w-5" strokeWidth={2.2} />
      </span>
      {!compact ? (
        <span className="leading-tight">
          <span className={`block text-sm font-extrabold tracking-tight ${light ? "text-white" : "text-ink-950"}`}>
            Campus
          </span>
          <span className={`block text-[11px] font-semibold tracking-wide ${light ? "text-slate-400" : "text-slate-500"}`}>
            LOST &amp; FOUND
          </span>
        </span>
      ) : null}
    </Link>
  );
}
