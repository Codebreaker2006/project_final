"use client";

import { useMemo, useState } from "react";
import { addDays, daysBetween, formatPeriod, parseKey } from "@/lib/periods";
import { CHART, niceTicks, useWidth } from "./chartUtils";

const H = 240;
const M = { top: 16, right: 84, bottom: 28, left: 48 };

export interface WeightPoint {
  date: string;
  value: number; // display unit
}

/**
 * Logged weigh-ins (solid line + dots) against the projected path to the
 * goal (dashed), with the goal and ideal weights as labelled reference lines.
 */
export default function WeightChart({
  windowStart,
  windowEnd,
  today,
  logged,
  projected,
  goal,
  ideal,
  unit,
  selectedRange,
}: {
  windowStart: string;
  windowEnd: string;
  today: string;
  logged: WeightPoint[];
  projected: WeightPoint[];
  goal: number | null;
  ideal: number;
  unit: string;
  selectedRange: [string, string];
}) {
  const [wrapRef, width] = useWidth<HTMLDivElement>();
  const [hoverDay, setHoverDay] = useState<string | null>(null);

  const innerW = width - M.left - M.right;
  const innerH = H - M.top - M.bottom;
  const span = Math.max(1, daysBetween(windowStart, windowEnd));
  const xOf = (day: string) => M.left + (daysBetween(windowStart, day) / span) * innerW;

  const inWindow = (p: WeightPoint) => p.date >= windowStart && p.date <= windowEnd;
  const loggedIn = logged.filter(inWindow);
  const projIn = projected.filter(inWindow);
  const showIdeal = goal == null || Math.abs(goal - ideal) >= 0.5;

  const values = [...loggedIn.map((p) => p.value), ...projIn.map((p) => p.value), ...(goal != null ? [goal] : []), ideal];
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const pad = Math.max(1, (hi - lo) * 0.12);
  const ticks = niceTicks(lo - pad, hi + pad, 4);
  const y0 = ticks[0];
  const y1 = ticks[ticks.length - 1];
  const yOf = (v: number) => M.top + innerH - ((v - y0) / (y1 - y0)) * innerH;

  const line = (pts: WeightPoint[]) => pts.map((p, i) => `${i ? "L" : "M"}${xOf(p.date)},${yOf(p.value)}`).join("");

  const byDate = useMemo(() => new Map(logged.map((p) => [p.date, p.value])), [logged]);
  const projByDate = useMemo(() => new Map(projected.map((p) => [p.date, p.value])), [projected]);

  function onMove(e: React.MouseEvent<SVGRectElement>) {
    const rect = (e.target as SVGRectElement).getBoundingClientRect();
    const frac = (e.clientX - rect.left) / rect.width;
    const day = addDays(windowStart, Math.round(frac * span));
    // Snap to a weigh-in within 3 days if there is one, so dots are easy to hit.
    let best: string | null = null;
    for (const p of loggedIn) {
      const dist = Math.abs(daysBetween(p.date, day));
      if (dist <= 3 && (best === null || dist < Math.abs(daysBetween(best, day)))) best = p.date;
    }
    setHoverDay(best ?? day);
  }

  const selVisible = selectedRange[1] >= windowStart && selectedRange[0] <= windowEnd;
  const hoverLogged = hoverDay ? byDate.get(hoverDay) : undefined;
  const hoverProj = hoverDay ? projByDate.get(hoverDay) : undefined;
  const everyDays = Math.max(1, Math.ceil(span / Math.max(1, Math.floor(innerW / 80))));

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-ink/70">
        <span className="flex items-center gap-1.5">
          <svg width="22" height="10" aria-hidden="true">
            <path d="M1 5H21" stroke={CHART.weight} strokeWidth="2" />
            <circle cx="11" cy="5" r="4" fill={CHART.weight} stroke="#fff" strokeWidth="2" />
          </svg>
          Logged weight
        </span>
        <span className="flex items-center gap-1.5">
          <svg width="22" height="8" aria-hidden="true">
            <path d="M1 4H21" stroke={CHART.ink} strokeWidth="2" strokeDasharray="5 4" />
          </svg>
          Projected path
        </span>
        <span className="ml-auto text-ink/60">{unit}</span>
      </div>

      <div ref={wrapRef} className="relative" onMouseLeave={() => setHoverDay(null)}>
        <svg width={width} height={H} role="img" aria-label="Weight over time compared with the projected path to your goal">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={M.left} x2={M.left + innerW} y1={yOf(t)} y2={yOf(t)} stroke={CHART.grid} strokeWidth={1} />
              <text x={M.left - 8} y={yOf(t)} dy="0.32em" textAnchor="end" fontSize={11} fill={CHART.ink2} className="readout">
                {Number.isInteger(t) ? t : t.toFixed(1)}
              </text>
            </g>
          ))}

          {selVisible && (
            <rect
              x={Math.max(M.left, xOf(selectedRange[0]))}
              y={M.top}
              width={Math.max(3, Math.min(M.left + innerW, xOf(selectedRange[1]) + innerW / span) - Math.max(M.left, xOf(selectedRange[0])))}
              height={innerH}
              rx={4}
              fill="#0A7F55"
              opacity={0.08}
            />
          )}

          {/* Reference lines, labelled at the right edge. */}
          {goal != null && (
            <g>
              <line x1={M.left} x2={M.left + innerW} y1={yOf(goal)} y2={yOf(goal)} stroke="#0A7F55" strokeWidth={1.5} />
              <text x={M.left + innerW + 6} y={yOf(goal)} dy="0.32em" fontSize={11} fill={CHART.ink} fontWeight={600}>
                Goal {goal.toFixed(1)}
              </text>
            </g>
          )}
          {showIdeal && (
            <g>
              <line x1={M.left} x2={M.left + innerW} y1={yOf(ideal)} y2={yOf(ideal)} stroke={CHART.ink2} strokeWidth={1} />
              <text
                x={M.left + innerW + 6}
                y={yOf(ideal) + (goal != null && Math.abs(yOf(goal) - yOf(ideal)) < 14 ? (yOf(ideal) > yOf(goal) ? 8 : -8) : 0)}
                dy="0.32em"
                fontSize={11}
                fill={CHART.ink2}
              >
                Ideal {ideal.toFixed(1)}
              </text>
            </g>
          )}

          {projIn.length > 1 && (
            <path d={line(projIn)} fill="none" stroke={CHART.ink} strokeWidth={2} strokeDasharray="5 4" strokeLinejoin="round" />
          )}
          {loggedIn.length > 1 && (
            <path d={line(loggedIn)} fill="none" stroke={CHART.weight} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          )}
          {loggedIn.map((p) => (
            <circle
              key={p.date}
              cx={xOf(p.date)}
              cy={yOf(p.value)}
              r={hoverDay === p.date ? 6 : 4}
              fill={CHART.weight}
              stroke={CHART.surface}
              strokeWidth={2}
            />
          ))}

          {today >= windowStart && today <= windowEnd && (
            <line x1={xOf(today)} x2={xOf(today)} y1={M.top} y2={M.top + innerH} stroke={CHART.ink2} strokeWidth={1} strokeOpacity={0.6} />
          )}

          {hoverDay && (
            <line x1={xOf(hoverDay)} x2={xOf(hoverDay)} y1={M.top} y2={M.top + innerH} stroke={CHART.ink} strokeWidth={1} strokeOpacity={0.35} />
          )}

          <line x1={M.left} x2={M.left + innerW} y1={M.top + innerH} y2={M.top + innerH} stroke="#CBD5D1" strokeWidth={1} />
          {Array.from({ length: Math.floor(span / everyDays) + 1 }, (_, i) => addDays(windowStart, i * everyDays)).map((d) => (
            <text key={d} x={xOf(d)} y={H - 8} fontSize={11} fill={CHART.ink2} textAnchor="middle">
              {parseKey(d).toLocaleDateString([], { month: "short", day: "numeric" })}
            </text>
          ))}

          <rect x={M.left} y={M.top} width={innerW} height={innerH} fill="transparent" onMouseMove={onMove} />
        </svg>

        {hoverDay && (hoverLogged != null || hoverProj != null) && (
          <div
            className="pointer-events-none absolute top-2 z-10 w-52 rounded-xl border border-line bg-white p-3 text-xs shadow-lift"
            style={{ left: Math.min(Math.max(0, xOf(hoverDay) - 104), width - 208) }}
          >
            <p className="font-semibold text-ink">{formatPeriod(hoverDay, "day")}</p>
            {hoverLogged != null && (
              <p className="mt-1.5 flex justify-between text-ink/70">
                <span>Logged</span>
                <span className="readout font-semibold text-ink">
                  {hoverLogged.toFixed(1)} {unit}
                </span>
              </p>
            )}
            {hoverProj != null && (
              <p className="flex justify-between text-ink/70">
                <span>On plan</span>
                <span className="readout font-semibold text-ink">
                  {hoverProj.toFixed(1)} {unit}
                </span>
              </p>
            )}
            {hoverLogged != null && hoverProj != null && (
              <p className="mt-1 text-ink/60">
                {Math.abs(hoverLogged - hoverProj) < 0.05
                  ? "Right on plan"
                  : `${Math.abs(hoverLogged - hoverProj).toFixed(1)} ${unit} ${hoverLogged > hoverProj ? "above" : "below"} plan`}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
