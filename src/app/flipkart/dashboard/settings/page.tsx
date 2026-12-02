"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Loader2 } from "lucide-react";
import { ACCOUNT_TARGET_ROAS } from "../optimizer/utils/mock-data";

export default function OptimizationSettingsPage() {
  const [value, setValue] = useState(String(ACCOUNT_TARGET_ROAS));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const roas = Number(value);
  const valid = Number.isFinite(roas) && roas > 0;

  const save = async () => {
    if (!valid || saving) return;
    setSaving(true);
    setSaved(false);
    // TODO: PATCH /api/v1/flipkart/optimizer/config/  { target_roas }
    await new Promise((r) => setTimeout(r, 600));
    setSaving(false);
    setSaved(true);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-6">
      <Link
        href="/flipkart/dashboard/optimizations"
        className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden /> Back to Daily Optimization
      </Link>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h1 className="text-lg font-semibold text-slate-900">Optimization settings</h1>
        <p className="mt-1 text-sm text-slate-500">
          Applies to this ad account. The optimization runs every day using this target.
        </p>

        <label className="mt-6 block text-sm">
          <span className="font-medium text-slate-700">Target ROAS</span>
          <input
            type="number"
            inputMode="decimal"
            step="any"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setSaved(false);
            }}
            className="mt-1 w-40 rounded-md border border-slate-300 px-3 py-1.5 text-slate-800 focus:border-indigo-500 focus:outline-none"
          />
          <span className="mt-1 block max-w-md text-xs text-slate-500">
            Used for placement bids and search terms. A higher target makes the optimization more
            cautious. From the Daily Optimization page you can rerun a single day with a different
            value without changing this one.
          </span>
        </label>

        <div className="mt-6 flex items-center gap-3">
          <button
            onClick={save}
            disabled={!valid || saving}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            Save
          </button>
          {saved && (
            <span className="inline-flex items-center gap-1 text-sm text-emerald-700">
              <Check className="h-4 w-4" aria-hidden /> Saved. Applies from the next daily run.
            </span>
          )}
          {!valid && <span className="text-sm text-red-600">Enter a number above 0.</span>}
        </div>
      </div>
    </div>
  );
}