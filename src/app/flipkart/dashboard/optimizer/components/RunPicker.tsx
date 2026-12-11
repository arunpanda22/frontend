"use client";

import { ChevronDown } from "lucide-react";
import type { Run } from "../utils/types";

/**
 * Run picker pieces for the Daily Optimization header.
 *
 * The picker is split in two so the page can place them separately:
 *   - `RunDateSelect` sits in the action bar (right side of the header).
 *   - `RunChips` sits under the page heading and replaces the old
 *     "Runs automatically every day. This run used target ROAS …" subtitle, since each chip
 *     already carries the trigger (daily run / rerun), start time, target ROAS and "current".
 *
 * The default export still renders both side by side for any other caller.
 */

/** Formats a YYYY-MM-DD date in local time, e.g. "Fri, 11 Dec" (or "Fri, 11 Dec 2026" when long). */
export const formatDate = (iso: string, long = false) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(long ? { year: "numeric" } : {}),
  });

interface DateSelectProps {
  /** Selectable dates, newest first, as YYYY-MM-DD. */
  dates: string[];
  date: string;
  onDateChange: (d: string) => void;
}

/** Native <select> of the last few days. Lives in the header action bar. */
export function RunDateSelect({ dates, date, onDateChange }: DateSelectProps) {
  return (
    <div className="flex items-center gap-2">
      <label className="text-sm text-gray-600" htmlFor="run-date">
        Date:
      </label>
      <div className="relative">
        <select
          id="run-date"
          value={date}
          onChange={(e) => onDateChange(e.target.value)}
          className="h-10 appearance-none rounded-lg border border-gray-300 bg-white pl-3 pr-9 text-sm font-medium text-gray-900 focus:border-gold-400 focus:outline-none"
        >
          {dates.map((d) => (
            <option key={d} value={d}>
              {formatDate(d, true)}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-gray-400" aria-hidden />
      </div>
    </div>
  );
}

interface RunChipsProps {
  /** Runs of the selected date, oldest first (API order). */
  runs: Run[];
  selectedRunId: string;
  onSelectRun: (id: string) => void;
  /** Shown instead of the chips when the selected date has no runs. */
  emptyLabel?: string;
}

/**
 * One pill per run of the selected day: "Daily run · 06:00 · ROAS 5.50 · current".
 * The active pill is gold; clicking another pill switches the report to that run.
 */
export function RunChips({
  runs,
  selectedRunId,
  onSelectRun,
  emptyLabel = "Runs automatically every day.",
}: RunChipsProps) {
  if (runs.length === 0) return <p className="text-sm text-gray-500">{emptyLabel}</p>;

  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Runs for this day">
      {runs.map((r) => {
        const active = r.id === selectedRunId;
        return (
          <button
            key={r.id}
            onClick={() => onSelectRun(r.id)}
            aria-pressed={active}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
              active
                ? "border-gold-400 bg-yellow-100 text-yellow-700"
                : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
            }`}
          >
            {r.trigger === "scheduled" ? "Daily run" : "Rerun"} · {r.startedAt} · ROAS{" "}
            {r.params.targetRoas.toFixed(2)}
            {r.isCurrent ? " · current" : ""}
          </button>
        );
      })}
    </div>
  );
}

type Props = DateSelectProps & Omit<RunChipsProps, "emptyLabel">;

/** Backwards-compatible combined picker (date select + run chips in one row). */
export default function RunPicker({ dates, date, onDateChange, runs, selectedRunId, onSelectRun }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <RunDateSelect dates={dates} date={date} onDateChange={onDateChange} />
      <RunChips runs={runs} selectedRunId={selectedRunId} onSelectRun={onSelectRun} />
    </div>
  );
}