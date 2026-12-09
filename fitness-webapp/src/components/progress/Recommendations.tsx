import type { FoodRecommendation } from "@/lib/recommendations";
import { Icon } from "@/components/ui";

export default function Recommendations({
  items,
  overDays,
  loggedDays,
  totalSurplus,
  scopeLabel,
  hasPlan,
}: {
  items: FoodRecommendation[];
  overDays: number;
  loggedDays: number;
  totalSurplus: number;
  scopeLabel: string;
  hasPlan: boolean;
}) {
  const maxSurplus = Math.max(1, ...items.map((i) => i.surplusKcal));

  return (
    <section className="card p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Icon name="sparkles" className="h-5 w-5 text-brand" />
            What to cut, and what to eat instead
          </h2>
          <p className="mt-1 text-sm text-ink/60">Based on {scopeLabel}</p>
        </div>
        {hasPlan && loggedDays > 0 && (
          <div className="text-right text-sm">
            <p className="readout font-bold text-ink">
              {overDays} of {loggedDays} logged days over
            </p>
            {totalSurplus > 0 && <p className="text-ink/60">{totalSurplus.toLocaleString()} kcal over in total</p>}
          </div>
        )}
      </div>

      {!hasPlan ? (
        <p className="mt-5 text-sm text-ink/60">Set a goal above to see which foods push you over your target.</p>
      ) : loggedDays === 0 ? (
        <p className="mt-5 text-sm text-ink/60">Nothing logged in this period yet.</p>
      ) : items.length === 0 ? (
        <div className="mt-5 flex items-center gap-3 rounded-xl bg-brand-soft p-4 text-sm text-brand-dark">
          <Icon name="check" className="h-5 w-5 shrink-0" />
          You stayed within your target on every logged day in this period. Nothing needs cutting.
        </div>
      ) : (
        <ol className="mt-5 space-y-3">
          {items.map((item, idx) => (
            <li key={item.name} className="rounded-2xl border border-line p-4">
              <div className="flex items-start gap-3">
                <span className="readout flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-danger/10 text-sm font-bold text-danger">
                  {idx + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <p className="font-semibold text-ink">{item.name}</p>
                    <p className="readout text-sm text-ink">
                      <b>{item.surplusKcal.toLocaleString()} kcal</b>
                      <span className="text-ink/60"> extra on over days</span>
                    </p>
                  </div>
                  <div className="mt-2 h-1.5 rounded-full bg-danger/10">
                    <div className="h-1.5 rounded-full bg-danger" style={{ width: `${(item.surplusKcal / maxSurplus) * 100}%` }} />
                  </div>
                  <p className="mt-2 text-xs text-ink/60">
                    Logged {item.timesLogged}× · ~{item.avgKcal.toLocaleString()} kcal each
                    {item.reasons.length > 0 && <> · {item.reasons.join(" · ")}</>}
                  </p>

                  <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-ink/60">Try instead</p>
                  <ul className="mt-1.5 grid gap-2 sm:grid-cols-2">
                    {item.swaps.map((s) => (
                      <li key={s.name} className="flex items-start gap-2 rounded-xl bg-brand-soft/70 px-3 py-2 text-sm">
                        <Icon name="arrowRight" className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                        <span className="flex-1 text-ink">{s.name}</span>
                        <span className="readout whitespace-nowrap text-xs font-semibold text-brand-dark">
                          ≈ −{s.savesKcal.toLocaleString()} kcal
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
      {items.length > 0 && (
        <p className="mt-4 text-xs text-ink/60">
          Ranked by how many more calories each food adds on your over-target days than on your other days. Savings are rough per-serving          estimates.
        </p>
      )}
    </section>
  );
}
