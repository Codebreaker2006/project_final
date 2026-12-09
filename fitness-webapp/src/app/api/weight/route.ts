import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { migrationHint } from "@/lib/supabase/errors";
import { lbsToKg } from "@/lib/fitness";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function serverError(where: string, err: unknown) {
  console.error(`${where} failed:`, err);
  const hint = migrationHint(err);
  const message = hint ?? (err as { message?: string })?.message ?? "Unknown server error.";
  return NextResponse.json({ error: hint ? message : `Server error: ${message}` }, { status: 500 });
}

/** All of the user's weigh-ins, oldest first. */
export async function GET() {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

    const { data, error } = await supabase
      .from("weight_logs")
      .select("logged_on, weight_kg")
      .eq("user_id", user.id)
      .order("logged_on", { ascending: true });
    if (error) throw error;
    return NextResponse.json({ weights: data ?? [] });
  } catch (err) {
    return serverError("GET /api/weight", err);
  }
}

/**
 * Log a weigh-in: { weight, unit: "kg" | "lbs", date: "YYYY-MM-DD" }.
 * One per day; logging the same day again replaces it. If it's the newest
 * weigh-in, the profile's current weight is updated too, so BMI and the
 * calorie targets follow it.
 */
export async function POST(req: NextRequest) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

    const body = await req.json().catch(() => null);
    const weight = Number(body?.weight);
    const unit = body?.unit === "lbs" ? "lbs" : "kg";
    const date = typeof body?.date === "string" && DATE_RE.test(body.date) ? body.date : null;
    if (!Number.isFinite(weight) || weight <= 0)
      return NextResponse.json({ error: "Enter a weight greater than zero." }, { status: 400 });
    if (!date) return NextResponse.json({ error: "A date (YYYY-MM-DD) is required." }, { status: 400 });

    const weightKg = unit === "lbs" ? lbsToKg(weight) : weight;
    if (weightKg < 20 || weightKg > 400)
      return NextResponse.json({ error: "That weight looks out of range. Check the number and unit." }, { status: 400 });

    const { error } = await supabase
      .from("weight_logs")
      .upsert({ user_id: user.id, logged_on: date, weight_kg: weightKg }, { onConflict: "user_id,logged_on" });
    if (error) throw error;

    const { data: newest } = await supabase
      .from("weight_logs")
      .select("logged_on")
      .eq("user_id", user.id)
      .order("logged_on", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (newest?.logged_on === date) {
      const { error: profileError } = await supabase
        .from("profiles")
        .update({ weight_kg: weightKg, updated_at: new Date().toISOString() })
        .eq("id", user.id);
      if (profileError) throw profileError;
    }

    return NextResponse.json({ ok: true, weightKg });
  } catch (err) {
    return serverError("POST /api/weight", err);
  }
}

/** Remove the weigh-in for ?date=YYYY-MM-DD. */
export async function DELETE(req: NextRequest) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

    const date = req.nextUrl.searchParams.get("date");
    if (!date || !DATE_RE.test(date)) return NextResponse.json({ error: "Invalid date." }, { status: 400 });
    const { error } = await supabase.from("weight_logs").delete().eq("user_id", user.id).eq("logged_on", date);
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (err) {
    return serverError("DELETE /api/weight", err);
  }
}
