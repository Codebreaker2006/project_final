/**
 * Turns "column/table doesn't exist" database errors into a message that
 * says which setup file to run, instead of a raw Postgres error.
 */
export function migrationHint(err: unknown): string | null {
  const e = err as { code?: string; message?: string } | null;
  const code = e?.code ?? "";
  const msg = e?.message ?? "";
  if (
    ["42703", "42P01", "PGRST204", "PGRST205"].includes(code) ||
    /column .* does not exist|relation .* does not exist|Could not find the .* (column|table)/i.test(msg)
  ) {
    return "The database is missing the goal and weight tables. Run supabase/002_goals_and_weight.sql in your Supabase SQL Editor, then try again.";
  }
  return null;
}
