import { Link } from "react-router-dom";
import { ArrowLeft, BellRing, Search, ShieldCheck } from "lucide-react";
import Logo from "../components/Logo";

const POINTS = [
  {
    icon: Search,
    title: "Search every report",
    text: "Filter lost and found listings by category, date and campus location.",
  },
  {
    icon: ShieldCheck,
    title: "Verified ownership",
    text: "Claims are reviewed by administrators before an item is handed over.",
  },
  {
    icon: BellRing,
    title: "Never miss a match",
    text: "Get notified when a found report looks like the item you lost.",
  },
];

export default function AuthLayout({ children }) {
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden bg-ink-950 lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 bg-grid opacity-40" />
        <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-primary-600/30 blur-3xl" />
        <div className="absolute -bottom-40 right-0 h-96 w-96 rounded-full bg-amber-400/10 blur-3xl" />

        <div className="relative z-10 p-10 xl:p-14">
          <Logo light />
          <div className="mt-16 max-w-lg">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary-300">
              Campus Lost &amp; Found
            </p>
            <h2 className="mt-4 text-4xl font-bold leading-tight tracking-tight text-white xl:text-5xl">
              Reconnect with what matters.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-400">
              A single, trusted place for students, faculty and administrators to report lost
              belongings and return found items.
            </p>
          </div>

          <div className="mt-12 space-y-5">
            {POINTS.map((point) => {
              const Icon = point.icon;
              return (
                <div key={point.title} className="flex items-start gap-4">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/5 text-primary-300">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">{point.title}</p>
                    <p className="mt-0.5 max-w-sm text-sm leading-relaxed text-slate-400">
                      {point.text}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative z-10 border-t border-white/10 p-10 xl:p-14">
          <p className="text-sm text-slate-500">
            Built for students, faculty and campus administrators.
          </p>
        </div>
      </div>

      <div className="flex min-h-screen flex-col bg-slate-50/70">
        <div className="flex items-center justify-between px-5 py-5 sm:px-8">
          <div className="lg:hidden">
            <Logo />
          </div>
          <Link
            to="/"
            className="ml-auto inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-primary-600"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to home
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center px-5 pb-12 pt-4 sm:px-8">
          <div className="w-full max-w-md animate-fade-in">{children}</div>
        </div>
      </div>
    </div>
  );
}
