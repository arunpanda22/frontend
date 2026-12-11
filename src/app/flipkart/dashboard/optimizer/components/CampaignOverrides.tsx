"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Loader2, Plus, Settings2, Trash2 } from "lucide-react";
import { flipkartOptimizerService as api, getErrorMessage } from "@/lib/api/services/flipkart-optimizer.service";

type Mode = "exclude" | "custom";

interface Row {
  key: number;
  campaignId: string;
  mode: Mode;
  roas: string;
  error?: string;
}

/** What the server holds for one campaign. */
interface Saved {
  mode: Mode;
  roas: number | null;
}

const toSaved = (r: Row): Saved =>
  r.mode === "exclude" ? { mode: "exclude", roas: null } : { mode: "custom", roas: Number(r.roas) };
const same = (a: Saved, b: Saved) => a.mode === b.mode && a.roas === b.roas;

interface Props {
  /**
   * Start expanded. The settings modal passes `true` so the exceptions table is visible
   * straight away; the collapsed header is still clickable to hide it.
   */
  defaultOpen?: boolean;
}

/**
 * Per-campaign exceptions to the account target ROAS: exclude a campaign from the optimizer or
 * give it its own target ROAS. Loads its own data on mount, so it refetches each time the
 * settings modal opens (the modal unmounts it on close; unsaved edits are discarded).
 */
