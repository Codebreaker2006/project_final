/**
 * Calendar-date helpers. Dates are handled as local "YYYY-MM-DD" keys so a
 * meal eaten at 11pm counts toward the day the user ate it, not the UTC day.
 */

export type Granularity = "day" | "week" | "month" | "year";

const pad = (n: number) => String(n).padStart(2, "0");

export function dateKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Local midnight of a date key. */
export function parseKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function todayKey(): string {
  return dateKey(new Date());
}

export function addDays(key: string, n: number): string {
  const d = parseKey(key);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}

export function addMonths(key: string, n: number): string {
  const d = parseKey(key);
  return dateKey(new Date(d.getFullYear(), d.getMonth() + n, 1));
}

/** Whole days from a to b (b later → positive). Uses noon to dodge DST shifts. */
export function daysBetween(a: string, b: string): number {
  const da = parseKey(a);
  const db = parseKey(b);
  da.setHours(12);
  db.setHours(12);
  return Math.round((db.getTime() - da.getTime()) / 86_400_000);
}

/** Weeks start on Monday. */
export function startOfWeek(key: string): string {
  const d = parseKey(key);
  const offset = (d.getDay() + 6) % 7;
  return addDays(key, -offset);
}

export function startOfMonth(key: string): string {
  return `${key.slice(0, 7)}-01`;
}

export function startOfYear(key: string): string {
  return `${key.slice(0, 4)}-01-01`;
}

/** The key of the period (of the given size) that contains `key`. */
export function periodStart(key: string, g: Granularity): string {
  switch (g) {
    case "day":
      return key;
    case "week":
      return startOfWeek(key);
    case "month":
      return startOfMonth(key);
    case "year":
      return startOfYear(key);
  }
}

/** First and last day (inclusive) of the period that contains `key`. */
export function periodRange(key: string, g: Granularity): [string, string] {
  const start = periodStart(key, g);
  switch (g) {
    case "day":
      return [start, start];
    case "week":
      return [start, addDays(start, 6)];
    case "month":
      return [start, addDays(addMonths(start, 1), -1)];
    case "year":
      return [start, `${start.slice(0, 4)}-12-31`];
  }
}

export function nextPeriod(key: string, g: Granularity): string {
  const start = periodStart(key, g);
  switch (g) {
    case "day":
      return addDays(start, 1);
    case "week":
      return addDays(start, 7);
    case "month":
      return addMonths(start, 1);
    case "year":
      return `${Number(start.slice(0, 4)) + 1}-01-01`;
  }
}

/** Every day key from a to b inclusive. */
export function eachDay(a: string, b: string): string[] {
  const out: string[] = [];
  for (let k = a; k <= b; k = addDays(k, 1)) out.push(k);
  return out;
}

export function formatPeriod(key: string, g: Granularity): string {
  const d = parseKey(key);
  switch (g) {
    case "day":
      return d.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric", year: "numeric" });
    case "week": {
      const [a, b] = periodRange(key, "week");
      const da = parseKey(a);
      const db = parseKey(b);
      const mon = (x: Date) => x.toLocaleDateString([], { month: "short" });
      // Built by hand: some locales render { day, year } without a month oddly.
      if (da.getMonth() === db.getMonth()) return `${mon(da)} ${da.getDate()} – ${db.getDate()}, ${db.getFullYear()}`;
      if (da.getFullYear() === db.getFullYear())
        return `${mon(da)} ${da.getDate()} – ${mon(db)} ${db.getDate()}, ${db.getFullYear()}`;
      return `${mon(da)} ${da.getDate()}, ${da.getFullYear()} – ${mon(db)} ${db.getDate()}, ${db.getFullYear()}`;
    }
    case "month":
      return d.toLocaleDateString([], { month: "long", year: "numeric" });
    case "year":
      return String(d.getFullYear());
  }
}

export function formatShort(key: string): string {
  return parseKey(key).toLocaleDateString([], { month: "short", day: "numeric" });
}

/** Same day-of-month n months later, clamped (Jan 31 + 1 month → Feb 28/29). */
export function addMonthsKeepDay(key: string, n: number): string {
  const d = parseKey(key);
  const target = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(d.getDate(), lastDay));
  return dateKey(target);
}
