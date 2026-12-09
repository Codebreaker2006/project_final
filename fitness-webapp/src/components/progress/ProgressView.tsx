"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ProfileData, UnitSystem, getIdealWeight, kgToLbs } from "@/lib/fitness";
import { GoalSettings, buildPlan, targetFor } from "@/lib/goals";
import {
  Granularity,
  addDays,
  addMonths,
  daysBetween,
  formatPeriod,
  formatShort,
  parseKey,
  periodRange,
  periodStart,
  startOfMonth,
  startOfWeek,
  startOfYear,
  todayKey,
} from "@/lib/periods";
import { LogEntry, buckets, fmtKcal, groupByDay, summarize } from "@/lib/progress";
import { analyzeSurplus } from "@/lib/recommendations";
import { Icon } from "@/components/ui";
import CalorieChart from "./CalorieChart";
import WeightChart, { WeightPoint } from "./WeightChart";
import PeriodCalendar from "./PeriodCalendar";
import GoalSetup from "./GoalSetup";
import Recommendations from "./Recommendations";
import { StatusBadge, StatusShape } from "./StatusMark";

interface WeightRow {
  logged_on: string;
  weight_kg: number;
}

const minKey = (...keys: string[]) => keys.reduce((a, b) => (a < b ? a : b));
const maxKey = (...keys: string[]) => keys.reduce((a, b) => (a > b ? a : b));

export default function ProgressView({
  profile,
  initialGoal,
  initialMode = "week",
}: {
  profile: ProfileData;
  initialGoal: GoalSettings;
  initialMode?: Granularity;
}) {
  // "Today" comes from the browser's clock and timezone, so wait for mount.
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => setToday(todayKey()), []);
  if (!today) {
    return (
      <div className="page">
        <div className="mx-auto max-w-6xl animate-pulse space-y-4">
          <div className="h-8 w-40 rounded-lg bg-white" />
          <div className="h-72 rounded-2xl bg-white" />
        </div>
      </div>
    );
  }
  return <Progress profile={profile} initialGoal={initialGoal} initialMode={initialMode} today={today} />;
}

