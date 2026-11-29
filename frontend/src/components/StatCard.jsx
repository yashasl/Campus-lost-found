import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";

const TONES = {
  primary: "bg-primary-50 text-primary-600",
  amber: "bg-amber-50 text-amber-600",
  emerald: "bg-emerald-50 text-emerald-600",
  sky: "bg-sky-50 text-sky-600",
  rose: "bg-rose-50 text-rose-600",
  teal: "bg-teal-50 text-teal-600",
  violet: "bg-violet-50 text-violet-600",
  slate: "bg-slate-100 text-slate-600",
};

export default function StatCard({
  label,
  value,
  icon: Icon,
  tone = "primary",
  hint,
  to,
  loading = false,
}) {
  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className={`grid h-11 w-11 place-items-center rounded-xl ${TONES[tone] || TONES.primary}`}>
          {Icon ? <Icon className="h-5 w-5" /> : null}
        </div>
        {to ? (
          <ArrowUpRight className="h-4 w-4 text-slate-300 transition group-hover:text-primary-500" />
        ) : null}
      </div>
      <div className="mt-4">
        {loading ? (
          <div className="skeleton h-8 w-16" />
        ) : (
          <p className="text-2xl font-bold tracking-tight text-ink-950">{value ?? 0}</p>
        )}
        <p className="mt-1 text-sm font-medium text-slate-500">{label}</p>
        {hint ? <p className="mt-1 text-xs text-slate-400">{hint}</p> : null}
      </div>
    </>
  );

  const classes = "group card p-5 transition duration-300 hover:-translate-y-0.5 hover:shadow-lift";
  if (to) {
    return (
      <Link to={to} className={classes}>
        {content}
      </Link>
    );
  }
  return <div className={classes}>{content}</div>;
}
