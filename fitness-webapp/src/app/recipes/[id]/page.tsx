"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Stat } from "@/components/ui";
import { sumMacros, roundMacros } from "@/lib/nutrition/types";

interface IngredientRow {
  id: string;
  description: string;
  grams: number;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  sugar_g: number;
  sodium_mg: number;
}

interface RecipeData {
  id: string;
  name: string;
  servings: number;
  recipe_ingredients: IngredientRow[];
}

export default function RecipeDetailPage() {
  const params = useParams<{ id: string }>();
  const [recipe, setRecipe] = useState<RecipeData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [logging, setLogging] = useState(false);
  const [logged, setLogged] = useState(false);

  useEffect(() => {
    fetch(`/api/recipes/${params.id}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) setError(data.error);
        else setRecipe(data.recipe);
      });
  }, [params.id]);

  if (error) return <div className="page"><div className="page-inner"><p className="alert-error">{error}</p></div></div>;
  if (!recipe) return <div className="page"><div className="page-inner text-sm text-ink/60">Loading…</div></div>;

  const totals = sumMacros(
    recipe.recipe_ingredients.map((i) => ({
      calories: i.calories,
      proteinG: i.protein_g,
      carbsG: i.carbs_g,
      fatG: i.fat_g,
      fiberG: i.fiber_g,
      sugarG: i.sugar_g,
      sodiumMg: i.sodium_mg,
    }))
  );
  const perServing = roundMacros({
    calories: totals.calories / recipe.servings,
    proteinG: totals.proteinG / recipe.servings,
    carbsG: totals.carbsG / recipe.servings,
    fatG: totals.fatG / recipe.servings,
    fiberG: totals.fiberG / recipe.servings,
    sugarG: totals.sugarG / recipe.servings,
    sodiumMg: totals.sodiumMg / recipe.servings,
  });

  async function logServing() {
    setLogging(true);
    try {
      const res = await fetch("/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "recipe",
          description: `${recipe!.name} (1 serving)`,
          calories: perServing.calories,
          proteinG: perServing.proteinG,
          carbsG: perServing.carbsG,
          fatG: perServing.fatG,
          fiberG: perServing.fiberG,
          sugarG: perServing.sugarG,
          sodiumMg: perServing.sodiumMg,
          nutrients: [],
        }),
      });
      if (res.ok) setLogged(true);
    } finally {
      setLogging(false);
    }
  }

  return (
    <div className="page">
      <div className="page-inner">
        <Link href="/recipes" className="back-link">
          ← Recipes
        </Link>
        <h1 className="page-title">{recipe.name}</h1>
        <p className="page-subtitle">{recipe.servings} servings</p>

        <div className="card p-5 mb-6">
          <p className="label-caps mb-2">Per serving</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
            <Stat label="Calories" value={perServing.calories.toString()} />
            <Stat label="Protein" value={`${perServing.proteinG}g`} />
            <Stat label="Carbs" value={`${perServing.carbsG}g`} />
            <Stat label="Fat" value={`${perServing.fatG}g`} />
          </div>
          <button
            onClick={logServing}
            disabled={logging || logged}
            className="btn-primary"
          >
            {logged ? "Logged ✓" : logging ? "Logging…" : "Log 1 serving"}
          </button>
        </div>

        <p className="label-caps mb-2">Ingredients</p>
        <ul className="list-card">
          {recipe.recipe_ingredients.map((ing) => (
            <li key={ing.id} className="py-2 flex items-center justify-between text-sm">
              <span className="text-ink">{ing.description}</span>
              <span className="readout text-ink/60">{ing.grams}g</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
