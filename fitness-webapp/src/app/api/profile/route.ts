import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { migrationHint } from "@/lib/supabase/errors";
import {
  ActivityLevel,
  ExerciseCategory,
  HeightUnit,
  MealType,
  Sex,
  UnitSystem,
  WeightUnit,
  lbsToKg,
  inchesToMeters,
} from "@/lib/fitness";

function isIn<T extends string>(value: unknown, enumObj: Record<string, T>): value is T {
  return typeof value === "string" && (Object.values(enumObj) as string[]).includes(value);
}

export async function GET() {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

    const { data: profile, error } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
    if (error) throw error;
    return NextResponse.json({ profile });
  } catch (err) {
    console.error("GET /api/profile failed:", err);
    const message = err instanceof Error ? err.message : "Unknown server error.";
    return NextResponse.json({ error: `Server error: ${message}` }, { status: 500 });
  }
}

async function handlePost(req: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid request body." }, { status: 400 });

  const { sex, activityLevel, mealType, exerciseCategory, unitSystem, heightUnit, weightUnit, weight, height } = body;

  if (!isIn(sex, Sex)) return NextResponse.json({ error: "Invalid sex." }, { status: 400 });
  if (!isIn(activityLevel, ActivityLevel))
    return NextResponse.json({ error: "Invalid activity level." }, { status: 400 });
  if (!isIn(mealType, MealType)) return NextResponse.json({ error: "Invalid meal type." }, { status: 400 });
  if (!isIn(exerciseCategory, ExerciseCategory))
    return NextResponse.json({ error: "Invalid exercise category." }, { status: 400 });
  if (!isIn(unitSystem, UnitSystem)) return NextResponse.json({ error: "Invalid unit system." }, { status: 400 });
  if (!isIn(heightUnit, HeightUnit)) return NextResponse.json({ error: "Invalid height unit." }, { status: 400 });
  if (!isIn(weightUnit, WeightUnit)) return NextResponse.json({ error: "Invalid weight unit." }, { status: 400 });

  const weightNum = Number(weight);
  const heightNum = Number(height);
  if (!Number.isFinite(weightNum) || weightNum <= 0)
    return NextResponse.json({ error: "Weight must be a positive number." }, { status: 400 });
  if (!Number.isFinite(heightNum) || heightNum <= 0)
    return NextResponse.json({ error: "Height must be a positive number." }, { status: 400 });

  const weightKg = weightUnit === WeightUnit.lbs ? lbsToKg(weightNum) : weightNum;
  const heightM = heightUnit === HeightUnit.ftin ? inchesToMeters(heightNum) : heightNum;

  // Optional: older clients don't send it. Only written when present, so the
  // survey keeps working before supabase/002_goals_and_weight.sql has been run.
  const birthYearNum = Number(body.birthYear);
  const thisYear = new Date().getFullYear();
  const hasBirthYear = body.birthYear !== undefined && body.birthYear !== null && body.birthYear !== "";
  if (hasBirthYear && (!Number.isInteger(birthYearNum) || birthYearNum < thisYear - 110 || birthYearNum > thisYear - 13))
    return NextResponse.json({ error: "Enter a birth year for someone aged 13 or older." }, { status: 400 });

  const { data: profile, error } = await supabase
    .from("profiles")
    .upsert({
      id: user.id,
      sex,
      activity_level: activityLevel,
      meal_type: mealType,
      exercise_category: exerciseCategory,
      unit_system: unitSystem,
      height_unit: heightUnit,
      weight_unit: weightUnit,
      weight_kg: weightKg,
      height_m: heightM,
      ...(hasBirthYear ? { birth_year: birthYearNum } : {}),
      updated_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (error) throw error;
  return NextResponse.json({ profile });
}

export async function POST(req: NextRequest) {
  try {
    return await handlePost(req);
  } catch (err) {
    console.error("POST /api/profile failed:", err);
    const hint = migrationHint(err);
    const message = hint ?? (err as { message?: string })?.message ?? "Unknown server error.";
    return NextResponse.json({ error: hint ? message : `Server error: ${message}` }, { status: 500 });
  }
}
