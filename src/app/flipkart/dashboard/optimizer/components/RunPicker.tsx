"use client";

import { ChevronDown } from "lucide-react";
import type { Run } from "../utils/types";

export const formatDate = (iso: string, long = false) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(long ? { year: "numeric" } : {}),
  });

interface Props {
  dates: string[];
  date: string;
  onDateChange: (d: string) => void;
  runs: Run[]; // runs of the selected date, oldest first
  selectedRunId: string;
  onSelectRun: (id: string) => void;
}

export default function RunPicker({ dates, date, onDateChange, runs, selectedRunId, onSelectRun }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="relative inline-block">
        <label className="sr-only" htmlFor="run-date">
          Optimization date
        </label>
        <select
          id="run-date"
          value={date}
          onChange={(e) => onDateChange(e.target.value)}
          className="appearance-none rounded-lg border border-slate-300 bg-white py-1.5 pl-3 pr-8 text-sm font-medium text-slate-800"
        >
          {dates.map((d) => (
            <option key={d} value={d}>
              {formatDate(d, true)}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-2.5 top-2.5 h-4 w-4 text-slate-400" aria-hidden />
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Runs for this day">
        {runs.map((r) => {
          const active = r.id === selectedRunId;
          return (
            <button
              key={r.id}
              onClick={() => onSelectRun(r.id)}
              aria-pressed={active}
              className={`rounded-full border px-3 py-1 text-xs ${
                active
                  ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                  : "border-slate-300 text-slate-600 hover:border-slate-400"
              }`}
            >
              {r.trigger === "scheduled" ? "Daily run" : "Rerun"} · {r.startedAt} · ROAS{" "}
              {r.params.targetRoas.toFixed(2)}
              {r.isCurrent ? " · current" : ""}
            </button>
          );
        })}
      </div>
    </div>
  );
}