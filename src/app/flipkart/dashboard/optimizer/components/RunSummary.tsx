"use client";

import { inr } from "../lib/derive";

interface Props {
  actions: number;
  byGroup: { placement: number; st_negation: number; st_harvest: number };
  unchanged: number;
  earnings: number;
  savings: number;
}

export default function RunSummary({ actions, byGroup, unchanged, earnings, savings }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-x-10 gap-y-5">
      <div className="flex h-32 w-32 shrink-0 flex-col items-center justify-center rounded-full border-[10px] border-amber-400/80 bg-white">
        <div className="text-3xl font-bold text-slate-800">{actions}</div>
        <div className="text-xs text-slate-500">actions taken</div>
      </div>

      <div className="min-w-[260px] flex-1">
        <h2 className="text-lg font-semibold text-slate-800">What we optimized</h2>
        <p className="mt-1 max-w-sm text-sm text-slate-500">
          Changes the daily optimization made to your Flipkart campaigns for this day, grouped by
          what they did.
        </p>
        <dl className="mt-4 space-y-1.5 text-sm text-slate-700">
          <div className="flex gap-2">
            <dt>Placement bid changes :</dt>
            <dd className="font-medium">{byGroup.placement}</dd>
          </div>
          <div className="flex gap-2">
            <dt>Search terms negated :</dt>
            <dd className="font-medium">{byGroup.st_negation}</dd>
          </div>
          <div className="flex gap-2">
            <dt>Exact keywords added :</dt>
            <dd className="font-medium">{byGroup.st_harvest}</dd>
          </div>
          <div className="flex gap-2 text-slate-500">
            <dt>Reviewed, no change needed :</dt>
            <dd>{unchanged}</dd>
          </div>
        </dl>
      </div>

      <div className="flex gap-10 text-center lg:ml-auto">
        <div>
          <div className="text-xs font-medium text-emerald-600">Estimated Earnings</div>
          <div className="text-2xl font-bold text-emerald-600">{inr(earnings)}</div>
        </div>
        <div>
          <div className="text-xs font-medium text-blue-600">Estimated Savings</div>
          <div className="text-2xl font-bold text-blue-600">{inr(savings)}</div>
        </div>
      </div>
    </div>
  );
}