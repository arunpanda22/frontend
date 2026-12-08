"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Download, Loader2, RotateCw } from "lucide-react";
import { DEFAULT_PARAMS } from "./utils/constants";
import type { Card, RerunValues, Run, TabKey } from "./utils/types";
import { buildCards, totalsOf } from "./lib/derive";
import { flipkartOptimizerService as api, getErrorMessage } from "@/lib/api/services/flipkart-optimizer.service";
import RunSummary from "./components/RunSummary";
import RunPicker, { formatDate } from "./components/RunPicker";
import OptimizationCard from "./components/OptimizationCard";
import RerunPanel from "./components/RerunPanel";
import TargetRoasControl from "./components/TargetRoasControl";
import CampaignOverrides from "./components/CampaignOverrides";

const TABS: { key: TabKey; label: string }[] = [
  { key: "all", label: "All changes" },
  { key: "placement", label: "Placement" },
  { key: "st_negation", label: "ST Negation" },
  { key: "st_harvest", label: "ST Harvest" },
];

const PUSH_LABELS: Record<string, string> = { placement: "Placement", search_terms: "Search terms" };

/** Today and the 6 days before it, newest first, as YYYY-MM-DD in local time. */
function lastSevenDates(): string[] {
  const out: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    out.push(`${d.getFullYear()}-${mm}-${dd}`);
  }
  return out;
}

function Column({
  title,
  subtitle,
  dot,
  cards,
  runId,
}: {
  title: string;
  subtitle: string;
  dot: string;
  cards: Card[];
  runId: string;
}) {
  return (
    <section aria-label={title} className="min-w-0 space-y-4">
      <div className="px-1">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
          <span className={`h-2.5 w-2.5 rounded-full ${dot}`} aria-hidden />
          {title}
          <span className="text-sm font-normal text-slate-500">({cards.length})</span>
        </h2>
        <p className="text-sm text-slate-500">{subtitle}</p>
      </div>
      {cards.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
          Nothing in this category for this run.
        </div>
      ) : (
        cards.map((c) => <OptimizationCard key={`${runId}-${c.key}`} card={c} runId={runId} />)
      )}
    </section>
  );
}

