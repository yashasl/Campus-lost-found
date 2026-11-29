import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Clock3,
  MessageSquareText,
  Search,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import PageHeader from "../../components/PageHeader";
import PageError from "../../components/PageError";
import EmptyState from "../../components/EmptyState";
import Pagination from "../../components/Pagination";
import { StatusBadge } from "../../components/StatusBadge";
import CategoryIcon, { CATEGORY_THEMES } from "../../components/CategoryIcon";
import { claimsApi } from "../../api/claims";
import { getErrorMessage, assetUrl } from "../../api/client";
import { formatDateTime, timeAgo } from "../../lib/format";

const FILTERS = [
  { value: "", label: "All claims" },
  { value: "pending", label: "Awaiting review" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Not approved" },
];

export default function MyClaims() {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setError(null);
    claimsApi
      .myClaims({ status: status || undefined, page, page_size: 10 })
      .then(({ data: payload }) => {
        if (!ignore) setData(payload);
      })
      .catch((requestError) => {
        if (!ignore) setError(requestError);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [page, refreshKey, status]);

  const claims = data?.items || [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Ownership claims"
        title="My claims"
        description="Track the ownership claims you have submitted. Proof of ownership is only visible to you and campus administrators."
        actions={
          <Link to="/app/items/found" className="btn btn-primary">
            <Search className="h-4 w-4" />
            Browse found items
          </Link>
        }
      />

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((filter) => {
          const active = status === filter.value;
          return (
            <button
              key={filter.value}
              type="button"
              onClick={() => {
                setStatus(filter.value);
                setPage(1);
              }}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                active
                  ? "border-primary-600 bg-primary-600 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
              }`}
            >
              {filter.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="card space-y-3 p-5">
              <div className="skeleton h-4 w-40" />
              <div className="skeleton h-6 w-2/3" />
              <div className="skeleton h-4 w-full" />
              <div className="skeleton h-4 w-1/2" />
            </div>
          ))}
        </div>
      ) : error ? (
        <PageError
          title="We couldn't load your claims"
          message={getErrorMessage(error)}
          onRetry={() => setRefreshKey((value) => value + 1)}
        />
      ) : claims.length ? (
        <>
          <div className="space-y-4">
            {claims.map((claim) => {
              const image = assetUrl(claim.found_item.image_url);
              return (
                <article key={claim.id} className="card overflow-hidden">
                  <div className="flex flex-col gap-4 p-5 sm:flex-row">
                    {image ? (
                      <img src={image} alt="" className="h-36 w-full rounded-xl object-cover sm:h-24 sm:w-28" />
                    ) : (
                      <span className={`grid h-36 w-full shrink-0 place-items-center rounded-xl sm:h-24 sm:w-28 ${CATEGORY_THEMES[claim.found_item.category] || CATEGORY_THEMES.Other}`}>
                        <CategoryIcon category={claim.found_item.category} className="h-9 w-9" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={claim.status} type="claim" />
                        <span className="text-[11px] font-medium text-slate-400">Claim #{claim.id}</span>
                      </div>
                      <Link
                        to={`/app/items/found/${claim.found_item.id}`}
                        className="mt-2 inline-flex items-center gap-1.5"
                      >
                        <h2 className="text-base font-semibold text-ink-950 hover:text-primary-700">
                          {claim.found_item.item_name}
                        </h2>
                        <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                      </Link>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays className="h-3.5 w-3.5" />
                          Submitted {formatDateTime(claim.created_at)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock3 className="h-3.5 w-3.5" />
                          Updated {timeAgo(claim.updated_at)}
                        </span>
                      </div>

                      {claim.status === "approved" ? (
                        <div className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-100 bg-emerald-50/70 p-3 text-xs leading-relaxed text-emerald-800">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                          <span>
                            Your claim was approved. An administrator will contact you to arrange a
                            safe collection. {claim.admin_remarks ? `Remarks: ${claim.admin_remarks}` : ""}
                          </span>
                        </div>
                      ) : claim.status === "rejected" ? (
                        <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-100 bg-rose-50/70 p-3 text-xs leading-relaxed text-rose-800">
                          <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                          <span>
                            This claim was not approved.
                            {claim.admin_remarks ? ` Administrator remarks: ${claim.admin_remarks}` : ""}
                          </span>
                        </div>
                      ) : (
                        <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-100 bg-amber-50/70 p-3 text-xs leading-relaxed text-amber-800">
                          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                          <span>
                            An administrator is reviewing your proof. You will receive a
                            notification when a decision is made.
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <details className="group border-t border-slate-100">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-5 py-3 text-xs font-semibold text-slate-500 transition hover:bg-slate-50">
                      <span className="inline-flex items-center gap-1.5">
                        <MessageSquareText className="h-3.5 w-3.5" />
                        Your proof of ownership
                      </span>
                      <ChevronDown className="h-4 w-4 transition group-open:rotate-180" />
                    </summary>
                    <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-4">
                      <p className="whitespace-pre-line text-sm leading-relaxed text-slate-600">
                        {claim.proof_description}
                      </p>
                      <p className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-400">
                        <BadgeCheck className="h-3.5 w-3.5" />
                        Private — visible only to you and administrators.
                        {claim.reviewer ? ` Reviewed by ${claim.reviewer.full_name}.` : ""}
                      </p>
                    </div>
                  </details>
                </article>
              );
            })}
          </div>
          <Pagination page={data.page} pages={data.pages} onChange={setPage} />
        </>
      ) : (
        <EmptyState
          icon={BadgeCheck}
          title="No claims here yet"
          description={
            status
              ? "No claims match this filter. Try another status."
              : "When you find a found item that belongs to you, submit an ownership claim to start the recovery process."
          }
          action={
            status ? (
              <button type="button" onClick={() => setStatus("")} className="btn btn-secondary">Clear filter</button>
            ) : (
              <Link to="/app/items/found" className="btn btn-primary">Browse found items</Link>
            )
          }
        />
      )}
    </div>
  );
}
