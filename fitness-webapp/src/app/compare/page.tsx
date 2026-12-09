"use client";

import { useState, FormEvent } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { NormalizedFood } from "@/lib/nutrition/types";

const BarcodeScanner = dynamic(() => import("@/components/BarcodeScanner"), { ssr: false });

const MAX_ITEMS = 3;

type Row = { label: string; get: (f: NormalizedFood) => string };

const ROWS: Row[] = [
  { label: "Calories", get: (f) => `${Math.round(f.per100g.calories)} kcal` },
  { label: "Protein", get: (f) => `${f.per100g.proteinG.toFixed(1)} g` },
  { label: "Carbs", get: (f) => `${f.per100g.carbsG.toFixed(1)} g` },
  { label: "Fat", get: (f) => `${f.per100g.fatG.toFixed(1)} g` },
  { label: "Fiber", get: (f) => `${f.per100g.fiberG.toFixed(1)} g` },
  { label: "Sugar", get: (f) => `${f.per100g.sugarG.toFixed(1)} g` },
  { label: "Sodium", get: (f) => `${Math.round(f.per100g.sodiumMg)} mg` },
];

export default function ComparePage() {
  const [items, setItems] = useState<NormalizedFood[]>([]);
  const [mode, setMode] = useState<"search" | "scan" | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<NormalizedFood[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function addItem(food: NormalizedFood) {
    if (items.length >= MAX_ITEMS) return;
    if (items.some((i) => i.sourceId === food.sourceId && i.source === food.source)) return;
    setItems((prev) => [...prev, food]);
    setMode(null);
    setResults([]);
    setQuery("");
  }

  function removeItem(idx: number) {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSearch(e: FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/nutrition/products?q=${encodeURIComponent(query)}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Search failed.");
      } else {
        setResults(data.results);
      }
    } catch {
      setError("Couldn't reach the server.");
    }
    setLoading(false);
  }

  async function handleScanned(code: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/nutrition/barcode/${encodeURIComponent(code)}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Lookup failed.");
      } else {
        addItem(data.product);
      }
    } catch {
      setError("Couldn't reach the server.");
    }
    setLoading(false);
  }

  return (
    <div className="page">
      <div className="page-wide">
        <Link href="/dashboard" className="back-link">
          ← Dashboard
        </Link>
        <h1 className="page-title">Compare products</h1>
        <p className="page-subtitle">
          Add up to {MAX_ITEMS} products before you buy. All figures are per 100g, so the comparison is
          fair regardless of package size.
        </p>

        {items.length > 0 && (
          <div className="card mb-8 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line bg-canvas">
                  <th className="text-left px-3 py-2 font-medium text-ink/60">Per 100g</th>
                  {items.map((item, idx) => (
                    <th key={idx} className="text-left px-3 py-2">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-medium text-ink">{item.description}</span>
                        <button onClick={() => removeItem(idx)} className="text-ink/60 hover:text-danger text-xs">
                          ✕
                        </button>
                      </div>
                      {item.brand && <span className="text-xs text-ink/60">{item.brand}</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {ROWS.map((row) => (
                  <tr key={row.label}>
                    <td className="px-3 py-2 text-ink/60">{row.label}</td>
                    {items.map((item, idx) => (
                      <td key={idx} className="px-3 py-2 readout text-ink">
                        {row.get(item)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {items.length < MAX_ITEMS && (
          <div className="card p-5">
            {!mode && (
              <div className="flex gap-2">
                <button
                  onClick={() => setMode("search")}
                  className="btn-primary"
                >
                  Search by name
                </button>
                <button
                  onClick={() => setMode("scan")}
                  className="btn-secondary"
                >
                  Scan a barcode
                </button>
              </div>
            )}

            {mode === "search" && (
              <div>
                <form onSubmit={handleSearch} className="flex gap-2 mb-3">
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="e.g. greek yogurt"
                    autoFocus
                    className="flex-1 input"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="btn-primary"
                  >
                    {loading ? "…" : "Search"}
                  </button>
                </form>
                <ul className="divide-y divide-line max-h-64 overflow-y-auto">
                  {results.map((food) => (
                    <li key={food.sourceId}>
                      <button
                        onClick={() => addItem(food)}
                        className="w-full text-left py-2 hover:bg-canvas transition-colors -mx-4 px-4 text-sm"
                      >
                        {food.description} {food.brand && <span className="text-ink/60">— {food.brand}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
                <button onClick={() => setMode(null)} className="mt-2 text-xs text-ink/60 hover:text-ink">
                  Cancel
                </button>
              </div>
            )}

            {mode === "scan" && (
              <div>
                <BarcodeScanner onDetected={handleScanned} />
                <button onClick={() => setMode(null)} className="mt-2 text-xs text-ink/60 hover:text-ink">
                  Cancel
                </button>
              </div>
            )}

            {error && <p className="alert-error mt-3">{error}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
