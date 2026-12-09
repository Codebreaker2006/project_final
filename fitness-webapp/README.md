# Fitness Log

A full nutrition-tracking webapp, built out from your original `fitness.cpp`
BMI/ideal-weight calculator. Login, data storage, the survey, BMI/ideal
weight, and now: weighing ingredients against a verified database, a recipe
builder, recipe search, barcode scanning with label cross-checking, product
comparison, and AI photo meal scanning.

Stack: Next.js (App Router) + TypeScript + Supabase (auth + Postgres) + Tailwind.

## Required accounts / API keys

Copy `.env.example` to `.env` and fill these in:

| Variable | Where to get it | Free tier? |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | [supabase.com](https://supabase.com) → your project → Settings → API | Yes |
| `USDA_FDC_API_KEY` | [fdc.nal.usda.gov/api-key-signup.html](https://fdc.nal.usda.gov/api-key-signup.html) | Yes, free |
| `SPOONACULAR_API_KEY` | [spoonacular.com/food-api](https://spoonacular.com/food-api) | 150 req/day free |
| `ANTHROPIC_API_KEY` | [console.anthropic.com](https://console.anthropic.com) | Pay-as-you-go |

Open Food Facts (barcode lookup + product search) needs no API key at all.

## Set up the database

1. Create a Supabase project.
2. Open the SQL Editor in your Supabase dashboard, paste in the contents of
   `supabase/schema.sql`, and run it. This creates `profiles`, `recipes`,
   `recipe_ingredients`, and `meal_log_entries`, each with Row Level
   Security so a user can only ever see their own data.
3. In Supabase's Auth settings, you can turn email confirmation on or off.
   If it's on, new users get a confirmation email before they can log in
   (handled by `src/app/auth/callback/route.ts`); if it's off, `signUp`
   logs them straight in.

## Run locally

```bash
npm install
npm run dev
```
Visit `http://localhost:3000`.

## Deploy to Vercel

1. Push this project to a GitHub repo and import it in Vercel.
2. Add all the environment variables from `.env.example` in the Vercel
   project's settings.
3. Deploy.

## How it's organized

- `src/lib/fitness.ts` — BMI/ideal-weight logic, ported from `fitness.cpp`
- `src/lib/nutrition/types.ts` — the shared food/nutrient data model every
  feature below is built on
- `src/lib/nutrition/providers/` — one file per external data source
  (`usda.ts`, `openfoodfacts.ts`, `spoonacular.ts`, `ai-photo-scan.ts`),
  each normalizing that source's response into the shared model
- `src/app/log/search` — manual search + weigh-and-log (USDA)
- `src/app/log/barcode` — camera barcode scan + Open Food Facts lookup
- `src/app/log/photo` — AI meal photo scan
- `src/app/recipes` — recipe builder (your own) + recipe search (Spoonacular)
- `src/app/compare` — side-by-side product comparison
- `src/app/dashboard` — Today's log, Profile, BMI, Ideal weight
- `supabase/schema.sql` — the database schema, run once in Supabase's SQL editor
- `native/` — your original C++ files, minimally extended with `serialize()`/`deserialize()`

## Notes and limitations worth knowing

- **AI photo scan is an estimate.** Claude identifies foods and estimates
  portions visually; it isn't a scale. The "Search & weigh" flow (actually
  weighing the ingredient) is the accurate path when precision matters.
- **USDA search is restricted to Foundation/SR Legacy data** (lab-analyzed,
  "verified" entries) rather than USDA's Branded Foods, which overlaps with
  what barcode scanning already covers via Open Food Facts.
- **Open Food Facts is crowd-sourced.** It's free and has excellent barcode
  coverage, but data quality varies by product — hence "cross-check the
  label" rather than treating it as infallible.
- **Spoonacular's free tier caps at 150 requests/day.** Recipe search and
  viewing a recipe's detail each count as a request.
