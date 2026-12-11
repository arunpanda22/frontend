"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Loader2, X } from "lucide-react";
import type { RerunValues } from "../utils/types";

// Keep in sync with MAX_LOOKBACK_DAYS in the backend serializer.
const MAX_LOOKBACK_DAYS = 90;

interface Props {
  dateLabel: string;
  initialTargetRoas: number;
  initialLookbackDays: number;
  running: boolean;
  /** Error from the last attempt, shown inside the dialog. */
  error?: string | null;
  onSubmit: (values: RerunValues) => void;
  onCancel: () => void;
}

function Field({
  label,
  value,
  onChange,
  onEnter,
  step = "any",
  inputRef,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onEnter: () => void;
  step?: string;
  inputRef?: React.Ref<HTMLInputElement>;
}) {
  return (
    <label className="block">
      <span className="text-xs font-semibold uppercase text-gray-500">{label}</span>
      <input
        ref={inputRef}
        type="number"
        inputMode="decimal"
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && onEnter()}
        className="mt-1 h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 focus:border-gold-400 focus:outline-none"
      />
    </label>
  );
}

/** Rerun dialog: target ROAS and lookback days. Closes on Esc or a click outside (not while running). */
export default function RerunPanel({
  dateLabel,
  initialTargetRoas,
  initialLookbackDays,
  running,
  error,
  onSubmit,
  onCancel,
}: Props) {
  const [roas, setRoas] = useState(String(initialTargetRoas));
  const [lookback, setLookback] = useState(String(initialLookbackDays));
  const firstField = useRef<HTMLInputElement>(null);

  const lookbackNum = Number(lookback);
  const valid =
    Number(roas) > 0 && Number.isInteger(lookbackNum) && lookbackNum >= 1 && lookbackNum <= MAX_LOOKBACK_DAYS;

  const submit = () => {
    if (!valid || running) return;
    onSubmit({ targetRoas: Number(roas), lookbackDays: lookbackNum });
  };

  useEffect(() => {
    firstField.current?.focus();
    firstField.current?.select();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !running) onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [running, onCancel]);

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !running) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="rerun-title"
        className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id="rerun-title" className="font-bold text-lg">
              Rerun optimization
            </h3>
            <p className="text-sm text-gray-500">{dateLabel}</p>
          </div>
          <button
            onClick={onCancel}
            disabled={running}
            aria-label="Close"
            className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <Field label="Target ROAS" value={roas} onChange={setRoas} onEnter={submit} inputRef={firstField} />
          <Field label="Lookback days" value={lookback} onChange={setLookback} onEnter={submit} step="1" />
        </div>

        {!valid && (
          <p className="mt-3 text-sm text-red-600">
            Enter a target ROAS above 0 and whole days from 1 to {MAX_LOOKBACK_DAYS}.
          </p>
        )}
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

        <div className="mt-6 flex items-center justify-end gap-3">
          {running && <span className="mr-auto text-sm text-gray-500">Running… keep this page open.</span>}
          <button
            onClick={onCancel}
            disabled={running}
            className="inline-flex h-10 items-center justify-center rounded-lg border border-gray-300 bg-white px-4 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={submit}
            disabled={!valid || running}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-gold-400 px-4 text-sm font-semibold text-gray-900 transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {running && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {running ? "Running…" : "Start rerun"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}