/**
 * flipkart-optimizer.service.ts
 *
 * API types + service for the Flipkart Daily Optimization page (config, campaign exceptions,
 * run log, rerun). One method per backend endpoint (flipkart_optimizations/urls.py), same style
 * as flipkart-dashboard.service.ts.
 *
 * BACKEND CONTRACT
 *   - Every endpoint takes an optional `ads_tenant` (FlipkartAdAccount UUID: query string, or body
 *     for POST/PUT/PATCH). When omitted the backend uses the user's oldest active ad account.
 *   - Money is rupees. Dates are YYYY-MM-DD. Decimals arrive as plain numbers.
 *   - A "run" in the list is one merged report per calendar day (id = YYYY-MM-DD): the backend
 *     combines the placement and search-term pushes of that day. Its `summary` has one entry per
 *     card; row-level detail is fetched per card (getRunRows).
 *   - Money, clicks, units and impressions in summary / rows are DAILY AVERAGES over the
 *     lookback window; `lookback_days` says how long that window was. Bids are never scaled.
 *   - Responses go through unwrapResponse(): a wrong shape is reported as an Error naming the
 *     keys actually received, so React Query / try-catch callers get a message, not a crash.
 *
 * URL PREFIX: FLIPKART_OPTIMIZER_BASE assumes the project-level urls.py includes
 * `flipkart_optimizations.urls` under 'api/v1/fk/optimizer/'. Change the constant if it differs.
 */
import { apiClient } from "@/lib/api/config";

const FLIPKART_OPTIMIZER_BASE = "/api/v1/fk/optimizer";

/**
 * The rerun request stays open while the Lambdas run. Must be longer than the backend's
 * FLIPKART_LAMBDA_WAIT_SECONDS (default 180s), or the browser gives up before the answer.
 */
const RERUN_REQUEST_TIMEOUT_MS = 200_000;

// ---------------------------------------------------------------------------
// Shared types (re-exported by the page's utils/types.ts)
// ---------------------------------------------------------------------------

export type Trigger = "scheduled" | "rerun";
/** "dry_run" = the pusher did not send changes to Flipkart; shown like a normal run. */
export type RunStatus = "running" | "success" | "partial" | "failed" | "dry_run";

/** Parameters one execution used. Only targetRoas is saved per account; the rest are Lambda
 *  defaults that can be changed for a single run in the rerun panel. */
export interface RunParams {
  targetRoas: number;
  lookbackDays: number;
  minBid: number;
  noSalesRestFactor: number;
  addExactMinClicks: number;
  addExactMinUnits: number;
}

/** Script defaults (mirror the Lambda / backend DEFAULT_RUN_PARAMS). Fallbacks only. */
export const DEFAULT_RUN_PARAMS: RunParams = {
  targetRoas: 5,
  lookbackDays: 31,
  minBid: 2.1,
  noSalesRestFactor: 1.1,
  addExactMinClicks: 10,
  addExactMinUnits: 3,
};

/** One entry of a run's `summary` (one per card). card === "unchanged" carries the
 *  "reviewed, no change needed" count and is not rendered as a card. */
export interface SummaryEntry {
  card: string;
  count: number;
  applied: number;
  failed: number;
  pending: number;
  lookback_days: number | null;
  cost: number; // per day
  revenue: number; // per day
  units: number; // per day
  impact_type: "savings" | "earnings" | null;
  estimated_impact: number | null;
}

/** One row of a run's S3 file, as the details table uses it. */
export interface ActionRow {
  campaignId: string;
  campaignName: string;
  adGroupId: string;
  kind: "placement" | "search_term";
  action: string;
  placementType: string; // "" for search-term rows
  searchTerm: string; // "" for placement rows
  oldValue: number | null; // bid before
  newValue: number | null; // bid after
  oldMultiplier: number | null;
  newMultiplier: number | null;
  impressions: number;
  clicks: number;
  cost: number;
  units: number;
  revenue: number;
  aov: number | null;
  debug: string;
}

