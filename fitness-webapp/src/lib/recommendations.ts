/**
 * "What should I cut?" — finds the foods behind the user's over-target days
 * and suggests healthier swaps.
 *
 * Attribution compares over-target days with the user's other logged days.
 * A food's impact is how many more calories of it the user eats on an average
 * over-target day than on an average within-target day, times the number of
 * over-target days. Staples eaten the same amount every day (breakfast oats)
 * score ~0; foods that show up mainly on bad days (pizza, soda) rise to the
 * top. If every logged day was over target there is nothing to compare with,
 * so each day's surplus is shared across its foods by their calories instead. Entries are grouped by a normalized name, so "Pizza (Domino's)"
 * logged three times adds up. Swap suggestions come from a keyword table of
 * common higher-calorie foods; savings are rough estimates and say so.
 */

export interface RecEntry {
  description: string;
  calories: number;
  grams: number | null;
  fat_g: number;
  sugar_g: number;
  date: string; // local YYYY-MM-DD
}

export interface Swap {
  name: string;
  /** Typical share of the original's calories saved, 0–1. */
  saves: number;
}

export interface FoodRecommendation {
  name: string;
  timesLogged: number;
  avgKcal: number;
  totalKcal: number;
  /** Extra calories this food adds across the over-target days, vs. other days. */
  surplusKcal: number;
  /** Over-target days this food appeared on. */
  overDays: number;
  reasons: string[];
  swaps: (Swap & { savesKcal: number })[];
}

interface SwapRule {
  match: RegExp;
  swaps: Swap[];
}

