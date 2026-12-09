-- Run this once in your Supabase project's SQL Editor, after schema.sql.
-- Adds what the Progress page needs: age and a weight goal on the profile,
-- and a history of weigh-ins. Safe to run more than once.

-- ── profiles: age + goal ──────────────────────────────────────────────────
-- birth_year (not age) so the age used in the calorie formula stays correct
-- as years pass. The plan_* columns anchor the recommended calorie path:
-- it's simulated from the weight and date the user set their goal, so the
-- path stays stable instead of shifting every day.
alter table public.profiles
  add column if not exists birth_year integer
    check (birth_year between 1900 and 2100),
  add column if not exists goal_weight_kg double precision
    check (goal_weight_kg > 0),
  add column if not exists goal_date date,
  add column if not exists plan_start_date date,
  add column if not exists plan_start_weight_kg double precision
    check (plan_start_weight_kg > 0);

-- ── weight_logs ───────────────────────────────────────────────────────────
-- One weigh-in per user per day (logging again the same day replaces it).
-- Stored in kg regardless of display unit, same as profiles.weight_kg.
create table if not exists public.weight_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  logged_on date not null,
  weight_kg double precision not null check (weight_kg > 0),
  created_at timestamptz not null default now(),
  unique (user_id, logged_on)
);

alter table public.weight_logs enable row level security;

drop policy if exists "Users can view their own weight logs" on public.weight_logs;
create policy "Users can view their own weight logs"
  on public.weight_logs for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own weight logs" on public.weight_logs;
create policy "Users can insert their own weight logs"
  on public.weight_logs for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own weight logs" on public.weight_logs;
create policy "Users can update their own weight logs"
  on public.weight_logs for update
  using (auth.uid() = user_id);

drop policy if exists "Users can delete their own weight logs" on public.weight_logs;
create policy "Users can delete their own weight logs"
  on public.weight_logs for delete
  using (auth.uid() = user_id);

-- Tell Supabase's API to pick up the new columns and table right away
-- (otherwise it can keep reporting them as missing for a few minutes).
notify pgrst, 'reload schema';
