import { JOB_STATUS_LABELS, type JobStatus } from "@/lib/chillbros/types";

// Where a job is in the field, grouped the way the redesigned screens show it.
export const EN_ROUTE_STATUSES: JobStatus[] = ["dispatched", "en_route"];
export const ON_SITE_STATUSES: JobStatus[] = ["arrived", "in_progress", "diagnosing", "repairing"];

type ChipTone = "onSite" | "enRoute" | "scheduled" | "needsAction";

const TONES: Record<ChipTone, string> = {
  onSite: "ds-badge-green",
  enRoute: "ds-badge-blue",
  scheduled: "ds-badge-gray",
  needsAction: "ds-badge-amber",
};

export function jobChip(status: JobStatus, assigned: boolean): { label: string; tone: ChipTone } {
  if (ON_SITE_STATUSES.includes(status)) return { label: "On site", tone: "onSite" };
  if (EN_ROUTE_STATUSES.includes(status)) return { label: "En route", tone: "enRoute" };
  if (!assigned && !["paid", "completed", "cancelled"].includes(status)) return { label: "Unassigned", tone: "needsAction" };
  return { label: JOB_STATUS_LABELS[status] ?? status, tone: "scheduled" };
}

export function JobStatusChip({ status, assigned }: { status: JobStatus; assigned: boolean }) {
  const { label, tone } = jobChip(status, assigned);
  return <span className={`ds-badge shrink-0 ${TONES[tone]}`}>{label}</span>;
}
