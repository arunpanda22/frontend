"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Download, Inbox, Loader2, RotateCw, Settings } from "lucide-react";
import { DEFAULT_PARAMS } from "./utils/constants";
import type { Card, RerunValues, Run, TabKey } from "./utils/types";
import { buildCards, totalsOf } from "./lib/derive";
import { flipkartOptimizerService as api, getErrorMessage } from "@/lib/api/services/flipkart-optimizer.service";
import Snapshot from "./components/Snapshot";
import Notice from "./components/Notice";
import { RunChips, RunDateSelect, formatDate } from "./components/RunPicker";
import OptimizationCard from "./components/OptimizationCard";
import RerunPanel from "./components/RerunPanel";
import SettingsModal from "./components/SettingsModal";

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
      <div>
        <h3 className="flex items-center gap-2 font-bold text-lg">
          <span className={`h-2.5 w-2.5 rounded-full ${dot}`} aria-hidden />
          {title}
          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-600">
            {cards.length}
          </span>
        </h3>
        <p className="mt-0.5 text-sm text-gray-500">{subtitle}</p>
      </div>
      {cards.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-8 text-center text-sm text-gray-500">
          Nothing in this category for this run.
        </div>
      ) : (
        cards.map((c) => <OptimizationCard key={`${runId}-${c.key}`} card={c} runId={runId} />)
      )}
    </section>
  );
}

