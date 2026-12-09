"use client";

import { useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { NormalizedFood } from "@/lib/nutrition/types";
import LogFoodPanel from "@/components/LogFoodPanel";

// The camera only exists in the browser, so this loads client-side only —
// rendering it during server-side rendering would crash (no `navigator`).
const BarcodeScanner = dynamic(() => import("@/components/BarcodeScanner"), { ssr: false });

export default function BarcodeLogPage() {
  const [product, setProduct] = useState<NormalizedFood | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState("");

  async function lookup(code: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/nutrition/barcode/${encodeURIComponent(code)}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Lookup failed.");
      } else {
        setProduct(data.product);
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
        <h1 className="page-title">Scan a barcode</h1>
        <p className="page-subtitle">
          Looked up against Open Food Facts. Compare the numbers shown here against the product&apos;s
          printed label — crowd-sourced data occasionally lags a label change.
        </p>

        {!product && (
          <>
            <BarcodeScanner onDetected={lookup} />

            <div className="mt-4 flex items-center gap-2">
              <span className="text-xs text-ink/60">or enter the number manually:</span>
              <input
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="e.g. 0123456789012"
                className="flex-1 input px-2 py-1.5 text-sm text-ink "
              />
              <button
                onClick={() => manualCode && lookup(manualCode)}
                className="text-sm link"
              >
                Look up
              </button>
            </div>
          </>
        )}

        {loading && <p className="mt-4 text-sm text-ink/60">Looking up product…</p>}
        {error && (
          <div className="mt-4">
            <p className="alert-error">{error}</p>
            <button onClick={() => setError(null)} className="mt-2 text-sm link">
              Try again
            </button>
          </div>
        )}

        {product && (
          <div className="mt-4">
            <button onClick={() => setProduct(null)} className="back-link mb-4">
              ← Scan another
            </button>
            <LogFoodPanel food={product} source="barcode" />
          </div>
        )}
      </div>
    </div>
  );
}
