import { getDeadlineBadge, getDaysRemaining } from "@/lib/deadline";
import { STATUS_LABELS, type OpportunityStatusValue } from "@/lib/validators/opportunity";

const STATUS_CLASSES: Record<OpportunityStatusValue, string> = {
  DISCOVERED: "bg-neutral-100 text-neutral-700",
  SAVING: "bg-blue-50 text-blue-700",
  APPLIED: "bg-indigo-50 text-indigo-700",
  INTERVIEWING: "bg-purple-50 text-purple-700",
  OFFER: "bg-emerald-50 text-emerald-700",
  REJECTED: "bg-rose-50 text-rose-700",
  CLOSED: "bg-neutral-200 text-neutral-600",
};

export function StatusBadge({ status }: { status: OpportunityStatusValue }) {
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_CLASSES[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

export function DeadlineBadge({
  deadline,
  status,
  showDays = false,
}: {
  deadline: Date | null;
  status: OpportunityStatusValue;
  showDays?: boolean;
}) {
  const badge = getDeadlineBadge(deadline, status);
  if (badge === "EXPIRED") {
    return (
      <span className="inline-block rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-700">
        Expired
      </span>
    );
  }
  if (badge === "CLOSING_SOON" && deadline) {
    const days = getDaysRemaining(deadline);
    const label = showDays
      ? days === 0
        ? "Closing today"
        : `Closing soon (${days}d)`
      : "Closing soon";
    return (
      <span className="inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
        {label}
      </span>
    );
  }
  return null;
}
