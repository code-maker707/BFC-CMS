import type { ComplaintStatus, ComplaintPriority } from "./types";

export function cn(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

export function formatDate(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

export function formatDateTime(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(d);
}

export function statusLabel(status: ComplaintStatus) {
  const map: Record<ComplaintStatus, string> = {
    pending: "Pending",
    in_progress: "In Progress",
    blocked: "Blocked / Escalated",
    resolved: "Resolved",
    closed: "Closed",
  };
  return map[status];
}

export function priorityLabel(priority: ComplaintPriority) {
  return priority.charAt(0).toUpperCase() + priority.slice(1);
}

export const STATUS_STYLES: Record<ComplaintStatus, { pill: string; dot: string; pulse?: boolean }> = {
  pending: { pill: "bg-amber-50 text-amber-700 border-amber-200", dot: "bg-amber-500" },
  in_progress: { pill: "bg-blue-50 text-blue-700 border-blue-200", dot: "bg-blue-500" },
  blocked: { pill: "bg-rose-50 text-rose-700 border-rose-200", dot: "bg-rose-500", pulse: true },
  resolved: { pill: "bg-emerald-50 text-emerald-700 border-emerald-200", dot: "bg-emerald-500" },
  closed: { pill: "bg-slate-50 text-slate-700 border-slate-200", dot: "bg-slate-500" },
};

export const PRIORITY_STYLES: Record<ComplaintPriority, string> = {
  low: "bg-slate-500/10 text-slate-600 border-slate-500/20",
  medium: "bg-violet-500/10 text-violet-600 border-violet-500/20",
  high: "bg-orange-500/10 text-orange-600 border-orange-500/20",
};