// Ordered: the first matching rule wins, so specific patterns come first.
const SWAP_RULES: SwapRule[] = [
  { match: /\b(soda|cola|coke|pepsi|sprite|fanta|soft drink|lemonade|energy drink)\b/, swaps: [{ name: "Sparkling water with citrus", saves: 1 }, { name: "Diet or zero-sugar version", saves: 0.95 }] },
  { match: /\b(frappuccino|frappe|mocha|latte|cappuccino|macchiato|milkshake|shake)\b/, swaps: [{ name: "Black coffee or americano", saves: 0.9 }, { name: "Small latte with skim or unsweetened almond milk", saves: 0.55 }] },
  { match: /\bjuice\b/, swaps: [{ name: "The whole fruit instead of juice", saves: 0.45 }, { name: "Half juice, half sparkling water", saves: 0.5 }] },
  { match: /\b(beer|ale|lager|wine|cocktail|margarita|vodka|whiskey|rum|liquor)\b/, swaps: [{ name: "Light beer or a wine spritzer", saves: 0.4 }, { name: "Alcohol-free alternative", saves: 0.7 }] },
  { match: /\b(french fries|fries|chips|crisps|tater tots|hash browns?)\b/, swaps: [{ name: "Air-fried or oven-baked potato wedges", saves: 0.45 }, { name: "Side salad with vinaigrette", saves: 0.7 }, { name: "Air-popped popcorn (for chips)", saves: 0.6 }] },
  { match: /\bpizza\b/, swaps: [{ name: "Thin-crust veggie pizza", saves: 0.3 }, { name: "Whole-wheat pita pizza with lots of vegetables", saves: 0.45 }] },
  { match: /\b(cheeseburger|burger|hamburger)\b/, swaps: [{ name: "Grilled chicken sandwich", saves: 0.35 }, { name: "Lean turkey or bean burger in a lettuce wrap", saves: 0.45 }] },
  { match: /\b(fried chicken|chicken nuggets|nuggets|chicken tenders|wings|fried)\b/, swaps: [{ name: "Grilled or air-fried chicken breast", saves: 0.45 }, { name: "Baked chicken with a light breadcrumb crust", saves: 0.35 }] },
  { match: /\b(bacon|sausage|salami|pepperoni|hot dog|chorizo)\b/, swaps: [{ name: "Turkey bacon or chicken sausage", saves: 0.4 }, { name: "Lean ham or smoked turkey", saves: 0.5 }] },
  { match: /\b(ice cream|gelato|frozen custard)\b/, swaps: [{ name: "Greek yogurt with berries", saves: 0.5 }, { name: "Frozen banana \"nice cream\"", saves: 0.55 }] },
  { match: /\b(donut|doughnut|croissant|pastry|danish|muffin|cinnamon roll|scone)\b/, swaps: [{ name: "Overnight oats with fruit", saves: 0.4 }, { name: "Whole-grain toast with nut butter (thin layer)", saves: 0.4 }] },
  { match: /\b(cake|brownie|cookie|cookies|pie|cheesecake)\b/, swaps: [{ name: "Fresh fruit with a spoon of yogurt", saves: 0.65 }, { name: "One square of dark chocolate", saves: 0.7 }] },
  { match: /\b(candy|chocolate|gummies|sweets|caramel)\b/, swaps: [{ name: "One or two squares of dark chocolate", saves: 0.5 }, { name: "Frozen grapes or berries", saves: 0.7 }] },
  { match: /\b(mac and cheese|macaroni|alfredo|carbonara|lasagna)\b/, swaps: [{ name: "Whole-wheat pasta with tomato sauce and vegetables", saves: 0.4 }, { name: "Zucchini noodles with marinara", saves: 0.65 }] },
  { match: /\b(pasta|spaghetti|noodles|ramen)\b/, swaps: [{ name: "Half pasta, half zucchini noodles", saves: 0.35 }, { name: "Smaller portion with extra vegetables", saves: 0.3 }] },
  { match: /\b(white rice|fried rice|rice)\b/, swaps: [{ name: "Half rice, half cauliflower rice", saves: 0.4 }, { name: "Smaller portion of brown rice", saves: 0.3 }] },
  { match: /\b(bagel|white bread|bread|toast|bun|roll|tortilla|wrap)\b/, swaps: [{ name: "Thin whole-grain bread or a thin bagel", saves: 0.4 }, { name: "Lettuce wrap", saves: 0.85 }] },
  { match: /\b(cheese|cheddar|mozzarella|brie|cream cheese)\b/, swaps: [{ name: "Reduced-fat cheese, smaller portion", saves: 0.4 }, { name: "Cottage cheese", saves: 0.55 }] },
  { match: /\b(mayo|mayonnaise|ranch|caesar|aioli|creamy dressing|dressing)\b/, swaps: [{ name: "Greek yogurt–based dressing", saves: 0.6 }, { name: "Olive-oil vinaigrette or mustard", saves: 0.5 }] },
  { match: /\b(granola|cereal)\b/, swaps: [{ name: "Plain rolled oats with fruit", saves: 0.35 }, { name: "High-fiber, low-sugar cereal", saves: 0.3 }] },
  { match: /\b(peanut butter|almond butter|nut butter|nutella)\b/, swaps: [{ name: "Powdered peanut butter", saves: 0.6 }, { name: "Measured 1-tablespoon serving", saves: 0.5 }] },
  { match: /\b(nuts|almonds|cashews|trail mix|peanuts)\b/, swaps: [{ name: "Pre-portioned 30g handful", saves: 0.4 }, { name: "Roasted chickpeas or edamame", saves: 0.35 }] },
  { match: /\b(steak|ribeye|beef|pork|lamb)\b/, swaps: [{ name: "Leaner cut (sirloin, tenderloin) or chicken breast", saves: 0.3 }, { name: "Fish or lentils", saves: 0.35 }] },
  { match: /\b(burrito|nachos|quesadilla|taco)\b/, swaps: [{ name: "Burrito bowl without the tortilla, light on cheese and sour cream", saves: 0.35 }, { name: "Soft corn tacos with grilled protein and salsa", saves: 0.4 }] },
];

const GENERIC_SWAPS: Swap[] = [
  { name: "Halve the portion and add a side of vegetables", saves: 0.4 },
  { name: "Swap for a lean protein + vegetable plate", saves: 0.3 },
];

