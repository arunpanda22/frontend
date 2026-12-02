// MOCK ONLY. Stands in for the Lambda so the rerun panel can show real changes.
// It re-implements the rules of campaign.py and search_terms.py on the dummy base data and
// returns rows with the same columns as the real result files. Delete this file once the
// backend returns real run output.

import {
  BASE_NO_SALES_AD_GROUPS,
  BASE_PLACEMENTS,
  BASE_SEARCH_TERMS,
  DEFAULT_PARAMS,
} from "../utils/mock-data";
import type {
  RawPlacementRow,
  RawSearchTermRow,
  Run,
  RunOutput,
  RunParams,
} from "../utils/types";

const f4 = (n: number | null | undefined) =>
  n == null || Number.isNaN(n) ? "NaN" : n.toFixed(4);
const r2 = (n: number) => Math.round(n * 100) / 100;

const TOP_OF_SEARCH = "Top of Search Listings Page";
const REST_OF_SEARCH = "Rest of Search Listings Page";

const API_KEY: Record<string, string> = {
  "Home Page": "HOME_PAGE",
  "Product Page": "PRODUCT_PAGE",
  [REST_OF_SEARCH]: "SEARCH_PAGE",
  [TOP_OF_SEARCH]: "SEARCH_PAGE_TOP_SLOT",
  "Rest of Browse Listings Page": "BROWSE_PAGE",
  "Top of Browse Listings Page": "BROWSE_PAGE_TOP_SLOT",
};

/** Per-day multiplier so older days don't look identical to today. */
export function dayFactor(dateIndex: number): number {
  return [1, 0.92, 1.08, 0.88, 1.05, 0.95, 1.1][dateIndex % 7];
}

const scaleInt = (n: number, k: number) =>
  n > 0 ? Math.max(1, Math.round(n * k)) : 0;

function idealBid(
  roas: number,
  cpc: number,
  rpc: number,
  target: number
): { bid: number; why: string } {
  if (roas >= target) {
    const bid = cpc * 1.1;
    return {
      bid,
      why: `ideal_bid = cpc * 1.1 = ${f4(cpc)} * 1.1 = ${f4(bid)}; roas=${f4(roas)} >= target_roas=${f4(target)}`,
    };
  }
  const bid = rpc / target;
  return {
    bid,
    why: `ideal_bid = rpc / target_roas = ${f4(rpc)} / ${f4(target)} = ${f4(bid)}; roas=${f4(roas)} < target_roas=${f4(target)}`,
  };
}

