import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  BellRing,
  Check,
  CheckCircle2,
  FilePlus2,
  HandHeart,
  LayoutDashboard,
  MapPin,
  Menu,
  PackageCheck,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import Logo from "../components/Logo";
import CategoryIcon, { CATEGORY_THEMES } from "../components/CategoryIcon";
import { useAuth } from "../context/AuthContext";
import { usersApi } from "../api/users";
import { assetUrl } from "../api/client";
import { formatDate } from "../lib/format";

const FEATURES = [
  {
    icon: FilePlus2,
    title: "Report in seconds",
    text: "Create a detailed lost or found report with photos, dates, locations and private identifying details.",
    tone: "bg-primary-50 text-primary-600",
  },
  {
    icon: Search,
    title: "Search every listing",
    text: "Filter by keyword, category, campus location, date range and status to find the right item fast.",
    tone: "bg-sky-50 text-sky-600",
  },
  {
    icon: Sparkles,
    title: "Potential matches",
    text: "A transparent matching score compares categories, names, descriptions, locations and dates.",
    tone: "bg-amber-50 text-amber-600",
  },
  {
    icon: ShieldCheck,
    title: "Verified ownership",
    text: "Ownership claims are reviewed by administrators before any item is handed over.",
    tone: "bg-emerald-50 text-emerald-600",
  },
  {
    icon: BellRing,
    title: "Helpful notifications",
    text: "Stay updated on matches, claim decisions, moderation outcomes and confirmed recoveries.",
    tone: "bg-rose-50 text-rose-600",
  },
  {
    icon: LayoutDashboard,
    title: "Admin oversight",
    text: "Moderators get live statistics, listing controls, user management and a complete claim queue.",
    tone: "bg-violet-50 text-violet-600",
  },
];

const STEPS = [
  {
    number: "01",
    title: "Report it",
    text: "Describe the item, add a photo if you have one, and keep sensitive details private.",
  },
  {
    number: "02",
    title: "Find the match",
    text: "Browse the feed or review potential matches generated from campus-wide reports.",
  },
  {
    number: "03",
    title: "Claim & recover",
    text: "Submit proof of ownership. Once an administrator verifies it, arrange the handover.",
  },
];

