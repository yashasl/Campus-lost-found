import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  Clock3,
  Info,
  LockKeyhole,
  MapPin,
  PackageCheck,
  PackageSearch,
  ShieldCheck,
  Sparkles,
  Tag,
  Text,
} from "lucide-react";
import PageHeader from "../../components/PageHeader";
import PageError from "../../components/PageError";
import ImageUpload from "../../components/ImageUpload";
import { Spinner } from "../../components/Spinner";
import { useToast } from "../../context/ToastContext";
import { getErrorMessage } from "../../api/client";
import { lostApi, foundApi } from "../../api/items";
import { CATEGORIES } from "../../lib/constants";
import { todayInputValue } from "../../lib/format";

export default function ReportItem({ type: fixedType }) {
  const params = useParams();
  const type = fixedType || params.type;
  const isLost = type === "lost";
  const api = isLost ? lostApi : foundApi;
  const editId = params.id;
  const isEdit = Boolean(editId);
  const navigate = useNavigate();
  const toast = useToast();

  const [form, setForm] = useState({
    item_name: "",
    category: "",
    description: "",
    location: "",
    date: todayInputValue(),
    identifying_details: "",
  });
  const [imageFile, setImageFile] = useState(null);
  const [existingImage, setExistingImage] = useState(null);
  const [removeExisting, setRemoveExisting] = useState(false);
  const [loading, setLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isEdit) {
      setLoading(false);
      return;
    }
    let ignore = false;
    setLoading(true);
    api
      .get(editId)
      .then(({ data }) => {
        if (ignore) return;
        setForm({
          item_name: data.item_name,
          category: data.category,
          description: data.description,
          location: isLost ? data.lost_location : data.found_location,
          date: isLost ? data.lost_date : data.found_date,
          identifying_details: data.identifying_details || "",
        });
        setExistingImage(data.image_url);
      })
      .catch((requestError) => {
        if (!ignore) setLoadError(requestError);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [api, editId, isEdit, isLost]);

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
  };

  const validate = () => {
    if (form.item_name.trim().length < 2) return "Please enter the item name.";
    if (!form.category) return "Please choose a category.";
    if (form.description.trim().length < 10) return "Please describe the item in at least 10 characters.";
    if (form.location.trim().length < 2) return "Please enter the campus location.";
    if (!form.date) return "Please choose a date.";
    if (form.date > todayInputValue()) return "The date cannot be in the future.";
    return "";
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setError("");
    setSubmitting(true);

    const payload = new FormData();
    payload.append("item_name", form.item_name.trim());
    payload.append("category", form.category);
    payload.append("description", form.description.trim());
    payload.append(isLost ? "lost_location" : "found_location", form.location.trim());
    payload.append(isLost ? "lost_date" : "found_date", form.date);
    payload.append("identifying_details", form.identifying_details.trim());
    if (imageFile) payload.append("image", imageFile);
    if (isEdit && removeExisting) payload.append("remove_image", "true");

    try {
      const { data } = isEdit ? await api.update(editId, payload) : await api.create(payload);
      if (data.status === "pending") {
        toast.success(
          isEdit ? "Report updated" : "Report submitted",
          "An administrator will review it before it is published."
        );
      } else {
        toast.success(isEdit ? "Report updated" : "Report published", "Your report is now live on campus.");
      }
      navigate(`/app/items/${type}/${data.id}`, { replace: true });
    } catch (requestError) {
      const message = getErrorMessage(requestError);
      setError(message);
      toast.error("Unable to save report", message);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="skeleton h-14 w-72" />
        <div className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
          <div className="card space-y-5 p-6">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="skeleton h-12 w-full" />
            ))}
          </div>
          <div className="skeleton h-64 w-full" />
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <PageError
        title="We couldn't load this report"
        message={getErrorMessage(loadError, "The report may have been removed or you may not have access to it.")}
        onRetry={() => window.location.reload()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <Link
        to={isEdit ? `/app/items/${type}/${editId}` : "/app/my-reports"}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-primary-600"
      >
        <ArrowLeft className="h-4 w-4" />
        {isEdit ? "Back to report" : "Back to my reports"}
      </Link>

      <PageHeader
        eyebrow={isEdit ? "Update report" : "New report"}
        title={isEdit ? `Edit ${isLost ? "lost" : "found"} item` : `Report a ${isLost ? "lost" : "found"} item`}
        description={
          isLost
            ? "Give as much detail as you can. Clear reports are easier to match with found items."
            : "Tell us where the item is being kept and what it looks like. Keep identifying details private."
        }
      />

      {error ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
        <div className="space-y-6">
          <section className="card p-6">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary-50 text-primary-600">
                {isLost ? <PackageSearch className="h-4 w-4" /> : <PackageCheck className="h-4 w-4" />}
              </span>
              <div>
                <h2 className="text-sm font-semibold text-ink-950">Item details</h2>
                <p className="text-xs text-slate-500">What are you reporting?</p>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label htmlFor="item_name" className="label">Item name</label>
                <input
                  id="item_name"
                  required
                  maxLength={120}
                  value={form.item_name}
                  onChange={update("item_name")}
                  placeholder={isLost ? "e.g. Black Dell XPS 13 laptop" : "e.g. Set of keys with blue lanyard"}
                  className="input"
                />
              </div>

              <div>
                <label htmlFor="category" className="label">Category</label>
                <div className="relative">
                  <Tag className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <select
                    id="category"
                    required
                    value={form.category}
                    onChange={update("category")}
                    className="input pl-10"
                  >
                    <option value="">Choose a category</option>
                    {CATEGORIES.map((category) => (
                      <option key={category} value={category}>{category}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="description" className="label">Description</label>
                <div className="relative">
                  <Text className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                  <textarea
                    id="description"
                    required
                    rows={5}
                    minLength={10}
                    maxLength={3000}
                    value={form.description}
                    onChange={update("description")}
                    placeholder={
                      isLost
                        ? "Describe the item, its colour, brand, condition and anything that makes it unique…"
                        : "Describe the item and its condition. Avoid including sensitive details that would let someone falsely claim it…"
                    }
                    className="input pl-10"
                  />
                </div>
                <div className="mt-1 flex items-center justify-between">
                  <p className="help">At least 10 characters. Avoid bank details or passwords.</p>
                  <span className="text-[11px] text-slate-400">{form.description.length}/3000</span>
                </div>
              </div>
            </div>
          </section>

          <section className="card p-6">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-sky-50 text-sky-600">
                <MapPin className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-ink-950">Where &amp; when</h2>
                <p className="text-xs text-slate-500">Help narrow down the search</p>
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="location" className="label">{isLost ? "Lost location" : "Found location"}</label>
                <div className="relative">
                  <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="location"
                    required
                    maxLength={200}
                    value={form.location}
                    onChange={update("location")}
                    placeholder="e.g. Central Library, 2nd floor"
                    className="input pl-10"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="date" className="label">{isLost ? "Date lost" : "Date found"}</label>
                <div className="relative">
                  <CalendarDays className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="date"
                    type="date"
                    required
                    max={todayInputValue()}
                    value={form.date}
                    onChange={update("date")}
                    className="input pl-10"
                  />
                </div>
              </div>
            </div>
          </section>

          <section className="card p-6">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-amber-50 text-amber-600">
                <LockKeyhole className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-ink-950">Private identifying details</h2>
                <p className="text-xs text-slate-500">Optional · only you and administrators can see this</p>
              </div>
            </div>
            <div className="mt-5">
              <label htmlFor="identifying_details" className="label">Identifying details</label>
              <textarea
                id="identifying_details"
                rows={4}
                maxLength={1000}
                value={form.identifying_details}
                onChange={update("identifying_details")}
                placeholder={
                  isLost
                    ? "e.g. Serial number, engraved initials, a sticker, a scratch or a mark only the owner would know…"
                    : "e.g. Where the item is securely stored, a serial number, or details to verify the owner…"
                }
                className="input"
              />
              <p className="help flex items-start gap-1.5">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                These details are never shown in public listings and are not used in matching.
              </p>
            </div>
          </section>

          <section className="card p-6">
            <h2 className="text-sm font-semibold text-ink-950">Photo <span className="font-normal text-slate-400">(optional)</span></h2>
            <p className="mt-0.5 text-xs text-slate-500">
              A clear photo helps the campus community identify the item.
            </p>
            <div className="mt-4">
              <ImageUpload
                file={imageFile}
                existingUrl={existingImage}
                removeExisting={removeExisting}
                onChange={(file) => {
                  setImageFile(file);
                  if (file) setRemoveExisting(false);
                }}
                onRemoveExisting={() => setRemoveExisting(true)}
              />
            </div>
          </section>

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Link
              to={isEdit ? `/app/items/${type}/${editId}` : "/app/my-reports"}
              className="btn btn-secondary"
            >
              Cancel
            </Link>
            <button type="submit" className="btn btn-primary px-6" disabled={submitting}>
              {submitting ? <Spinner className="h-4 w-4" /> : null}
              {submitting
                ? "Saving…"
                : isEdit
                  ? "Save changes"
                  : isLost
                    ? "Submit lost report"
                    : "Submit found report"}
            </button>
          </div>
        </div>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-primary-100 bg-primary-50/70 p-5">
            <div className="flex items-center gap-2 text-primary-800">
              <Clock3 className="h-4 w-4" />
              <h3 className="text-sm font-semibold">Moderation</h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-primary-900/70">
              New reports and edits may be reviewed by an administrator before they are published.
              You can track the status in My reports at any time.
            </p>
          </div>

          <div className="card p-5">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-500" />
              <h3 className="text-sm font-semibold text-ink-950">Tips for a strong report</h3>
            </div>
            <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-500">
              {[
                "Use the same item name you would expect someone else to use.",
                "Add the exact campus building, floor or room.",
                "Include a distinctive mark or sticker in the description.",
                "Keep serial numbers and other secrets in the private section.",
              ].map((tip) => (
                <li key={tip} className="flex gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-primary-400" />
                  {tip}
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-5">
            <div className="flex items-center gap-2 text-emerald-800">
              <ShieldCheck className="h-4 w-4" />
              <h3 className="text-sm font-semibold">Privacy first</h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-emerald-900/70">
              Identifying details are hidden from public listings. Ownership is only confirmed
              after an administrator reviews a claim.
            </p>
          </div>
        </aside>
      </form>
    </div>
  );
}
