"use client";

import { useState } from "react";
import { Check, ChevronDown, Loader2 } from "lucide-react";
import type { ActionRow, Card } from "../utils/types";
import { inr } from "../lib/derive";
import { flipkartOptimizerService as api, getErrorMessage } from "@/lib/api/services/flipkart-optimizer.service";
import CardDetails from "./CardDetails";

export default function OptimizationCard({ card, runId }: { card: Card; runId: string }) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<ActionRow[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isSavings = card.impactType === "savings";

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
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <header className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 text-base leading-snug text-slate-800">
          <span
            className={`font-semibold ${card.verbTone === "danger" ? "text-red-600" : "text-emerald-700"}`}
          >
            {card.verb}
          </span>{" "}
          {card.title}
        </h3>
        {card.failed > 0 ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">
            {card.failed} failed
          </span>
        ) : card.pending > 0 && card.applied === 0 ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
            Pending
          </span>
        ) : (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
            <Check className="h-3.5 w-3.5" aria-hidden /> Done
          </span>
        )}
      </header>
      {card.condition && <p className="mt-1 text-sm text-slate-500">{card.condition}</p>}

      <dl className="mt-4 grid grid-cols-3 divide-x divide-slate-200 rounded-lg border border-slate-200 bg-slate-50/50">
        {card.metrics.map((m) => (
          <div key={m.label} className="px-3 py-2.5">
            <dt className="text-xs text-slate-500">{m.label}</dt>
            <dd
              className={`mt-0.5 text-base font-semibold tabular-nums ${
                m.negative ? "text-red-600" : "text-slate-800"
              }`}
            >
              {m.value}
            </dd>
          </div>
        ))}
      </dl>

      <footer className="mt-3 flex items-center justify-between gap-3">
        <button
          onClick={toggle}
          aria-expanded={open}
          className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-800"
        >
          {open ? "Hide details" : "View details"}
          <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
        </button>

        {card.impact != null && card.impactType && (
          <div className="text-right">
            <div className={`text-xs ${isSavings ? "text-blue-600" : "text-emerald-600"}`}>
              {isSavings ? "Estimated Savings / day" : "Estimated Earnings / day"}
            </div>
            <div className={`text-lg font-bold ${isSavings ? "text-blue-600" : "text-emerald-600"}`}>
              + {inr(card.impact)}
            </div>
          </div>
        )}
      </footer>

      {open && loading && (
        <div className="mt-3 flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading details…
        </div>
      )}
      {open && error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      {open && rows && <CardDetails rows={rows} variant={card.detail} />}
    </section>
  );
}