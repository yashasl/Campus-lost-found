import { useCallback, useEffect, useState } from "react";
import {
  BadgeCheck,
  Bell,
  BellRing,
  Check,
  CheckCheck,
  CheckCircle2,
  Sparkles,
  XCircle,
} from "lucide-react";
import PageHeader from "../components/PageHeader";
import PageError from "../components/PageError";
import EmptyState from "../components/EmptyState";
import { Spinner } from "../components/Spinner";
import { useToast } from "../context/ToastContext";
import { notificationsApi } from "../api/notifications";
import { getErrorMessage } from "../api/client";
import { formatDateTime, timeAgo } from "../lib/format";

function notificationStyle(title = "") {
  const lower = title.toLowerCase();
  if (lower.includes("match")) {
    return { icon: Sparkles, classes: "bg-amber-50 text-amber-600" };
  }
  if (lower.includes("approved") || lower.includes("recovered") || lower.includes("reactivated")) {
    return { icon: CheckCircle2, classes: "bg-emerald-50 text-emerald-600" };
  }
  if (lower.includes("rejected") || lower.includes("not approved") || lower.includes("deactivated")) {
    return { icon: XCircle, classes: "bg-rose-50 text-rose-600" };
  }
  if (lower.includes("claim")) {
    return { icon: BadgeCheck, classes: "bg-primary-50 text-primary-600" };
  }
  return { icon: BellRing, classes: "bg-sky-50 text-sky-600" };
}

export default function Notifications() {
  const toast = useToast();
  const [tab, setTab] = useState("all");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [markingId, setMarkingId] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    notificationsApi
      .list({ unread_only: tab === "unread", limit: 100 })
      .then(({ data: payload }) => setData(payload))
      .catch((requestError) => setError(requestError))
      .finally(() => setLoading(false));
  }, [tab]);

  useEffect(() => {
    load();
  }, [load]);

  const broadcast = () => window.dispatchEvent(new Event("notifications:changed"));

  const markRead = async (notification) => {
    if (notification.is_read) return;
    setMarkingId(notification.id);
    try {
      await notificationsApi.markRead(notification.id);
      setData((current) => {
        if (!current) return current;
        return {
          ...current,
          unread_count: Math.max(0, current.unread_count - 1),
          items: current.items.map((entry) =>
            entry.id === notification.id ? { ...entry, is_read: true } : entry
          ),
        };
      });
      broadcast();
    } catch (requestError) {
      toast.error("Unable to mark as read", getErrorMessage(requestError));
    } finally {
      setMarkingId(null);
    }
  };

  const markAll = async () => {
    setMarkingAll(true);
    try {
      await notificationsApi.markAllRead();
      toast.success("All caught up", "Every notification has been marked as read.");
      broadcast();
      load();
    } catch (requestError) {
      toast.error("Unable to update notifications", getErrorMessage(requestError));
    } finally {
      setMarkingAll(false);
    }
  };

  const unread = data?.unread_count || 0;
  const items = data?.items || [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inbox"
        title="Notifications"
        description="Matches, claim decisions and moderation updates from across Campus Lost & Found."
        actions={
          unread > 0 ? (
            <button type="button" onClick={markAll} className="btn btn-secondary" disabled={markingAll}>
              {markingAll ? <Spinner className="h-4 w-4" /> : <CheckCheck className="h-4 w-4" />}
              Mark all as read
            </button>
          ) : null
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          {[
            { value: "all", label: "All notifications" },
            { value: "unread", label: "Unread" },
          ].map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setTab(option.value)}
              className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                tab === option.value ? "bg-primary-600 text-white" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {option.label}
              {option.value === "unread" && unread > 0 ? (
                <span className={`ml-2 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${tab === "unread" ? "bg-white/20 text-white" : "bg-primary-100 text-primary-700"}`}>
                  {unread}
                </span>
              ) : null}
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-400">
          {unread > 0 ? `${unread} unread` : "You're all caught up"}
        </p>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="card flex gap-3 p-4">
              <div className="skeleton h-10 w-10 rounded-xl" />
              <div className="flex-1 space-y-2">
                <div className="skeleton h-4 w-1/3" />
                <div className="skeleton h-3 w-3/4" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <PageError
          title="We couldn't load your notifications"
          message={getErrorMessage(error)}
          onRetry={load}
        />
      ) : items.length ? (
        <div className="space-y-2.5">
          {items.map((notification) => {
            const style = notificationStyle(notification.title);
            const Icon = style.icon;
            return (
              <article
                key={notification.id}
                className={`card flex gap-3.5 p-4 transition ${
                  notification.is_read ? "opacity-75" : "border-primary-100 bg-primary-50/20"
                }`}
              >
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${style.classes}`}>
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {!notification.is_read ? (
                        <span className="h-2 w-2 rounded-full bg-primary-500" aria-label="Unread" />
                      ) : null}
                      <h2 className="text-sm font-semibold text-ink-950">{notification.title}</h2>
                    </div>
                    <span className="text-[11px] text-slate-400" title={formatDateTime(notification.created_at)}>
                      {timeAgo(notification.created_at)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">{notification.message}</p>
                  {!notification.is_read ? (
                    <button
                      type="button"
                      onClick={() => markRead(notification)}
                      disabled={markingId === notification.id}
                      className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-primary-600 transition hover:text-primary-700 disabled:opacity-50"
                    >
                      {markingId === notification.id ? <Spinner className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
                      Mark as read
                    </button>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={Bell}
          title={tab === "unread" ? "No unread notifications" : "No notifications yet"}
          description={
            tab === "unread"
              ? "You have read every notification. New updates will appear here."
              : "When a potential match, claim decision or moderation update happens, you'll see it here."
          }
        />
      )}
    </div>
  );
}
