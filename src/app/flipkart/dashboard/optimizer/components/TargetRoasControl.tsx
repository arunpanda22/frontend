"use client";

import { useState } from "react";
import { Check, Loader2, Target } from "lucide-react";
import { getErrorMessage } from "@/lib/api/services/flipkart-optimizer.service";

interface Props {
  saved: number;
  onSave: (value: number) => Promise<void>;
}

/** Account-level target ROAS. Saved value drives the daily run; reruns can override it for today. */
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
    <section className="bg-white border border-gray-200 rounded-2xl p-4 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ocean-300 text-white">
          <Target className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <h3 className="font-bold text-lg">Target ROAS</h3>
          <p className="text-xs text-gray-500">Used by the daily run for placement bids and search terms.</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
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
          aria-label="Target ROAS"
          aria-invalid={!valid}
          className="h-10 w-28 rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 focus:border-gold-400 focus:outline-none"
        />
        <button
          onClick={save}
          disabled={!dirty || saving}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-gold-400 px-4 text-sm font-semibold text-gray-900 transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          Save
        </button>
        {justSaved && (
          <span className="inline-flex items-center gap-1 text-sm text-green-700">
            <Check className="h-4 w-4" aria-hidden /> Saved. Applies from the next daily run.
          </span>
        )}
        {!valid && <span className="text-sm text-red-600">Enter a number above 0.</span>}
        {error && <span className="text-sm text-red-600">{error}</span>}
      </div>

      {/* <p className="mt-3 text-xs text-gray-500">
        Use &ldquo;Rerun this day&rdquo; to try a different value for today without changing this one.
      </p> */}
    </section>
  );
}