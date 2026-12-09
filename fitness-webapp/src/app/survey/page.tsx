"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui";
import {
  Sex,
  ActivityLevel,
  MealType,
  ExerciseCategory,
  UnitSystem,
  HeightUnit,
  WeightUnit,
  ACTIVITY_LABELS,
  MEAL_LABELS,
  EXERCISE_LABELS,
} from "@/lib/fitness";

function Question({ n, total, label, children }: { n: number; total: number; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-4 py-6 first:pt-0 last:pb-0">
      <span className="readout flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-bold text-brand" aria-label={`Question ${n} of ${total}`}>
        {n}
      </span>
      <div className="min-w-0 flex-1">
      <label className="mb-3 block pt-1 font-semibold text-ink">{label}</label>
      {children}
      </div>
    </div>
  );
}

function RadioRow<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => (
        <button
          type="button"
          key={opt.value}
          onClick={() => onChange(opt.value)}
          aria-pressed={value === opt.value}
          className={`chip ${value === opt.value ? "chip-active" : ""}`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export default function SurveyPage() {
  const router = useRouter();

  const [sex, setSex] = useState<Sex>(Sex.male);
  const [unitSystem, setUnitSystem] = useState<UnitSystem>(UnitSystem.Metric);
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(ActivityLevel.Sedentary);
  const [mealType, setMealType] = useState<MealType>(MealType.breakfast);
  const [exerciseCategory, setExerciseCategory] = useState<ExerciseCategory>(ExerciseCategory.cardio);

  const [birthYear, setBirthYear] = useState("");
  const [weight, setWeight] = useState("");
  const [heightMetric, setHeightMetric] = useState("");
  const [heightFeet, setHeightFeet] = useState("");
  const [heightInches, setHeightInches] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const isMetric = unitSystem === UnitSystem.Metric;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const birthYearNum = Number(birthYear);
    const thisYear = new Date().getFullYear();
    if (!Number.isInteger(birthYearNum) || birthYearNum < thisYear - 110 || birthYearNum > thisYear - 13) {
      setError("Enter your birth year (you need to be 13 or older).");
      return;
    }

    const weightNum = Number(weight);
    if (!Number.isFinite(weightNum) || weightNum <= 0) {
      setError("Enter a valid weight.");
      return;
    }

    let heightValue: number;
    if (isMetric) {
      heightValue = Number(heightMetric);
      if (!Number.isFinite(heightValue) || heightValue <= 0) {
        setError("Enter a valid height in meters.");
        return;
      }
    } else {
      const feet = Number(heightFeet || 0);
      const inches = Number(heightInches || 0);
      if (!Number.isFinite(feet) || !Number.isFinite(inches) || feet + inches <= 0) {
        setError("Enter a valid height.");
        return;
      }
      heightValue = feet * 12 + inches;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sex,
          activityLevel,
          mealType,
          exerciseCategory,
          unitSystem,
          heightUnit: isMetric ? HeightUnit.meter : HeightUnit.ftin,
          weightUnit: isMetric ? WeightUnit.kg : WeightUnit.lbs,
          birthYear: birthYearNum,
          weight: weightNum,
          height: heightValue,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Couldn't save your info.");
        setLoading(false);
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Couldn't reach the server. Try again.");
      setLoading(false);
    }
  }

  return (
    <div className="page">
      <div className="page-inner">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-light to-brand text-white shadow-brand">
          <Icon name="target" className="h-6 w-6" />
        </span>
        <h1 className="page-title">Set up your log</h1>
        <p className="page-subtitle">A few questions, once. You can update these later from your dashboard.</p>

        <form onSubmit={handleSubmit}>
          <div className="card divide-y divide-line p-6">
          <Question n={1} total={8} label="Sex">
            <RadioRow
              value={sex}
              onChange={setSex}
              options={[
                { value: Sex.male, label: "Male" },
                { value: Sex.female, label: "Female" },
              ]}
            />
          </Question>

          <Question n={2} total={8} label="Birth year">
            <input
              type="number"
              inputMode="numeric"
              min={new Date().getFullYear() - 110}
              max={new Date().getFullYear() - 13}
              value={birthYear}
              onChange={(e) => setBirthYear(e.target.value)}
              placeholder="e.g. 1996"
              className="w-full max-w-xs input"
            />
            <p className="mt-2 text-xs text-ink/60">Used to estimate how many calories you burn each day.</p>
          </Question>

          <Question n={3} total={8} label="Unit system">
            <RadioRow
              value={unitSystem}
              onChange={setUnitSystem}
              options={[
                { value: UnitSystem.Metric, label: "Metric (kg, m)" },
                { value: UnitSystem.Imperial, label: "Imperial (lbs, ft/in)" },
              ]}
            />
          </Question>

          <Question n={4} total={8} label={`Weight (${isMetric ? "kg" : "lbs"})`}>
            <input
              type="number"
              step="0.1"
              min="0"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              placeholder={isMetric ? "e.g. 72" : "e.g. 160"}
              className="w-full max-w-xs input"
            />
          </Question>

          <Question n={5} total={8} label={isMetric ? "Height (meters)" : "Height (feet and inches)"}>
            {isMetric ? (
              <input
                type="number"
                step="0.01"
                min="0"
                value={heightMetric}
                onChange={(e) => setHeightMetric(e.target.value)}
                placeholder="e.g. 1.75"
                className="w-full max-w-xs input"
              />
            ) : (
              <div className="flex gap-3 max-w-xs">
                <input
                  type="number"
                  min="0"
                  value={heightFeet}
                  onChange={(e) => setHeightFeet(e.target.value)}
                  placeholder="ft"
                  className="flex-1 input"
                />
                <input
                  type="number"
                  min="0"
                  value={heightInches}
                  onChange={(e) => setHeightInches(e.target.value)}
                  placeholder="in"
                  className="flex-1 input"
                />
              </div>
            )}
          </Question>

          <Question n={6} total={8} label="Activity level">
            <RadioRow
              value={activityLevel}
              onChange={setActivityLevel}
              options={Object.values(ActivityLevel).map((v) => ({ value: v, label: ACTIVITY_LABELS[v] }))}
            />
          </Question>

          <Question n={7} total={8} label="Meal you log most often">
            <RadioRow
              value={mealType}
              onChange={setMealType}
              options={Object.values(MealType).map((v) => ({ value: v, label: MEAL_LABELS[v] }))}
            />
          </Question>

          <Question n={8} total={8} label="Preferred exercise category">
            <RadioRow
              value={exerciseCategory}
              onChange={setExerciseCategory}
              options={Object.values(ExerciseCategory).map((v) => ({ value: v, label: EXERCISE_LABELS[v] }))}
            />
          </Question>
          </div>


          {error && <p className="mt-5 alert-error">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="btn-primary mt-6 w-full py-3 text-base sm:w-auto sm:px-8"
          >
            {loading ? "Saving…" : "Save and see my dashboard"}
          </button>
        </form>
      </div>
    </div>
  );
}
