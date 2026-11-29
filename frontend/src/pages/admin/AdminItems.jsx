import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  CheckCircle2,
  PackageCheck,
  PackageSearch,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import PageHeader from "../../components/PageHeader";
import PageError from "../../components/PageError";
import EmptyState from "../../components/EmptyState";
import Pagination from "../../components/Pagination";
import ConfirmDialog from "../../components/ConfirmDialog";
import { StatusBadge } from "../../components/StatusBadge";
import CategoryIcon, { CATEGORY_THEMES } from "../../components/CategoryIcon";
import Avatar from "../../components/Avatar";
import { Spinner } from "../../components/Spinner";
import { useToast } from "../../context/ToastContext";
import { adminApi } from "../../api/admin";
import { getErrorMessage, assetUrl } from "../../api/client";
import { formatDate, truncate } from "../../lib/format";
import { useDebounce } from "../../hooks/useDebounce";

const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "pending", label: "Pending review" },
  { value: "approved", label: "Published" },
  { value: "rejected", label: "Rejected" },
  { value: "claimed", label: "Claim in progress" },
  { value: "recovered", label: "Recovered" },
];

const TYPE_OPTIONS = [
  { value: "all", label: "All reports" },
  { value: "lost", label: "Lost reports" },
  { value: "found", label: "Found reports" },
];

const ACTION_COPY = {
  approve: {
    title: "Approve this report?",
    description: "The report will be published to the campus feed and may generate potential matches.",
    confirm: "Approve report",
    tone: "primary",
  },
  reject: {
    title: "Reject this report?",
    description: "The report will not be published. The owner will be notified with your remarks.",
    confirm: "Reject report",
    tone: "danger",
  },
  recover: {
    title: "Mark this item as recovered?",
    description: "This confirms a successful return and notifies the owner and any approved claimant.",
    confirm: "Mark recovered",
    tone: "primary",
  },
  delete: {
    title: "Delete this report?",
    description: "This permanently removes the report, its matches and any linked claims. This cannot be undone.",
    confirm: "Delete report",
    tone: "danger",
  },
};