function PageSkeleton() {
  const block = "animate-pulse rounded-2xl bg-gray-100";
  return (
    <div className="w-full space-y-6 p-6" aria-busy="true" aria-label="Loading optimizations">
      <div className={`${block} h-[88px]`} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className={`${block} h-[84px]`} />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className={`${block} h-64`} />
        <div className={`${block} h-64`} />
      </div>
    </div>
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
  /** Settings dialog (account target ROAS + campaign exceptions), opened from the header bar. */
  const [settingsOpen, setSettingsOpen] = useState(false);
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

  const closeSettings = useCallback(() => setSettingsOpen(false), []);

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

  if (loading) return <PageSkeleton />;
  if (loadError) {
    return (
      <div className="p-6">
        <Notice tone="error">Could not load the optimizer: {loadError}</Notice>
      </div>
    );
  }

  // Reruns always run for today (the Lambdas take no date), so the button is only live on today.
  const isToday = date === dates[0];
  const panelTargetRoas = run?.params.targetRoas ?? savedRoas ?? DEFAULT_PARAMS.targetRoas;
  const panelLookbackDays = run?.params.lookbackDays ?? DEFAULT_PARAMS.lookbackDays;

  return (
    <div className="w-full space-y-6 p-6">
      {/*
        Header.
        Left: title + one chip per run of the selected day (trigger, time, target ROAS, current).
              The chips replace the old "Runs automatically every day…" subtitle.
        Right (action bar): date select, Excel export, Rerun, Settings.
      */}
      <header className="bg-white border border-gray-200 rounded-2xl p-4 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-xl font-bold">Daily Optimization</h1>
          <div className="mt-1.5">
            <RunChips
              runs={runsForDate}
              selectedRunId={run?.id ?? ""}
              onSelectRun={setSelectedRunId}
              emptyLabel="Runs automatically every day. No run for this date yet."
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <RunDateSelect dates={dates} date={date} onDateChange={changeDate} />
          {run?.hasFile && (
            <button onClick={handleDownload} disabled={downloading} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50">
              {downloading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <Download className="h-4 w-4" aria-hidden />
              )}
              Excel
            </button>
          )}
          <button
            onClick={() => {
              setActionError(null);
              setPanelOpen(true);
            }}
            aria-haspopup="dialog"
            disabled={!isToday}
            title={isToday ? undefined : "Reruns always run for today. Switch to today to start one."}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-gold-400 px-4 text-sm font-semibold text-gray-900 transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RotateCw className="h-4 w-4" aria-hidden /> Rerun this day
          </button>
          <button
            onClick={() => setSettingsOpen(true)}
            aria-haspopup="dialog"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
          >
            <Settings className="h-4 w-4" aria-hidden /> Settings
          </button>
        </div>
      </header>

      {panelOpen && (
        <RerunPanel
          key={run?.id ?? date}
          dateLabel={formatDate(date)}
          initialTargetRoas={panelTargetRoas}
          initialLookbackDays={panelLookbackDays}
          running={rerunning}
          error={actionError}
          onSubmit={handleRerun}
          onCancel={() => {
            setPanelOpen(false);
            setActionError(null);
          }}
        />
      )}

      {settingsOpen && (
        <SettingsModal savedRoas={savedRoas} onSaveRoas={handleSaveRoas} onClose={closeSettings} />
      )}

      {/* Messages */}
      {actionError && !panelOpen && <Notice tone="error">{actionError}</Notice>}
      {notice && (
        <Notice
          tone={notice.warn ? "warning" : "success"}
          action={
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 text-sm font-semibold underline underline-offset-2 hover:no-underline disabled:opacity-50"
            >
              {refreshing && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
              Check for new results
            </button>
          }
        >
          {notice.text}
        </Notice>
      )}
      {run && !run.isCurrent && (
        <Notice
          tone="warning"
          action={
            currentRun && (
              <button
                onClick={() => setSelectedRunId(currentRun.id)}
                className="text-sm font-semibold underline underline-offset-2 hover:no-underline"
              >
                View current run
              </button>
            )
          }
        >
          {run.status === "failed"
            ? "This run failed."
            : "You are viewing an earlier run. It was replaced by a later run for this day."}
        </Notice>
      )}
      {run?.status === "failed" && run.errorMessage && <Notice tone="error">{run.errorMessage}</Notice>}
      {run?.status === "partial" && (
        <Notice tone="warning">
          Some changes in this run could not be applied. Failed items are marked on their cards.
        </Notice>
      )}
      {run?.status === "running" && (
        <Notice tone="info">This run is still in progress. Reload the page in a minute to see its results.</Notice>
      )}

      {/* Snapshot */}
      {run ? (
        <section className="space-y-4">
          <h2 className="text-xl font-bold">Optimization Snapshot</h2>
          <Snapshot
            actions={totals.actions}
            byGroup={totals.byGroup}
            unchanged={unchanged}
            earnings={totals.earnings}
            savings={totals.savings}
            params={run.params}
            startedAt={run.startedAt}
          />
        </section>
      ) : (
        <div className="bg-white border border-gray-200 rounded-2xl p-4 sm:p-6 flex flex-col items-center gap-3 py-12 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-ocean-300 text-white">
            <Inbox className="h-6 w-6" aria-hidden />
          </span>
          <p className="text-sm text-gray-500">
            No optimization ran on {formatDate(date, true)}.
            {isToday && <> You can start one with &ldquo;Rerun this day&rdquo;.</>}
          </p>
        </div>
      )}

      {/* Changes */}
      {run && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold">Changes Made</h2>
            <div
              role="tablist"
              aria-label="Changes by type"
              className="inline-flex flex-wrap gap-1 rounded-lg border border-gray-200 bg-white p-1"
            >
              {TABS.map((t) => {
                const active = tab === t.key;
                return (
                  <button
                    key={t.key}
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(t.key)}
                    className={`rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors ${
                      active ? "bg-gray-900 text-white" : "text-gray-600 hover:bg-gray-100"
                    }`}
                  >
                    {t.label}{" "}
                    <span className={active ? "text-gold-400" : "text-gray-400"}>{countFor(t.key)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Two columns: increasing on the left, decreasing on the right */}
          <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
            <Column
              title="Increased"
              subtitle="Bids raised and keywords added to get more reach and sales"
              dot="bg-green-500"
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
        </section>
      )}
    </div>
  );
}