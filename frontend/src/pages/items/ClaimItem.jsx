import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  Info,
  LockKeyhole,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import PageError from "../../components/PageError";
import CategoryIcon, { CATEGORY_THEMES } from "../../components/CategoryIcon";
import { Spinner } from "../../components/Spinner";
import { useToast } from "../../context/ToastContext";
import { getErrorMessage, assetUrl } from "../../api/client";
import { foundApi } from "../../api/items";
import { claimsApi } from "../../api/claims";
import { formatDate } from "../../lib/format";

export default function ClaimItem() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [proof, setProof] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let ignore = false;
    foundApi
      .get(id)
      .then(({ data }) => {
        if (!ignore) setItem(data);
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
  }, [id]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError("");
    if (proof.trim().length < 10) {
      setFormError("Please provide at least 10 characters of proof.");
      return;
    }
    if (!confirmed) {
      setFormError("Please confirm that this item belongs to you.");
      return;
    }
    setSubmitting(true);
    try {
      await claimsApi.create({ found_item_id: Number(id), proof_description: proof.trim() });
      toast.success("Claim submitted", "An administrator will review your proof of ownership.");
      navigate("/app/my-claims", { replace: true });
    } catch (requestError) {
      const message = getErrorMessage(requestError, "Unable to submit your claim.");
      setFormError(message);
      toast.error("Claim not submitted", message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="skeleton h-8 w-48" />
        <div className="skeleton h-40 w-full" />
        <div className="card space-y-4 p-6">
          <div className="skeleton h-6 w-56" />
          <div className="skeleton h-32 w-full" />
          <div className="skeleton h-11 w-40" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <PageError
        title="We couldn't load this item"
        message={getErrorMessage(error, "The item may have been removed or is not available.")}
        onRetry={() => window.location.reload()}
      />
    );
  }

  if (!item) return null;

  const image = assetUrl(item.image_url);
  const canClaim = item.claimable;
  const alreadyClaimed = Boolean(item.my_claim_status);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        to={`/app/items/found/${item.id}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-primary-600"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to item
      </Link>

      <div>
        <p className="section-eyebrow">Ownership claim</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">
          Claim this found item
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
          Provide details only the true owner would know. An administrator will review your claim
          before any handover is arranged.
        </p>
      </div>

      <div className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
        {image ? (
          <img src={image} alt="" className="h-24 w-full rounded-xl object-cover sm:w-32" />
        ) : (
          <span className={`grid h-24 w-full shrink-0 place-items-center rounded-xl sm:w-32 ${CATEGORY_THEMES[item.category] || CATEGORY_THEMES.Other}`}>
            <CategoryIcon category={item.category} className="h-10 w-10" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <span className="badge bg-emerald-50 text-emerald-700 ring-emerald-600/20">Found item</span>
          <h2 className="mt-2 text-lg font-bold text-ink-950">{item.item_name}</h2>
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{item.found_location}</span>
            <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />Found {formatDate(item.found_date)}</span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Reported by {item.owner.full_name} · {item.claim_count} existing {item.claim_count === 1 ? "claim" : "claims"}
          </p>
        </div>
      </div>

      {!canClaim ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center">
          <Info className="mx-auto h-8 w-8 text-amber-500" />
          <h2 className="mt-3 text-base font-semibold text-amber-950">This item is not open for claims</h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-amber-800/80">
            {item.is_owner
              ? "You reported this item as found, so you cannot claim it."
              : alreadyClaimed
                ? "You have already submitted a claim for this item. Track its status in My claims."
                : item.status === "claimed" || item.status === "recovered"
                  ? "An ownership claim has already been approved for this item."
                  : "This item is not currently accepting ownership claims."}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link to={`/app/items/found/${item.id}`} className="btn btn-secondary">View item</Link>
            {alreadyClaimed ? (
              <Link to="/app/my-claims" className="btn btn-primary">View my claims</Link>
            ) : (
              <Link to="/app/items/found" className="btn btn-primary">Browse found items</Link>
            )}
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="card p-6">
          <div className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary-50 text-primary-600">
              <BadgeCheck className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-ink-950">Proof of ownership</h2>
              <p className="text-xs text-slate-500">Only you and administrators can read this.</p>
            </div>
          </div>

          {formError ? (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          ) : null}

          <div className="mt-5">
            <label htmlFor="proof" className="label">Describe proof of ownership</label>
            <textarea
              id="proof"
              required
              rows={6}
              minLength={10}
              maxLength={3000}
              value={proof}
              onChange={(event) => setProof(event.target.value)}
              placeholder="Include details that are not publicly visible, such as a serial number, engraved initials, the lock screen wallpaper, or a distinctive mark…"
              className="input"
            />
            <div className="mt-1 flex items-center justify-between">
              <p className="help">Be specific. Generic descriptions are harder to verify.</p>
              <span className="text-[11px] text-slate-400">{proof.length}/3000</span>
            </div>
          </div>

          <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
            />
            <span className="text-xs leading-relaxed text-slate-600">
              I confirm that this item belongs to me and that the information I provided is true.
              I understand that false claims may be reported to campus administrators.
            </span>
          </label>

          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-emerald-100 bg-emerald-50/70 p-3.5">
            <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <p className="text-xs leading-relaxed text-emerald-900/75">
              Your proof is never shown publicly. The finder only learns that a claim was submitted;
              an administrator reviews the details.
            </p>
          </div>

          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Link to={`/app/items/found/${item.id}`} className="btn btn-secondary">Cancel</Link>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? <Spinner className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
              {submitting ? "Submitting claim…" : "Submit ownership claim"}
              {!submitting ? <ArrowRight className="h-4 w-4" /> : null}
            </button>
          </div>
        </form>
      )}

      <div className="flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 text-xs leading-relaxed text-slate-500">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
        If your claim is approved, an administrator will coordinate a safe handover. Never pay a fee
        or share financial information to recover a lost item.
      </div>
    </div>
  );
}