export interface Run {
  id: string;
  date: string; // YYYY-MM-DD, the day the optimization belongs to
  trigger: Trigger;
  parentId: string | null;
  startedAt: string; // HH:mm local, display only
  status: RunStatus;
  errorMessage: string;
  params: RunParams;
  summary: SummaryEntry[];
  hasFile: boolean;
  /** The run the report shows for this date. At most one per date. */
  isCurrent: boolean;
}

export interface CampaignOverrideItem {
  campaign_id: string;
  name: string;
  status: string;
  is_excluded: boolean;
  custom_target_roas: number | null;
  effective_target_roas: number;
}

export type PushType = "placement" | "search_terms";

/** What the rerun panel sends. Min bid is not exposed yet. */
export interface RerunValues {
  targetRoas: number;
  lookbackDays: number;
}

export interface RerunResponse {
  /** Lambdas that finished successfully. */
  succeeded: PushType[];
  /** Lambdas that failed, with the reason. */
  failed: Partial<Record<PushType, string>>;
  /** Lambdas still running when the server stopped waiting. Not a success yet. */
  pending: PushType[];
  target_roas: number;
  lookback_days: number | null;
}

export interface FlipkartOptimizerConfigResponse {
  target_roas: number;
}

export interface FlipkartCampaignOverridesResponse {
  account_target_roas: number;
  results: CampaignOverrideItem[];
}

// ---------------------------------------------------------------------------
// Raw API shapes (snake_case, as the backend sends them)
// ---------------------------------------------------------------------------

interface ApiRun {
  id: string;
  run_date: string;
  trigger: Trigger;
  parent_run: string | null;
  target_roas: number;
  params: Record<string, number | undefined> | null;
  status: RunStatus;
  is_current: boolean;
  error_message: string;
  summary: unknown; // expected: SummaryEntry[]; normalized by toSummary()
  has_file: boolean;
  started_at: string;
}

interface ApiRow {
  action: string;
  campaign_id: string;
  campaign_name?: string | null;
  ad_group_id: string;
  placement_type?: string | null;
  search_term?: string | null;
  old_value?: number | null;
  new_value?: number | null;
  old_multiplier?: number | null;
  new_multiplier?: number | null;
  impressions?: number;
  clicks?: number;
  cost?: number;
  units?: number;
  revenue?: number;
  debug?: string;
}

/**
 * A run's `summary` must be a list of card entries. Anything else (null, {}, an object wrapping the
 * cards, entries without a card key) is normalized here so one bad row cannot crash the page.
 * Logs what it received so the stored value can be fixed at the source.
 */
function toSummary(raw: unknown, runId: string): SummaryEntry[] {
  if (raw == null) return [];
  if (!Array.isArray(raw)) {
    console.warn(
      `[optimizer] run ${runId}: summary should be a list but is ${typeof raw}; showing no cards.`,
      raw
    );
    return [];
  }
  const entries = raw.filter((e): e is Record<string, unknown> => isRecord(e) && typeof e.card === "string");
  if (entries.length !== raw.length) {
    console.warn(
      `[optimizer] run ${runId}: dropped ${raw.length - entries.length} summary entries without a "card" key.`,
      raw
    );
  }
  return entries.map((e) => ({
    card: e.card as string,
    count: Number(e.count ?? 0),
    applied: Number(e.applied ?? 0),
    failed: Number(e.failed ?? 0),
    pending: Number(e.pending ?? 0),
    lookback_days: e.lookback_days == null ? null : Number(e.lookback_days),
    cost: Number(e.cost ?? 0),
    revenue: Number(e.revenue ?? 0),
    units: Number(e.units ?? 0),
    impact_type: e.impact_type === "savings" || e.impact_type === "earnings" ? e.impact_type : null,
    estimated_impact: e.estimated_impact == null ? null : Number(e.estimated_impact),
  }));
}