export default function Landing() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    usersApi
      .publicStats()
      .then(({ data }) => setStats(data))
      .catch(() => setStats(null));
  }, []);

  const dashboardHref = user?.role === "admin" ? "/admin" : "/app/dashboard";
  const recentFound = stats?.recent_found || [];
  const metrics = [
    { label: "Active campus members", value: stats?.active_members },
    { label: "Open lost reports", value: stats?.total_lost_items },
    { label: "Open found reports", value: stats?.total_found_items },
    { label: "Items reunited", value: stats?.recovered_items },
  ];

  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-50 border-b border-slate-200/70 bg-white/85 backdrop-blur">
        <div className="container-page flex h-16 items-center justify-between gap-4">
          <Logo />
          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <a href="#features" className="transition hover:text-primary-600">Features</a>
            <a href="#how-it-works" className="transition hover:text-primary-600">How it works</a>
            <a href="#privacy" className="transition hover:text-primary-600">Privacy</a>
            {user ? (
              <Link to={dashboardHref} className="transition hover:text-primary-600">Dashboard</Link>
            ) : null}
          </nav>
          <div className="hidden items-center gap-2 md:flex">
            {user ? (
              <Link to={dashboardHref} className="btn btn-primary">
                Open dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost">Sign in</Link>
                <Link to="/signup" className="btn btn-primary">
                  Get started
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen((value) => !value)}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
        {mobileOpen ? (
          <div className="border-t border-slate-100 bg-white px-4 py-4 md:hidden">
            <nav className="flex flex-col gap-1 text-sm font-medium text-slate-700">
              <a href="#features" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 hover:bg-slate-50">Features</a>
              <a href="#how-it-works" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 hover:bg-slate-50">How it works</a>
              <a href="#privacy" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 hover:bg-slate-50">Privacy</a>
            </nav>
            <div className="mt-3 flex gap-2">
              {user ? (
                <Link to={dashboardHref} className="btn btn-primary flex-1">Open dashboard</Link>
              ) : (
                <>
                  <Link to="/login" className="btn btn-secondary flex-1">Sign in</Link>
                  <Link to="/signup" className="btn btn-primary flex-1">Get started</Link>
                </>
              )}
            </div>
          </div>
        ) : null}
      </header>

      <main>
        <section className="relative overflow-hidden bg-hero-glow">
          <div className="absolute inset-0 bg-grid opacity-60" />
          <div className="container-page relative py-16 sm:py-20 lg:py-24">
            <div className="grid items-center gap-14 lg:grid-cols-[1.05fr_0.95fr]">
              <div className="animate-fade-in">
                <span className="inline-flex items-center gap-2 rounded-full border border-primary-200 bg-white/80 px-3.5 py-1.5 text-xs font-semibold text-primary-700 shadow-sm">
                  <Sparkles className="h-3.5 w-3.5" />
                  Built for campus life
                </span>
                <h1 className="mt-6 max-w-2xl text-4xl font-extrabold leading-[1.08] tracking-tight text-ink-950 sm:text-5xl lg:text-6xl">
                  Lost something?
                  <span className="block bg-gradient-to-r from-primary-600 via-primary-500 to-indigo-400 bg-clip-text text-transparent">
                    Let&apos;s bring it back.
                  </span>
                </h1>
                <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                  One trusted place to report lost belongings, register found items and verify
                  ownership across campus — with private details kept private.
                </p>
                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                  <Link to={user ? "/app/report/lost" : "/login"} className="btn btn-primary px-5 py-3">
                    <FilePlus2 className="h-4 w-4" />
                    Report a lost item
                  </Link>
                  <Link to={user ? "/app/items/found" : "/login"} className="btn btn-secondary px-5 py-3">
                    <Search className="h-4 w-4" />
                    Browse found items
                  </Link>
                </div>
                <div className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-slate-500">
                  {["Verified claims", "Admin moderation", "Private details protected"].map((point) => (
                    <span key={point} className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                      {point}
                    </span>
                  ))}
                </div>
              </div>

              <div className="relative mx-auto w-full max-w-lg">
                <div className="absolute -inset-8 rounded-[2.5rem] bg-primary-600/10 blur-2xl" />
                <div className="relative card overflow-hidden p-5 sm:p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Live campus feed
                      </p>
                      <h2 className="mt-1 text-lg font-bold text-ink-950">Recently found</h2>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                      Updated
                    </span>
                  </div>

                  <div className="mt-5 space-y-3">
                    {recentFound.length ? (
                      recentFound.map((item) => {
                        const image = assetUrl(item.image_url);
                        return (
                          <Link
                            key={item.id}
                            to={user ? `/app/items/found/${item.id}` : "/login"}
                            className="group flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 transition hover:border-primary-200 hover:bg-white"
                          >
                            {image ? (
                              <img src={image} alt="" className="h-12 w-12 rounded-lg object-cover" />
                            ) : (
                              <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-lg ${CATEGORY_THEMES[item.category] || CATEGORY_THEMES.Other}`}>
                                <CategoryIcon category={item.category} className="h-6 w-6" />
                              </span>
                            )}
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-semibold text-ink-950 group-hover:text-primary-700">
                                {item.item_name}
                              </span>
                              <span className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                                <MapPin className="h-3 w-3" />
                                <span className="truncate">{item.found_location}</span>
                              </span>
                            </span>
                            <span className="text-[11px] font-medium text-slate-400">
                              {formatDate(item.found_date)}
                            </span>
                          </Link>
                        );
                      })
                    ) : (
                      <div className="flex flex-col items-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-5 py-10 text-center">
                        <PackageCheck className="h-8 w-8 text-slate-300" />
                        <p className="mt-2 text-sm font-semibold text-slate-600">No found items yet</p>
                        <p className="mt-1 text-xs text-slate-400">
                          Approved found reports will appear here.
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="mt-5 flex items-center justify-between rounded-xl bg-ink-950 px-4 py-3 text-white">
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-8 w-8 place-items-center rounded-lg bg-white/10">
                        <BadgeCheck className="h-4 w-4 text-emerald-300" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold">
                          {stats ? `${stats.recovered_items} items reunited` : "Items reunited"}
                        </p>
                        <p className="text-[11px] text-slate-400">Verified by campus administrators</p>
                      </div>
                    </div>
                    <ShieldCheck className="h-5 w-5 text-slate-500" />
                  </div>
                </div>

                <div className="absolute -left-4 -top-12 hidden items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-lift sm:flex">
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-amber-50 text-amber-600">
                    <Sparkles className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Smart matching</p>
                    <p className="text-xs font-semibold text-ink-950">Potential matches surfaced</p>
                  </div>
                </div>

                <div className="absolute -bottom-12 -right-2 hidden items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-lift sm:flex">
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-50 text-emerald-600">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Claim review</p>
                    <p className="text-xs font-semibold text-ink-950">Ownership verified first</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-16 grid grid-cols-2 gap-4 rounded-2xl border border-slate-200/80 bg-white/70 p-5 backdrop-blur sm:mt-20 sm:grid-cols-4 sm:p-6">
              {metrics.map((metric) => (
                <div key={metric.label} className="text-center sm:text-left">
                  <p className="text-2xl font-extrabold tracking-tight text-ink-950 sm:text-3xl">
                    {metric.value ?? "—"}
                  </p>
                  <p className="mt-1 text-xs font-medium text-slate-500">{metric.label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="features" className="container-page py-20 sm:py-24">
          <div className="max-w-2xl">
            <p className="section-eyebrow">Everything in one place</p>
            <h2 className="section-title">A calmer way to recover lost belongings.</h2>
            <p className="section-copy">
              Purpose-built workflows replace scattered group chats and notice boards, while
              keeping sensitive information out of public view.
            </p>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <div key={feature.title} className="card card-hover p-6">
                  <div className={`grid h-11 w-11 place-items-center rounded-xl ${feature.tone}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-ink-950">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-500">{feature.text}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section id="how-it-works" className="border-y border-slate-100 bg-slate-50/70">
          <div className="container-page py-20 sm:py-24">
            <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
              <div>
                <p className="section-eyebrow">How it works</p>
                <h2 className="section-title">From lost to found in three steps.</h2>
                <p className="section-copy">
                  Whether you lost a laptop or handed in a set of keys, the process is the same:
                  report, match, verify.
                </p>
                <Link to={user ? "/app/dashboard" : "/login"} className="btn btn-dark mt-6">
                  {user ? "Go to your dashboard" : "Create an account"}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
              <div className="space-y-4">
                {STEPS.map((step) => (
                  <div key={step.number} className="card flex gap-5 p-6">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-primary-600 text-sm font-extrabold text-white">
                      {step.number}
                    </span>
                    <div>
                      <h3 className="text-base font-semibold text-ink-950">{step.title}</h3>
                      <p className="mt-1 text-sm leading-relaxed text-slate-500">{step.text}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="privacy" className="container-page py-20 sm:py-24">
          <div className="overflow-hidden rounded-3xl bg-ink-950 text-white">
            <div className="grid gap-10 p-8 sm:p-12 lg:grid-cols-2 lg:items-center">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Privacy by design
                </span>
                <h2 className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl">
                  Sensitive details never go public.
                </h2>
                <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-400 sm:text-base">
                  A photo of an ID card or a serial number should not be visible to everyone.
                  Identifying details and ownership proof are only shown to the right people.
                </p>
                <ul className="mt-7 space-y-3">
                  {[
                    "Private identifying details stay hidden from public listings.",
                    "Ownership proof is visible only to the claimant and administrators.",
                    "Administrators review every claim before a handover is arranged.",
                    "Image uploads are validated and re-encoded on the server.",
                  ].map((point) => (
                    <li key={point} className="flex items-start gap-3 text-sm text-slate-300">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      {point}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="space-y-3">
                <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-5 backdrop-blur">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Claim review</span>
                    <span className="badge bg-emerald-400/10 text-emerald-300 ring-emerald-400/20">Approved</span>
                  </div>
                  <p className="mt-4 text-sm font-semibold text-white">Student ID card · Central Library</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    “The card has a blue lanyard and my student number ends in 4821.”
                  </p>
                  <div className="mt-4 flex items-center gap-2 border-t border-white/10 pt-4">
                    <span className="grid h-8 w-8 place-items-center rounded-full bg-primary-500/20 text-primary-200">
                      <ShieldCheck className="h-4 w-4" />
                    </span>
                    <p className="text-xs text-slate-400">Reviewed by a campus administrator</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] p-4">
                  <span className="grid h-9 w-9 place-items-center rounded-lg bg-amber-400/10 text-amber-300">
                    <HandHeart className="h-4 w-4" />
                  </span>
                  <p className="text-xs leading-relaxed text-slate-400">
                    A small act of honesty can make someone&apos;s whole week.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="container-page pb-20 sm:pb-24">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary-600 via-primary-700 to-indigo-800 px-6 py-14 text-center text-white sm:px-12">
            <div className="absolute inset-0 bg-grid opacity-20" />
            <div className="relative mx-auto max-w-2xl">
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                Help your campus lose less.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-primary-100 sm:text-base">
                Join students and faculty who use Campus Lost &amp; Found to return what matters.
              </p>
              <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
                <Link to={user ? "/app/report/found" : "/login"} className="btn bg-white px-5 py-3 text-primary-700 hover:bg-primary-50">
                  Report a found item
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link to={user ? "/app/items/lost" : "/login"} className="btn border border-white/30 px-5 py-3 text-white hover:bg-white/10">
                  Browse lost items
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="container-page flex flex-col gap-6 py-10 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Logo />
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-500">
              A centralized lost &amp; found platform for the campus community.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-medium text-slate-500">
            <a href="#features" className="hover:text-primary-600">Features</a>
            <a href="#how-it-works" className="hover:text-primary-600">How it works</a>
            <a href="#privacy" className="hover:text-primary-600">Privacy</a>
            <Link to="/login" className="hover:text-primary-600">Sign in</Link>
          </div>
        </div>
        <div className="border-t border-slate-100">
          <div className="container-page py-5 text-xs text-slate-400">
            © {new Date().getFullYear()} Campus Lost &amp; Found. Built for the campus community.
          </div>
        </div>
      </footer>
    </div>
  );
}
