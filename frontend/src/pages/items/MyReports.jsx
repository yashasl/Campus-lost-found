import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowUpRight,
  CalendarDays,
  ClipboardList,
  Edit3,
  FilePlus2,
  MapPin,
  PackageCheck,
  PackageSearch,
  Trash2,
} from "lucide-react";
import PageHeader from "../../components/PageHeader";
import PageError from "../../components/PageError";
import EmptyState from "../../components/EmptyState";
import Pagination from "../../components/Pagination";
import ConfirmDialog from "../../components/ConfirmDialog";
import { StatusBadge } from "../../components/StatusBadge";
import CategoryIcon, { CATEGORY_THEMES } from "../../components/CategoryIcon";
import { Spinner } from "../../components/Spinner";
import { useToast } from "../../context/ToastContext";
import { getErrorMessage, assetUrl } from "../../api/client";
import { lostApi, foundApi } from "../../api/items";
import { formatDate, formatDateTime } from "../../lib/format";

const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "pending", label: "Pending review" },
  { value: "approved", label: "Published" },
  { value: "rejected", label: "Rejected" },
  { value: "claimed", label: "Claim in progress" },
  { value: "recovered", label: "Recovered" },
];

export default function MyReports() {
  const [searchParams, setSearchParams] = useSearchParams();
  const type = searchParams.get("type") === "found" ? "found" : "lost";
  const isLost = type === "lost";
  const api = isLost ? lostApi : foundApi;
  const toast = useToast();
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setError(null);
    api
      .list({ mine: true, status: status || undefined, page, page_size: 10 })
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
  }, [api, page, refreshKey, status]);

  const switchType = (nextType) => {
    setPage(1);
    setStatus("");
    setSearchParams({ type: nextType });
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.remove(deleteTarget.id);
      toast.success("Report deleted", "The item report has been removed.");
      setDeleteTarget(null);
      setRefreshKey((value) => value + 1);
    } catch (requestError) {
      toast.error("Unable to delete report", getErrorMessage(requestError));
    } finally {
      setDeleting(false);
    }
  };

  const items = data?.items || [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Your activity"
        title="My reports"
        description="Manage the lost and found items you have reported. Pending reports become visible once approved."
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

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          {[
            { value: "lost", label: "Lost reports", icon: PackageSearch },
            { value: "found", label: "Found reports", icon: PackageCheck },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = type === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => switchType(tab.value)}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                  active ? "bg-primary-600 text-white shadow-sm" : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <select
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
          className="input sm:w-52"
          aria-label="Filter by status"
        >
          {STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="card flex gap-4 p-4">
              <div className="skeleton h-20 w-24 shrink-0" />
              <div className="flex-1 space-y-3 py-1">
                <div className="skeleton h-4 w-1/3" />
                <div className="skeleton h-3 w-2/3" />
                <div className="skeleton h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <PageError
          title="We couldn't load your reports"
          message="Please check your connection and try again."
          onRetry={() => setRefreshKey((value) => value + 1)}
        />
      ) : items.length ? (
        <>
          <div className="space-y-3">
            {items.map((item) => {
              const image = assetUrl(item.image_url);
              const location = isLost ? item.lost_location : item.found_location;
              const itemDate = isLost ? item.lost_date : item.found_date;
              const canEdit =
                !["claimed", "recovered"].includes(item.status) &&
                (isLost || item.claim_count === 0);
              const canDelete = canEdit;
              return (
                <article key={item.id} className="card p-4 transition hover:shadow-lift sm:p-5">
                  <div className="flex flex-col gap-4 sm:flex-row">
                    {image ? (
                      <img src={image} alt="" className="h-40 w-full rounded-xl object-cover sm:h-24 sm:w-28" />
                    ) : (
                      <span className={`grid h-40 w-full shrink-0 place-items-center rounded-xl sm:h-24 sm:w-28 ${CATEGORY_THEMES[item.category] || CATEGORY_THEMES.Other}`}>
                        <CategoryIcon category={item.category} className="h-9 w-9" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={item.status} />
                        <span className={`badge ${isLost ? "bg-rose-50 text-rose-700 ring-rose-600/20" : "bg-emerald-50 text-emerald-700 ring-emerald-600/20"}`}>
                          {isLost ? "Lost" : "Found"}
                        </span>
                        {!isLost && item.claim_count > 0 ? (
                          <span className="badge bg-slate-100 text-slate-600 ring-slate-500/20">
                            {item.claim_count} {item.claim_count === 1 ? "claim" : "claims"}
                          </span>
                        ) : null}
                      </div>
                      <Link to={`/app/items/${type}/${item.id}`} className="mt-2 inline-flex items-center gap-1.5">
                        <h2 className="text-base font-semibold text-ink-950 hover:text-primary-700">{item.item_name}</h2>
                        <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                      </Link>
                      <p className="mt-1 line-clamp-1 text-sm text-slate-500">{item.description}</p>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{location}</span>
                        <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{formatDate(itemDate)}</span>
                        <span className="text-slate-400">Submitted {formatDateTime(item.created_at)}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 sm:flex-col sm:items-end sm:justify-center">
                      <Link to={`/app/items/${type}/${item.id}`} className="btn btn-secondary btn-sm">
                        View
                      </Link>
                      {canEdit ? (
                        <Link to={`/app/items/${type}/${item.id}/edit`} className="btn btn-secondary btn-sm">
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </Link>
                      ) : null}
                      {canDelete ? (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          className="btn btn-secondary btn-sm text-rose-600 hover:border-rose-200 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      ) : null}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          <Pagination page={data.page} pages={data.pages} onChange={setPage} />
        </>
      ) : (
        <EmptyState
          icon={ClipboardList}
          title={isLost ? "No lost reports yet" : "No found reports yet"}
          description={
            status
              ? "No reports match this status. Try a different filter."
              : isLost
                ? "Report a lost item so the campus community can help you find it."
                : "Handed something in? Report it so the owner can find it."
          }
          action={
            status ? (
              <button type="button" onClick={() => setStatus("")} className="btn btn-secondary">Clear filter</button>
            ) : (
              <Link to={isLost ? "/app/report/lost" : "/app/report/found"} className="btn btn-primary">
                {isLost ? "Report a lost item" : "Report a found item"}
              </Link>
            )
          }
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this report?"
        description={`“${deleteTarget?.item_name || "This report"}” will be permanently removed. This action cannot be undone.`}
        confirmLabel="Delete report"
        loading={deleting}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      >
        {deleting ? (
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Spinner className="h-4 w-4" /> Removing report…
          </div>
        ) : null}
      </ConfirmDialog>
    </div>
  );
}
