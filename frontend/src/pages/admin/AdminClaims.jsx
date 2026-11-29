import { Fragment, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  BadgeCheck,
  CheckCircle2,
  ChevronDown,
  Eye,
  Search,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import PageHeader from "../../components/PageHeader";
import PageError from "../../components/PageError";
import EmptyState from "../../components/EmptyState";
import Pagination from "../../components/Pagination";
import ConfirmDialog from "../../components/ConfirmDialog";
import { StatusBadge } from "../../components/StatusBadge";
import Avatar from "../../components/Avatar";
import { Spinner } from "../../components/Spinner";
import { useToast } from "../../context/ToastContext";
import { adminApi } from "../../api/admin";
import { claimsApi } from "../../api/claims";
import { getErrorMessage } from "../../api/client";
import { formatDateTime, timeAgo } from "../../lib/format";
import { useDebounce } from "../../hooks/useDebounce";

const STATUS_OPTIONS = [
  { value: "", label: "All claims" },
  { value: "pending", label: "Awaiting review" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Not approved" },
];

export default function AdminClaims() {
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState(() => {
    const value = searchParams.get("status");
    return STATUS_OPTIONS.some((option) => option.value === value) ? value : "";
  });
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [expanded, setExpanded] = useState(null);
  const [action, setAction] = useState(null);
  const [remarks, setRemarks] = useState("");
  const [actionError, setActionError] = useState("");
  const [working, setWorking] = useState(false);
  const debouncedQ = useDebounce(q, 350);

  useEffect(() => {
    const nextStatus = searchParams.get("status");
    if (STATUS_OPTIONS.some((option) => option.value === nextStatus)) setStatus(nextStatus);
    setPage(1);
  }, [searchParams]);

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setError(null);
    adminApi
      .claims({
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
  }, [debouncedQ, page, refreshKey, status]);

  const openAction = (kind, claim) => {
    setAction({ kind, claim });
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
    if (action.kind === "reject" && remarks.trim().length < 5) {
      setActionError("Please add a short reason for the claimant (at least 5 characters).");
      return;
    }
    setWorking(true);
    setActionError("");
    try {
      await claimsApi.review(action.claim.id, {
        status: action.kind === "approve" ? "approved" : "rejected",
        admin_remarks: remarks.trim() || null,
      });
      toast.success(
        action.kind === "approve" ? "Claim approved" : "Claim rejected",
        `The claim for “${action.claim.found_item.item_name}” has been reviewed.`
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

  const claims = data?.items || [];
  const isApprove = action?.kind === "approve";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Ownership claims"
        description="Review proof of ownership carefully. Sensitive proof is only visible here and to the claimant — never to the public."
        actions={
          <Link to="/admin/items?status=pending" className="btn btn-secondary">
            <ShieldCheck className="h-4 w-4" />
            Moderation queue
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
              placeholder="Search by item or claimant…"
              className="input pl-10"
              aria-label="Search claims"
            />
          </div>
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            className="input lg:w-52"
            aria-label="Filter claims by status"
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-500">
          {loading ? "Loading claims…" : `${data?.total ?? 0} ${data?.total === 1 ? "claim" : "claims"}`}
        </p>
        <button
          type="button"
          onClick={() => {
            setQ("");
            setStatus("");
            setPage(1);
          }}
          className="text-xs font-semibold text-slate-500 hover:text-primary-600"
        >
          Reset filters
        </button>
      </div>

      {loading ? (
        <div className="card p-6">
          <div className="space-y-4">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="skeleton h-16 w-full" />
            ))}
          </div>
        </div>
      ) : error ? (
        <PageError title="We couldn't load claims" message={getErrorMessage(error)} onRetry={() => setRefreshKey((value) => value + 1)} />
      ) : claims.length ? (
        <>
          <div className="table-wrap">
            <table className="table-base">
              <thead>
                <tr>
                  <th className="table-th">Claimant</th>
                  <th className="table-th">Found item</th>
                  <th className="table-th">Submitted</th>
                  <th className="table-th">Status</th>
                  <th className="table-th">Proof</th>
                  <th className="table-th text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {claims.map((claim) => (
                  <Fragment key={claim.id}>
                    <tr className="hover:bg-slate-50/60">
                      <td className="table-td">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={claim.claimant.full_name} size="sm" />
                          <div className="min-w-0">
                            <p className="max-w-40 truncate text-xs font-semibold text-slate-700">{claim.claimant.full_name}</p>
                            <p className="max-w-40 truncate text-[11px] text-slate-400">{claim.claimant.department || "—"}</p>
                          </div>
                        </div>
                      </td>
                      <td className="table-td">
                        <p className="max-w-52 truncate text-sm font-semibold text-ink-950">{claim.found_item.item_name}</p>
                        <p className="text-[11px] text-slate-400">{claim.found_item.category}</p>
                      </td>
                      <td className="table-td text-slate-500" title={formatDateTime(claim.created_at)}>{timeAgo(claim.created_at)}</td>
                      <td className="table-td"><StatusBadge status={claim.status} type="claim" /></td>
                      <td className="table-td">
                        <button
                          type="button"
                          onClick={() => setExpanded(expanded === claim.id ? null : claim.id)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-600 hover:text-primary-700"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          {expanded === claim.id ? "Hide" : "View proof"}
                          <ChevronDown className={`h-3.5 w-3.5 transition ${expanded === claim.id ? "rotate-180" : ""}`} />
                        </button>
                      </td>
                      <td className="table-td text-right">
                        {claim.status === "pending" ? (
                          <div className="flex flex-wrap justify-end gap-1.5">
                            <button type="button" onClick={() => openAction("approve", claim)} className="btn btn-sm btn-primary">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Approve
                            </button>
                            <button type="button" onClick={() => openAction("reject", claim)} className="btn btn-sm btn-secondary text-rose-600 hover:border-rose-200 hover:bg-rose-50">
                              <XCircle className="h-3.5 w-3.5" />
                              Reject
                            </button>
                          </div>
                        ) : (
                          <div className="text-right">
                            <p className="text-[11px] font-medium text-slate-500">
                              {claim.status === "approved" ? "Approved" : "Rejected"}
                            </p>
                            <p className="text-[10px] text-slate-400">
                              {claim.reviewer ? `by ${claim.reviewer.full_name}` : ""}
                            </p>
                          </div>
                        )}
                      </td>
                    </tr>
                    {expanded === claim.id ? (
                      <tr className="bg-slate-50/70">
                        <td colSpan={6} className="px-4 py-4">
                          <div className="rounded-xl border border-slate-200 bg-white p-4">
                            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Proof of ownership</p>
                            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                              {claim.proof_description}
                            </p>
                            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 border-t border-slate-100 pt-3 text-[11px] text-slate-400">
                              <span>Claim #{claim.id}</span>
                              <span>Submitted {formatDateTime(claim.created_at)}</span>
                              {claim.reviewer ? <span>Reviewed by {claim.reviewer.full_name}</span> : null}
                              {claim.admin_remarks ? <span>Remarks: {claim.admin_remarks}</span> : null}
                            </div>
                          </div>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} pages={data.pages} onChange={setPage} />
        </>
      ) : (
        <EmptyState
          icon={status === "pending" ? CheckCircle2 : BadgeCheck}
          title={status === "pending" ? "No claims waiting for review" : "No claims match your filters"}
          description={
            status === "pending"
              ? "Every ownership claim has been reviewed. Great work."
              : "Try changing the status filter or search term."
          }
          action={
            <button
              type="button"
              onClick={() => {
                setQ("");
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
        title={isApprove ? "Approve this ownership claim?" : "Reject this ownership claim?"}
        description={
          isApprove
            ? `The item “${action?.claim?.found_item?.item_name || ""}” will be marked as claim in progress. The claimant and finder will be notified, and other pending claims for this item will be closed.`
            : `The claimant will be notified that their claim was not approved. Your remarks will be included in the notification.`
        }
        confirmLabel={isApprove ? "Approve claim" : "Reject claim"}
        tone={isApprove ? "primary" : "danger"}
        loading={working}
        onConfirm={runAction}
        onClose={closeAction}
      >
        <div>
          <label htmlFor="claim-remarks" className="label">
            Administrator remarks {isApprove ? <span className="font-normal text-slate-400">(optional)</span> : null}
          </label>
          <textarea
            id="claim-remarks"
            rows={3}
            value={remarks}
            onChange={(event) => setRemarks(event.target.value)}
            placeholder={
              isApprove
                ? "e.g. Proof matches the serial number and collection details…"
                : "Explain why the proof was insufficient…"
            }
            className="input"
          />
        </div>
        {actionError ? (
          <p className="mt-3 rounded-lg bg-rose-50 p-2.5 text-xs font-medium text-rose-600">{actionError}</p>
        ) : null}
        {working ? (
          <div className="mt-3 flex items-center gap-2 text-sm text-slate-500">
            <Spinner className="h-4 w-4" /> Reviewing claim…
          </div>
        ) : null}
      </ConfirmDialog>
    </div>
  );
}