function toRun(r: ApiRun): Run {
  const p = r.params ?? {};
  const d = DEFAULT_RUN_PARAMS;
  return {
    id: r.id,
    date: r.run_date,
    trigger: r.trigger,
    parentId: r.parent_run,
    startedAt: new Date(r.started_at).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }),
    status: r.status,
    errorMessage: r.error_message ?? "",
    params: {
      targetRoas: Number(r.target_roas),
      lookbackDays: p.lookback_days ?? d.lookbackDays,
      minBid: p.min_bid ?? d.minBid,
      noSalesRestFactor: p.no_sales_rest_factor ?? d.noSalesRestFactor,
      addExactMinClicks: p.add_exact_min_clicks ?? d.addExactMinClicks,
      addExactMinUnits: p.add_exact_min_units ?? d.addExactMinUnits,
    },
    summary: toSummary(r.summary, r.id),
    hasFile: r.has_file,
    isCurrent: r.is_current,
  };
}

function toActionRow(r: ApiRow): ActionRow {
  return {
    campaignId: r.campaign_id,
    campaignName: r.campaign_name ?? "",
    adGroupId: r.ad_group_id,
    kind: r.placement_type ? "placement" : "search_term",
    action: r.action,
    placementType: r.placement_type ?? "",
    searchTerm: r.search_term ?? "",
    oldValue: r.old_value ?? null,
    newValue: r.new_value ?? null,
    oldMultiplier: r.old_multiplier ?? null,
    newMultiplier: r.new_multiplier ?? null,
    impressions: r.impressions ?? 0,
    clicks: r.clicks ?? 0,
    cost: r.cost ?? 0,
    units: r.units ?? 0,
    revenue: r.revenue ?? 0,
    aov: null,
    debug: r.debug ?? "",
  };
}

// ---------------------------------------------------------------------------
// Response unwrapping + errors
// ---------------------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** Same behaviour as in flipkart-dashboard.service.ts: finds the object holding ALL required keys
 *  (payload, `json`, `data`, `data.json`) or throws an Error naming what was received. */
function unwrapResponse<T>(payload: unknown, requiredKeys: string[], endpoint: string): T {
  const candidates: unknown[] = [payload];
  if (isRecord(payload)) {
    candidates.push(payload.json, payload.data);
    if (isRecord(payload.data)) candidates.push(payload.data.json);
  }

  for (const candidate of candidates) {
    if (isRecord(candidate) && requiredKeys.every((key) => candidate[key] != null)) {
      return candidate as T;
    }
  }

  const best = candidates.filter(isRecord).sort(
    (a, b) => requiredKeys.filter((k) => b[k] != null).length - requiredKeys.filter((k) => a[k] != null).length
  )[0];
  const received = best ? `[${Object.keys(best).join(", ")}]` : typeof payload;
  const missing = best ? requiredKeys.filter((k) => best[k] == null) : requiredKeys;
  console.error(`Unexpected response from ${endpoint}`, payload);
  throw new Error(
    `Unexpected response from ${endpoint}: missing key(s) ${missing.join(", ")}; received keys ${received}`
  );
}

/**
 * Message for a failed request. Reads the backend's `{ error }` / `{ detail }` body, or DRF
 * validation errors (`{ field: ["message"] }`), from an axios-style `error.response.data`.
 */
export function getErrorMessage(e: unknown): string {
  if (isRecord(e) && (e.code === "ECONNABORTED" || e.code === "ETIMEDOUT")) {
    return "The server took too long to answer. The rerun may still be running; check the log in a few minutes.";
  }
  const data = isRecord(e) && isRecord(e.response) ? e.response.data : undefined;
  if (isRecord(data)) {
    if (typeof data.error === "string") return data.error;
    if (typeof data.detail === "string") return data.detail;
    const fields = Object.entries(data).map(
      ([k, v]) => `${k}: ${Array.isArray(v) ? v.join(" ") : String(v)}`
    );
    if (fields.length > 0) return fields.join("; ");
  }
  return e instanceof Error ? e.message : "Something went wrong.";
}

const adsParams = (adsTenant?: string) => (adsTenant ? { ads_tenant: adsTenant } : {});

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------

