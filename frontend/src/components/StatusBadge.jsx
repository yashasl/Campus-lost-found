import {
  CLAIM_STATUS_LABELS,
  CLAIM_STATUS_STYLES,
  ITEM_STATUS_STYLES,
  ROLE_STYLES,
  STATUS_LABELS,
} from "../lib/constants";
import { titleCase } from "../lib/format";

export function StatusBadge({ status, type = "item", className = "" }) {
  const styles = type === "claim" ? CLAIM_STATUS_STYLES : ITEM_STATUS_STYLES;
  const labels = type === "claim" ? CLAIM_STATUS_LABELS : STATUS_LABELS;
  return (
    <span className={`badge ${styles[status] || "bg-slate-100 text-slate-600 ring-slate-500/20"} ${className}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {labels[status] || titleCase(status)}
    </span>
  );
}

export function RoleBadge({ role, className = "" }) {
  return (
    <span className={`badge capitalize ${ROLE_STYLES[role] || "bg-slate-100 text-slate-600 ring-slate-500/20"} ${className}`}>
      {role}
    </span>
  );
}
