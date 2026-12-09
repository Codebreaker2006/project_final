"use client";

import { useState } from "react";
import { Granularity, daysBetween, formatPeriod, parseKey } from "@/lib/periods";
import { PeriodSummary, fmtKcal } from "@/lib/progress";
import { CHART, columnPath, niceTicks, useWidth } from "./chartUtils";
import { StatusShape } from "./StatusMark";

const H = 260;
const M = { top: 22, right: 16, bottom: 28, left: 48 };

/**
 * Columns: average calories eaten per logged day in each period, colored by
 * whether that period went over its target. Line: the recommended calories
 * per day, solid up to today and dashed ahead to the goal date.
 */
export default function CalorieChart({
  data,
  granularity,
  windowStart,
  windowEnd,
  today,
  reachDate,
  selectedStart,
  onSelect,
}: {
  data: PeriodSummary[];
  granularity: Granularity;
  windowStart: string;
  windowEnd: string;
  today: string;
  reachDate: string | null;
  selectedStart: string;
  onSelect: (periodStart: string) => void;
}) {
  const [wrapRef, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);

  const innerW = width - M.left - M.right;
  const innerH = H - M.top - M.bottom;
  const span = daysBetween(windowStart, windowEnd) + 1;
  const xOf = (day: string) => M.left + (daysBetween(windowStart, day) / span) * innerW;
  const xEnd = (day: string) => M.left + ((daysBetween(windowStart, day) + 1) / span) * innerW;

  const maxVal = Math.max(1000, ...data.map((d) => Math.max(d.eatenAvg ?? 0, d.targetAvgAll ?? 0)));
  const ticks = niceTicks(0, maxVal * 1.08, 4);
  const yMax = ticks[ticks.length - 1];
  const yOf = (v: number) => M.top + innerH - (v / yMax) * innerH;

  // Recommended path as a step line, split at today into solid (past) and dashed (ahead).
  let past = "";
  let ahead = "";
  let lastY: number | null = null;
  for (const d of data) {
    if (d.targetAvgAll == null) continue;
    const x0 = Math.max(M.left, xOf(d.start));
    const x1 = Math.min(M.left + innerW, xEnd(d.end));
    const y = yOf(d.targetAvgAll);
    const isAhead = d.start > today;
    if (isAhead) {
      ahead += ahead === "" ? `M${x0},${lastY ?? y}V${y}H${x1}` : `V${y}H${x1}`;
    } else {
      past += past === "" ? `M${x0},${y}H${x1}` : `V${y}H${x1}`;
    }
    lastY = y;
  }

  // X labels: spaced at least ~72px apart.
  const slotPx = innerW / Math.max(1, data.length);
  const every = Math.max(1, Math.ceil(72 / slotPx));
  const labelFor = (d: PeriodSummary) => {
    const dt = parseKey(d.start);
    if (granularity === "month") {
      const mon = dt.toLocaleDateString([], { month: "short" });
      return dt.getMonth() === 0 ? `${mon} '${String(dt.getFullYear()).slice(2)}` : mon;
    }
    return dt.toLocaleDateString([], { month: "short", day: "numeric" });
  };

  const hovered = hover != null ? data[hover] : null;
  const unitNote = granularity === "day" ? "kcal" : "kcal per day (average of logged days)";

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-ink/70">
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-[3px] bg-brand" /> Within target
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-[3px] bg-danger" /> Over target
        </span>
        <span className="flex items-center gap-1.5">
          <svg width="22" height="8" aria-hidden="true">
            <path d="M1 4H21" stroke={CHART.ink} strokeWidth="2" strokeLinecap="round" />
          </svg>
          Recommended
        </span>
        <span className="flex items-center gap-1.5">
          <svg width="22" height="8" aria-hidden="true">
            <path d="M1 4H21" stroke={CHART.ink} strokeWidth="2" strokeDasharray="4 3" />
          </svg>
          Recommended, ahead
        </span>
        <span className="ml-auto text-ink/60">{unitNote}</span>
      </div>

      <div ref={wrapRef} className="relative" onMouseLeave={() => setHover(null)}>
        <svg width={width} height={H} role="img" aria-label={`Calories eaten versus recommended, by ${granularity}`}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={M.left} x2={M.left + innerW} y1={yOf(t)} y2={yOf(t)} stroke={CHART.grid} strokeWidth={1} />
              <text x={M.left - 8} y={yOf(t)} dy="0.32em" textAnchor="end" fontSize={11} fill={CHART.ink2} className="readout">
                {t >= 10000 ? `${t / 1000}K` : t.toLocaleString()}
              </text>
            </g>
          ))}

          {data.map((d, i) => {
            const x0 = xOf(d.start);
            const x1 = xEnd(d.end);
            const slot = x1 - x0;
            const isSel = d.start === selectedStart;
            const bw = Math.max(1.5, Math.min(24, slot - 2));
            const bx = x0 + (slot - bw) / 2;
            return (
              <g key={d.start}>
                {(isSel || hover === i) && (
                  <rect
                    x={x0}
                    y={M.top}
                    width={Math.max(slot, 2)}
                    height={innerH}
                    rx={4}
                    fill={isSel ? "#0A7F55" : CHART.ink}
                    opacity={isSel ? 0.1 : 0.04}
                  />
                )}
                {d.eatenAvg != null && (
                  <path
                    d={columnPath(bx, yOf(d.eatenAvg), bw, yOf(0) - yOf(d.eatenAvg))}
                    fill={d.status === "over" ? CHART.over : CHART.within}
                    opacity={hover == null || hover === i || isSel ? 1 : 0.55}
                  />
                )}
              </g>
            );
          })}

          {past && <path d={past} fill="none" stroke={CHART.ink} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />}
          {ahead && (
            <path d={ahead} fill="none" stroke={CHART.ink} strokeWidth={2} strokeDasharray="5 4" strokeLinejoin="round" />
          )}

          {today >= windowStart && today <= windowEnd && (
            <g>
              <line x1={xOf(today)} x2={xOf(today)} y1={M.top - 6} y2={M.top + innerH} stroke={CHART.ink2} strokeWidth={1} />
              <text x={xOf(today) + 4} y={M.top - 8} fontSize={11} fill={CHART.ink2}>
                Today
              </text>
            </g>
          )}
          {reachDate && reachDate >= windowStart && reachDate <= windowEnd && (
            <g>
              <line x1={xOf(reachDate)} x2={xOf(reachDate)} y1={M.top - 6} y2={M.top + innerH} stroke="#0A7F55" strokeWidth={1} />
              <text x={xOf(reachDate) - 4} y={M.top - 8} fontSize={11} fill={CHART.ink} textAnchor="end" fontWeight={600}>
                Goal
              </text>
            </g>
          )}

          <line x1={M.left} x2={M.left + innerW} y1={yOf(0)} y2={yOf(0)} stroke="#CBD5D1" strokeWidth={1} />
          {data.map((d, i) =>
            i % every === 0 ? (
              <text
                key={d.start}
                x={xOf(d.start) + (granularity === "day" ? 0 : (xEnd(d.end) - xOf(d.start)) / 2)}
                y={H - 8}
                fontSize={11}
                fill={CHART.ink2}
                textAnchor={granularity === "day" ? "start" : "middle"}
              >
                {labelFor(d)}
              </text>
            ) : null
          )}

          {/* Hit targets: the full column height, wider than the mark. */}
          {data.map((d, i) => (
            <rect
              key={d.start}
              x={xOf(d.start)}
              y={M.top}
              width={Math.max(4, xEnd(d.end) - xOf(d.start))}
              height={innerH}
              fill="transparent"
              className="cursor-pointer"
              onMouseEnter={() => setHover(i)}
              onClick={() => onSelect(d.start)}
            />
          ))}
        </svg>

        {hovered && (
          <div
            className="pointer-events-none absolute top-2 z-10 w-56 rounded-xl border border-line bg-white p-3 text-xs shadow-lift"
            style={{
              left: Math.min(Math.max(0, (xOf(hovered.start) + xEnd(hovered.end)) / 2 - 112), width - 224),
            }}
          >
            <p className="font-semibold text-ink">{formatPeriod(hovered.start, granularity)}</p>
            {hovered.eatenAvg != null ? (
              <>
                <p className="mt-1.5 flex justify-between text-ink/70">
                  <span>{granularity === "day" ? "Eaten" : "Eaten (avg/day)"}</span>
                  <span className="readout font-semibold text-ink">{fmtKcal(hovered.eatenAvg)} kcal</span>
                </p>
                {hovered.targetAvgLogged != null && (
                  <p className="flex justify-between text-ink/70">
                    <span>Recommended</span>
                    <span className="readout font-semibold text-ink">{fmtKcal(hovered.targetAvgLogged)} kcal</span>
                  </p>
                )}
                {granularity !== "day" && (
                  <p className="text-ink/60">
                    {hovered.loggedDays} of {hovered.elapsedDays} days logged
                  </p>
                )}
                {hovered.status !== "none" && hovered.target != null && (
                  <p className="mt-1.5 flex items-center gap-1.5 font-semibold text-ink">
                    <StatusShape status={hovered.status} />
                    {hovered.status === "over" ? "Over by " : "Under by "}
                    {fmtKcal(Math.abs(hovered.eaten - hovered.target))} kcal
                    {granularity !== "day" && " total"}
                  </p>
                )}
              </>
            ) : hovered.targetAvgAll != null ? (
              <p className="mt-1.5 flex justify-between text-ink/70">
                <span>{hovered.start > today ? "Plan" : "No logs · plan"}</span>
                <span className="readout font-semibold text-ink">{fmtKcal(hovered.targetAvgAll)} kcal/day</span>
              </p>
            ) : (
              <p className="mt-1.5 text-ink/60">Nothing logged</p>
            )}
            <p className="mt-1.5 text-[11px] text-ink/50">Click to open this {granularity}</p>
          </div>
        )}
      </div>

      <button onClick={() => setShowTable((v) => !v)} className="mt-2 text-xs link">
        {showTable ? "Hide table" : "View as table"}
      </button>
      {showTable && (
        <div className="mt-2 max-h-64 overflow-auto rounded-xl border border-line">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-canvas text-left text-ink/60">
              <tr>
                <th className="px-3 py-2 font-medium">Period</th>
                <th className="px-3 py-2 text-right font-medium">Eaten/day</th>
                <th className="px-3 py-2 text-right font-medium">Recommended/day</th>
                <th className="px-3 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.map((d) => (
                <tr key={d.start}>
                  <td className="px-3 py-1.5">{formatPeriod(d.start, granularity)}</td>
                  <td className="readout px-3 py-1.5 text-right">{d.eatenAvg != null ? fmtKcal(d.eatenAvg) : "–"}</td>
                  <td className="readout px-3 py-1.5 text-right">
                    {d.targetAvgLogged != null ? fmtKcal(d.targetAvgLogged) : d.targetAvgAll != null ? fmtKcal(d.targetAvgAll) : "–"}
                  </td>
                  <td className="px-3 py-1.5">{d.status === "over" ? "Over" : d.status === "within" ? "Within" : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
