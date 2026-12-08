"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import type { RerunValues } from "../utils/types";

// Keep in sync with MAX_LOOKBACK_DAYS in the backend serializer.
const MAX_LOOKBACK_DAYS = 90;

interface Props {
  dateLabel: string;
  initialTargetRoas: number;
  initialLookbackDays: number;
  savedTargetRoas: number;
  running: boolean;
  onSubmit: (values: RerunValues) => void;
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

export default function RerunPanel({
  dateLabel,
  initialTargetRoas,
  initialLookbackDays,
  savedTargetRoas,
  running,
  onSubmit,
  onCancel,
}: Props) {
  const [roas, setRoas] = useState(String(initialTargetRoas));
  const [lookback, setLookback] = useState(String(initialLookbackDays));

  const lookbackNum = Number(lookback);
  const valid =
    Number(roas) > 0 &&
    Number.isInteger(lookbackNum) &&
    lookbackNum >= 1 &&
    lookbackNum <= MAX_LOOKBACK_DAYS;

  const submit = () => {
    if (!valid || running) return;
    onSubmit({ targetRoas: Number(roas), lookbackDays: lookbackNum });
  };

  return (
    <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-5">
      <h3 className="text-base font-semibold text-slate-800">Rerun optimization for {dateLabel}</h3>
      <p className="mt-1 max-w-2xl text-sm text-slate-600">
        Generates new optimizations with the values below, using your current live bids. They are applied
        automatically a few minutes later and then appear in this log as the latest run of the day. Your
        saved target ROAS ({savedTargetRoas.toFixed(2)}) stays as it is, and campaign exceptions still apply.
      </p>

      <div className="mt-4 grid max-w-3xl gap-4 sm:grid-cols-2">
        <Field label="Target ROAS" value={roas} onChange={setRoas} hint="Used for placement bids and search terms." />
        <Field
          label="Lookback days"
          value={lookback}
          onChange={setLookback}
          step="1"
          hint={`1 to ${MAX_LOOKBACK_DAYS}. Used for placement bids; search terms use their own windows.`}
        />
      </div>

      <div className="mt-5 flex items-center gap-3">
        <button
          onClick={submit}
          disabled={!valid || running}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {running && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {running ? "Running…" : "Start rerun"}
        </button>
        <button
          onClick={onCancel}
          disabled={running}
          className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-white disabled:opacity-50"
        >
          Cancel
        </button>
        {running && (
          <span className="text-sm text-slate-600">
            Running the optimization. This can take a few minutes, please keep this page open.
          </span>
        )}
        {!valid && (
          <span className="text-sm text-red-600">
            Enter a target ROAS above 0 and a whole number of days from 1 to {MAX_LOOKBACK_DAYS}.
          </span>
        )}
      </div>
    </div>
  );
}