export default function FlipkartOptimizationsPage() {
  const dates = useMemo(lastSevenDates, []);
  const [runs, setRuns] = useState<Run[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [date, setDate] = useState(dates[0]);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [tab, setTab] = useState<TabKey>("all");
  const [panelOpen, setPanelOpen] = useState(false);
  const [rerunning, setRerunning] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; warn: boolean } | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [savedRoas, setSavedRoas] = useState<number | null>(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    (async () => {
      try {
        const [config, list] = await Promise.all([api.getConfig(), api.listRuns(7)]);
        if (!alive.current) return;
        setSavedRoas(Number(config.target_roas));
        setRuns(list);
      } catch (e) {
        if (alive.current) setLoadError(getErrorMessage(e));
      } finally {
        if (alive.current) setLoading(false);
      }
    })();
    return () => {
      alive.current = false;
    };
  }, []);

  // Runs of the selected day, oldest first (the API already orders them).
  const runsForDate = useMemo(() => runs.filter((r) => r.date === date), [runs, date]);
  const currentRun = runsForDate.find((r) => r.isCurrent);
  const run: Run | undefined =
    runsForDate.find((r) => r.id === selectedRunId) ??
    currentRun ??
    runsForDate[runsForDate.length - 1];

  const { cards, unchanged } = useMemo(
    () => (run ? buildCards(run.summary, run.params) : { cards: [] as Card[], unchanged: 0 }),
    [run]
  );
  const totals = useMemo(() => totalsOf(cards), [cards]);
  const visible = tab === "all" ? cards : cards.filter((c) => c.group === tab);
  const increasing = visible.filter((c) => c.side === "increase");
  const decreasing = visible.filter((c) => c.side === "decrease");
  const countFor = (key: TabKey) =>
    key === "all" ? cards.length : cards.filter((c) => c.group === key).length;

  const changeDate = (d: string) => {
    setDate(d);
    setSelectedRunId(null);
    setPanelOpen(false);
    setActionError(null);
  };

  const handleSaveRoas = useCallback(async (value: number) => {
    const config = await api.saveConfig(value);
    setSavedRoas(Number(config.target_roas));
  }, []);

  // The request stays open until both generator Lambdas have finished, so a success banner is
  // only shown when both really succeeded. The generators only write files; a separate push
  // applies them, so the new run still appears in the log a few minutes later.
  const handleRerun = useCallback(async (values: RerunValues) => {
    setRerunning(true);
    setActionError(null);
    setNotice(null);
    try {
      const res = await api.startRerun(values);
      if (!alive.current) return;
      const label = (t: string) => PUSH_LABELS[t] ?? t;
      const failed = Object.entries(res.failed).map(([t, reason]) => `${label(t)} (${reason})`);
      const pending = res.pending.map(label);

      if (failed.length === 0 && pending.length === 0) {
        setNotice({
          warn: false,
          text: `Rerun completed with target ROAS ${values.targetRoas} and ${values.lookbackDays} lookback days. The new optimizations are applied automatically and will show in this log in a few minutes.`,
        });
      } else {
        const parts: string[] = [];
        if (res.succeeded.length > 0) parts.push(`${res.succeeded.map(label).join(" and ")} completed.`);
        if (failed.length > 0) parts.push(`Failed: ${failed.join("; ")}.`);
        if (pending.length > 0) {
          parts.push(`${pending.join(" and ")} is still running. Check the log again in a few minutes.`);
        }
        setNotice({ warn: true, text: parts.join(" ") });
      }
      setPanelOpen(false);
    } catch (e) {
      if (alive.current) setActionError(getErrorMessage(e));
    } finally {
      if (alive.current) setRerunning(false);
    }
  }, []);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    setActionError(null);
    try {
      const list = await api.listRuns(7);
      if (!alive.current) return;
      setRuns(list);
      setSelectedRunId(null);
    } catch (e) {
      if (alive.current) setActionError(getErrorMessage(e));
    } finally {
      if (alive.current) setRefreshing(false);
    }
  }, []);

  const handleDownload = async () => {
    if (!run || downloading) return;
    setDownloading(true);
    setActionError(null);
    try {
      await api.downloadRun(run.id);
    } catch (e) {
      setActionError(getErrorMessage(e));
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 p-6 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading optimizations…
      </div>
    );
  }
  if (loadError) {
    return (
      <div className="p-6">
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          Could not load the optimizer: {loadError}
        </div>
      </div>
    );
  }

  // Reruns always run for today (the Lambdas take no date), so the button is only live on today.
  const isToday = date === dates[0];
  const panelTargetRoas = run?.params.targetRoas ?? savedRoas ?? DEFAULT_PARAMS.targetRoas;
  const panelLookbackDays = run?.params.lookbackDays ?? DEFAULT_PARAMS.lookbackDays;

  return (
    <div className="w-full space-y-6 p-6">
      {/* Header: title + run picker + rerun */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-6 py-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Daily Optimization</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {run
              ? `Runs automatically every day. This run used target ROAS ${run.params.targetRoas.toFixed(2)}${run.trigger === "rerun" ? " (rerun)" : ""}.`
              : "Runs automatically every day."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <RunPicker
            dates={dates}
            date={date}
            onDateChange={changeDate}
            runs={runsForDate}
            selectedRunId={run?.id ?? ""}
            onSelectRun={setSelectedRunId}
          />
          {run?.hasFile && (
            <button
              onClick={handleDownload}
              disabled={downloading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:border-slate-400 disabled:opacity-50"
            >
              {downloading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <Download className="h-4 w-4" aria-hidden />
              )}
              Excel
            </button>
          )}
          <button
            onClick={() => setPanelOpen((o) => !o)}
            aria-expanded={panelOpen}
            disabled={!isToday}
            title={isToday ? undefined : "Reruns always run for today. Switch to today to start one."}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RotateCw className="h-4 w-4" aria-hidden /> Rerun this day
          </button>
        </div>
      </div>

      {/* Account-level target ROAS */}
      {savedRoas !== null && (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-4">
          <TargetRoasControl saved={savedRoas} onSave={handleSaveRoas} />
        </div>
      )}

      {/* Per-campaign exclusion / custom ROAS */}
      <CampaignOverrides />

      {panelOpen && (
        <RerunPanel
          key={run?.id ?? date}
          dateLabel={formatDate(date)}
          initialTargetRoas={panelTargetRoas}
          initialLookbackDays={panelLookbackDays}
          savedTargetRoas={savedRoas ?? DEFAULT_PARAMS.targetRoas}
          running={rerunning}
          onSubmit={handleRerun}
          onCancel={() => setPanelOpen(false)}
        />
      )}

      {actionError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {actionError}
        </div>
      )}

      {notice && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-sm ${
            notice.warn
              ? "border-amber-200 bg-amber-50 text-amber-900"
              : "border-emerald-200 bg-emerald-50 text-emerald-900"
          }`}
        >
          <span>{notice.text}</span>
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 font-medium underline hover:no-underline disabled:opacity-50"
          >
            {refreshing && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
            Check for new results
          </button>
        </div>
      )}

      {run && !run.isCurrent && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
          <span>
            {run.status === "failed"
              ? "This run failed."
              : "You are viewing an earlier run. It was replaced by a later run for this day."}
          </span>
          {currentRun && (
            <button
              onClick={() => setSelectedRunId(currentRun.id)}
              className="font-medium text-amber-900 underline hover:no-underline"
            >
              View current run
            </button>
          )}
        </div>
      )}
      {run?.status === "failed" && run.errorMessage && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {run.errorMessage}
        </div>
      )}
      {run?.status === "partial" && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
          Some changes in this run could not be applied. Failed items are marked on their cards.
        </div>
      )}
      {run?.status === "running" && (
        <div className="rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm text-indigo-900">
          This run is still in progress. Reload the page in a minute to see its results.
        </div>
      )}

      {!run ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No optimization ran on {formatDate(date, true)}.
          {isToday && <> You can start one with &ldquo;Rerun this day&rdquo;.</>}
        </div>
      ) : (
        <>
          {/* Summary */}
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <RunSummary
              actions={totals.actions}
              byGroup={totals.byGroup}
              unchanged={unchanged}
              earnings={totals.earnings}
              savings={totals.savings}
            />
          </div>

          {/* Filter tabs */}
          <div role="tablist" aria-label="Changes by type" className="flex flex-wrap gap-2">
            {TABS.map((t) => {
              const active = tab === t.key;
              return (
                <button
                  key={t.key}
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(t.key)}
                  className={`rounded-lg border px-4 py-1.5 text-sm transition-colors ${
                    active
                      ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                      : "border-slate-300 bg-white text-slate-700 hover:border-slate-400"
                  }`}
                >
                  {t.label}{" "}
                  <span className={active ? "text-indigo-700" : "text-violet-600"}>({countFor(t.key)})</span>
                </button>
              );
            })}
          </div>

          {/* Two columns: increasing on the left, decreasing on the right */}
          <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
            <Column
              title="Increased"
              subtitle="Bids raised and keywords added to get more reach and sales"
              dot="bg-emerald-500"
              cards={increasing}
              runId={run.id}
            />
            <Column
              title="Decreased"
              subtitle="Bids lowered and search terms negated to cut wasted spend"
              dot="bg-red-500"
              cards={decreasing}
              runId={run.id}
            />
          </div>
        </>
      )}
    </div>
  );
}