export default function AdminItems() {
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const [q, setQ] = useState("");
  const [type, setType] = useState(() => {
    const value = searchParams.get("type");
    return ["lost", "found"].includes(value) ? value : "all";
  });
  const [status, setStatus] = useState(() => {
    const value = searchParams.get("status");
    return STATUS_OPTIONS.some((option) => option.value === value) ? value : "";
  });
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [action, setAction] = useState(null);
  const [remarks, setRemarks] = useState("");
  const [actionError, setActionError] = useState("");
  const [working, setWorking] = useState(false);
  const debouncedQ = useDebounce(q, 350);

  useEffect(() => {
    const nextType = searchParams.get("type");
    const nextStatus = searchParams.get("status");
    if (["lost", "found"].includes(nextType)) setType(nextType);
    if (STATUS_OPTIONS.some((option) => option.value === nextStatus)) setStatus(nextStatus);
    setPage(1);
  }, [searchParams]);

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setError(null);
    adminApi
      .items({
        item_type: type,
        status: status || undefined,
        q: debouncedQ.trim() || undefined,
        page,
        page_size: 15,
      })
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
  }, [debouncedQ, page, refreshKey, status, type]);

  const openAction = (kind, item) => {
    setAction({ kind, item });
    setRemarks("");
    setActionError("");
  };

  const closeAction = () => {
    if (working) return;
    setAction(null);
    setRemarks("");
    setActionError("");
  };

  const runAction = async () => {
    if (!action) return;
    const { kind, item } = action;
    if (kind === "reject" && remarks.trim().length < 5) {
      setActionError("Please add a short reason for the owner (at least 5 characters).");
      return;
    }
    setWorking(true);
    setActionError("");
    try {
      if (kind === "approve") {
        await adminApi.approveItem(item.id, item.item_type);
      } else if (kind === "reject") {
        await adminApi.rejectItem(item.id, item.item_type, remarks.trim());
      } else if (kind === "recover") {
        await adminApi.recoverItem(item.id, item.item_type);
      } else if (kind === "delete") {
        await adminApi.deleteItem(item.id, item.item_type);
      }
      toast.success(
        kind === "approve" ? "Report approved" : kind === "reject" ? "Report rejected" : kind === "recover" ? "Item recovered" : "Report deleted",
        `“${item.item_name}” has been updated.`
      );
      setAction(null);
      setRemarks("");
      setRefreshKey((value) => value + 1);
    } catch (requestError) {
      setActionError(getErrorMessage(requestError));
    } finally {
      setWorking(false);
    }
  };

  const items = data?.items || [];
  const copy = action ? ACTION_COPY[action.kind] : ACTION_COPY.approve;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Items & reports"
        description="Approve, reject and manage every lost and found report. Sensitive identifying details remain hidden from public listings."
        actions={
          <Link to="/admin/claims" className="btn btn-secondary">
            <ShieldCheck className="h-4 w-4" />
            Ownership claims
          </Link>
        }
      />

      <section className="card p-4">
        <div className="flex flex-col gap-3 lg:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={q}
              onChange={(event) => {
                setQ(event.target.value);
                setPage(1);
              }}
              placeholder="Search reports by item name…"
              className="input pl-10"
              aria-label="Search reports"
            />
          </div>
          <select
            value={type}
            onChange={(event) => {
              setType(event.target.value);
              setPage(1);
            }}
            className="input lg:w-44"
            aria-label="Filter by report type"
          >
            {TYPE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            className="input lg:w-44"
            aria-label="Filter by report status"
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-500">
          {loading ? "Loading reports…" : `${data?.total ?? 0} ${data?.total === 1 ? "report" : "reports"}`}
        </p>
        <div className="flex gap-2">
          <Link to="/admin/items?status=pending" className="text-xs font-semibold text-amber-600 hover:text-amber-700">
            Pending queue
          </Link>
          <span className="text-slate-300">·</span>
          <button
            type="button"
            onClick={() => {
              setQ("");
              setType("all");
              setStatus("");
              setPage(1);
            }}
            className="text-xs font-semibold text-slate-500 hover:text-primary-600"
          >
            Reset filters
          </button>
        </div>
      </div>

      {loading ? (
        <div className="card p-6">
          <div className="space-y-4">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="skeleton h-14 w-full" />
            ))}
          </div>
        </div>
      ) : error ? (
        <PageError title="We couldn't load reports" message={getErrorMessage(error)} onRetry={() => setRefreshKey((value) => value + 1)} />
      ) : items.length ? (
        <>
          <div className="table-wrap">
            <table className="table-base">
              <thead>
                <tr>
                  <th className="table-th">Item</th>
                  <th className="table-th">Type</th>
                  <th className="table-th">Reported by</th>
                  <th className="table-th">Item date</th>
                  <th className="table-th">Status</th>
                  <th className="table-th text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => {
                  const image = assetUrl(item.image_url);
                  return (
                    <tr key={`${item.item_type}-${item.id}`} className="hover:bg-slate-50/60">
                      <td className="table-td">
                        <div className="flex items-center gap-3">
                          {image ? (
                            <img src={image} alt="" className="h-11 w-11 rounded-lg object-cover" />
                          ) : (
                            <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-lg ${CATEGORY_THEMES[item.category] || CATEGORY_THEMES.Other}`}>
                              <CategoryIcon category={item.category} className="h-5 w-5" />
                            </span>
                          )}
                          <div className="min-w-0 max-w-64">
                            <p className="truncate text-sm font-semibold text-ink-950">{item.item_name}</p>
                            <p className="truncate text-xs text-slate-500">{item.category} · {truncate(item.location, 36)}</p>
                          </div>
                        </div>
                      </td>
                      <td className="table-td">
                        <span className={`badge ${item.item_type === "lost" ? "bg-rose-50 text-rose-700 ring-rose-600/20" : "bg-emerald-50 text-emerald-700 ring-emerald-600/20"}`}>
                          {item.item_type === "lost" ? "Lost" : "Found"}
                        </span>
                      </td>
                      <td className="table-td">
                        <div className="flex items-center gap-2">
                          <Avatar name={item.owner.full_name} size="sm" />
                          <div className="min-w-0">
                            <p className="max-w-40 truncate text-xs font-semibold text-slate-700">{item.owner.full_name}</p>
                            <p className="max-w-40 truncate text-[11px] text-slate-400">{item.owner.department || "—"}</p>
                          </div>
                        </div>
                      </td>
                      <td className="table-td text-slate-500">{formatDate(item.item_date)}</td>
                      <td className="table-td"><StatusBadge status={item.status} /></td>
                      <td className="table-td text-right">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          {["pending", "rejected"].includes(item.status) ? (
                            <>
                              <button type="button" onClick={() => openAction("approve", item)} className="btn btn-sm btn-primary">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Approve
                              </button>
                              <button type="button" onClick={() => openAction("reject", item)} className="btn btn-sm btn-secondary text-rose-600 hover:border-rose-200 hover:bg-rose-50">
                                <XCircle className="h-3.5 w-3.5" />
                                Reject
                              </button>
                            </>
                          ) : null}
                          {["approved", "claimed"].includes(item.status) ? (
                            <button type="button" onClick={() => openAction("recover", item)} className="btn btn-sm btn-secondary text-teal-700 hover:border-teal-200 hover:bg-teal-50">
                              <RotateCcw className="h-3.5 w-3.5" />
                              Recovered
                            </button>
                          ) : null}
                          <button type="button" onClick={() => openAction("delete", item)} className="btn btn-sm btn-secondary text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600" title="Delete report">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} pages={data.pages} onChange={setPage} />
        </>
      ) : (
        <EmptyState
          icon={status === "pending" ? CheckCircle2 : PackageSearch}
          title={status === "pending" ? "The moderation queue is clear" : "No reports match your filters"}
          description={
            status === "pending"
              ? "There are no reports waiting for review right now."
              : "Try changing the type, status or search term."
          }
          action={
            <button
              type="button"
              onClick={() => {
                setQ("");
                setType("all");
                setStatus("");
                setPage(1);
              }}
              className="btn btn-secondary"
            >
              Reset filters
            </button>
          }
        />
      )}

      <ConfirmDialog
        open={Boolean(action)}
        title={copy.title}
        description={copy.description}
        confirmLabel={copy.confirm}
        tone={copy.tone}
        loading={working}
        onConfirm={runAction}
        onClose={closeAction}
      >
        {action?.kind === "reject" ? (
          <div>
            <label htmlFor="rejection-remarks" className="label">Reason for rejection</label>
            <textarea
              id="rejection-remarks"
              rows={3}
              value={remarks}
              onChange={(event) => setRemarks(event.target.value)}
              placeholder="Explain what needs to be fixed or why the report cannot be published…"
              className="input"
            />
            <p className="help">This will be included in the owner&apos;s notification.</p>
          </div>
        ) : null}
        {actionError ? (
          <p className="mt-3 rounded-lg bg-rose-50 p-2.5 text-xs font-medium text-rose-600">{actionError}</p>
        ) : null}
        {working ? (
          <div className="mt-3 flex items-center gap-2 text-sm text-slate-500">
            <Spinner className="h-4 w-4" /> Applying changes…
          </div>
        ) : null}
      </ConfirmDialog>
    </div>
  );
}