export default function CampaignOverrides({ defaultOpen = false }: Props = {}) {
  const [open, setOpen] = useState(defaultOpen);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<Record<string, Saved>>({});
  const [rows, setRows] = useState<Row[]>([]);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const counter = useRef(0);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { results } = await api.listCampaignOverrides();
        if (!alive) return;
        const nameMap: Record<string, string> = {};
        const savedMap: Record<string, Saved> = {};
        const initial: Row[] = [];
        for (const c of results) {
          if (c.name) nameMap[c.campaign_id] = c.name;
          if (!c.is_excluded && c.custom_target_roas == null) continue;
          const s: Saved = c.is_excluded
            ? { mode: "exclude", roas: null }
            : { mode: "custom", roas: c.custom_target_roas };
          savedMap[c.campaign_id] = s;
          initial.push({
            key: ++counter.current,
            campaignId: c.campaign_id,
            mode: s.mode,
            roas: s.roas == null ? "" : String(s.roas),
          });
        }
        setNames(nameMap);
        setSaved(savedMap);
        setRows(initial);
      } catch (e) {
        if (alive) setLoadError(getErrorMessage(e));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const hasCustom = rows.some((r) => r.mode === "custom");
  const knowsNames = Object.keys(names).length > 0;
  const savedCount = Object.keys(saved).length;

  const dirty = useMemo(() => {
    const active = rows.filter((r) => r.campaignId.trim());
    const ids = new Set(active.map((r) => r.campaignId.trim()));
    if (Object.keys(saved).some((id) => !ids.has(id))) return true;
    return active.some((r) => {
      const s = saved[r.campaignId.trim()];
      return !s || !same(s, toSaved(r));
    });
  }, [rows, saved]);

  const update = (key: number, patch: Partial<Row>) => {
    setNotice(null);
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch, error: undefined } : r)));
  };
  const remove = (key: number) => {
    setNotice(null);
    setRows((prev) => prev.filter((r) => r.key !== key));
  };
  const add = () => {
    setNotice(null);
    setRows((prev) => [...prev, { key: ++counter.current, campaignId: "", mode: "exclude", roas: "" }]);
  };

  const save = async () => {
    if (saving || !dirty) return;
    setNotice(null);
    setProblems([]);

    // Validate first; nothing is sent when anything is wrong.
    const active = rows.filter((r) => r.campaignId.trim());
    const seen = new Set<string>();
    const invalid: Record<number, string> = {};
    for (const r of active) {
      const id = r.campaignId.trim();
      if (seen.has(id)) invalid[r.key] = "This campaign is already in the list.";
      seen.add(id);
      if (r.mode === "custom" && !(Number(r.roas) > 0)) invalid[r.key] = "Enter a custom ROAS above 0.";
    }
    if (Object.keys(invalid).length > 0) {
      setRows((prev) => prev.map((r) => ({ ...r, error: invalid[r.key] })));
      return;
    }

    setSaving(true);
    const next = { ...saved };
    const rowErrors: Record<number, string> = {};
    const general: string[] = [];

    for (const r of active) {
      const id = r.campaignId.trim();
      const want = toSaved(r);
      if (next[id] && same(next[id], want)) continue;
      try {
        await api.saveCampaignOverride(id, want.mode === "exclude", want.roas);
        next[id] = want;
      } catch (e) {
        rowErrors[r.key] = getErrorMessage(e);
      }
    }
    for (const id of Object.keys(saved)) {
      if (seen.has(id)) continue;
      try {
        await api.deleteCampaignOverride(id);
        delete next[id];
      } catch (e) {
        general.push(`Could not remove ${id}: ${getErrorMessage(e)}`);
      }
    }

    setSaved(next);
    setRows((prev) => prev.map((r) => ({ ...r, error: rowErrors[r.key] })));
    setProblems(general);
    if (Object.keys(rowErrors).length === 0 && general.length === 0) {
      setNotice("Saved. Applies from the next daily run and to reruns.");
    }
    setSaving(false);
  };

  return (
    <section className="bg-white border border-gray-200 rounded-2xl min-w-0">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 p-4 sm:p-6 text-left"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gold-400 text-white">
          <Settings2 className="h-5 w-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold text-lg">Campaign exceptions</span>
          <span className="block text-xs text-gray-500">
            {loading
              ? "Loading…"
              : savedCount === 0
                ? "No exceptions. Every campaign uses the account target ROAS."
                : `${savedCount} campaign${savedCount === 1 ? "" : "s"} excluded or on a custom ROAS`}
          </span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-gray-400 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>

      {open && (
        <div className="border-t border-gray-100 px-4 pb-4 pt-4 sm:px-6 sm:pb-6">
          <p className="max-w-2xl text-xs text-gray-500">
            Paste a campaign ID, then either exclude it from the optimization or give it its own target ROAS. A
            custom ROAS wins over the account value, including in reruns.
          </p>

          {loadError && <p className="mt-3 text-sm text-red-600">{loadError}</p>}

          {!loadError && (
            <>
              {rows.length > 0 && (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left">
                        <th className="pb-2 pr-3 text-xs font-semibold uppercase text-gray-500">Campaign ID</th>
                        <th className="pb-2 pr-3 text-xs font-semibold uppercase text-gray-500">Setting</th>
                        {hasCustom && <th className="pb-2 pr-3 text-xs font-semibold uppercase text-gray-500">Custom target ROAS</th>}
                        <th className="w-8" />
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => {
                        const id = r.campaignId.trim();
                        const name = names[id];
                        const unknown = id !== "" && knowsNames && !name;
                        return (
                          <tr key={r.key} className="align-top">
                            <td className="pb-3 pr-3">
                              <input
                                value={r.campaignId}
                                onChange={(e) => update(r.key, { campaignId: e.target.value })}
                                placeholder="Paste campaign ID"
                                spellCheck={false}
                                aria-label="Campaign ID"
                                className="rounded-lg border border-gray-300 bg-white px-3 text-gray-900 placeholder:text-gray-400 focus:border-gold-400 focus:outline-none h-9 w-56 font-mono text-xs"
                              />
                              {name && <div className="mt-1 max-w-[14rem] truncate text-xs text-gray-500">{name}</div>}
                              {unknown && !r.error && (
                                <div className="mt-1 text-xs text-yellow-700">Not found in this ad account</div>
                              )}
                              {r.error && <div className="mt-1 max-w-[14rem] text-xs text-red-600">{r.error}</div>}
                            </td>
                            <td className="pb-3 pr-3">
                              <select
                                value={r.mode}
                                onChange={(e) => update(r.key, { mode: e.target.value as Mode })}
                                aria-label="Setting"
                                className="rounded-lg border border-gray-300 bg-white px-3 text-gray-900 placeholder:text-gray-400 focus:border-gold-400 focus:outline-none h-9 text-sm"
                              >
                                <option value="exclude">Exclude from optimization</option>
                                <option value="custom">Custom target ROAS</option>
                              </select>
                            </td>
                            {hasCustom && (
                              <td className="pb-3 pr-3">
                                {r.mode === "custom" && (
                                  <input
                                    type="number"
                                    inputMode="decimal"
                                    step="any"
                                    value={r.roas}
                                    onChange={(e) => update(r.key, { roas: e.target.value })}
                                    placeholder="e.g. 8"
                                    aria-label="Custom target ROAS"
                                    className="rounded-lg border border-gray-300 bg-white px-3 text-gray-900 placeholder:text-gray-400 focus:border-gold-400 focus:outline-none h-9 w-28 text-sm"
                                  />
                                )}
                              </td>
                            )}
                            <td className="pb-3">
                              <button
                                onClick={() => remove(r.key)}
                                aria-label="Remove row"
                                className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-red-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <div className={`${rows.length > 0 ? "mt-1" : "mt-4"} flex flex-wrap items-center gap-3`}>
                <button
                  onClick={add}
                  className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-3 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
                >
                  <Plus className="h-4 w-4" aria-hidden /> Add campaign
                </button>
                <button
                  onClick={save}
                  disabled={!dirty || saving}
                  className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-gold-400 px-3 text-sm font-semibold text-gray-900 transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                  Save changes
                </button>
                {notice && (
                  <span className="inline-flex items-center gap-1 text-sm text-green-700">
                    <Check className="h-4 w-4" aria-hidden /> {notice}
                  </span>
                )}
              </div>
              {problems.map((p) => (
                <p key={p} className="mt-2 text-sm text-red-600">
                  {p}
                </p>
              ))}
            </>
          )}
        </div>
      )}
    </section>
  );
}