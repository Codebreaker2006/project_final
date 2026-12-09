"use client";

import { useState, FormEvent } from "react";
import Link from "next/link";
import { NormalizedFood } from "@/lib/nutrition/types";
import LogFoodPanel from "@/components/LogFoodPanel";

export default function SearchLogPage() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<NormalizedFood[]>([]);
  const [selected, setSelected] = useState<NormalizedFood | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSearch(e: FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    setSelected(null);
    try {
      const res = await fetch(`/api/nutrition/search?q=${encodeURIComponent(query)}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Search failed.");
        setResults([]);
      } else {
        setResults(data.results);
      }
    } catch {
      setError("Couldn't reach the server.");
    }
    setLoading(false);
  }

  return (
    <div className="page">
      <div className="page-inner">
        <Link href="/dashboard" className="back-link">
          ← Dashboard
        </Link>
        <h1 className="page-title">Search &amp; weigh</h1>
        <p className="page-subtitle">
          Verified entries from USDA FoodData Central. Weigh out your ingredient and enter the grams.
        </p>

        <form onSubmit={handleSearch} className="flex gap-2 mb-6">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. chicken breast, raw"
            className="flex-1 input"
          />
          <button
            type="submit"
            disabled={loading}
            className="btn-primary"
          >
            {loading ? "Searching…" : "Search"}
          </button>
        </form>

        {error && <p className="alert-error mb-4">{error}</p>}

        {selected ? (
          <div>
            <button onClick={() => setSelected(null)} className="back-link mb-4">
              ← Back to results
            </button>
            <LogFoodPanel food={selected} source="search" />
          </div>
        ) : (
          <ul className="list-card">
            {results.map((food) => (
              <li key={food.sourceId}>
                <button
                  onClick={() => setSelected(food)}
                  className="w-full text-left py-3 hover:bg-white transition-colors -mx-4 px-4"
                >
                  <p className="text-sm text-ink">{food.description}</p>
                  <p className="text-xs text-ink/60 readout">{Math.round(food.per100g.calories)} kcal / 100g</p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