export const flipkartOptimizerService = {
  // ---- Config ----

  async getConfig(adsTenant?: string) {
    const res = await apiClient.get<unknown>(`${FLIPKART_OPTIMIZER_BASE}/config/`, {
      params: adsParams(adsTenant),
    });
    return unwrapResponse<FlipkartOptimizerConfigResponse>(res.data, ["target_roas"], "config");
  },

  async saveConfig(targetRoas: number, adsTenant?: string) {
    const res = await apiClient.patch<unknown>(`${FLIPKART_OPTIMIZER_BASE}/config/`, {
      target_roas: targetRoas,
      ...adsParams(adsTenant),
    });
    return unwrapResponse<FlipkartOptimizerConfigResponse>(res.data, ["target_roas"], "config");
  },

  // ---- Campaign exceptions ----

  async listCampaignOverrides(adsTenant?: string) {
    const res = await apiClient.get<unknown>(`${FLIPKART_OPTIMIZER_BASE}/config/campaigns/`, {
      params: adsParams(adsTenant),
    });
    return unwrapResponse<FlipkartCampaignOverridesResponse>(res.data, ["results"], "config/campaigns");
  },

  /** Excluded campaigns ignore the ROAS; otherwise pass the custom ROAS. */
  async saveCampaignOverride(
    campaignId: string,
    isExcluded: boolean,
    customRoas: number | null,
    adsTenant?: string
  ) {
    await apiClient.put(`${FLIPKART_OPTIMIZER_BASE}/config/campaigns/`, {
      campaign_id: campaignId,
      is_excluded: isExcluded,
      custom_target_roas: isExcluded ? null : customRoas,
      ...adsParams(adsTenant),
    });
  },

  async deleteCampaignOverride(campaignId: string, adsTenant?: string) {
    await apiClient.delete(`${FLIPKART_OPTIMIZER_BASE}/config/campaigns/`, {
      params: { campaign_id: campaignId, ...adsParams(adsTenant) },
    });
  },

  // ---- Runs ----

  /** Last `days` days (incl. today) that have runs, newest first. One merged report per day. */
  async listRuns(days = 7, adsTenant?: string): Promise<Run[]> {
    const res = await apiClient.get<unknown>(`${FLIPKART_OPTIMIZER_BASE}/days/`, {
      params: { days, ...adsParams(adsTenant) },
    });
    return unwrapResponse<{ results: ApiRun[] }>(res.data, ["results"], "days").results.map(toRun);
  },

  /** Rows of one card for a day (first 1000); `dayId` is the run id from listRuns (YYYY-MM-DD). */
  async getRunRows(dayId: string, card: string, adsTenant?: string): Promise<ActionRow[]> {
    const res = await apiClient.get<unknown>(`${FLIPKART_OPTIMIZER_BASE}/days/${dayId}/rows/`, {
      params: { card, page_size: 1000, ...adsParams(adsTenant) },
    });
    return unwrapResponse<{ rows: ApiRow[] }>(res.data, ["rows"], "runs/rows").rows.map(toActionRow);
  },

  /**
   * Runs the placement and search-term generator Lambdas for today and resolves only after
   * the backend has seen them finish (or stop waiting), so it can take minutes. Report success
   * only when `failed` and `pending` are both empty. Nothing is applied by this call: a
   * separate push applies the new files and the result shows up in listRuns afterwards.
   */
  async startRerun(values: RerunValues, adsTenant?: string): Promise<RerunResponse> {
    const res = await apiClient.post<unknown>(`${FLIPKART_OPTIMIZER_BASE}/runs/rerun/`, {
      target_roas: values.targetRoas,
      lookback_days: values.lookbackDays,
      ...adsParams(adsTenant),
    }, { timeout: RERUN_REQUEST_TIMEOUT_MS });
    return unwrapResponse<RerunResponse>(res.data, ["succeeded", "failed", "pending"], "runs/rerun");
  },

  /** Downloads the day's Excel file through the authenticated client. */
  async downloadRun(dayId: string, adsTenant?: string): Promise<void> {
    const res = await apiClient.get<Blob>(`${FLIPKART_OPTIMIZER_BASE}/days/${dayId}/download/`, {
      params: adsParams(adsTenant),
      responseType: "blob",
    });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = `flipkart_optimization_${dayId}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  },
};