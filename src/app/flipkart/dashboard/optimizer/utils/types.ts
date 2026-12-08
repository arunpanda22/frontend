// Types for the Flipkart daily optimization report (API-backed).
//
// Data flow: Lambda writes one S3 file + a card `summary` per run -> Django API ->
// flipkart-optimizer.service.ts maps to these types -> derive.ts builds cards from `summary`.
// Row-level data is fetched lazily per card when "View details" is opened.

// API-facing types live in the service (like flipkart-dashboard.service.ts) and are re-exported
// here so the components keep importing from "../utils/types".
export type {
  ActionRow,
  CampaignOverrideItem,
  PushType,
  RerunResponse,
  RerunValues,
  Run,
  RunParams,
  RunStatus,
  SummaryEntry,
  Trigger,
} from "@/lib/api/services/flipkart-optimizer.service";

// ── Cards ──

export type TabKey = "all" | "placement" | "st_negation" | "st_harvest";
export type CardGroup = Exclude<TabKey, "all">;
export type VerbTone = "danger" | "positive";
export type DetailVariant = "placement" | "negate" | "add_exact";
/** Which column of the report a card belongs to. */
export type CardSide = "increase" | "decrease";

export interface SummaryMetric {
  label: string;
  value: string;
  negative?: boolean;
}

export interface Card {
  key: string;
  side: CardSide;
  group: CardGroup;
  detail: DetailVariant;
  verb: string;
  verbTone: VerbTone;
  title: string;
  condition: string;
  count: number;
  applied: number;
  failed: number;
  pending: number;
  metrics: SummaryMetric[]; // first one is the entity count
  impactType: "savings" | "earnings" | null;
  impact: number | null; // rupees; null = not estimable
}