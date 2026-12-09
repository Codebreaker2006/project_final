/**
 * Rolls logged meals up into days, weeks, months and years and compares
 * them against the recommended calories.
 *
 * Fairness rule: a period is judged only on the days the user actually
 * logged. A week with 3 logged days compares those 3 days' intake with
 * those 3 days' targets, so unlogged days don't make a week look "under".
 */

import { Granularity, eachDay, periodRange, periodStart, nextPeriod, dateKey } from "@/lib/periods";

export interface LogEntry {
  id: string;
  logged_at: string;
  source: string;
  description: string;
  grams: number | null;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  sugar_g: number;
  sodium_mg: number;
}

export interface DayLog {
  kcal: number;
  entries: LogEntry[];
}

export type Status = "over" | "within" | "none";

export interface PeriodSummary {
  start: string;
  end: string;
  /** Days in the period up to today. */
  elapsedDays: number;
  loggedDays: number;
  /** Total eaten on logged days. */
  eaten: number;
  /** Total recommended on logged days (null without a plan). */
  target: number | null;
  eatenAvg: number | null;
  targetAvgLogged: number | null;
  /** Average recommended per day across the whole period (the plan path). */
  targetAvgAll: number | null;
  status: Status;
}

/** Group entries by the local calendar day they were eaten. */
export function groupByDay(entries: LogEntry[]): Map<string, DayLog> {
  const map = new Map<string, DayLog>();
  for (const e of entries) {
    const key = dateKey(new Date(e.logged_at));
    const day = map.get(key) ?? { kcal: 0, entries: [] };
    day.kcal += e.calories;
    day.entries.push(e);
    map.set(key, day);
  }
  for (const day of map.values()) day.entries.sort((a, b) => a.logged_at.localeCompare(b.logged_at));
  return map;
}

export function summarize(
  start: string,
  end: string,
  daily: Map<string, DayLog>,
  target: ((day: string) => number) | null,
  today: string
): PeriodSummary {
  const days = eachDay(start, end);
  let elapsedDays = 0;
  let loggedDays = 0;
  let eaten = 0;
  let targetLogged = 0;
  let targetAll = 0;

  for (const d of days) {
    if (target) targetAll += target(d);
    if (d <= today) elapsedDays++;
    const log = daily.get(d);
    if (log && log.entries.length > 0) {
      loggedDays++;
      eaten += log.kcal;
      if (target) targetLogged += target(d);
    }
  }

  const hasTarget = target !== null;
  return {
    start,
    end,
    elapsedDays,
    loggedDays,
    eaten,
    target: hasTarget && loggedDays > 0 ? targetLogged : null,
    eatenAvg: loggedDays > 0 ? eaten / loggedDays : null,
    targetAvgLogged: hasTarget && loggedDays > 0 ? targetLogged / loggedDays : null,
    targetAvgAll: hasTarget ? targetAll / days.length : null,
    status: !hasTarget || loggedDays === 0 ? "none" : eaten > targetLogged ? "over" : "within",
  };
}

/** Consecutive periods of size `g` covering [from, to]. */
export function buckets(
  from: string,
  to: string,
  g: Granularity,
  daily: Map<string, DayLog>,
  target: ((day: string) => number) | null,
  today: string
): PeriodSummary[] {
  const out: PeriodSummary[] = [];
  for (let k = periodStart(from, g); k <= to; k = nextPeriod(k, g)) {
    const [s, e] = periodRange(k, g);
    out.push(summarize(s, e, daily, target, today));
  }
  return out;
}

export function fmtKcal(n: number): string {
  return Math.round(n).toLocaleString();
}
