"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import type { RunParams } from "../utils/types";

interface Props {
  dateLabel: string;
  initial: RunParams;
  savedTargetRoas: number;
  running: boolean;
  onSubmit: (params: RunParams) => void;
  onCancel: () => void;
}

function Field({
  label,
  hint,
  value,
  onChange,
  step = "any",
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (v: string) => void;
  step?: string;
}) {
  return (
    <label className="block text-sm">
      <span className="font-medium text-slate-700">{label}</span>
      <input
        type="number"
        inputMode="decimal"
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-slate-800 focus:border-indigo-500 focus:outline-none"
      />
      {hint && <span className="mt-0.5 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export default function RerunPanel({ dateLabel, initial, savedTargetRoas, running, onSubmit, onCancel }: Props) {
  const [roas, setRoas] = useState(String(initial.targetRoas));
  const [advanced, setAdvanced] = useState(false);
  const [lookback, setLookback] = useState(String(initial.lookbackDays));
  const [minBid, setMinBid] = useState(String(initial.minBid));
  const [minClicks, setMinClicks] = useState(String(initial.addExactMinClicks));
  const [minUnits, setMinUnits] = useState(String(initial.addExactMinUnits));

  const num = (s: string) => Number(s);
  const valid =
    num(roas) > 0 && num(lookback) >= 1 && num(minBid) >= 0 && num(minClicks) >= 0 && num(minUnits) >= 0;

  const submit = () => {
    if (!valid || running) return;
    onSubmit({
      ...initial,
      targetRoas: num(roas),
      lookbackDays: Math.round(num(lookback)),
      minBid: num(minBid),
      addExactMinClicks: Math.round(num(minClicks)),
      addExactMinUnits: Math.round(num(minUnits)),
    });
  };

  return (
    <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-5">
      <h3 className="text-base font-semibold text-slate-800">Rerun optimization for {dateLabel}</h3>
      <p className="mt-1 max-w-2xl text-sm text-slate-600">
        Runs the optimization again with the values below. It is evaluated against your current live
        bids, so changes made by earlier runs are not reverted. Your saved target ROAS (
        {savedTargetRoas.toFixed(2)}) stays as it is.
      </p>

      <div className="mt-4 grid max-w-3xl gap-4 sm:grid-cols-2">
        <Field label="Target ROAS" value={roas} onChange={setRoas} hint="Used for placement bids and search terms." />
      </div>

      <button
        type="button"
        onClick={() => setAdvanced((a) => !a)}
        aria-expanded={advanced}
        className="mt-4 text-sm font-medium text-indigo-600 hover:text-indigo-800"
      >
        {advanced ? "Hide advanced settings" : "Advanced settings"}
      </button>

      {advanced && (
        <div className="mt-3 grid max-w-3xl gap-4 sm:grid-cols-2">
          <Field label="Lookback days" value={lookback} onChange={setLookback} step="1" />
          <Field label="Minimum bid (₹)" value={minBid} onChange={setMinBid} />
          <Field label="Add as Exact: minimum clicks" value={minClicks} onChange={setMinClicks} step="1" />
          <Field label="Add as Exact: minimum units" value={minUnits} onChange={setMinUnits} step="1" />
        </div>
      )}

      <div className="mt-5 flex items-center gap-3">
        <button
          onClick={submit}
          disabled={!valid || running}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {running && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {running ? "Running…" : "Run optimization"}
        </button>
        <button
          onClick={onCancel}
          disabled={running}
          className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-white disabled:opacity-50"
        >
          Cancel
        </button>
        {!valid && <span className="text-sm text-red-600">Enter a target ROAS above 0 and valid numbers.</span>}
      </div>
    </div>
  );
}