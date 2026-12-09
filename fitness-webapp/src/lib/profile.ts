import type { ProfileData } from "@/lib/fitness";
import type { GoalSettings } from "@/lib/goals";

/** A `profiles` row as Supabase returns it (goal columns may be missing before the 002 migration). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ProfileRow = Record<string, any>;

export function toProfileData(row: ProfileRow): ProfileData {
  return {
    sex: row.sex,
    activityLevel: row.activity_level,
    mealType: row.meal_type,
    exerciseCategory: row.exercise_category,
    unitSystem: row.unit_system,
    heightUnit: row.height_unit,
    weightUnit: row.weight_unit,
    weightKg: row.weight_kg,
    heightM: row.height_m,
  };
}

export function toGoalSettings(row: ProfileRow): GoalSettings {
  return {
    birthYear: row.birth_year ?? null,
    goalWeightKg: row.goal_weight_kg ?? null,
    goalDate: row.goal_date ?? null,
    planStartDate: row.plan_start_date ?? null,
    planStartWeightKg: row.plan_start_weight_kg ?? null,
  };
}
