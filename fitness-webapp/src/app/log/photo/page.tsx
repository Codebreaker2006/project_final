"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Icon, Stat } from "@/components/ui";
import { Macros } from "@/lib/nutrition/types";

interface ScannedItem {
  food: string;
  estimatedGrams: number;
  matchedDescription: string | null;
  macros: Macros;
}

function fileToBase64(file: File): Promise<{ data: string; mediaType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string; // "data:image/jpeg;base64,...."
      const [header, data] = result.split(",");
      const mediaType = header.match(/data:(.*);base64/)?.[1] ?? file.type;
      resolve({ data, mediaType });
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function PhotoScanPage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [items, setItems] = useState<ScannedItem[] | null>(null);
  const [totals, setTotals] = useState<Macros | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [logging, setLogging] = useState(false);
  const [logged, setLogged] = useState(false);

  async function handleFile(file: File) {
    setError(null);
    setNote(null);
    setItems(null);
    setTotals(null);
    setLogged(false);
    setPreview(URL.createObjectURL(file));
    setScanning(true);
    try {
      const { data, mediaType } = await fileToBase64(file);
      const res = await fetch("/api/scan/photo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: data, mediaType }),
      });
      const result = await res.json();
      if (!res.ok) {
        setError(result.error ?? "Scan failed.");
      } else {
        setItems(result.items);
        setTotals(result.totals);
        if (result.note) setNote(result.note);
      }
    } catch {
      setError("Couldn't reach the server.");
    }
    setScanning(false);
  }

  async function handleLog() {
    if (!totals || !items) return;
    setLogging(true);
    try {
      const description = items.map((i) => i.matchedDescription ?? i.food).join(", ");
      const res = await fetch("/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "photo_scan",
          description: `AI meal scan: ${description}`,
          calories: totals.calories,
          proteinG: totals.proteinG,
          carbsG: totals.carbsG,
          fatG: totals.fatG,
          fiberG: totals.fiberG,
          sugarG: totals.sugarG,
          sodiumMg: totals.sodiumMg,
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
        <Link href="/dashboard" className="back-link">
          ← Dashboard
        </Link>
        <h1 className="page-title">AI meal scan</h1>
        <p className="page-subtitle">
          Take or upload a photo of your meal. Claude identifies what&apos;s on the plate and estimates
          portions; nutrition numbers come from USDA FoodData Central. Treat this as an estimate, not a
          precise measurement — weighing ingredients (Search &amp; weigh) is more accurate.
        </p>

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
        />

        {!preview ? (
          <button
            onClick={() => inputRef.current?.click()}
            className="group flex w-full flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-brand/30 bg-white/70 py-14 text-center transition hover:border-brand hover:bg-brand-soft"
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-light to-brand text-white shadow-brand transition group-hover:scale-105">
              <Icon name="camera" className="h-7 w-7" />
            </span>
            <span className="font-semibold text-ink">Take or choose a photo</span>
            <span className="text-sm text-ink/60">JPG or PNG from your camera or gallery</span>
          </button>
        ) : (
          <div>
            <img src={preview} alt="Meal" className="mb-4 max-h-72 w-full rounded-2xl object-cover shadow-card" />
            <button onClick={() => inputRef.current?.click()} className="text-sm link mb-4">
              Choose a different photo
            </button>
          </div>
        )}

        {scanning && <p className="mt-3 flex items-center gap-2 text-sm font-medium text-brand"><span className="h-4 w-4 animate-spin rounded-full border-2 border-brand/30 border-t-brand" />Scanning photo…</p>}
        {error && <p className="alert-error mt-3">{error}</p>}
        {note && <p className="text-sm text-ink/60 mt-2">{note}</p>}

        {items && items.length > 0 && totals && (
          <div className="mt-6 card p-5">
            <p className="label-caps mb-2">Identified items</p>
            <ul className="mb-4 list-card text-sm">
              {items.map((item, i) => (
                <li key={i} className="py-2 flex items-center justify-between">
                  <div>
                    <p className="text-ink">{item.matchedDescription ?? item.food}</p>
                    {!item.matchedDescription && <p className="text-xs text-danger">No database match — excluded from totals</p>}
                  </div>
                  <span className="readout text-ink/60">~{Math.round(item.estimatedGrams)}g</span>
                </li>
              ))}
            </ul>

            <p className="label-caps mb-2">Estimated totals</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
              <Stat label="Calories" value={Math.round(totals.calories).toString()} />
              <Stat label="Protein" value={`${totals.proteinG.toFixed(0)}g`} />
              <Stat label="Carbs" value={`${totals.carbsG.toFixed(0)}g`} />
              <Stat label="Fat" value={`${totals.fatG.toFixed(0)}g`} />
            </div>

            <button
              onClick={handleLog}
              disabled={logging || logged}
              className="btn-primary"
            >
              {logged ? "Logged ✓" : logging ? "Logging…" : "Log this meal"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
