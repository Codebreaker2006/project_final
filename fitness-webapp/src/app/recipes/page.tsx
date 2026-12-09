"use client";

import { useEffect, useState, FormEvent } from "react";
import Link from "next/link";
import { Icon, Stat } from "@/components/ui";
import { RecipeDetail, RecipeSummary } from "@/lib/nutrition/providers/spoonacular";
import { Macros } from "@/lib/nutrition/types";

interface MyRecipe {
  id: string;
  name: string;
  servings: number;
  ingredientCount: number;
  perServing: Macros;
}

export default function RecipesPage() {
  const [tab, setTab] = useState<"mine" | "find">("mine");
  const [myRecipes, setMyRecipes] = useState<MyRecipe[]>([]);
  const [loadingMine, setLoadingMine] = useState(true);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<RecipeSummary[]>([]);
  const [detail, setDetail] = useState<RecipeDetail | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/recipes")
      .then((r) => r.json())
      .then((data) => setMyRecipes(data.recipes ?? []))
      .finally(() => setLoadingMine(false));
  }, []);

  async function handleSearch(e: FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setError(null);
    setDetail(null);
    try {
      const res = await fetch(`/api/recipes/search?q=${encodeURIComponent(query)}`);
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Search failed.");
      else setResults(data.results);
    } catch {
      setError("Couldn't reach the server.");
    }
    setSearching(false);
  }

  async function openDetail(id: number) {
    setError(null);
    try {
      const res = await fetch(`/api/recipes/external/${id}`);
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Couldn't load that recipe.");
      else setDetail(data.recipe);
    } catch {
      setError("Couldn't reach the server.");
    }
  }

  return (
    <div className="page">
      <div className="page-inner">
        <Link href="/dashboard" className="back-link">
          ← Dashboard
        </Link>
        <h1 className="page-title mb-6">Recipes</h1>

        <nav className="segmented mb-6" aria-label="Recipe sections">
          {(
            [
              ["mine", "My recipes"],
              ["find", "Find recipes"],
            ] as [typeof tab, string][]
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

        {tab === "mine" && (
          <div>
            <Link
              href="/recipes/new"
              className="btn-primary mb-6"
            >
              <Icon name="plus" className="h-4 w-4" />
              Build a recipe
            </Link>
            {loadingMine ? (
              <p className="text-sm text-ink/60">Loading…</p>
            ) : myRecipes.length === 0 ? (
              <p className="text-sm text-ink/60">No recipes yet. Build your first one.</p>
            ) : (
              <ul className="list-card">
                {myRecipes.map((r) => (
                  <li key={r.id}>
                    <Link
                      href={`/recipes/${r.id}`}
                      className="flex items-center justify-between py-3 -mx-4 px-4 hover:bg-white transition-colors"
                    >
                      <div>
                        <p className="text-sm text-ink">{r.name}</p>
                        <p className="text-xs text-ink/60">
                          {r.ingredientCount} ingredients · {r.servings} servings
                        </p>
                      </div>
                      <p className="readout text-sm text-ink/70">{r.perServing.calories} kcal / serving</p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {tab === "find" && (
          <div>
            <form onSubmit={handleSearch} className="flex gap-2 mb-4">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. high protein chicken bowl"
                className="flex-1 input"
              />
              <button
                type="submit"
                disabled={searching}
                className="btn-primary"
              >
                {searching ? "…" : "Search"}
              </button>
            </form>

            {error && <p className="alert-error mb-4">{error}</p>}

            {detail ? (
              <div className="card p-5">
                <button onClick={() => setDetail(null)} className="back-link mb-4">
                  ← Back to results
                </button>
                <p className="font-medium text-ink">{detail.title}</p>
                <p className="text-xs text-ink/60 mb-3">
                  {detail.servings} servings{detail.readyInMinutes ? ` · ${detail.readyInMinutes} min` : ""}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
                  <Stat label="Calories" value={Math.round(detail.perServing.calories).toString()} />
                  <Stat label="Protein" value={`${detail.perServing.proteinG.toFixed(0)}g`} />
                  <Stat label="Carbs" value={`${detail.perServing.carbsG.toFixed(0)}g`} />
                  <Stat label="Fat" value={`${detail.perServing.fatG.toFixed(0)}g`} />
                </div>
                <p className="label-caps mb-1">Ingredients</p>
                <ul className="text-sm text-ink/80 mb-4 space-y-0.5">
                  {detail.ingredients.map((ing, i) => (
                    <li key={i}>
                      {ing.amount} {ing.unit} {ing.name}
                    </li>
                  ))}
                </ul>
                {detail.sourceUrl && (
                  <a
                    href={detail.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs link"
                  >
                    View full recipe instructions ↗
                  </a>
                )}
              </div>
            ) : (
              <ul className="list-card">
                {results.map((r) => (
                  <li key={r.id}>
                    <button
                      onClick={() => openDetail(r.id)}
                      className="w-full flex items-center justify-between py-3 -mx-4 px-4 hover:bg-white transition-colors text-left"
                    >
                      <span className="text-sm text-ink">{r.title}</span>
                      <span className="readout text-xs text-ink/60">{Math.round(r.perServing.calories)} kcal</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
