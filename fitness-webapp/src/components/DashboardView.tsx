"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  ProfileData,
  Sex,
  UnitSystem,
  getBmi,
  getIdealWeight,
  kgToLbs,
  metersToInches,
  ACTIVITY_LABELS,
  MEAL_LABELS,
  EXERCISE_LABELS,
} from "@/lib/fitness";
import { sumMacros, roundMacros, Macros } from "@/lib/nutrition/types";
import { Icon, IconName, MacroBars, MacroRing } from "@/components/ui";
import { GoalSettings, buildPlan, targetFor } from "@/lib/goals";
import { todayKey } from "@/lib/periods";
import { StatusShape } from "@/components/progress/StatusMark";

type Tab = "profile" | "bmi" | "ideal" | "today";

interface LogEntry {
  id: string;
  logged_at: string;
  source: string;
  description: string;
  grams: number | null;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

// Gauge runs from BMI 15 to 35; each band's share of the bar follows its range.
const GAUGE_MIN = 15;
const GAUGE_MAX = 35;
const BMI_SCALE: { label: string; range: string; from: number; to: number; color: string; active: (bmi: number) => boolean }[] = [
  { label: "Underweight", range: "below 18.5", from: 15, to: 18.5, color: "bg-sky-400", active: (b) => b < 18.5 },
  { label: "Normal weight", range: "18.5 – 24.9", from: 18.5, to: 25, color: "bg-brand-light", active: (b) => b >= 18.5 && b < 25 },
  { label: "Overweight", range: "25 – 29.9", from: 25, to: 30, color: "bg-carbs", active: (b) => b >= 25 && b < 30 },
  { label: "Obese", range: "30 and above", from: 30, to: 35, color: "bg-fat", active: (b) => b >= 30 },
];

const QUICK_ACTIONS: { href: string; label: string; hint: string; icon: IconName; tint: string }[] = [
  { href: "/log/search", label: "Search & weigh", hint: "USDA database", icon: "search", tint: "bg-brand-soft text-brand" },
  { href: "/log/barcode", label: "Scan barcode", hint: "Packaged food", icon: "barcode", tint: "bg-protein/10 text-protein" },
  { href: "/log/photo", label: "AI meal scan", hint: "Snap a photo", icon: "camera", tint: "bg-fat/10 text-fat" },
  { href: "/recipes", label: "Recipes", hint: "Build & find", icon: "book", tint: "bg-carbs/15 text-amber-700" },
  { href: "/progress", label: "Progress", hint: "Goal & calendar", icon: "activity", tint: "bg-brand text-white" },
  { href: "/compare", label: "Compare", hint: "Side by side", icon: "compare", tint: "bg-sky-100 text-sky-700" },
];

const SOURCE_ICONS: Record<string, IconName> = {
  search: "search",
  barcode: "barcode",
  recipe: "book",
  photo_scan: "camera",
};

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export default function DashboardView({ email, profile, goal }: { email: string; profile: ProfileData; goal: GoalSettings }) {
  const router = useRouter();
  const supabase = createClient();
  const [tab, setTab] = useState<Tab>("today");
  const [signingOut, setSigningOut] = useState(false);
  const [entries, setEntries] = useState<LogEntry[]>([]);
  const [loadingLog, setLoadingLog] = useState(true);
  const [hello, setHello] = useState("Welcome back");

  const isMetric = profile.unitSystem === UnitSystem.Metric;
  const bmi = useMemo(() => getBmi(profile), [profile]);
  const ideal = useMemo(() => getIdealWeight(profile), [profile]);
  const [today, setToday] = useState<string | null>(null);
  const plan = useMemo(() => (today ? buildPlan(profile, goal, today) : null), [profile, goal, today]);
  const todayTarget = plan && today ? targetFor(plan, today) : null;

  const displayWeight = isMetric ? profile.weightKg : kgToLbs(profile.weightKg);
  const displayHeight = isMetric ? profile.heightM : metersToInches(profile.heightM);
  const weightUnit = isMetric ? "kg" : "lbs";
  const idealDisplay = isMetric ? ideal.idealWeightKg : ideal.idealWeightLbs;
  const diffFromIdeal = displayWeight - idealDisplay;

  useEffect(() => {
    // Set on the client so the server-rendered HTML doesn't disagree about the hour.
    setHello(greeting());
    setToday(todayKey());
    fetch("/api/logs")
      .then((r) => r.json())
      .then((data) => setEntries(data.entries ?? []))
      .finally(() => setLoadingLog(false));
  }, []);

  const todayEntries = useMemo(() => {
    const todayStr = new Date().toDateString();
    return entries.filter((e) => new Date(e.logged_at).toDateString() === todayStr);
  }, [entries]);

  const todayTotals: Macros = useMemo(
    () =>
      roundMacros(
        sumMacros(
          todayEntries.map((e) => ({
            calories: e.calories,
            proteinG: e.protein_g,
            carbsG: e.carbs_g,
            fatG: e.fat_g,
            fiberG: 0,
            sugarG: 0,
            sodiumMg: 0,
          }))
        )
      ),
    [todayEntries]
  );

  async function handleSignOut() {
    setSigningOut(true);
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const initials = (email.split("@")[0] || "?").slice(0, 2).toUpperCase();
  const gaugePos = Math.min(100, Math.max(0, ((bmi.bmi - GAUGE_MIN) / (GAUGE_MAX - GAUGE_MIN)) * 100));

  return (
    <div className="page">
      <div className="page-wide">
        {/* Header */}
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-light to-brand text-sm font-bold text-white shadow-brand">
              {initials}
            </span>
            <div>
              <p className="text-sm text-ink/60">{hello}</p>
              <p className="max-w-[14rem] truncate font-display text-lg font-bold text-ink sm:max-w-none">{email}</p>
            </div>
          </div>
          <button onClick={handleSignOut} disabled={signingOut} className="btn-secondary px-3 py-2">
            <Icon name="logout" className="h-4 w-4" />
            <span className="hidden sm:inline">{signingOut ? "Signing out…" : "Sign out"}</span>
          </button>
        </header>

        {/* Quick actions */}
        <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {QUICK_ACTIONS.map((a) => (
            <Link
              key={a.href}
              href={a.href}
              className="card group flex flex-col gap-3 p-4 transition hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-lift"
            >
              <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${a.tint}`}>
                <Icon name={a.icon} />
              </span>
              <span>
                <span className="block text-sm font-semibold text-ink">{a.label}</span>
                <span className="block text-xs text-ink/60">{a.hint}</span>
              </span>
            </Link>
          ))}
        </div>

        {/* Tabs */}
        <nav className="segmented mt-7" aria-label="Dashboard sections">
          {(
            [
              ["today", "Today"],
              ["profile", "Profile"],
              ["bmi", "BMI"],
              ["ideal", "Ideal weight"],
            ] as [Tab, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              aria-pressed={tab === key}
              className={`segment ${tab === key ? "segment-active" : ""}`}
            >
              {label}
            </button>
          ))}
        </nav>

        <div key={tab} className="mt-5 animate-fade-up">
          {tab === "today" && (
            <div className="space-y-5">
              <section className="card p-6">
                <div className="mb-5 flex items-center justify-between">
                  <h2 className="text-lg font-bold">Today&apos;s intake</h2>
                  <span className="text-sm text-ink/60">
                    {new Date().toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" })}
                  </span>
                </div>
                {!loadingLog && todayTarget != null && (
                  <Link href="/progress" className="group mb-6 block rounded-xl bg-canvas px-4 py-3 transition hover:bg-brand-soft">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="text-ink/70">
                        <b className="readout text-ink">{Math.round(todayTotals.calories).toLocaleString()}</b> of{" "}
                        <b className="readout text-ink">{todayTarget.toLocaleString()}</b> kcal target
                      </span>
                      <span className="flex items-center gap-1.5 font-semibold text-ink">
                        <StatusShape status={todayTotals.calories > todayTarget ? "over" : "within"} />
                        {todayTotals.calories > todayTarget
                          ? `${Math.round(todayTotals.calories - todayTarget).toLocaleString()} over`
                          : `${Math.round(todayTarget - todayTotals.calories).toLocaleString()} left`}
                        <Icon name="chevronRight" className="h-4 w-4 text-ink/40 transition group-hover:translate-x-0.5" />
                      </span>
                    </div>
                    <div className="mt-2 h-2 rounded-full bg-white">
                      <div
                        className={`h-2 rounded-full transition-all duration-700 ${todayTotals.calories > todayTarget ? "bg-danger" : "bg-brand"}`}
                        style={{ width: `${Math.min(100, (todayTotals.calories / todayTarget) * 100)}%` }}
                      />
                    </div>
                  </Link>
                )}
                {!loadingLog && today && todayTarget == null && (
                  <Link href="/progress" className="mb-6 flex items-center justify-between rounded-xl border border-dashed border-brand/40 px-4 py-3 text-sm font-medium text-brand hover:bg-brand-soft">
                    Set a weight goal to get a daily calorie target
                    <Icon name="arrowRight" className="h-4 w-4" />
                  </Link>
                )}
                {loadingLog ? (
                  <div className="flex animate-pulse items-center gap-8">
                    <div className="h-[168px] w-[168px] rounded-full bg-canvas" />
                    <div className="flex-1 space-y-4">
                      <div className="h-4 rounded bg-canvas" />
                      <div className="h-4 rounded bg-canvas" />
                      <div className="h-4 rounded bg-canvas" />
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-8 sm:flex-row">
                    <MacroRing
                      calories={todayTotals.calories}
                      proteinG={todayTotals.proteinG}
                      carbsG={todayTotals.carbsG}
                      fatG={todayTotals.fatG}
                    />
                    <div className="w-full">
                      <MacroBars proteinG={todayTotals.proteinG} carbsG={todayTotals.carbsG} fatG={todayTotals.fatG} />
                      <p className="mt-4 text-xs text-ink/60">Percentages show each macro&apos;s share of today&apos;s calories.</p>
                    </div>
                  </div>
                )}
              </section>

              <section>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-lg font-bold">Logged meals</h2>
                  {!loadingLog && todayEntries.length > 0 && (
                    <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand">
                      {todayEntries.length} {todayEntries.length === 1 ? "item" : "items"}
                    </span>
                  )}
                </div>
                {loadingLog ? null : todayEntries.length === 0 ? (
                  <div className="card flex flex-col items-center px-6 py-10 text-center">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand">
                      <Icon name="utensils" className="h-6 w-6" />
                    </span>
                    <p className="mt-3 font-semibold text-ink">Nothing logged yet today</p>
                    <p className="mt-1 max-w-xs text-sm text-ink/60">Search, scan or snap your first meal to start filling in your day.</p>
                    <Link href="/log/search" className="btn-primary mt-5">
                      <Icon name="plus" className="h-4 w-4" />
                      Log food
                    </Link>
                  </div>
                ) : (
                  <ul className="list-card">
                    {todayEntries.map((e) => (
                      <li key={e.id} className="flex items-center gap-3 py-3.5">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-canvas text-ink/70">
                          <Icon name={SOURCE_ICONS[e.source] ?? "utensils"} className="h-[18px] w-[18px]" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-ink">{e.description}</p>
                          <p className="text-xs text-ink/60">
                            {new Date(e.logged_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                            {e.grams ? ` · ${e.grams}g` : ""} · {sourceLabel(e.source)}
                          </p>
                        </div>
                        <span className="readout whitespace-nowrap text-sm font-bold text-ink">
                          {Math.round(e.calories)} <span className="font-medium text-ink/60">kcal</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}

          {tab === "profile" && (
            <section className="card p-6">
              <div className="mb-5 flex items-center justify-between">
                <h2 className="text-lg font-bold">Your stats</h2>
                <a href="/survey" className="btn-secondary px-3 py-2">
                  Update answers
                </a>
              </div>
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <ProfileTile icon="user" label="Sex" value={profile.sex === Sex.male ? "Male" : "Female"} />
                <ProfileTile icon="scale" label="Weight" value={`${displayWeight.toFixed(1)} ${weightUnit}`} />
                <ProfileTile
                  icon="ruler"
                  label="Height"
                  value={
                    isMetric
                      ? `${displayHeight.toFixed(2)} m`
                      : `${Math.floor(displayHeight / 12)} ft ${Math.round(displayHeight % 12)} in`
                  }
                />
                <ProfileTile icon="activity" label="Activity level" value={ACTIVITY_LABELS[profile.activityLevel]} />
                <ProfileTile icon="utensils" label="Meal logged most often" value={MEAL_LABELS[profile.mealType]} />
                <ProfileTile icon="dumbbell" label="Preferred exercise" value={EXERCISE_LABELS[profile.exerciseCategory]} />
                <ProfileTile icon="globe" label="Unit system" value={isMetric ? "Metric" : "Imperial"} />
              </dl>
            </section>
          )}

          {tab === "bmi" && (
            <section className="card p-6">
              <h2 className="text-lg font-bold">Body mass index</h2>
              <p className="mt-1 text-sm text-ink/60">Calculated from the weight and height you entered.</p>

              <div className="mt-6 flex items-end gap-3">
                <span className="readout text-6xl font-extrabold text-ink">{bmi.bmi.toFixed(1)}</span>
                <span className="mb-2 rounded-full bg-brand-soft px-3 py-1 text-sm font-semibold text-brand">{bmi.category}</span>
              </div>

              <div className="relative mt-8">
                <div className="flex h-3 overflow-hidden rounded-full">
                  {BMI_SCALE.map((s) => (
                    <div
                      key={s.label}
                      className={`${s.color} ${s.active(bmi.bmi) ? "" : "opacity-40"}`}
                      style={{ width: `${((s.to - s.from) / (GAUGE_MAX - GAUGE_MIN)) * 100}%` }}
                    />
                  ))}
                </div>
                <div
                  className="absolute -top-1.5 h-6 w-6 -translate-x-1/2 rounded-full border-4 border-white bg-ink shadow-lift transition-all duration-700"
                  style={{ left: `${gaugePos}%` }}
                  aria-hidden="true"
                />
              </div>

              <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {BMI_SCALE.map((row) => (
                  <div
                    key={row.label}
                    className={`rounded-xl border px-3 py-2.5 text-sm transition ${
                      row.active(bmi.bmi) ? "border-brand/30 bg-brand-soft" : "border-line bg-white"
                    }`}
                  >
                    <p className="flex items-center gap-1.5 font-semibold text-ink">
                      <span className={`h-2 w-2 rounded-full ${row.color}`} />
                      {row.label}
                    </p>
                    <p className="readout text-xs text-ink/60">{row.range}</p>
                  </div>
                ))}
              </div>
              <p className="mt-6 max-w-md text-xs text-ink/60">
                BMI = weight ÷ height². It&apos;s a rough screening measure, not a diagnosis — it doesn&apos;t
                account for muscle mass, bone density, or body composition.
              </p>
            </section>
          )}

          {tab === "ideal" && (
            <section className="card p-6">
              <h2 className="text-lg font-bold">Ideal weight</h2>
              <p className="mt-1 text-sm text-ink/60">The midpoint of the healthy BMI range (18.5–24.9) for your height.</p>

              <div className="mt-6 flex items-baseline gap-2">
                <span className="readout text-6xl font-extrabold text-ink">{idealDisplay.toFixed(1)}</span>
                <span className="text-lg font-medium text-ink/60">{weightUnit}</span>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-canvas p-4">
                  <p className="label-caps">Your current weight</p>
                  <p className="readout mt-1 text-2xl font-bold text-ink">
                    {displayWeight.toFixed(1)} <span className="text-base font-medium text-ink/60">{weightUnit}</span>
                  </p>
                </div>
                <div className="rounded-xl bg-canvas p-4">
                  <p className="label-caps">Difference from ideal</p>
                  <p className="readout mt-1 text-2xl font-bold text-ink">
                    {diffFromIdeal > 0 ? "+" : ""}
                    {diffFromIdeal.toFixed(1)} <span className="text-base font-medium text-ink/60">{weightUnit}</span>
                  </p>
                </div>
              </div>
              <p className="mt-6 max-w-md text-xs text-ink/60">
                This is a general estimate based on height alone. It doesn&apos;t account for frame size,
                muscle mass, age, or individual health history.
              </p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

function sourceLabel(source: string): string {
  switch (source) {
    case "search":
      return "searched";
    case "barcode":
      return "scanned";
    case "recipe":
      return "recipe";
    case "photo_scan":
      return "AI scan";
    default:
      return source;
  }
}

function ProfileTile({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-canvas p-3.5">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-brand shadow-sm">
        <Icon name={icon} className="h-[18px] w-[18px]" />
      </span>
      <div>
        <dt className="text-xs text-ink/60">{label}</dt>
        <dd className="text-sm font-semibold text-ink">{value}</dd>
      </div>
    </div>
  );
}
