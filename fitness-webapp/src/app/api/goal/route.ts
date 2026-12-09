import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { migrationHint } from "@/lib/supabase/errors";
import { lbsToKg } from "@/lib/fitness";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MIN_GOAL_BMI = 18.5;
const MAX_PLAN_YEARS = 3;

/**
 * Save the weight goal: { birthYear, goalWeight, unit, goalDate, today }.
 * Saving always restarts the plan from `today` (the browser's local date)
 * at the user's current weight, so the recommended path starts from where
 * they are now.
 */
export async function POST(req: NextRequest) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

    const body = await req.json().catch(() => null);
    if (!body) return NextResponse.json({ error: "Invalid request body." }, { status: 400 });

    const birthYear = Number(body.birthYear);
    const goalWeight = Number(body.goalWeight);
    const unit = body.unit === "lbs" ? "lbs" : "kg";
    const goalDate = typeof body.goalDate === "string" && DATE_RE.test(body.goalDate) ? body.goalDate : null;
    const today = typeof body.today === "string" && DATE_RE.test(body.today) ? body.today : null;
    const thisYear = new Date().getFullYear();

    if (!Number.isInteger(birthYear) || birthYear < thisYear - 110 || birthYear > thisYear - 13)
      return NextResponse.json({ error: "Enter a birth year for someone aged 13 or older." }, { status: 400 });
    if (!Number.isFinite(goalWeight) || goalWeight <= 0)
      return NextResponse.json({ error: "Enter a goal weight greater than zero." }, { status: 400 });
    if (!today || !goalDate || goalDate <= today)
      return NextResponse.json({ error: "Pick a goal date after today." }, { status: 400 });
    if (Number(goalDate.slice(0, 4)) > Number(today.slice(0, 4)) + MAX_PLAN_YEARS)
      return NextResponse.json({ error: `Pick a goal date within ${MAX_PLAN_YEARS} years.` }, { status: 400 });

    const { data: profile, error: readError } = await supabase
      .from("profiles")
      .select("weight_kg, height_m")
      .eq("id", user.id)
      .maybeSingle();
    if (readError) throw readError;
    if (!profile) return NextResponse.json({ error: "Finish the setup survey first." }, { status: 400 });

    const goalWeightKg = unit === "lbs" ? lbsToKg(goalWeight) : goalWeight;
    const goalBmi = goalWeightKg / (profile.height_m * profile.height_m);
    if (goalBmi < MIN_GOAL_BMI) {
      const minKg = MIN_GOAL_BMI * profile.height_m * profile.height_m;
      const min = unit === "lbs" ? minKg / 0.45359237 : minKg;
      return NextResponse.json(
        {
          error: `That goal is below the healthy BMI range for your height. The lowest goal this planner supports is ${min.toFixed(1)} ${unit}.`,
        },
        { status: 400 }
      );
    }

    const { data: saved, error } = await supabase
      .from("profiles")
      .update({
        birth_year: birthYear,
        goal_weight_kg: goalWeightKg,
        goal_date: goalDate,
        plan_start_date: today,
        plan_start_weight_kg: profile.weight_kg,
        updated_at: new Date().toISOString(),
      })
      .eq("id", user.id)
      .select()
      .single();
    if (error) throw error;
    return NextResponse.json({ profile: saved });
  } catch (err) {
    console.error("POST /api/goal failed:", err);
    const hint = migrationHint(err);
    const message = hint ?? (err as { message?: string })?.message ?? "Unknown server error.";
    return NextResponse.json({ error: hint ? message : `Server error: ${message}` }, { status: 500 });
  }
}