function Progress({
  profile,
  initialGoal,
  initialMode,
  today,
}: {
  profile: ProfileData;
  initialGoal: GoalSettings;
  initialMode: Granularity;
  today: string;
}) {
  const router = useRouter();
  const imperial = profile.unitSystem === UnitSystem.Imperial;
  const unit = imperial ? "lbs" : "kg";
  const toDisplay = useCallback((kg: number) => (imperial ? kgToLbs(kg) : kg), [imperial]);

  const [goal, setGoal] = useState(initialGoal);
  const [editingGoal, setEditingGoal] = useState(false);
  const [currentWeightKg, setCurrentWeightKg] = useState(profile.weightKg);
  const [mode, setMode] = useState<Granularity>(initialMode);
  const [selected, setSelected] = useState(today);

  const [entries, setEntries] = useState<LogEntry[]>([]);
  const [loadedFrom, setLoadedFrom] = useState<string | null>(null);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [weights, setWeights] = useState<WeightRow[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const fetching = useRef(false);

  const idealKg = useMemo(() => getIdealWeight(profile).idealWeightKg, [profile]);
  const plan = useMemo(
    () => buildPlan({ ...profile, weightKg: currentWeightKg }, goal, today),
    [profile, currentWeightKg, goal, today]
  );
  const target = useMemo(() => (plan ? (d: string) => targetFor(plan, d) : null), [plan]);
  const daily = useMemo(() => groupByDay(entries), [entries]);

  // ── What's on screen ────────────────────────────────────────────────────
  const chartG: Granularity = mode === "year" ? "month" : mode;
  const [selStart, selEnd] = periodRange(selected, mode);
  const planEnd = plan ? plan.reachDate : today;

  const [windowStart, windowEnd] = useMemo(() => {
    let start: string;
    let end: string;
    let cap: string;
    switch (mode) {
      case "day":
        start = addDays(selStart, -30);
        end = maxKey(addDays(selStart, 14), planEnd, today);
        cap = addDays(start, 199);
        break;
      case "week":
        start = addDays(startOfWeek(selStart), -7 * 12);
        end = maxKey(selEnd, planEnd, today);
        cap = addDays(start, 7 * 80);
        break;
      case "month":
        start = addMonths(startOfMonth(selStart), -11);
        end = maxKey(selEnd, planEnd, today);
        cap = addMonths(start, 48);
        break;
      case "year":
        start = startOfYear(selStart);
        end = maxKey(selEnd, planEnd);
        cap = addMonths(start, 36);
        break;
    }
    end = minKey(end, cap);
    return [periodStart(start, chartG), periodRange(end, chartG)[1]];
  }, [mode, selStart, selEnd, planEnd, today, chartG]);

  // Recommendations look at the selected period, or the 30 days up to the selected day.
  const [recStart, recEnd] = mode === "day" ? [addDays(selStart, -29), selStart] : [selStart, minKey(selEnd, today)];

  // ── Data loading ────────────────────────────────────────────────────────
  const neededFrom = minKey(windowStart, recStart, selStart);
  useEffect(() => {
    if (fetching.current || (loadedFrom && neededFrom >= loadedFrom)) return;
    fetching.current = true;
    setLoadingLogs(true);
    const to = loadedFrom ?? addDays(today, 1);
    const qs = new URLSearchParams({ from: parseKey(neededFrom).toISOString(), to: parseKey(to).toISOString() });
    fetch(`/api/logs?${qs}`)
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error ?? "Couldn't load your logs.");
        setEntries((prev) => [...prev, ...(data.entries as LogEntry[])]);
        setLoadedFrom(neededFrom);
      })
      .catch((e: Error) => setLoadError(e.message))
      .finally(() => {
        fetching.current = false;
        setLoadingLogs(false);
      });
  }, [neededFrom, loadedFrom, today]);

  useEffect(() => {
    fetch("/api/weight")
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error ?? "Couldn't load your weigh-ins.");
        setWeights(data.weights);
      })
      .catch((e: Error) => setLoadError(e.message));
  }, []);

  // ── Derived numbers ─────────────────────────────────────────────────────
  const chartData = useMemo(
    () => buckets(windowStart, windowEnd, chartG, daily, target, today),
    [windowStart, windowEnd, chartG, daily, target, today]
  );
  const selSummary = useMemo(() => summarize(selStart, selEnd, daily, target, today), [selStart, selEnd, daily, target, today]);
  const statusOf = useCallback((s: string, e: string) => summarize(s, e, daily, target, today).status, [daily, target, today]);

  const analysis = useMemo(() => {
    if (!target) return null;
    const scoped = entries
      .map((e) => ({ ...e, date: formatDateKey(e.logged_at) }))
      .filter((e) => e.date >= recStart && e.date <= recEnd);
    return analyzeSurplus(scoped, target);
  }, [entries, target, recStart, recEnd]);

  const todayLog = daily.get(today);
  const todayTarget = target ? target(today) : null;
  const eatenToday = todayLog?.kcal ?? 0;

  const loggedWeights: WeightPoint[] = weights.map((w) => ({ date: w.logged_on, value: toDisplay(w.weight_kg) }));
  const projected: WeightPoint[] = plan ? plan.days.map((d) => ({ date: d.date, value: toDisplay(d.projectedWeightKg) })) : [];
  const goalKg = plan?.goalWeightKg ?? goal.goalWeightKg;
  const latestKg = weights.length ? weights[weights.length - 1].weight_kg : currentWeightKg;
  const startKg = plan?.startWeightKg ?? latestKg;
  const progressPct =
    goalKg != null && Math.abs(startKg - goalKg) > 0.05
      ? Math.max(0, Math.min(100, ((startKg - latestKg) / (startKg - goalKg)) * 100))
      : null;
  const onPlanKg = plan && today >= plan.startDate ? plan.days[Math.min(plan.days.length - 1, daysBetween(plan.startDate, today))]?.projectedWeightKg : null;

  const years = useMemo(() => {
    const now = Number(today.slice(0, 4));
    const last = Math.max(now, Number(planEnd.slice(0, 4)));
    return Array.from({ length: last - (now - 2) + 1 }, (_, i) => now - 2 + i);
  }, [today, planEnd]);

  function selectFromChart(start: string) {
    if (mode === "year") setMode("month");
    setSelected(start);
  }

  function openDay(day: string) {
    setMode("day");
    setSelected(day);
  }

  const showSetup = !plan || editingGoal;

  return (
    <div className="page">
      <div className="mx-auto max-w-6xl animate-fade-up">
        <Link href="/dashboard" className="back-link">
          <Icon name="arrowLeft" className="h-4 w-4" />
          Dashboard
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="page-title">Progress</h1>
            <p className="page-subtitle mb-0">Your calories against the plan, and your weight against your goal.</p>
          </div>
          {plan && !editingGoal && (
            <button onClick={() => setEditingGoal(true)} className="btn-secondary">
              <Icon name="target" className="h-4 w-4" />
              Change goal
            </button>
          )}
        </div>

        {loadError && <p className="alert-error mt-5">{loadError}</p>}

        {showSetup && (
          <div className="mt-6">
            <GoalSetup
              profile={profile}
              currentWeightKg={latestKg}
              goal={goal}
              idealKg={idealKg}
              today={today}
              onCancel={plan ? () => setEditingGoal(false) : undefined}
              onSaved={(g) => {
                setGoal(g);
                setCurrentWeightKg(latestKg);
                setEditingGoal(false);
                router.refresh();
              }}
            />
          </div>
        )}

        {/* Headline numbers */}
        {plan && (
          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Tile label="Today's target" value={`${fmtKcal(todayTarget ?? 0)}`} suffix="kcal" icon="target" />
            <Tile
              label="Eaten today"
              value={fmtKcal(eatenToday)}
              suffix="kcal"
              icon="flame"
              note={
                todayTarget != null
                  ? eatenToday > todayTarget
                    ? `${fmtKcal(eatenToday - todayTarget)} over`
                    : `${fmtKcal(todayTarget - eatenToday)} left`
                  : undefined
              }
              noteStatus={todayLog ? (eatenToday > (todayTarget ?? Infinity) ? "over" : "within") : "none"}
            />
            <Tile
              label={plan.direction === "gain" ? "To gain" : "To go"}
              value={goalKg != null ? Math.abs(toDisplay(latestKg) - toDisplay(goalKg)).toFixed(1) : "–"}
              suffix={unit}
              icon="scale"
              note={progressPct != null ? `${Math.round(progressPct)}% of the way` : undefined}
            />
            <Tile
              label="Goal date"
              value={parseKey(plan.reachDate).toLocaleDateString([], { month: "short", day: "numeric" })}
              suffix={String(parseKey(plan.reachDate).getFullYear())}
              icon="activity"
              note={
                plan.reachDate > today ? `${daysBetween(today, plan.reachDate)} days left` : plan.direction === "maintain" ? "Maintaining" : "Reached"
              }
            />
          </div>
        )}

        <div className="mt-6 grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          {/* Sidebar: calendar + the selected period's logs */}
          <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
            <PeriodCalendar
              mode={mode}
              onModeChange={(m) => setMode(m)}
              selected={selected}
              onSelect={setSelected}
              today={today}
              statusOf={statusOf}
              years={years}
            />

            <section className="card p-4" aria-live="polite">
              <p className="label-caps">{mode === "day" ? "Selected day" : `Selected ${mode}`}</p>
              <p className="mt-1 font-display text-base font-bold text-ink">{formatPeriod(selStart, mode)}</p>

              {selStart > today ? (
                <p className="mt-3 text-sm text-ink/60">
                  This is ahead of today.
                  {selSummary.targetAvgAll != null && (
                    <>
                      {" "}
                      The plan is <b className="readout text-ink">{fmtKcal(selSummary.targetAvgAll)} kcal</b> a day.
                    </>
                  )}
                </p>
              ) : (
                <>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className="rounded-xl bg-canvas p-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-ink/60">{mode === "day" ? "Eaten" : "Eaten, avg/day"}</p>
                      <p className="readout text-lg font-bold text-ink">
                        {selSummary.eatenAvg != null ? fmtKcal(selSummary.eatenAvg) : "–"}
                      </p>
                    </div>
                    <div className="rounded-xl bg-canvas p-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-ink/60">Recommended</p>
                      <p className="readout text-lg font-bold text-ink">
                        {selSummary.targetAvgLogged != null
                          ? fmtKcal(selSummary.targetAvgLogged)
                          : selSummary.targetAvgAll != null
                            ? fmtKcal(selSummary.targetAvgAll)
                            : "–"}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <StatusBadge
                      status={selSummary.status}
                      diff={selSummary.target != null ? selSummary.eaten - selSummary.target : null}
                    />
                    {mode !== "day" && (
                      <span className="text-xs text-ink/60">
                        {selSummary.loggedDays} of {selSummary.elapsedDays} days logged
                      </span>
                    )}
                  </div>

                  <div className="mt-4 max-h-[22rem] overflow-y-auto border-t border-line pt-3">
                    {loadingLogs && entries.length === 0 ? (
                      <p className="text-sm text-ink/60">Loading…</p>
                    ) : mode === "day" ? (
                      <DayEntries entries={daily.get(selStart)?.entries ?? []} />
                    ) : (
                      <PeriodDays start={selStart} end={minKey(selEnd, today)} daily={daily} target={target} onOpen={openDay} />
                    )}
                  </div>
                </>
              )}
            </section>
          </aside>

          {/* Main: charts + recommendations */}
          <div className="min-w-0 space-y-6">
            <section className="card p-6">
              <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold">Calories vs. recommended</h2>
                  <p className="mt-0.5 text-sm text-ink/60">
                    {plan
                      ? "The line is how much to eat each day to reach your goal on time. Click a column to open that period."
                      : "Set a goal to see your recommended calories."}
                  </p>
                </div>
              </div>
              <CalorieChart
                data={chartData}
                granularity={chartG}
                windowStart={windowStart}
                windowEnd={windowEnd}
                today={today}
                reachDate={plan?.reachDate ?? null}
                selectedStart={periodStart(selected, chartG)}
                onSelect={selectFromChart}
              />
            </section>

            <section className="card p-6">
              <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold">Weight vs. goal</h2>
                  <p className="mt-0.5 text-sm text-ink/60">
                    {goalKg != null && onPlanKg != null
                      ? `Plan says ${toDisplay(onPlanKg).toFixed(1)} ${unit} today; you're at ${toDisplay(latestKg).toFixed(1)} ${unit} (${
                          Math.abs(latestKg - onPlanKg) < 0.25
                            ? "on track"
                            : (plan?.direction === "gain" ? latestKg > onPlanKg : latestKg < onPlanKg)
                              ? "ahead of plan"
                              : "behind plan"
                        }).`
                      : "Log your weight regularly to see your trend against the plan."}
                  </p>
                </div>
                <WeighInForm
                  unit={unit}
                  today={today}
                  onLogged={(row) => {
                    setWeights((prev) =>
                      [...prev.filter((w) => w.logged_on !== row.logged_on), row].sort((a, b) => a.logged_on.localeCompare(b.logged_on))
                    );
                    if (!weights.some((w) => w.logged_on > row.logged_on)) setCurrentWeightKg(row.weight_kg);
                  }}
                />
              </div>
              <WeightChart
                windowStart={windowStart}
                windowEnd={windowEnd}
                today={today}
                logged={loggedWeights}
                projected={projected}
                goal={goalKg != null ? toDisplay(goalKg) : null}
                ideal={toDisplay(idealKg)}
                unit={unit}
                selectedRange={[selStart, selEnd]}
              />
              {loggedWeights.length === 0 && (
                <p className="mt-2 text-xs text-ink/60">No weigh-ins yet. The solid line appears once you log your weight.</p>
              )}
            </section>

            {analysis !== undefined && (
              <Recommendations
                items={analysis?.recommendations ?? []}
                overDays={analysis?.overDays ?? 0}
                loggedDays={analysis?.loggedDays ?? 0}
                totalSurplus={analysis?.totalSurplus ?? 0}
                hasPlan={!!plan}
                scopeLabel={
                  mode === "day"
                    ? `the 30 days up to ${formatShort(selStart)}`
                    : `${formatPeriod(selStart, mode)}${selEnd > today ? " so far" : ""}`
                }
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function formatDateKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function Tile({
  label,
  value,
  suffix,
  icon,
  note,
  noteStatus,
}: {
  label: string;
  value: string;
  suffix?: string;
  icon: "target" | "flame" | "scale" | "activity";
  note?: string;
  noteStatus?: "over" | "within" | "none";
}) {
  return (
    <div className="card p-4">
      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink/60">
        <Icon name={icon} className="h-4 w-4 text-brand" />
        {label}
      </p>
      <p className="mt-2 flex items-baseline gap-1.5">
        <span className="font-display text-2xl font-extrabold text-ink">{value}</span>
        {suffix && <span className="text-sm text-ink/60">{suffix}</span>}
      </p>
      {note && (
        <p className="mt-1 flex items-center gap-1.5 text-xs text-ink/70">
          {noteStatus && noteStatus !== "none" && <StatusShape status={noteStatus} size={7} />}
          {note}
        </p>
      )}
    </div>
  );
}

function DayEntries({ entries }: { entries: LogEntry[] }) {
  if (entries.length === 0) return <p className="text-sm text-ink/60">Nothing logged this day.</p>;
  return (
    <ul className="divide-y divide-line">
      {entries.map((e) => (
        <li key={e.id} className="flex items-start justify-between gap-3 py-2.5">
          <div className="min-w-0">
            <p className="text-sm font-medium text-ink">{e.description}</p>
            <p className="text-xs text-ink/60">
              {new Date(e.logged_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
              {e.grams ? ` · ${e.grams}g` : ""} · P {Math.round(e.protein_g)} · C {Math.round(e.carbs_g)} · F {Math.round(e.fat_g)}
            </p>
          </div>
          <span className="readout whitespace-nowrap text-sm font-semibold text-ink">{fmtKcal(e.calories)}</span>
        </li>
      ))}
    </ul>
  );
}

function PeriodDays({
  start,
  end,
  daily,
  target,
  onOpen,
}: {
  start: string;
  end: string;
  daily: Map<string, { kcal: number; entries: LogEntry[] }>;
  target: ((d: string) => number) | null;
  onOpen: (day: string) => void;
}) {
  const days: string[] = [];
  for (let d = end; d >= start; d = addDays(d, -1)) if (daily.get(d)?.entries.length) days.push(d);
  if (days.length === 0) return <p className="text-sm text-ink/60">Nothing logged in this period.</p>;
  return (
    <ul className="divide-y divide-line">
      {days.map((d) => {
        const kcal = daily.get(d)!.kcal;
        const t = target ? target(d) : null;
        const status = t == null ? "none" : kcal > t ? "over" : "within";
        return (
          <li key={d}>
            <button onClick={() => onOpen(d)} className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-2 rounded-lg px-2 py-2 text-left hover:bg-canvas">
              <span className="w-3">
                <StatusShape status={status} size={7} />
              </span>
              <span className="flex-1 text-sm text-ink">{parseKey(d).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}</span>
              <span className="readout text-sm font-semibold text-ink">{fmtKcal(kcal)}</span>
              {t != null && <span className="readout w-14 text-right text-xs text-ink/60">/ {fmtKcal(t)}</span>}
              <Icon name="chevronRight" className="h-4 w-4 text-ink/40" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function WeighInForm({
  unit,
  today,
  onLogged,
}: {
  unit: string;
  today: string;
  onLogged: (row: WeightRow) => void;
}) {
  const [value, setValue] = useState("");
  const [date, setDate] = useState(today);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/weight", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weight: Number(value), unit, date }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't save.");
      onLogged({ logged_on: date, weight_kg: data.weightKg });
      setValue("");
      setMsg({ ok: true, text: "Saved" });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Couldn't save." });
    }
    setSaving(false);
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
      <label className="sr-only" htmlFor="weigh-in">
        Weight in {unit}
      </label>
      <input
        id="weigh-in"
        type="number"
        step="0.1"
        min="0"
        required
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={`Weight (${unit})`}
        className="input w-32 py-2"
      />
      <label className="sr-only" htmlFor="weigh-in-date">
        Date
      </label>
      <input id="weigh-in-date" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} className="input w-40 py-2" />
      <button type="submit" disabled={saving} className="btn-primary py-2">
        <Icon name="plus" className="h-4 w-4" />
        {saving ? "Saving…" : "Log weight"}
      </button>
      {msg && <p className={`w-full text-xs ${msg.ok ? "text-brand" : "text-danger"}`}>{msg.text}</p>}
    </form>
  );
}
