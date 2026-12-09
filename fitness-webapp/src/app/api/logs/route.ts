import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const VALID_SOURCES = ["search", "barcode", "recipe", "photo_scan"];
const MAX_ROWS = 10_000;
const PAGE_SIZE = 1000;

function parseDate(value: string | null): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function GET(req: NextRequest) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

    // Optional ?from=&to= (ISO timestamps) for history; defaults to the last
    // two days, which is all the dashboard's "today" view needs.
    const params = req.nextUrl.searchParams;
    const from = parseDate(params.get("from")) ?? new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    const to = parseDate(params.get("to"));

    // Supabase caps each response (1,000 rows by default), so page through.
    const entries: unknown[] = [];
    for (let offset = 0; offset < MAX_ROWS; offset += PAGE_SIZE) {
      let query = supabase
        .from("meal_log_entries")
        .select("id, logged_at, source, description, grams, calories, protein_g, carbs_g, fat_g, fiber_g, sugar_g, sodium_mg")
        .eq("user_id", user.id)
        .gte("logged_at", from.toISOString())
        .order("logged_at", { ascending: false })
        .range(offset, offset + PAGE_SIZE - 1);
      if (to) query = query.lt("logged_at", to.toISOString());
      const { data, error } = await query;
      if (error) throw error;
      entries.push(...(data ?? []));
      if (!data || data.length < PAGE_SIZE) break;
    }
    return NextResponse.json({ entries });
  } catch (err) {
    console.error("GET /api/logs failed:", err);
    const message = err instanceof Error ? err.message : "Unknown server error.";
    return NextResponse.json({ error: `Server error: ${message}` }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

    const body = await req.json().catch(() => null);
    if (!body) return NextResponse.json({ error: "Invalid request body." }, { status: 400 });

    const { source, description, grams, calories, proteinG, carbsG, fatG, fiberG, sugarG, sodiumMg, nutrients } = body;

    if (!VALID_SOURCES.includes(source)) return NextResponse.json({ error: "Invalid source." }, { status: 400 });
    if (typeof description !== "string" || !description.trim())
      return NextResponse.json({ error: "Description is required." }, { status: 400 });

    const { data: entry, error } = await supabase
      .from("meal_log_entries")
      .insert({
        user_id: user.id,
        source,
        description,
        grams: typeof grams === "number" ? grams : null,
        calories: Number(calories) || 0,
        protein_g: Number(proteinG) || 0,
        carbs_g: Number(carbsG) || 0,
        fat_g: Number(fatG) || 0,
        fiber_g: Number(fiberG) || 0,
        sugar_g: Number(sugarG) || 0,
        sodium_mg: Number(sodiumMg) || 0,
        nutrients: Array.isArray(nutrients) ? nutrients : [],
      })
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ entry });
  } catch (err) {
    console.error("POST /api/logs failed:", err);
    const message = err instanceof Error ? err.message : "Unknown server error.";
    return NextResponse.json({ error: `Server error: ${message}` }, { status: 500 });
  }
}
