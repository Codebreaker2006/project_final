"use client";

import { useEffect, useState } from "react";
import { Granularity, addDays, addMonths, parseKey, periodRange, periodStart, startOfMonth, startOfWeek } from "@/lib/periods";
import type { Status } from "@/lib/progress";
import { Icon } from "@/components/ui";
import { StatusShape } from "./StatusMark";

const MODES: [Granularity, string][] = [
  ["day", "Day"],
  ["week", "Week"],
  ["month", "Month"],
  ["year", "Year"],
];
const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

export default function PeriodCalendar({
  mode,
  onModeChange,
  selected,
  onSelect,
  today,
  statusOf,
  years,
}: {
  mode: Granularity;
  onModeChange: (m: Granularity) => void;
  /** Any day inside the selected period. */
  selected: string;
  onSelect: (day: string) => void;
  today: string;
  /** Over / within / none for a date range (judged on logged days). */
  statusOf: (start: string, end: string) => Status;
  years: number[];
}) {
  // The month (day/week modes) or year (month mode) being browsed.
  const [view, setView] = useState(startOfMonth(selected));
  useEffect(() => setView(startOfMonth(selected)), [selected]);

  const [selStart, selEnd] = periodRange(selected, mode);
  const viewDate = parseKey(view);

  const navLabel =
    mode === "month" ? String(viewDate.getFullYear()) : viewDate.toLocaleDateString([], { month: "long", year: "numeric" });
  const step = (dir: 1 | -1) => setView(addMonths(view, mode === "month" ? 12 * dir : dir));

  return (
    <div className="card p-4">
      <div className="segmented mb-4 p-0.5" role="tablist" aria-label="Timeline">
        {MODES.map(([m, label]) => (
          <button
            key={m}
            role="tab"
            aria-selected={mode === m}
            onClick={() => onModeChange(m)}
            className={`segment px-2 py-1.5 text-xs ${mode === m ? "segment-active" : ""}`}
          >
            {label}
          </button>
        ))}
      </div>

      {mode !== "year" && (
        <div className="mb-3 flex items-center justify-between">
          <button onClick={() => step(-1)} className="rounded-lg p-1.5 text-ink/60 hover:bg-canvas hover:text-ink" aria-label="Previous">
            <Icon name="arrowLeft" className="h-4 w-4" />
          </button>
          <p className="font-display text-sm font-bold text-ink">{navLabel}</p>
          <button onClick={() => step(1)} className="rounded-lg p-1.5 text-ink/60 hover:bg-canvas hover:text-ink" aria-label="Next">
            <Icon name="arrowRight" className="h-4 w-4" />
          </button>
        </div>
      )}

      {(mode === "day" || mode === "week") && (
        <MonthGrid
          view={view}
          mode={mode}
          selStart={selStart}
          selEnd={selEnd}
          today={today}
          statusOf={statusOf}
          onSelect={onSelect}
        />
      )}

      {mode === "month" && (
        <div className="grid grid-cols-3 gap-1.5">
          {Array.from({ length: 12 }, (_, i) => {
            const m = addMonths(`${viewDate.getFullYear()}-01-01`, i);
            const [s, e] = periodRange(m, "month");
            const isSel = s === selStart;
            const status = s <= today ? statusOf(s, e) : "none";
            return (
              <button
                key={m}
                onClick={() => onSelect(m)}
                className={`flex flex-col items-center gap-1 rounded-xl py-2.5 text-sm transition ${
                  isSel ? "bg-brand font-semibold text-white" : "hover:bg-canvas"
                } ${s > today && !isSel ? "text-ink/40" : ""}`}
              >
                {parseKey(m).toLocaleDateString([], { month: "short" })}
                <span className="flex h-2.5 items-center">{!isSel && <StatusShape status={status} />}</span>
              </button>
            );
          })}
        </div>
      )}

      {mode === "year" && (
        <div className="grid grid-cols-2 gap-1.5">
          {years.map((y) => {
            const s = `${y}-01-01`;
            const isSel = s === selStart;
            const status = s <= today ? statusOf(s, `${y}-12-31`) : "none";
            return (
              <button
                key={y}
                onClick={() => onSelect(s)}
                className={`flex items-center justify-center gap-2 rounded-xl py-3 text-sm transition ${
                  isSel ? "bg-brand font-semibold text-white" : "hover:bg-canvas"
                }`}
              >
                {y}
                {!isSel && <StatusShape status={status} />}
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-4 flex items-center gap-4 border-t border-line pt-3 text-xs text-ink/70">
        <span className="flex items-center gap-1.5">
          <StatusShape status="within" /> Within target
        </span>
        <span className="flex items-center gap-1.5">
          <StatusShape status="over" /> Over target
        </span>
      </div>
    </div>
  );
}

function MonthGrid({
  view,
  mode,
  selStart,
  selEnd,
  today,
  statusOf,
  onSelect,
}: {
  view: string;
  mode: "day" | "week";
  selStart: string;
  selEnd: string;
  today: string;
  statusOf: (start: string, end: string) => Status;
  onSelect: (day: string) => void;
}) {
  const first = startOfWeek(view);
  const weeks = Array.from({ length: 6 }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(first, w * 7 + d)));
  const month = view.slice(0, 7);

  return (
    <div role="grid" aria-label="Calendar">
      <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-semibold text-ink/50" role="row">
        {WEEKDAYS.map((d) => (
          <span key={d} role="columnheader">
            {d}
          </span>
        ))}
      </div>
      {weeks.map((week) => {
        const weekSel = mode === "week" && week[0] === selStart;
        return (
          <div
            key={week[0]}
            role="row"
            className={`grid grid-cols-7 rounded-xl ${weekSel ? "bg-brand-soft ring-1 ring-brand/30" : mode === "week" ? "hover:bg-canvas" : ""}`}
          >
            {week.map((day) => {
              const inMonth = day.slice(0, 7) === month;
              const isSel = mode === "day" && day === selStart;
              const isToday = day === today;
              const status = day <= today ? statusOf(day, day) : "none";
              return (
                <button
                  key={day}
                  role="gridcell"
                  aria-selected={isSel || (mode === "week" && day >= selStart && day <= selEnd)}
                  aria-label={`${parseKey(day).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })}${
                    status === "over" ? ", over target" : status === "within" ? ", within target" : ""
                  }`}
                  onClick={() => onSelect(mode === "week" ? periodStart(day, "week") : day)}
                  className={`flex h-10 flex-col items-center justify-center gap-0.5 rounded-xl text-sm transition ${
                    isSel ? "bg-brand font-semibold text-white shadow-brand" : mode === "day" ? "hover:bg-canvas" : ""
                  } ${!inMonth && !isSel ? "text-ink/30" : "text-ink"} ${isToday && !isSel ? "font-bold text-brand" : ""}`}
                >
                  <span className="readout leading-none">{parseKey(day).getDate()}</span>
                  <span className="flex h-2.5 items-center">{!isSel && inMonth && <StatusShape status={status} size={6} />}</span>
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
