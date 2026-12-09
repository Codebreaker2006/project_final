/**
 * Calorie goal math.
 *
 * Resting burn: Mifflin-St Jeor. Daily burn (maintenance): resting burn ×
 * activity multiplier. Weight change: ~7,700 kcal per kg of body weight.
 *
 * The recommended path is simulated one day at a time from the day the user
 * set their goal: each day's target is maintenance (at that day's projected
 * weight) plus whatever daily deficit/surplus still lands on the goal by the
 * goal date. As projected weight falls, maintenance falls, so the target
 * eases down over time. Safety limits clamp every day:
 *   - at most MAX_DEFICIT below maintenance, at most MAX_SURPLUS above
 *   - never below the calorie floor (1,500 men / 1,200 women)
 * If the limits make the goal date unreachable, the path keeps going at the
 * limit until the goal is reached, and the plan reports the later date.
 */

import { ActivityLevel, ProfileData, Sex } from "@/lib/fitness";
import { addDays, daysBetween } from "@/lib/periods";

export const KCAL_PER_KG = 7700;
export const MAX_DEFICIT = 1000;
export const MAX_SURPLUS = 500;
export const DEFAULT_PLAN_DAYS = 90;
const MAX_PLAN_DAYS = 3 * 365;
/** Within this many kg of the goal counts as "there". */
const GOAL_TOLERANCE_KG = 0.25;

export const ACTIVITY_MULTIPLIER: Record<ActivityLevel, number> = {
  [ActivityLevel.Sedentary]: 1.2,
  [ActivityLevel.light]: 1.375,
  [ActivityLevel.moderate]: 1.55,
  [ActivityLevel.active]: 1.725,
  [ActivityLevel.veryactive]: 1.9,
};

export function calorieFloor(sex: Sex): number {
  return sex === Sex.male ? 1500 : 1200;
}

export function ageFromBirthYear(birthYear: number, onDate = new Date()): number {
  return onDate.getFullYear() - birthYear;
}

/** Mifflin-St Jeor resting metabolic rate, kcal/day. */
export function restingBurn(sex: Sex, weightKg: number, heightM: number, age: number): number {
  return 10 * weightKg + 6.25 * heightM * 100 - 5 * age + (sex === Sex.male ? 5 : -161);
}

/** Total daily energy expenditure ("maintenance"), kcal/day. */
export function maintenanceCalories(
  sex: Sex,
  weightKg: number,
  heightM: number,
  age: number,
  activity: ActivityLevel
): number {
  return restingBurn(sex, weightKg, heightM, age) * ACTIVITY_MULTIPLIER[activity];
}

export interface GoalSettings {
  birthYear: number | null;
  goalWeightKg: number | null;
  goalDate: string | null; // YYYY-MM-DD
  planStartDate: string | null;
  planStartWeightKg: number | null;
}

export interface PlanDay {
  date: string;
  targetKcal: number;
  maintenanceKcal: number;
  projectedWeightKg: number;
}

export type Direction = "lose" | "gain" | "maintain";
export type Limit = "deficit" | "surplus" | "floor" | null;

export interface CaloriePlan {
  direction: Direction;
  age: number;
  startDate: string;
  startWeightKg: number;
  goalWeightKg: number;
  /** The date the user asked for. */
  goalDate: string;
  /** The date the path actually reaches the goal (later than goalDate if a limit applied). */
  reachDate: string;
  /** Which safety limit, if any, held the plan back from the requested pace. */
  limitedBy: Limit;
  /**
   * False when the calorie floor sits at or above maintenance, so eating less
   * can't safely move weight toward the goal at the current activity level.
   */
  reachable: boolean;
  /** Calories per day once at the goal. */
  goalMaintenanceKcal: number;
  days: PlanDay[];
}

/**
 * Build the recommended calorie path. Returns null until the user has given
 * a birth year (the formula needs age) and set a goal.
 */
