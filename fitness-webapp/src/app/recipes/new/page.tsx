"use client";

import { useMemo, useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Stat } from "@/components/ui";
import { NormalizedFood, scaleMacros, scaleNutrients, sumMacros, roundMacros, Macros } from "@/lib/nutrition/types";

interface BuilderIngredient {
  food: NormalizedFood;
  grams: number;
}

export default function NewRecipePage() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [servings, setServings] = useState("1");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<NormalizedFood[]>([]);
  const [ingredients, setIngredients] = useState<BuilderIngredient[]>([]);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSearch(e: FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setError(null);
    try {
      const res = await fetch(`/api/nutrition/search?q=${encodeURIComponent(query)}`);
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Search failed.");
      else setResults(data.results);
    } catch {
      setError("Couldn't reach the server.");
    }
    setSearching(false);
  }

  function addIngredient(food: NormalizedFood) {
    setIngredients((prev) => [...prev, { food, grams: 100 }]);
    setResults([]);
    setQuery("");
  }

  function updateGrams(idx: number, grams: number) {
    setIngredients((prev) => prev.map((ing, i) => (i === idx ? { ...ing, grams } : ing)));
  }

  function removeIngredient(idx: number) {
    setIngredients((prev) => prev.filter((_, i) => i !== idx));
  }

  const scaledMacros: Macros[] = useMemo(
    () => ingredients.map((ing) => scaleMacros(ing.food.per100g, ing.grams)),
    [ingredients]
  );
  const totals = useMemo(() => roundMacros(sumMacros(scaledMacros)), [scaledMacros]);
  const servingsNum = Math.max(1, Number(servings) || 1);
  const perServing = useMemo(
    () =>
      roundMacros({
        calories: totals.calories / servingsNum,
        proteinG: totals.proteinG / servingsNum,
        carbsG: totals.carbsG / servingsNum,
        fatG: totals.fatG / servingsNum,
        fiberG: totals.fiberG / servingsNum,
        sugarG: totals.sugarG / servingsNum,
        sodiumMg: totals.sodiumMg / servingsNum,
      }),
    [totals, servingsNum]
  );

  async function handleSave() {
    if (!name.trim()) {
      setError("Give the recipe a name.");
      return;
    }
    if (ingredients.length === 0) {
      setError("Add at least one ingredient.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/recipes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          servings: servingsNum,
          ingredients: ingredients.map((ing, i) => ({
            source: ing.food.source === "spoonacular" ? "manual" : ing.food.source,
            sourceId: ing.food.sourceId,
            description: ing.food.description,
            grams: ing.grams,
            macros: scaledMacros[i],
            nutrients: scaleNutrients(ing.food.nutrients, ing.grams),
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Couldn't save the recipe.");
        setSaving(false);
        return;
      }
      router.push(`/recipes/${data.recipe.id}`);
    } catch {
      setError("Couldn't reach the server.");
      setSaving(false);
    }
  }

  return (
    <div className="page">
      <div className="page-inner">
        <Link href="/recipes" className="back-link">
          ← Recipes
        </Link>
        <h1 className="page-title mb-6">Build a recipe</h1>

        <div className="flex gap-3 mb-6">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Recipe name"
            className="flex-1 input"
          />
          <div className="flex items-center gap-2">
            <input
              type="number"
              min="1"
              value={servings}
              onChange={(e) => setServings(e.target.value)}
              className="w-16 input px-2 py-2 text-ink text-center "
            />
            <span className="text-sm text-ink/60">servings</span>
          </div>
        </div>

        {ingredients.length > 0 && (
          <ul className="mb-6 list-card">
            {ingredients.map((ing, idx) => (
              <li key={idx} className="py-3 flex items-center gap-3">
                <span className="flex-1 text-sm text-ink">{ing.food.description}</span>
                <input
                  type="number"
                  min="0"
                  value={ing.grams}
                  onChange={(e) => updateGrams(idx, Number(e.target.value) || 0)}
                  className="w-20 input px-2 py-1 text-sm text-ink text-right "
                />
                <span className="text-xs text-ink/60">g</span>
                <button onClick={() => removeIngredient(idx)} className="text-ink/60 hover:text-danger text-xs">
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={handleSearch} className="flex gap-2 mb-3">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search an ingredient to add…"
            className="flex-1 input"
          />
          <button
            type="submit"
            disabled={searching}
            className="btn-secondary"
          >
            {searching ? "…" : "Search"}
          </button>
        </form>

        {results.length > 0 && (
          <ul className="mb-6 list-card max-h-56 overflow-y-auto">
            {results.map((food) => (
              <li key={food.sourceId}>
                <button
                  onClick={() => addIngredient(food)}
                  className="w-full text-left py-2 -mx-4 px-4 hover:bg-white transition-colors text-sm"
                >
                  {food.description}
                </button>
              </li>
            ))}
          </ul>
        )}

        {ingredients.length > 0 && (
          <div className="card p-5 mb-6">
            <p className="label-caps mb-2">Per serving ({servingsNum} total)</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <Stat label="Calories" value={perServing.calories.toString()} />
              <Stat label="Protein" value={`${perServing.proteinG}g`} />
              <Stat label="Carbs" value={`${perServing.carbsG}g`} />
              <Stat label="Fat" value={`${perServing.fatG}g`} />
            </div>
          </div>
        )}

        {error && <p className="alert-error mb-4">{error}</p>}

        <button
          onClick={handleSave}
          disabled={saving}
          className="btn-primary px-6 py-3 text-base"
        >
          {saving ? "Saving…" : "Save recipe"}
        </button>
      </div>
    </div>
  );
}