export function runOptimization(params: RunParams, factor = 1): RunOutput {
  const T = params.targetRoas;

  // ── Placements (campaign.py) ──
  const base = BASE_PLACEMENTS.map((p) => ({
    ...p,
    impressions: scaleInt(p.impressions, factor),
    clicks: scaleInt(p.clicks, factor),
    cost: r2(p.cost * factor),
    units: scaleInt(p.units, factor),
    revenue: r2(p.revenue * factor),
  }));
  const restBid = new Map<string, number>();
  for (const p of base) {
    if (p.placementType === REST_OF_SEARCH && p.currentBid != null) {
      restBid.set(`${p.campaignId}|${p.adGroupId}`, p.currentBid);
    }
  }

  const placements: RawPlacementRow[] = [];
  for (const p of base) {
    if (p.units <= 0 || p.clicks <= 0 || p.cost <= 0) continue;
    const cpc = p.cost / p.clicks;
    const roas = p.revenue / p.cost;
    const rpc = p.revenue / p.clicks;
    const cvr = p.units / p.clicks;
    const ideal = idealBid(roas, cpc, rpc, T);
    const steps = [`decision_case=sales_campaign; placement=${p.placementType}`, ideal.why];

    const row: RawPlacementRow = {
      id: p.campaignId,
      adGroupId: p.adGroupId,
      placementType: p.placementType,
      impressions: p.impressions,
      clicks: p.clicks,
      cost: p.cost,
      units: p.units,
      revenue: p.revenue,
      cpc,
      roas,
      rpc,
      cvr,
      api_placement_key: API_KEY[p.placementType] ?? "",
      campaign_has_sales: true,
      decision_case: "sales_campaign",
      current_bid: p.currentBid,
      ideal_bid: ideal.bid,
      existing_multiplier: null,
      new_multiplier: null,
      recommended_bid: null,
      action: "set_absolute_bid",
      debug: "",
    };

    if (p.placementType !== TOP_OF_SEARCH) {
      let rec = ideal.bid;
      if (rec < params.minBid) {
        steps.push(`raised recommended_bid from ${f4(rec)} to min_bid=${f4(params.minBid)}`);
        rec = params.minBid;
      }
      steps.push(`absolute placement; recommended_bid = ideal_bid = ${f4(rec)}`);
      row.recommended_bid = rec;
    } else {
      const rest = restBid.get(`${p.campaignId}|${p.adGroupId}`);
      const top = p.currentBid;
      if (!rest || !top) continue;
      const existing = top / rest;
      const required = ideal.bid / rest;
      const next = Math.max(existing, required);
      let rec = rest * next;
      steps.push(
        `current_REST=${f4(rest)}; current_TOP=${f4(top)}`,
        `existing_multiplier = ${f4(top)} / ${f4(rest)} = ${f4(existing)}`,
        `required_multiplier = ${f4(ideal.bid)} / ${f4(rest)} = ${f4(required)}`,
        `new_multiplier = max(existing, required) = ${f4(next)}`
      );
      if (rec < params.minBid) {
        steps.push(`raised recommended_bid from ${f4(rec)} to min_bid=${f4(params.minBid)}`);
        rec = params.minBid;
      }
      steps.push(`recommended_bid = current_REST * new_multiplier = ${f4(rest)} * ${f4(next)} = ${f4(rec)}`);
      row.existing_multiplier = existing;
      row.new_multiplier = next;
      row.recommended_bid = rec;
      row.action = "increase_top_search_multiplier";
    }
    row.debug = steps.join(" | ");
    placements.push(row);
  }

  // Campaigns with no sales: Rest of Search x noSalesRestFactor
  for (const g of BASE_NO_SALES_AD_GROUPS) {
    const rec = Math.max(g.restOfSearchBid * params.noSalesRestFactor, params.minBid);
    placements.push({
      id: g.campaignId,
      adGroupId: g.adGroupId,
      placementType: REST_OF_SEARCH,
      impressions: 0,
      clicks: 0,
      cost: 0,
      units: 0,
      revenue: 0,
      cpc: null,
      roas: null,
      rpc: null,
      cvr: null,
      api_placement_key: "SEARCH_PAGE",
      campaign_has_sales: false,
      decision_case: "no_sales_campaign",
      current_bid: g.restOfSearchBid,
      ideal_bid: null,
      existing_multiplier: null,
      new_multiplier: null,
      recommended_bid: rec,
      action: "increase_rest_of_search",
      debug:
        `decision_case=no_sales_campaign | recommended_bid = current_SEARCH_PAGE * ${params.noSalesRestFactor} = ` +
        `${f4(g.restOfSearchBid)} * ${params.noSalesRestFactor} = ${f4(rec)}`,
    });
  }

  // ── Search terms (search_terms.py) ──
  const terms = BASE_SEARCH_TERMS.map((t) => ({
    ...t,
    impressions: scaleInt(t.impressions, factor),
    clicks: scaleInt(t.clicks, factor),
    cost: r2(t.cost * factor),
    units: scaleInt(t.units, factor),
    revenue: r2(t.revenue * factor),
  }));
  const withUnits = terms.filter((t) => t.units > 0);
  const fallbackAov = withUnits.length
    ? withUnits.reduce((s, t) => s + t.revenue / t.units, 0) / withUnits.length
    : 0;

  const negate: RawSearchTermRow[] = [];
  const addExact: RawSearchTermRow[] = [];
  for (const t of terms) {
    const cpc = t.clicks > 0 ? t.cost / t.clicks : null;
    const roas = t.cost > 0 ? t.revenue / t.cost : null;
    const rpc = t.clicks > 0 ? t.revenue / t.clicks : null;
    const cvr = t.clicks > 0 ? t.units / t.clicks : null;
    const aov = t.units > 0 ? t.revenue / t.units : fallbackAov;
    const common = {
      id: t.campaignId,
      adGroupId: t.adGroupId,
      augmentedQuery: t.term,
      impressions: t.impressions,
      clicks: t.clicks,
      cost: t.cost,
      units: t.units,
      revenue: t.revenue,
      cpc,
      roas,
      rpc,
      cvr,
    };

    // Negate: 0 units over AOV / target ROAS, or 1 unit over 1.5 / cvr.
    // NOTE: mirrors the script literally. For a 1-unit term, 1.5 / cvr = 1.5 x its own clicks,
    // so the second condition can never be true. See the review notes.
    const zeroUnit = t.units === 0 && t.cost > aov / T;
    const oneUnit = t.units === 1 && cvr != null && cvr > 0 && t.clicks > 1.5 / cvr;
    if (zeroUnit || oneUnit) {
      negate.push({ ...common, aov, action: "negate" });
      continue;
    }

    if (t.clicks > params.addExactMinClicks && t.units >= params.addExactMinUnits && !t.alreadyTargeted) {
      const bid = roas != null && roas >= T ? (cpc ?? 0) * 1.1 : (rpc ?? 0) / T;
      addExact.push({ ...common, action: "add_exact", match_type: "EXACT", search_bid: r2(bid) });
    }
  }

  return { placements, negate, addExact };
}

/** Seven past daily runs (today + 6 days back), each the scheduled run at the saved target ROAS. */
export function makeInitialRuns(dates: string[]): Run[] {
  return dates.map((date, i) => ({
    id: `sched-${date}`,
    date,
    trigger: "scheduled",
    parentId: null,
    startedAt: "06:02",
    params: DEFAULT_PARAMS,
    output: runOptimization(DEFAULT_PARAMS, dayFactor(i)),
    isCurrent: true,
  }));
}