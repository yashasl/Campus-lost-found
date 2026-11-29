import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  Bell,
  BellRing,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  FilePlus2,
  PackageCheck,
  PackageSearch,
  Sparkles,
} from "lucide-react";
import PageHeader from "../components/PageHeader";
import StatCard from "../components/StatCard";
import EmptyState from "../components/EmptyState";
import PageError from "../components/PageError";
import { StatusBadge } from "../components/StatusBadge";
import CategoryIcon, { CATEGORY_THEMES } from "../components/CategoryIcon";
import { useAuth } from "../context/AuthContext";
import { usersApi } from "../api/users";
import { assetUrl } from "../api/client";
import { formatDateTime, timeAgo } from "../lib/format";

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="skeleton h-16 w-full max-w-xl" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="card p-5">
            <div className="skeleton h-11 w-11" />
            <div className="skeleton mt-4 h-8 w-16" />
            <div className="skeleton mt-2 h-4 w-28" />
          </div>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card space-y-4 p-6 lg:col-span-2">
          <div className="skeleton h-6 w-40" />
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="skeleton h-16 w-full" />
          ))}
        </div>
        <div className="card space-y-4 p-6">
          <div className="skeleton h-6 w-32" />
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="skeleton h-14 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    usersApi
      .dashboard()
      .then(({ data: payload }) => setData(payload))
      .catch((requestError) => setError(requestError))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) return <DashboardSkeleton />;
  if (error && !data) {
    return <PageError message="We couldn't load your dashboard. Please try again." onRetry={load} />;
  }

  const stats = data.stats;
  const firstName = user?.full_name?.split(" ")[0] || "there";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Your dashboard"
        title={`Hello, ${firstName}.`}
        description="Track your reports, follow ownership claims and see what is happening around campus."
        actions={
          <>
            <Link to="/app/report/lost" className="btn btn-secondary">
              <FilePlus2 className="h-4 w-4" />
              Report lost
            </Link>
            <Link to="/app/report/found" className="btn btn-primary">
              <PackageCheck className="h-4 w-4" />
              Report found
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Lost reports" value={stats.lost_reports} icon={PackageSearch} tone="rose" to="/app/my-reports?type=lost" hint="Items you have reported lost" />
        <StatCard label="Found reports" value={stats.found_reports} icon={PackageCheck} tone="emerald" to="/app/my-reports?type=found" hint="Items you have handed in" />
        <StatCard label="Pending claims" value={stats.pending_claims} icon={BadgeCheck} tone="amber" to="/app/my-claims" hint="Awaiting administrator review" />
        <StatCard label="Unread notifications" value={stats.unread_notifications} icon={Bell} tone="sky" to="/app/notifications" hint="Matches, claims and updates" />
      </div>

      {stats.potential_matches > 0 ? (
        <Link
          to="/app/my-reports"
          className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 to-white p-4 transition hover:border-amber-300 sm:flex-row sm:items-center"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-600">
            <Sparkles className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-amber-950">
              {stats.potential_matches} potential {stats.potential_matches === 1 ? "match" : "matches"} found
            </p>
            <p className="mt-0.5 text-xs text-amber-800/80">
              Open your reports to review items that may belong to you. These are suggestions, not confirmed ownership.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
            Review matches <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </Link>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-ink-950">Recent reports</h2>
                <p className="text-xs text-slate-500">Your latest lost and found submissions</p>
              </div>
              <Link to="/app/my-reports" className="text-xs font-semibold text-primary-600 hover:text-primary-700">
                View all
              </Link>
            </div>
            {data.recent_items.length ? (
              <div className="divide-y divide-slate-100">
                {data.recent_items.map((item) => {
                  const image = assetUrl(item.image_url);
                  return (
                    <Link
                      key={`${item.item_type}-${item.id}`}
                      to={`/app/items/${item.item_type}/${item.id}`}
                      className="flex items-center gap-3.5 px-5 py-3.5 transition hover:bg-slate-50"
                    >
                      {image ? (
                        <img src={image} alt="" className="h-11 w-11 rounded-xl object-cover" />
                      ) : (
                        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${CATEGORY_THEMES[item.item_type === "lost" ? "Other" : "Other"]}`}>
                          <ClipboardList className="h-5 w-5" />
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-ink-950">{item.item_name}</p>
                        <p className="mt-0.5 text-xs capitalize text-slate-500">
                          {item.item_type} report · {formatDateTime(item.created_at)}
                        </p>
                      </div>
                      <StatusBadge status={item.status} />
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="p-5">
                <EmptyState
                  icon={ClipboardList}
                  title="No reports yet"
                  description="When you report a lost or found item, it will appear here."
                  action={
                    <Link to="/app/report/lost" className="btn btn-primary btn-sm">
                      Create your first report
                    </Link>
                  }
                  className="py-10"
                />
              </div>
            )}
          </section>

          <section className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-ink-950">Recent claims</h2>
                <p className="text-xs text-slate-500">Ownership claims you have submitted</p>
              </div>
              <Link to="/app/my-claims" className="text-xs font-semibold text-primary-600 hover:text-primary-700">
                View all
              </Link>
            </div>
            {data.recent_claims.length ? (
              <div className="divide-y divide-slate-100">
                {data.recent_claims.map((claim) => (
                  <div key={claim.id} className="flex items-center gap-3.5 px-5 py-3.5">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary-50 text-primary-600">
                      <BadgeCheck className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink-950">{claim.found_item.item_name}</p>
                      <p className="mt-0.5 text-xs text-slate-500">Submitted {timeAgo(claim.created_at)}</p>
                    </div>
                    <StatusBadge status={claim.status} type="claim" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="px-5 py-8 text-center text-sm text-slate-500">
                No claims yet. Browse found items to see if something belongs to you.
                <div className="mt-3">
                  <Link to="/app/items/found" className="btn btn-secondary btn-sm">Browse found items</Link>
                </div>
              </div>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <section className="card p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-ink-950">Your impact</h2>
              <CheckCircle2 className="h-5 w-5 text-emerald-500" />
            </div>
            <div className="mt-4 space-y-3">
              {[
                { label: "Approved claims", value: stats.approved_claims, tone: "text-emerald-600" },
                { label: "Items recovered", value: stats.recovered_items, tone: "text-teal-600" },
                { label: "Total claims", value: stats.total_claims, tone: "text-slate-700" },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5">
                  <span className="text-xs font-medium text-slate-500">{row.label}</span>
                  <span className={`text-sm font-bold ${row.tone}`}>{row.value}</span>
                </div>
              ))}
            </div>
            <Link to="/app/my-claims" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-primary-600 hover:text-primary-700">
              Manage claims <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </section>

          <section className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div className="flex items-center gap-2">
                <BellRing className="h-4 w-4 text-primary-600" />
                <h2 className="text-base font-semibold text-ink-950">Notifications</h2>
              </div>
              <Link to="/app/notifications" className="text-xs font-semibold text-primary-600 hover:text-primary-700">
                View all
              </Link>
            </div>
            {data.recent_notifications.length ? (
              <div className="divide-y divide-slate-100">
                {data.recent_notifications.slice(0, 4).map((notification) => (
                  <Link
                    key={notification.id}
                    to="/app/notifications"
                    className="block px-5 py-3 transition hover:bg-slate-50"
                  >
                    <div className="flex items-start gap-2">
                      {!notification.is_read ? (
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary-500" />
                      ) : null}
                      <div className={notification.is_read ? "pl-3.5" : ""}>
                        <p className="text-xs font-semibold text-ink-950">{notification.title}</p>
                        <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-slate-500">
                          {notification.message}
                        </p>
                        <p className="mt-1 text-[10px] text-slate-400">{timeAgo(notification.created_at)}</p>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="px-5 py-8 text-center">
                <Bell className="mx-auto h-6 w-6 text-slate-300" />
                <p className="mt-2 text-xs text-slate-500">You&apos;re all caught up.</p>
              </div>
            )}
          </section>

          <section className="rounded-2xl bg-ink-950 p-5 text-white">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-primary-300" />
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Campus tip</p>
            </div>
            <p className="mt-3 text-sm font-semibold">Check potential matches early.</p>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Matches are ranked by category, name, description, location and date. Review them in
              your reports before submitting a claim.
            </p>
            <Link to="/app/items/found" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-primary-300 hover:text-primary-200">
              Browse found items <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}
