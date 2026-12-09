import type { Status } from "@/lib/progress";

/**
 * Status is never color alone: "within" is a circle, "over" is an upward
 * triangle, each with a text label wherever space allows.
 */
export function StatusShape({ status, size = 8 }: { status: Status; size?: number }) {
  if (status === "none") return null;
  if (status === "within")
    return (
      <svg width={size} height={size} viewBox="0 0 10 10" aria-hidden="true">
        <circle cx="5" cy="5" r="4.5" fill="#0A7F55" />
      </svg>
    );
  return (
    <svg width={size + 1} height={size + 1} viewBox="0 0 10 10" aria-hidden="true">
      <path d="M5 0.5 9.6 9.2H0.4Z" fill="#C81E1E" />
    </svg>
  );
}

export function StatusBadge({ status, diff }: { status: Status; diff?: number | null }) {
  if (status === "none")
    return <span className="rounded-full bg-canvas px-2.5 py-1 text-xs font-semibold text-ink/60">No logs</span>;
  const over = status === "over";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
        over ? "bg-danger/10 text-danger" : "bg-brand-soft text-brand-dark"
      }`}
    >
      <StatusShape status={status} />
      {over ? "Over target" : "Within target"}
      {diff != null && (
        <span className="readout font-medium">
          · {Math.abs(Math.round(diff)).toLocaleString()} kcal {over ? "over" : "under"}
        </span>
      )}
    </span>
  );
}
