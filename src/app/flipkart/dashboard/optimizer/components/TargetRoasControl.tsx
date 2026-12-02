"use client";

import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { getErrorMessage } from "@/lib/api/services/flipkart-optimizer.service";

interface Props {
  saved: number;
  onSave: (value: number) => Promise<void>;
}

/** Account-level target ROAS. Saved value drives the daily run; reruns can override it for one day. */
export default function TargetRoasControl({ saved, onSave }: Props) {
  const [value, setValue] = useState(String(saved));
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const roas = Number(value);
  const valid = value.trim() !== "" && Number.isFinite(roas) && roas > 0;
  const dirty = valid && roas !== saved;

  const save = async () => {
    if (!dirty || saving) return;
    setSaving(true);
    setJustSaved(false);
    setError(null);
    try {
      await onSave(roas);
      setJustSaved(true);
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="block text-sm">
          <span className="font-medium text-slate-700">Target ROAS</span>
          <input
            type="number"
            inputMode="decimal"
            step="any"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setJustSaved(false);
            }}
            onKeyDown={(e) => e.key === "Enter" && save()}
            aria-invalid={!valid}
            className="mt-1 block w-28 rounded-md border border-slate-300 px-3 py-1.5 text-slate-800 focus:border-indigo-500 focus:outline-none"
          />
        </label>
        <button
          onClick={save}
          disabled={!dirty || saving}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          Save
        </button>
        {justSaved && (
          <span className="inline-flex items-center gap-1 pb-2 text-sm text-emerald-700">
            <Check className="h-4 w-4" aria-hidden /> Saved. Applies from the next daily run.
          </span>
        )}
        {!valid && <span className="pb-2 text-sm text-red-600">Enter a number above 0.</span>}
        {error && <span className="pb-2 text-sm text-red-600">{error}</span>}
      </div>
      <p className="max-w-xl text-xs text-slate-500">
        Used for placement bids and search terms by the daily run. Use &ldquo;Rerun this day&rdquo; to
        try a different value for one day without changing this one.
      </p>
    </div>
  );
}