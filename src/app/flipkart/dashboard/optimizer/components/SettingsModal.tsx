"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import TargetRoasControl from "./TargetRoasControl";
import CampaignOverrides from "./CampaignOverrides";

/**
 * Optimization settings dialog, opened from the "Settings" button in the page header bar.
 *
 * Holds the two account-level settings that used to sit inline on the page:
 *   - `TargetRoasControl`: the account target ROAS used by the daily run.
 *   - `CampaignOverrides`: per-campaign exclusions / custom target ROAS.
 *
 * Both children save themselves (their own Save buttons and API calls); this component is only
 * the shell. The parent renders it conditionally (`{settingsOpen && <SettingsModal … />}`), so
 * every open remounts the children: TargetRoasControl re-seeds from `savedRoas` and
 * CampaignOverrides refetches from the API. Unsaved edits are discarded on close.
 *
 * Closes on Esc, on a click on the backdrop, or via the X button. Locks body scroll while open.
 */
interface Props {
  /** Account target ROAS as last saved on the server; null if the config did not load. */
  savedRoas: number | null;
  /** Persists a new account target ROAS. Throw to show the error inside TargetRoasControl. */
  onSaveRoas: (value: number) => Promise<void>;
  onClose: () => void;
}

export default function SettingsModal({ savedRoas, onSaveRoas, onClose }: Props) {
  const closeButton = useRef<HTMLButtonElement>(null);

  // Focus the close button so keyboard users land inside the dialog.
  useEffect(() => {
    closeButton.current?.focus();
  }, []);

  // Esc closes the dialog.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Prevent the page behind from scrolling while the dialog is open.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4"
      onMouseDown={(e) => {
        // Only a click that starts on the backdrop itself closes; drags out of inputs do not.
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        className="flex max-h-[calc(100vh-2rem)] w-full max-w-3xl flex-col rounded-2xl bg-gray-50 shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-gray-200 bg-white px-6 py-5 rounded-t-2xl">
          <div>
            <h3 id="settings-title" className="font-bold text-lg">
              Optimization settings
            </h3>
            <p className="text-sm text-gray-500">Changes apply from the next daily run and to reruns.</p>
          </div>
          <button
            ref={closeButton}
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrolls on its own so the header stays visible with a long exceptions list. */}
        <div className="space-y-4 overflow-y-auto p-4 sm:p-6">
          {savedRoas !== null ? (
            <TargetRoasControl saved={savedRoas} onSave={onSaveRoas} />
          ) : (
            <p className="text-sm text-red-600">Could not load the account target ROAS.</p>
          )}
          <CampaignOverrides defaultOpen />
        </div>
      </div>
    </div>,
    document.body,
  );
}