/** "AI meal scan: Pizza (Domino's) (1 serving)" -> "pizza" */
export function normalizeName(description: string): string {
  return description
    .replace(/^ai meal scan:\s*/i, "")
    .replace(/\(1 serving\)/gi, "")
    .replace(/\s*\([^)]*\)\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function titleCase(s: string): string {
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

export function swapsFor(name: string, avgKcal: number): (Swap & { savesKcal: number })[] {
  const rule = SWAP_RULES.find((r) => r.match.test(name));
  return (rule ? rule.swaps : GENERIC_SWAPS).map((s) => ({ ...s, savesKcal: Math.round(avgKcal * s.saves) }));
}

/**
 * Rank foods by how much of the user's surplus they account for.
 * `targetForDay` gives the recommended calories for a date.
 */
export function analyzeSurplus(
  entries: RecEntry[],
  targetForDay: (date: string) => number,
  limit = 5
): { recommendations: FoodRecommendation[]; overDays: number; loggedDays: number; totalSurplus: number } {
  const byDay = new Map<string, RecEntry[]>();
  for (const e of entries) {
    const list = byDay.get(e.date) ?? [];
    list.push(e);
    byDay.set(e.date, list);
  }

  interface Acc {
    label: string;
    count: number;
    kcal: number;
    surplus: number;
    overKcal: number;
    withinKcal: number;
    overDays: Set<string>;
    fat: number;
    sugar: number;
    grams: number;
    gramsKcal: number;
  }
  const groups = new Map<string, Acc>();
  let overDays = 0;
  let totalSurplus = 0;

  for (const [date, list] of byDay) {
    const eaten = list.reduce((s, e) => s + e.calories, 0);
    const surplus = Math.max(0, eaten - targetForDay(date));
    if (surplus > 0) {
      overDays++;
      totalSurplus += surplus;
    }
    for (const e of list) {
      const key = normalizeName(e.description);
      if (!key) continue;
      const g =
        groups.get(key) ??
        { label: titleCase(key), count: 0, kcal: 0, surplus: 0, overKcal: 0, withinKcal: 0, overDays: new Set<string>(), fat: 0, sugar: 0, grams: 0, gramsKcal: 0 };
      g.count++;
      g.kcal += e.calories;
      g.fat += e.fat_g;
      g.sugar += e.sugar_g;
      if (e.grams && e.grams > 0) {
        g.grams += e.grams;
        g.gramsKcal += e.calories;
      }
      if (surplus > 0 && eaten > 0) {
        g.surplus += (e.calories / eaten) * surplus;
        g.overDays.add(date);
      } else {
        g.withinKcal += e.calories;
      }
      if (surplus > 0) g.overKcal += e.calories;
      groups.set(key, g);
    }
  }

  const withinDays = byDay.size - overDays;
  if (withinDays > 0 && overDays > 0) {
    for (const g of groups.values()) {
      const extraPerOverDay = g.overKcal / overDays - g.withinKcal / withinDays;
      g.surplus = Math.max(0, extraPerOverDay) * overDays;
    }
  }

  const recommendations = [...groups.values()]
    .filter((g) => g.surplus >= 1)
    .sort((a, b) => b.surplus - a.surplus)
    .slice(0, limit)
    .map((g): FoodRecommendation => {
      const avgKcal = g.kcal / g.count;
      const reasons: string[] = [];
      const fatShare = g.kcal > 0 ? (g.fat * 9) / g.kcal : 0;
      if (fatShare >= 0.45) reasons.push(`${Math.round(fatShare * 100)}% of its calories come from fat`);
      const avgSugar = g.sugar / g.count;
      if (avgSugar >= 20) reasons.push(`about ${Math.round(avgSugar)}g of sugar per serving`);
      const density = g.grams > 0 ? g.gramsKcal / g.grams : 0;
      if (density >= 3) reasons.push(`energy-dense: ${density.toFixed(1)} kcal per gram`);
      if (avgKcal >= 600) reasons.push(`large serving: ~${Math.round(avgKcal)} kcal each time`);
      if (g.overDays.size >= 3) reasons.push(`on ${g.overDays.size} of your over-target days`);
      return {
        name: g.label,
        timesLogged: g.count,
        avgKcal: Math.round(avgKcal),
        totalKcal: Math.round(g.kcal),
        surplusKcal: Math.round(g.surplus),
        overDays: g.overDays.size,
        reasons,
        swaps: swapsFor(g.label.toLowerCase(), avgKcal),
      };
    });

  return { recommendations, overDays, loggedDays: byDay.size, totalSurplus: Math.round(totalSurplus) };
}
