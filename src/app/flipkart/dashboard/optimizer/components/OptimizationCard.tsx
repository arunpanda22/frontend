"use client";

import { useState } from "react";
import {
  Ban,
  ChevronDown,
  ChevronsUp,
  Loader2,
  PlusCircle,
  Search,
  SlidersHorizontal,
  TrendingDown,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import type { ActionRow, Card } from "../utils/types";
import { inr } from "../lib/derive";
import { flipkartOptimizerService as api, getErrorMessage } from "@/lib/api/services/flipkart-optimizer.service";
import CardDetails from "./CardDetails";

function iconFor(key: string): LucideIcon {
  if (key === "st_negate") return Ban;
  if (key === "st_add_exact") return PlusCircle;
  if (key === "top_of_search_multiplier") return ChevronsUp;
  if (key === "rest_of_search_no_sales") return Search;
  if (key.endsWith("_down")) return TrendingDown;
  if (key.endsWith("_up")) return TrendingUp;
  return SlidersHorizontal;
}

/** Same pill as the campaign summary card: tinted background, coloured dot, bold label. */
function StatusBadge({ card }: { card: Card }) {
  let color = "bg-green-100 text-green-700";
  let dot = "bg-green-500";
  let label = "Done";
  if (card.failed > 0) {
    color = "bg-red-100 text-red-700";
    dot = "bg-red-500";
    label = `${card.failed} failed`;
  } else if (card.pending > 0 && card.applied === 0) {
    color = "bg-yellow-100 text-yellow-700";
    dot = "bg-yellow-500";
    label = "Pending";
  }
  return (
    <span className={`inline-flex h-fit shrink-0 items-center px-2 py-0.5 rounded-full text-xs font-semibold ${color}`}>
      <span className={`w-2 h-2 rounded-full mr-1 ${dot}`}></span>
      {label}
    </span>
  );
}

export default function OptimizationCard({ card, runId }: { card: Card; runId: string }) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<ActionRow[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isSavings = card.impactType === "savings";
  const Icon = iconFor(card.key);

  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (!next || rows !== null || loading) return;
    setLoading(true);
    setError(null);
    try {
      setRows(await api.getRunRows(runId, card.key));
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="bg-white border border-gray-200 rounded-2xl p-4 sm:p-6">
      <header className="flex items-start gap-3">
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white ${
            card.side === "increase" ? "bg-gold-400" : "bg-ocean-300"
          }`}
        >
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-bold leading-snug">
            <span className={card.verbTone === "danger" ? "text-red-600" : "text-green-700"}>{card.verb}</span>{" "}
            {card.title}
          </h3>
          {card.condition && <p className="mt-1 text-xs text-gray-500">{card.condition}</p>}
        </div>
        <StatusBadge card={card} />
      </header>

      <dl className="mt-4 grid grid-cols-3 gap-3">
        {card.metrics.map((m) => (
          <div key={m.label} className="bg-white border border-gray-100 rounded-xl p-3 shadow-sm">
            <dt className="text-xs text-gray-500">{m.label}</dt>
            <dd className={`mt-1 text-lg font-bold tabular-nums ${m.negative ? "text-red-600" : ""}`}>{m.value}</dd>
          </div>
        ))}
      </dl>

      <footer className="mt-4 flex items-center justify-between gap-3">
        <button
          onClick={toggle}
          aria-expanded={open}
          className="inline-flex items-center gap-1 text-sm font-medium text-gray-700 hover:text-gray-900"
        >
          {open ? "Hide details" : "View details"}
          <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
        </button>

        {card.impact != null && card.impactType && (
          <div className="text-right">
            <div className={`text-xs ${isSavings ? "text-blue-600" : "text-green-600"}`}>
              {isSavings ? "Estimated savings / day" : "Estimated earnings / day"}
            </div>
            <div className={`text-lg font-bold ${isSavings ? "text-blue-600" : "text-green-600"}`}>
              + {inr(card.impact)}
            </div>
          </div>
        )}
      </footer>

      {open && loading && (
        <div className="mt-3 flex items-center gap-2 text-sm text-gray-500">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading details…
        </div>
      )}
      {open && error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      {open && rows && <CardDetails rows={rows} variant={card.detail} />}
    </section>
  );
}