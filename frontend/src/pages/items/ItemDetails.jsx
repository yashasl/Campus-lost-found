import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Edit3,
  EyeOff,
  Info,
  LockKeyhole,
  MapPin,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserRound,
} from "lucide-react";
import PageError from "../../components/PageError";
import EmptyState from "../../components/EmptyState";
import ConfirmDialog from "../../components/ConfirmDialog";
import { StatusBadge } from "../../components/StatusBadge";
import CategoryIcon, { CATEGORY_THEMES } from "../../components/CategoryIcon";
import Avatar from "../../components/Avatar";
import { Spinner } from "../../components/Spinner";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { getErrorMessage, assetUrl } from "../../api/client";
import { lostApi, foundApi } from "../../api/items";
import { formatDate, formatDateTime, percent } from "../../lib/format";

export default function ItemDetails() {
  const { type, id } = useParams();
  const isLost = type === "lost";
  const api = isLost ? lostApi : foundApi;
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [item, setItem] = useState(null);
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    api
      .get(id)
      .then(({ data }) => {
        setItem(data);
        if (data.is_owner || user?.role === "admin") {
          api
            .matches(id)
            .then(({ data: matchData }) => setMatches(matchData.matches || []))
            .catch(() => setMatches([]));
        }
      })
      .catch((requestError) => setError(requestError))
      .finally(() => setLoading(false));
  }, [api, id, user?.role]);

  useEffect(() => {
    load();
  }, [load]);

  if (!isLost && type !== "found") {
    return <Navigate to="/app/items/lost" replace />;
  }

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await api.remove(id);
      toast.success("Report deleted", "The item report has been removed.");
      navigate("/app/my-reports", { replace: true });
    } catch (requestError) {
      toast.error("Unable to delete report", getErrorMessage(requestError));
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  if (loading && !item) {
    return (
      <div className="space-y-6">
        <div className="skeleton h-8 w-52" />
        <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="skeleton aspect-[4/3] w-full" />
          <div className="card space-y-4 p-6">
            <div className="skeleton h-4 w-24" />
            <div className="skeleton h-9 w-3/4" />
            <div className="skeleton h-4 w-full" />
            <div className="skeleton h-4 w-5/6" />
            <div className="skeleton h-24 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (error && !item) {
    return (
      <PageError
        title="We couldn't load this item"
        message={getErrorMessage(error, "The report may have been removed or you may not have access to it.")}
        onRetry={load}
      />
    );
  }

  if (!item) return null;

  const image = assetUrl(item.image_url);
  const location = isLost ? item.lost_location : item.found_location;
  const itemDate = isLost ? item.lost_date : item.found_date;
  const canEdit =
    item.is_owner &&
    !["claimed", "recovered"].includes(item.status) &&
    (isLost || item.claim_count === 0);
  const canDelete =
    item.is_owner &&
    !["claimed", "recovered"].includes(item.status) &&
    !(!isLost && item.claim_count > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={isLost ? "/app/items/lost" : "/app/items/found"}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-primary-600"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to {isLost ? "lost" : "found"} items
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          {canEdit ? (
            <Link to={`/app/items/${type}/${id}/edit`} className="btn btn-secondary btn-sm">
              <Edit3 className="h-3.5 w-3.5" />
              Edit report
            </Link>
          ) : null}
          {canDelete ? (
            <button type="button" onClick={() => setConfirmDelete(true)} className="btn btn-secondary btn-sm text-rose-600 hover:border-rose-200 hover:bg-rose-50">
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
          ) : null}
          {user?.role === "admin" ? (
            <Link to="/admin/items" className="btn btn-dark btn-sm">
              <ShieldCheck className="h-3.5 w-3.5" />
              Manage in admin
            </Link>
          ) : null}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="space-y-4">
          <div className="card overflow-hidden">
            <div className="relative aspect-[4/3] bg-slate-100">
              {image ? (
                <img src={image} alt={item.item_name} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 via-white to-primary-50">
                  <div className={`grid h-24 w-24 place-items-center rounded-3xl ${CATEGORY_THEMES[item.category] || CATEGORY_THEMES.Other}`}>
                    <CategoryIcon category={item.category} className="h-12 w-12" />
                  </div>
                </div>
              )}
              <div className="absolute left-4 top-4 flex gap-2">
                <span className={`badge shadow-sm ${isLost ? "bg-rose-600 text-white ring-rose-600" : "bg-emerald-600 text-white ring-emerald-600"}`}>
                  {isLost ? "Lost item" : "Found item"}
                </span>
                <StatusBadge status={item.status} className="bg-white/95 backdrop-blur" />
              </div>
            </div>
          </div>

          <div className="card p-5">
            <h2 className="text-sm font-semibold text-ink-950">Description</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">
              {item.description}
            </p>
          </div>

          {item.identifying_details ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
              <div className="flex items-center gap-2 text-amber-800">
                <LockKeyhole className="h-4 w-4" />
                <h2 className="text-sm font-semibold">Private identifying details</h2>
              </div>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-amber-900/80">
                {item.identifying_details}
              </p>
              <p className="mt-3 flex items-center gap-1.5 text-[11px] font-medium text-amber-700/70">
                <EyeOff className="h-3.5 w-3.5" />
                Only you and campus administrators can see this information.
              </p>
            </div>
          ) : null}
        </div>

        <div className="space-y-4">
          <div className="card p-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${CATEGORY_THEMES[item.category] || CATEGORY_THEMES.Other}`}>
                <CategoryIcon category={item.category} className="h-3.5 w-3.5" />
                {item.category}
              </span>
              {!isLost && item.claim_count > 0 ? (
                <span className="badge bg-slate-100 text-slate-600 ring-slate-500/20">
                  <MessageSquareText className="h-3 w-3" />
                  {item.claim_count} {item.claim_count === 1 ? "claim" : "claims"}
                </span>
              ) : null}
            </div>

            <h1 className="mt-3 text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">
              {item.item_name}
            </h1>

            <div className="mt-5 space-y-3 text-sm">
              <div className="flex items-start gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500">
                  <MapPin className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-medium text-slate-400">{isLost ? "Lost at" : "Found at"}</p>
                  <p className="mt-0.5 font-medium text-slate-700">{location}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500">
                  <CalendarDays className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-medium text-slate-400">{isLost ? "Date lost" : "Date found"}</p>
                  <p className="mt-0.5 font-medium text-slate-700">{formatDate(itemDate)}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500">
                  <Clock3 className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-medium text-slate-400">Report submitted</p>
                  <p className="mt-0.5 font-medium text-slate-700">{formatDateTime(item.created_at)}</p>
                </div>
              </div>
            </div>

            <div className="mt-5 flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3">
              <Avatar name={item.owner.full_name} size="md" />
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-400">Reported by</p>
                <p className="truncate text-sm font-semibold text-ink-950">{item.owner.full_name}</p>
                {item.owner.department ? (
                  <p className="truncate text-xs text-slate-500">{item.owner.department}</p>
                ) : null}
              </div>
            </div>

            {item.status === "recovered" ? (
              <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-teal-200 bg-teal-50 p-3.5 text-sm text-teal-800">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>This item has been successfully recovered. Thank you to everyone who helped.</span>
              </div>
            ) : null}

            {isLost ? (
              <div className="mt-5 rounded-xl border border-primary-100 bg-primary-50/70 p-4">
                <div className="flex items-start gap-2.5">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" />
                  <div>
                    <p className="text-sm font-semibold text-primary-950">Found this item?</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-primary-800/80">
                      Report it as a found item with the location where it is being kept. The owner
                      will be notified if it looks like a match.
                    </p>
                    <Link to="/app/report/found" className="btn btn-primary btn-sm mt-3">
                      Report a found item
                    </Link>
                  </div>
                </div>
              </div>
            ) : item.is_owner ? (
              <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-sm font-semibold text-ink-950">You reported this found item.</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Keep it safe until an administrator verifies an ownership claim. You will be
                  notified when a claim is submitted or approved.
                </p>
              </div>
            ) : item.my_claim_status ? (
              <div className="mt-5 rounded-xl border border-primary-100 bg-primary-50/70 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-primary-950">Your claim</p>
                  <StatusBadge status={item.my_claim_status} type="claim" />
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-primary-800/80">
                  {item.my_claim_status === "pending"
                    ? "An administrator is reviewing your proof of ownership. You will be notified when a decision is made."
                    : item.my_claim_status === "approved"
                      ? "Your claim was approved. Check your claims page for collection details."
                      : "Your claim was not approved. Review the administrator remarks in your claims page."}
                </p>
                <Link to="/app/my-claims" className="btn btn-secondary btn-sm mt-3">
                  View my claims
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ) : item.claimable ? (
              <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                <div className="flex items-start gap-2.5">
                  <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <div>
                    <p className="text-sm font-semibold text-emerald-950">Think this is yours?</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-emerald-800/80">
                      Submit proof of ownership. An administrator will verify your details before
                      any handover is arranged.
                    </p>
                    <Link to={`/app/items/found/${item.id}/claim`} className="btn btn-primary btn-sm mt-3">
                      Claim this item
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-500">
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
                This item is not currently open for new ownership claims.
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              Safety reminder
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
              Never share passwords, bank details or payment information to recover an item. Arrange
              handovers in a public campus location.
            </p>
          </div>
        </div>
      </div>

      {item.is_owner || user?.role === "admin" ? (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold text-ink-950">
                <Sparkles className="h-5 w-5 text-amber-500" />
                Potential matches
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Suggestions only — ownership must still be verified through a claim.
              </p>
            </div>
            <span className="badge bg-amber-50 text-amber-700 ring-amber-600/20">
              {matches.length} {matches.length === 1 ? "match" : "matches"}
            </span>
          </div>

          {matches.length ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {matches.map((match) => {
                const counterpart = match.counterpart;
                const counterImage = assetUrl(counterpart.image_url);
                return (
                  <Link
                    key={match.id}
                    to={`/app/items/${counterpart.item_type}/${counterpart.id}`}
                    className="card card-hover flex gap-3 p-4"
                  >
                    {counterImage ? (
                      <img src={counterImage} alt="" className="h-16 w-16 rounded-xl object-cover" />
                    ) : (
                      <span className={`grid h-16 w-16 shrink-0 place-items-center rounded-xl ${CATEGORY_THEMES[counterpart.category] || CATEGORY_THEMES.Other}`}>
                        <CategoryIcon category={counterpart.category} className="h-7 w-7" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`badge ${counterpart.item_type === "lost" ? "bg-rose-50 text-rose-700 ring-rose-600/20" : "bg-emerald-50 text-emerald-700 ring-emerald-600/20"}`}>
                          {counterpart.item_type === "lost" ? "Lost report" : "Found report"}
                        </span>
                        <span className="text-xs font-bold text-amber-600">{percent(match.similarity_score)}</span>
                      </div>
                      <p className="mt-1.5 truncate text-sm font-semibold text-ink-950">{counterpart.item_name}</p>
                      <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-slate-500">
                        <MapPin className="h-3 w-3" />
                        {counterpart.location}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={Sparkles}
              title="No potential matches yet"
              description="We compare new reports by category, name, description, location and date. You will be notified if a possible match appears."
              className="py-10"
            />
          )}
        </section>
      ) : null}

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this report?"
        description="This permanently removes the report and any potential matches linked to it. This action cannot be undone."
        confirmLabel="Delete report"
        loading={deleting}
        onConfirm={handleDelete}
        onClose={() => setConfirmDelete(false)}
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
