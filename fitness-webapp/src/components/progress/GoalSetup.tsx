"use client";

import { FormEvent, useMemo, useState } from "react";
import { ProfileData, UnitSystem, kgToLbs, lbsToKg } from "@/lib/fitness";
import { DEFAULT_PLAN_DAYS, GoalSettings, MAX_DEFICIT, MAX_SURPLUS, buildPlan, calorieFloor } from "@/lib/goals";
import { addDays, addMonthsKeepDay, formatPeriod } from "@/lib/periods";
import { Icon } from "@/components/ui";

/**
 * Set or change the weight goal. Shows the resulting daily calorie target
 * live, before saving, including when a safety limit stretches the timeline.
 */
export default function GoalSetup({
  profile,
  currentWeightKg,
  goal,
  idealKg,
  today,
  onSaved,
  onCancel,
}: {
  profile: ProfileData;
  currentWeightKg: number;
  goal: GoalSettings;
  idealKg: number;
  today: string;
  onSaved: (goal: GoalSettings) => void;
  onCancel?: () => void;
}) {
  const imperial = profile.unitSystem === UnitSystem.Imperial;
  const unit = imperial ? "lbs" : "kg";
  const toDisplay = (kg: number) => (imperial ? kgToLbs(kg) : kg);

  const [birthYear, setBirthYear] = useState(goal.birthYear ? String(goal.birthYear) : "");
  const [goalWeight, setGoalWeight] = useState(toDisplay(goal.goalWeightKg ?? idealKg).toFixed(1));
  const [goalDate, setGoalDate] = useState(
    goal.goalDate && goal.goalDate > today ? goal.goalDate : addDays(today, DEFAULT_PLAN_DAYS)
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const draft: GoalSettings = useMemo(() => {
    const gw = Number(goalWeight);
    return {
      birthYear: Number(birthYear) > 1900 ? Number(birthYear) : null,
      goalWeightKg: gw > 0 ? (imperial ? lbsToKg(gw) : gw) : null,
      goalDate,
      planStartDate: today,
      planStartWeightKg: currentWeightKg,
    };
  }, [birthYear, goalWeight, goalDate, imperial, today, currentWeightKg]);

  const preview = useMemo(
    () => (goalDate > today ? buildPlan({ ...profile, weightKg: currentWeightKg }, draft, today) : null),
    [profile, currentWeightKg, draft, goalDate, today]
  );
  const first = preview?.days[0];

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/goal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ birthYear: Number(birthYear), goalWeight: Number(goalWeight), unit, goalDate, today }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Couldn't save your goal.");
        setSaving(false);
        return;
      }
      onSaved(draft);
    } catch {
      setError("Couldn't reach the server.");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold">{goal.goalWeightKg ? "Change your goal" : "Set your goal"}</h2>
          <p className="mt-1 text-sm text-ink/60">
            Your daily calorie target is worked out from your age, size, activity level and how fast you want to get there.
          </p>
        </div>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand">
          <Icon name="target" className="h-6 w-6" />
        </span>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-ink">Birth year</span>
          <input
            type="number"
            inputMode="numeric"
            required
            value={birthYear}
            onChange={(e) => setBirthYear(e.target.value)}
            placeholder="e.g. 1996"
            className="input"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-ink">Goal weight ({unit})</span>
          <input
            type="number"
            step="0.1"
            required
            value={goalWeight}
            onChange={(e) => setGoalWeight(e.target.value)}
            className="input"
          />
          <button
            type="button"
            onClick={() => setGoalWeight(toDisplay(idealKg).toFixed(1))}
            className="mt-1.5 text-xs link"
          >
            Use my ideal weight ({toDisplay(idealKg).toFixed(1)} {unit})
          </button>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-ink">Reach it by</span>
          <input
            type="date"
            required
            min={addDays(today, 1)}
            value={goalDate}
            onChange={(e) => setGoalDate(e.target.value)}
            className="input"
          />
          <span className="mt-1.5 flex gap-1.5">
            {[1, 3, 6].map((m) => (
              <button key={m} type="button" onClick={() => setGoalDate(addMonthsKeepDay(today, m))} className="chip px-2.5 py-0.5 text-xs">
                {m} mo
              </button>
            ))}
          </span>
        </label>
      </div>

      {preview && first && (
        <div className="mt-6 rounded-2xl bg-canvas p-4">
          <p className="label-caps">Preview</p>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="readout text-3xl font-extrabold text-ink">{first.targetKcal.toLocaleString()}</span>
            <span className="text-sm text-ink/70">kcal per day to start</span>
          </div>
          <p className="mt-2 text-sm text-ink/70">
            You burn about <b className="text-ink">{first.maintenanceKcal.toLocaleString()} kcal</b> a day.{" "}
            {preview.direction === "maintain"
              ? "Your goal is your current weight, so the target is to eat about what you burn."
              : preview.reachable
                ? `Eating ${Math.abs(first.maintenanceKcal - first.targetKcal).toLocaleString()} kcal ${
                    preview.direction === "lose" ? "less" : "more"
                  } than that gets you to ${toDisplay(preview.goalWeightKg).toFixed(1)} ${unit} by ${formatPeriod(preview.reachDate, "day")}.`
                : ""}
          </p>
          {!preview.reachable && (
            <p className="alert-error mt-3">
              At your activity level you burn about {first.maintenanceKcal.toLocaleString()} kcal a day, which is already under the safe
              minimum of {calorieFloor(profile.sex).toLocaleString()} kcal. Eating less isn&apos;t a safe way to lose weight here; more
              activity (and a talk with a doctor or dietitian) is the better route.
            </p>
          )}
          {preview.reachable && preview.limitedBy && (
            <p className="mt-3 rounded-xl border border-carbs/40 bg-carbs/10 px-3.5 py-2.5 text-sm text-ink">
              {preview.limitedBy === "deficit" &&
                `Hitting your date would need more than a ${MAX_DEFICIT.toLocaleString()} kcal daily deficit, which isn't safe. `}
              {preview.limitedBy === "surplus" &&
                `Hitting your date would need more than ${MAX_SURPLUS} kcal over maintenance a day, which mostly adds fat. `}
              {preview.limitedBy === "floor" &&
                `Hitting your date would mean eating under ${calorieFloor(profile.sex).toLocaleString()} kcal a day, which isn't safe. `}
              At a safe pace you&apos;d get there on <b>{formatPeriod(preview.reachDate, "day")}</b> instead.
            </p>
          )}
        </div>
      )}

      {error && <p className="alert-error mt-4">{error}</p>}

      <div className="mt-6 flex flex-wrap gap-2">
        <button type="submit" disabled={saving} className="btn-primary px-6">
          {saving ? "Saving…" : "Save goal and start plan"}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="btn-secondary">
            Cancel
          </button>
        )}
      </div>
      <p className="mt-3 text-xs text-ink/60">
        Saving starts the plan from today at your current weight. These are estimates from a standard formula (Mifflin-St Jeor), not
        medical advice.
      </p>
    </form>
  );
}
