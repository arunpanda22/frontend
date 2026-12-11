"use client";

import { Fragment, useState, type ReactNode } from "react";
import { Info } from "lucide-react";
import type { ActionRow, DetailVariant } from "../utils/types";
import { bid, inr } from "../lib/derive";

const PAGE = 10;

const roasOf = (r: ActionRow) => (r.cost > 0 ? (r.revenue / r.cost).toFixed(2) : "—");

function headers(variant: DetailVariant): { label: string; right?: boolean }[] {
  if (variant === "placement")
    return [
      { label: "Campaign / Ad group" },
      { label: "Placement" },
      { label: "Spend / day", right: true },
      { label: "Units / day", right: true },
      { label: "ROAS", right: true },
      { label: "Bid change", right: true },
    ];
  if (variant === "negate")
    return [
      { label: "Campaign / Ad group" },
      { label: "Search term" },
      { label: "Clicks / day", right: true },
      { label: "Spend / day", right: true },
      { label: "Units / day", right: true },
    ];
  return [
    { label: "Campaign / Ad group" },
    { label: "Search term" },
    { label: "Clicks / day", right: true },
    { label: "Units / day", right: true },
    { label: "ROAS", right: true },
    { label: "Exact bid", right: true },
  ];
}

const entity = (r: ActionRow): ReactNode => (
  <div className="leading-tight">
    {r.campaignName && <div className="text-xs font-medium text-gray-800">{r.campaignName}</div>}
    <div className="font-mono text-xs text-gray-700">{r.campaignId}</div>
    <div className="font-mono text-xs text-gray-400">{r.adGroupId}</div>
  </div>
);

function cells(variant: DetailVariant, r: ActionRow): ReactNode[] {
  if (variant === "placement") {
    const mult =
      r.newMultiplier != null && r.oldMultiplier != null
        ? ` (${r.oldMultiplier.toFixed(2)}× → ${r.newMultiplier.toFixed(2)}×)`
        : "";
    return [
      entity(r),
      r.placementType.replace(" Listings Page", ""),
      inr(r.cost),
      r.units,
      roasOf(r),
      `${bid(r.oldValue)} → ${bid(r.newValue)}${mult}`,
    ];
  }
  if (variant === "negate")
    return [entity(r), r.searchTerm, r.clicks, inr(r.cost), r.units];
  return [entity(r), r.searchTerm, r.clicks, r.units, roasOf(r), bid(r.newValue)];
}

export default function CardDetails({ rows, variant }: { rows: ActionRow[]; variant: DetailVariant }) {
  const [showAll, setShowAll] = useState(false);
  const [whyOpen, setWhyOpen] = useState<number | null>(null);
  const heads = headers(variant);
  const visible = showAll ? rows : rows.slice(0, PAGE);

  return (
    <div className="mt-4 overflow-x-auto rounded-lg border border-gray-200">
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500">
            {heads.map((h) => (
              <th key={h.label} className={`whitespace-nowrap px-3 py-2.5 font-semibold ${h.right ? "text-right" : "text-left"}`}>
                {h.label}
              </th>
            ))}
            <th className="w-8" />
          </tr>
        </thead>
        <tbody>
          {visible.map((row, i) => (
            <Fragment key={i}>
              <tr className="border-b border-gray-100 last:border-0 hover:bg-gray-50/70">
                {cells(variant, row).map((c, j) => (
                  <td
                    key={j}
                    className={`px-3 py-2 text-gray-700 ${heads[j].right ? "whitespace-nowrap text-right tabular-nums" : ""}`}
                  >
                    {c}
                  </td>
                ))}
                <td className="px-2">
                  {row.debug && (
                    <button
                      onClick={() => setWhyOpen(whyOpen === i ? null : i)}
                      className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                      aria-label="Show how this change was calculated"
                      aria-expanded={whyOpen === i}
                    >
                      <Info className="h-4 w-4" />
                    </button>
                  )}
                </td>
              </tr>
              {whyOpen === i && (
                <tr className="border-b border-gray-100 bg-gray-50">
                  <td colSpan={heads.length + 1} className="px-3 py-2 font-mono text-xs text-gray-600">
                    {row.debug.split(" | ").map((step, k) => (
                      <div key={k}>{step}</div>
                    ))}
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
      {rows.length > PAGE && (
        <button
          onClick={() => setShowAll((s) => !s)}
          className="w-full border-t border-gray-200 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          {showAll ? "Show fewer" : `Show all ${rows.length}`}
        </button>
      )}
    </div>
  );
}