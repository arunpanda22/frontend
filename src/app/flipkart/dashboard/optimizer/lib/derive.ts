import type {
  Card,
  CardGroup,
  CardSide,
  RunParams,
  SummaryEntry,
  SummaryMetric,
} from "../utils/types";

export const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
export const bid = (n: number | null) => (n == null ? "—" : `₹${n.toFixed(2)}`);
export const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
/** Per-day units are fractional; one decimal, no trailing ".0". */
const perDay = (n: number) => String(Math.round(n * 10) / 10);

/**
 * CARD KEY CONTRACT with the Lambda. The Lambda sets `card` on every row and one `summary`
 * entry per key. Keys:
 *   st_negate | st_add_exact | top_of_search_multiplier | rest_of_search_no_sales
 *   bid_<placement slug>_<up|down>   e.g. bid_product_page_up, bid_rest_of_browse_listings_page_down
 *   unchanged                        (summary only: rows reviewed with no change)
 * Titles, conditions and columns live here, not in the backend.
 */
export const UNCHANGED_CARD = "unchanged";

const PLACEMENT_ORDER = [
  "Top of Search Listings Page",
  "Rest of Search Listings Page",
  "Top of Browse Listings Page",
  "Rest of Browse Listings Page",
  "Product Page",
  "Home Page",
];
const short = (p: string) => p.replace(" Listings Page", "");
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "_");

function parseBidKey(key: string): { placement: string; up: boolean } | null {
  const m = key.match(/^bid_(.+)_(up|down)$/);
  if (!m) return null;
  return { placement: PLACEMENT_ORDER.find((p) => slug(p) === m[1]) ?? m[1], up: m[2] === "up" };
}

/** Left column = pushes spend / reach up. Right column = pulls spend down. */
function sideOf(key: string): CardSide {
  return key === "st_negate" || key.endsWith("_down") ? "decrease" : "increase";
}

type Described = Pick<Card, "group" | "detail" | "verb" | "verbTone" | "title" | "condition"> & {
  sortKey: number;
};

function describe(key: string, params: RunParams): Described {
  const T = params.targetRoas.toFixed(2);

  if (key === "st_negate")
    return {
      group: "st_negation",
      detail: "negate",
      verb: "Negated",
      verbTone: "positive",
      title: "search terms that spend without selling",
      condition: `Added as an Exact negative in the same ad group, if units = 0 and spend is more than average order value ÷ target ROAS (${T}).`,
      sortKey: 100,
    };
  if (key === "st_add_exact")
    return {
      group: "st_harvest",
      detail: "add_exact",
      verb: "Added as Exact keywords",
      verbTone: "positive",
      title: "search terms that sell consistently",
      condition: `Added to the same ad group, if clicks > ${params.addExactMinClicks} and units ≥ ${params.addExactMinUnits} and not already targeted as Phrase or Exact. Bid = CPC × 1.1 when ROAS ≥ ${T}, otherwise revenue per click ÷ ${T}.`,
      sortKey: 200,
    };
  if (key === "top_of_search_multiplier")
    return {
      group: "placement",
      detail: "placement",
      verb: "Raised Top of Search multiplier",
      verbTone: "positive",
      title: "so the Top of Search bid reaches the ideal bid",
      condition: `New multiplier = the larger of the existing multiplier and ideal bid ÷ Rest of Search bid. Ideal bid = CPC × 1.1 when ROAS ≥ ${T}, otherwise revenue per click ÷ ${T}.`,
      sortKey: 0,
    };
  if (key === "rest_of_search_no_sales")
    return {
      group: "placement",
      detail: "placement",
      verb: "Increased Rest of Search bids",
      verbTone: "positive",
      title: `by ${Math.round((params.noSalesRestFactor - 1) * 100)}% for campaigns with no sales`,
      condition: `Applied to every ad group of a campaign with 0 units in the last ${params.lookbackDays} days.`,
      sortKey: 1,
    };

  const parsed = parseBidKey(key);
  if (!parsed)
    return {
      group: "placement",
      detail: "placement",
      verb: "Changed",
      verbTone: "positive",
      title: key.replace(/_/g, " "),
      condition: "",
      sortKey: 900,
    };

  const { placement, up } = parsed;
  const idx = Math.max(PLACEMENT_ORDER.indexOf(placement), 0);
  return {
    group: "placement",
    detail: "placement",
    verb: `${up ? "Increased" : "Decreased"} ${short(placement)} bids`,
    verbTone: up ? "positive" : "danger",
    title: "to the ideal bid for placements with sales",
    condition: `Bid set to the ideal bid: CPC × 1.1 when placement ROAS ≥ ${T}, otherwise revenue per click ÷ ${T}. Never below ₹${params.minBid.toFixed(2)}.`,
    sortKey: 10 + idx * 2 + (up ? 1 : 0) + (up ? 0 : -50),
  };
}

function metricsFor(key: string, e: SummaryEntry): SummaryMetric[] {
  const roas = e.cost > 0 ? (e.revenue / e.cost).toFixed(2) : "—";
  const n = e.count;

  if (key === "st_negate")
    return [
      { label: "Search terms", value: `${n} Search Terms` },
      { label: "Spend / day", value: inr(e.cost), negative: true },
      { label: "Units / day", value: perDay(e.units) },
    ];
  if (key === "st_add_exact")
    return [
      { label: "Search terms", value: `${n} Search Terms` },
      { label: "Revenue / day", value: inr(e.revenue) },
      { label: "ROAS", value: roas },
    ];
  if (key === "rest_of_search_no_sales")
    return [
      { label: "Ad groups", value: `${n} Ad Groups` },
      { label: "Spend / day", value: inr(e.cost) },
      { label: "Units / day", value: perDay(e.units) },
    ];
  if (key.endsWith("_down"))
    return [
      { label: "Placements", value: `${n} Placements` },
      { label: "Spend / day", value: inr(e.cost), negative: true },
      { label: "ROAS", value: roas },
    ];
  return [
    { label: "Placements", value: `${n} Placements` },
    { label: "Revenue / day", value: inr(e.revenue) },
    { label: "ROAS", value: roas },
  ];
}

/** Build the cards of a run from its `summary` (no S3 read needed). */
export function buildCards(
  summary: SummaryEntry[],
  params: RunParams
): { cards: Card[]; unchanged: number } {
  let unchanged = 0;
  const built: { sortKey: number; card: Card }[] = [];

  for (const e of summary) {
    if (e.card === UNCHANGED_CARD) {
      unchanged += e.count;
      continue;
    }
    const { sortKey, ...rest } = describe(e.card, params);
    built.push({
      sortKey,
      card: {
        key: e.card,
        side: sideOf(e.card),
        ...rest,
        count: e.count,
        applied: e.applied,
        failed: e.failed,
        pending: e.pending,
        metrics: metricsFor(e.card, e),
        impactType: e.impact_type,
        impact: e.estimated_impact,
      },
    });
  }

  built.sort((a, b) => a.sortKey - b.sortKey);
  return { cards: built.map((b) => b.card), unchanged };
}

export function totalsOf(cards: Card[]) {
  let savings = 0;
  let earnings = 0;
  const byGroup: Record<CardGroup, number> = { placement: 0, st_negation: 0, st_harvest: 0 };
  for (const c of cards) {
    byGroup[c.group] += c.count;
    if (c.impact == null) continue;
    if (c.impactType === "savings") savings += c.impact;
    else earnings += c.impact;
  }
  const actions = cards.reduce((s, c) => s + c.count, 0);
  return { actions, savings, earnings, byGroup };
}