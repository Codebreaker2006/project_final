"use client";

import { useMemo, useState } from "react";
import { Stat } from "@/components/ui";
import { NormalizedFood, scaleMacros, scaleNutrients, roundMacros } from "@/lib/nutrition/types";

/**
 * Shared "weigh it out and log it" UI. Used after a food is found via
 * manual search or a barcode scan: enter the weighed grams, see the
 * macros and full nutrient panel scale live, then log it.
 */
export default function LogFoodPanel({
  food,
  source,
  onLogged,
}: {
  food: NormalizedFood;
  source: "search" | "barcode";
  onLogged?: () => void;
}) {
  const [grams, setGrams] = useState("100");
  const [logging, setLogging] = useState(false);
  const [logged, setLogged] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showAllNutrients, setShowAllNutrients] = useState(false);

  const gramsNum = Number(grams) || 0;
  const macros = useMemo(() => roundMacros(scaleMacros(food.per100g, gramsNum)), [food, gramsNum]);
  const nutrients = useMemo(() => scaleNutrients(food.nutrients, gramsNum), [food, gramsNum]);

  async function handleLog() {
    if (gramsNum <= 0) {
      setError("Enter a weight greater than zero.");
      return;
    }
    setError(null);
    setLogging(true);
    try {
      const res = await fetch("/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source,
          description: food.brand ? `${food.description} (${food.brand})` : food.description,
          grams: gramsNum,
          calories: macros.calories,
          proteinG: macros.proteinG,
          carbsG: macros.carbsG,
          fatG: macros.fatG,
          fiberG: macros.fiberG,
          sugarG: macros.sugarG,
          sodiumMg: macros.sodiumMg,
          nutrients,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Couldn't log this item.");
        setLogging(false);
        return;
      }
      setLogged(true);
      setLogging(false);
      onLogged?.();
    } catch {
      setError("Couldn't reach the server.");
      setLogging(false);
    }
  }

  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-lg font-bold leading-snug text-ink">{food.description}</p>
          {food.brand && <p className="text-xs text-ink/60">{food.brand}</p>}
        </div>
        <span className="shrink-0 rounded-full bg-canvas px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-ink/60">{food.source}</span>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <label htmlFor="grams" className="text-sm font-medium text-ink">Weight</label>
        <input
          id="grams"
          type="number"
          min="0"
          step="1"
          value={grams}
          onChange={(e) => setGrams(e.target.value)}
          className="input w-24 py-2 text-center"
        />
        <span className="text-sm text-ink/60">grams</span>
        <div className="flex gap-1.5 sm:ml-auto">
          {[50, 100, 150, 200].map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGrams(String(g))}
              className={`chip px-3 py-1 text-xs ${gramsNum === g ? "chip-active" : ""}`}
            >
              {g}g
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Stat label="Calories" value={macros.calories.toString()} />
        <Stat label="Protein" value={`${macros.proteinG}g`} />
        <Stat label="Carbs" value={`${macros.carbsG}g`} />
        <Stat label="Fat" value={`${macros.fatG}g`} />
      </div>

      <button
        onClick={() => setShowAllNutrients((v) => !v)}
        className="mt-4 text-sm link"
      >
        {showAllNutrients ? "Hide full nutrient panel" : "Show full nutrient panel"}
      </button>

      {showAllNutrients && (
        <dl className="mt-3 list-card text-sm">
          <Row label="Fiber" value={`${macros.fiberG} g`} />
          <Row label="Sugar" value={`${macros.sugarG} g`} />
          <Row label="Sodium" value={`${macros.sodiumMg} mg`} />
          {nutrients.map((n) => (
            <Row key={n.name} label={n.name} value={`${Math.round(n.amount * 100) / 100} ${n.unit}`} />
          ))}
        </dl>
      )}

      {error && <p className="mt-3 alert-error">{error}</p>}

      <button
        onClick={handleLog}
        disabled={logging || logged}
        className="btn-primary mt-5 w-full py-3"
      >
        {logged ? "Logged ✓" : logging ? "Logging…" : "Log this"}
      </button>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-2">
      <dt className="text-ink/60">{label}</dt>
      <dd className="readout text-ink">{value}</dd>
    </div>
  );
}
