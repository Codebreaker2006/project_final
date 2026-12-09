/**
 * Shared presentational pieces: icons, macro stat tiles, and the
 * calorie-split ring. Styling tokens live in tailwind.config.ts and the
 * component classes (.card, .btn-primary, ...) in app/globals.css.
 */

const ICON_PATHS = {
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  barcode: <><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2" /><path d="M7 8v8M10.5 8v8M14 8v8M17 8v8" /></>,
  camera: <><path d="M4 8a2 2 0 0 1 2-2h1.5l1.4-2h6.2l1.4 2H18a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" /><circle cx="12" cy="13" r="3.5" /></>,
  book: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5Z" /><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5A2.5 2.5 0 0 1 4 20.5ZM9 7h7" /></>,
  compare: <><rect x="3" y="4" width="7" height="16" rx="2" /><rect x="14" y="4" width="7" height="16" rx="2" /><path d="M6.5 9h0M17.5 13h0" /></>,
  logout: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5M21 12H9" /></>,
  flame: <path d="M12 3s5 4.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 1.5-4s.5 2 2 2.5C10.5 8 12 3 12 3Z" />,
  arrowLeft: <path d="M19 12H5m6-6-6 6 6 6" />,
  arrowRight: <path d="M5 12h14m-6-6 6 6-6 6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  activity: <path d="M3 12h4l3-8 4 16 3-8h4" />,
  target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>,
  scale: <><rect x="3" y="3" width="18" height="18" rx="4" /><path d="M8 9a5.5 5.5 0 0 1 8 0l-2.5 3h-3Z" /></>,
  ruler: <><path d="M3 17 17 3l4 4L7 21Z" /><path d="m7 13 2 2M10 10l2 2M13 7l2 2" /></>,
  utensils: <><path d="M5 3v8a2 2 0 0 0 2 2h0a2 2 0 0 0 2-2V3M7 13v8" /><path d="M17 21V3c-2 0-3.5 2-3.5 6s1.5 5 3.5 5" /></>,
  dumbbell: <path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11" />,
  sparkles: <><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8Z" /><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8Z" /></>,
  upload: <><path d="M12 16V4m-5 5 5-5 5 5" /><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" /></>,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  chevronRight: <path d="m9 6 6 6-6 6" />,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></>,
};

export type IconName = keyof typeof ICON_PATHS;

export function Icon({ name, className = "h-5 w-5" }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {ICON_PATHS[name]}
    </svg>
  );
}

const STAT_COLORS: Record<string, string> = {
  Calories: "bg-brand",
  Protein: "bg-protein",
  Carbs: "bg-carbs",
  Fat: "bg-fat",
};

/** One macro tile; the colored dot matches the macro's color everywhere in the app. */
export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-canvas px-3 py-2.5 text-left">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink/60">
        <span className={`h-2 w-2 rounded-full ${STAT_COLORS[label] ?? "bg-ink/30"}`} />
        {label}
      </p>
      <p className="readout mt-0.5 text-lg font-bold text-ink">{value}</p>
    </div>
  );
}

export const STAT_GRID = "grid grid-cols-2 sm:grid-cols-4 gap-2";

/**
 * Donut showing how calories split across protein, carbs and fat
 * (4 / 4 / 9 kcal per gram). Needs no calorie goal, so it's always honest.
 */
export function MacroRing({
  calories,
  proteinG,
  carbsG,
  fatG,
  size = 168,
}: {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  size?: number;
}) {
  const parts = [
    { kcal: proteinG * 4, color: "#4F46E5" },
    { kcal: carbsG * 4, color: "#F59E0B" },
    { kcal: fatG * 9, color: "#E11D48" },
  ];
  const total = parts.reduce((s, p) => s + p.kcal, 0);
  const stroke = 14;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const gap = total > 0 ? 4 : 0;
  let offset = 0;

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#EEF2F0" strokeWidth={stroke} />
        {total > 0 &&
          parts.map((p, i) => {
            const len = (p.kcal / total) * c;
            const seg = Math.max(0, len - gap);
            const el = (
              <circle
                key={i}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={p.color}
                strokeWidth={stroke}
                strokeLinecap="round"
                strokeDasharray={`${seg} ${c - seg}`}
                strokeDashoffset={-offset}
                className="transition-all duration-700"
              />
            );
            offset += len;
            return el;
          })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <Icon name="flame" className="h-5 w-5 text-brand" />
        <span className="readout text-3xl font-extrabold text-ink leading-tight">{Math.round(calories).toLocaleString()}</span>
        <span className="text-xs font-medium text-ink/60">kcal today</span>
      </div>
    </div>
  );
}

/** Gram totals with a bar showing each macro's share of calories. */
export function MacroBars({ proteinG, carbsG, fatG }: { proteinG: number; carbsG: number; fatG: number }) {
  const rows = [
    { label: "Protein", grams: proteinG, kcal: proteinG * 4, bar: "bg-protein", track: "bg-protein/10" },
    { label: "Carbs", grams: carbsG, kcal: carbsG * 4, bar: "bg-carbs", track: "bg-carbs/10" },
    { label: "Fat", grams: fatG, kcal: fatG * 9, bar: "bg-fat", track: "bg-fat/10" },
  ];
  const total = rows.reduce((s, r) => s + r.kcal, 0);

  return (
    <div className="w-full space-y-4">
      {rows.map((r) => {
        const pct = total > 0 ? Math.round((r.kcal / total) * 100) : 0;
        return (
          <div key={r.label}>
            <div className="mb-1.5 flex items-baseline justify-between text-sm">
              <span className="flex items-center gap-2 font-medium text-ink">
                <span className={`h-2.5 w-2.5 rounded-full ${r.bar}`} />
                {r.label}
              </span>
              <span className="readout text-ink">
                <span className="font-bold">{r.grams.toFixed(0)}g</span>
                <span className="ml-1.5 text-ink/60">{pct}%</span>
              </span>
            </div>
            <div className={`h-2 rounded-full ${r.track}`}>
              <div className={`h-2 rounded-full ${r.bar} transition-all duration-700`} style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