export function buildPlan(profile: ProfileData, goal: GoalSettings, today: string): CaloriePlan | null {
  if (!goal.birthYear || !goal.goalWeightKg) return null;

  const age = ageFromBirthYear(goal.birthYear);
  const startDate = goal.planStartDate ?? today;
  const startWeightKg = goal.planStartWeightKg ?? profile.weightKg;
  const goalWeightKg = goal.goalWeightKg;
  const goalDate =
    goal.goalDate && goal.goalDate > startDate ? goal.goalDate : addDays(startDate, DEFAULT_PLAN_DAYS);
  const maint = (w: number) =>
    maintenanceCalories(profile.sex, w, profile.heightM, age, profile.activityLevel);
  const floor = calorieFloor(profile.sex);

  const diff = goalWeightKg - startWeightKg;
  const direction: Direction = Math.abs(diff) <= GOAL_TOLERANCE_KG ? "maintain" : diff < 0 ? "lose" : "gain";

  const days: PlanDay[] = [];
  let limitedBy: Limit = null;
  let w = startWeightKg;
  let date = startDate;

  if (direction === "maintain") {
    for (let i = 0; i <= daysBetween(startDate, goalDate); i++) {
      const m = Math.max(floor, maint(w));
      days.push({ date, targetKcal: Math.round(m), maintenanceKcal: Math.round(m), projectedWeightKg: w });
      date = addDays(date, 1);
    }
    return {
      direction, age, startDate, startWeightKg, goalWeightKg, goalDate,
      reachDate: startDate, limitedBy, reachable: true, goalMaintenanceKcal: Math.round(Math.max(floor, maint(goalWeightKg))), days,
    };
  }

  const reached = () => (direction === "lose" ? w <= goalWeightKg + 1e-9 : w >= goalWeightKg - 1e-9);

  for (let i = 0; i < MAX_PLAN_DAYS && !reached(); i++) {
    const m = maint(w);
    const daysLeft = Math.max(1, daysBetween(date, goalDate));
    const needed = ((goalWeightKg - w) * KCAL_PER_KG) / daysLeft;

    let target = m + Math.max(-MAX_DEFICIT, Math.min(MAX_SURPLUS, needed));
    let limit: Limit = null;
    if (needed < -MAX_DEFICIT) limit = "deficit";
    if (needed > MAX_SURPLUS) limit = "surplus";
    if (target < floor) {
      target = floor;
      limit = "floor";
    }
    if (direction === "lose" && target >= m) {
      // The floor is at or above maintenance: no safe deficit exists.
      return {
        direction, age, startDate, startWeightKg, goalWeightKg, goalDate,
        reachDate: goalDate, limitedBy: "floor", reachable: false,
        goalMaintenanceKcal: Math.round(Math.max(floor, maint(goalWeightKg))),
        days: [
          ...days,
          ...Array.from({ length: Math.max(1, daysBetween(date, goalDate) + 1) }, (_, j) => ({
            date: addDays(date, j), targetKcal: floor, maintenanceKcal: Math.round(m), projectedWeightKg: w,
          })),
        ],
      };
    }
    // Only count a limit that actually pushed the goal past the requested date.
    if (limit && date < goalDate) limitedBy = limit;

    // Don't overshoot on the final day.
    const change = (target - m) / KCAL_PER_KG;
    const remaining = goalWeightKg - w;
    const step = Math.abs(change) > Math.abs(remaining) ? remaining : change;
    if (step !== change) target = m + step * KCAL_PER_KG;

    days.push({ date, targetKcal: Math.round(target), maintenanceKcal: Math.round(m), projectedWeightKg: w });
    w += step;
    date = addDays(date, 1);
  }

  // The day the projection arrives at the goal.
  days.push({
    date,
    targetKcal: Math.round(Math.max(floor, maint(goalWeightKg))),
    maintenanceKcal: Math.round(maint(goalWeightKg)),
    projectedWeightKg: goalWeightKg,
  });

  return {
    direction, age, startDate, startWeightKg, goalWeightKg, goalDate,
    reachDate: date,
    limitedBy: date > goalDate ? limitedBy : null,
    reachable: true,
    goalMaintenanceKcal: Math.round(Math.max(floor, maint(goalWeightKg))),
    days,
  };
}

/**
 * The recommended calories for any date. Before the plan started, the first
 * day's target is used (weight then was the starting weight); after the goal
 * is reached, it's maintenance at the goal weight.
 */
export function targetFor(plan: CaloriePlan, date: string): number {
  if (date <= plan.startDate) return plan.days[0].targetKcal;
  const idx = daysBetween(plan.startDate, date);
  if (idx < plan.days.length) return plan.days[idx].targetKcal;
  return plan.goalMaintenanceKcal;
}

export function projectedWeightFor(plan: CaloriePlan, date: string): number | null {
  if (date < plan.startDate) return null;
  const idx = daysBetween(plan.startDate, date);
  return idx < plan.days.length ? plan.days[idx].projectedWeightKg : plan.goalWeightKg;
}
