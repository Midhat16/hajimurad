"use client";

import React, { useState } from "react";
import {
  sourceHash,
  urduStatus,
  shouldConfirmOverwrite,
} from "@/lib/translateDraft.mjs";
import { fetchUrduDraft } from "@/lib/translateDraftClient";

// Urdu counterpart input for an English admin field. Admin UI stays
// English; only the input itself is RTL Urdu.
//
// Phase 6: "Auto-draft Urdu" button (shown when the English field has
// content) asks the hosting PHP endpoint for a Gemini draft and fills
// this field as a DRAFT only — nothing is saved until the admin reviews
// and presses the form's normal Save button. Existing Urdu is never
// overwritten without confirmation.
//
// Badges: "Urdu missing" when English exists but Urdu is empty;
// "Urdu outdated" when the English changed after the Urdu was drafted
// in this session, or when a savedSourceHash prop is provided and no
// longer matches the English text.
export default function UrduField({
  label,
  name,
  value,
  onChange,
  englishValue,
  rows,
  placeholder = "اردو ترجمہ یہاں لکھیں (اختیاری)",
  className = "",
  savedSourceHash,
  hideAutoDraft = false,
}) {
  const [drafting, setDrafting] = useState(false);
  const [draftNote, setDraftNote] = useState("");
  const [draftError, setDraftError] = useState("");
  const [draftedHash, setDraftedHash] = useState(null);

  const status = urduStatus(
    englishValue,
    value,
    savedSourceHash || draftedHash || undefined
  );
  const canDraft =
    !hideAutoDraft &&
    typeof englishValue === "string" &&
    englishValue.trim() !== "";

  const inputClass =
    "w-full bg-white border border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20 rounded-xl px-4 py-3 text-sm text-[#2B1F1A] font-semibold focus:outline-none focus:ring-4 transition-all";

  async function handleAutoDraft() {
    if (drafting || !canDraft) return;
    if (
      shouldConfirmOverwrite(value) &&
      typeof window !== "undefined" &&
      !window.confirm(
        "Urdu field already has text. Replace it with a new auto-draft? Your current Urdu will be lost unless you copy it first."
      )
    ) {
      return;
    }
    setDrafting(true);
    setDraftError("");
    setDraftNote("");
    try {
      const result = await fetchUrduDraft(englishValue);
      if (!result.ok) {
        setDraftError(result.message);
        return;
      }
      // Fill as draft only — the form's Save button persists it.
      onChange({ target: { name, value: result.translation } });
      setDraftedHash(sourceHash(englishValue));
      setDraftNote("Draft filled — please review/edit, then Save.");
    } catch {
      setDraftError(
        "Auto-draft failed. Manual Urdu typing still works."
      );
    } finally {
      setDrafting(false);
    }
  }

  return (
    <div className={`space-y-1.5 ${className}`}>
      <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider flex items-center gap-2 flex-wrap">
        <span>{label}</span>
        <span className="text-[9px] font-black bg-[var(--fog)] border border-[var(--line)] text-[var(--iris)] px-1.5 py-0.5 rounded-md">
          UR
        </span>
        {status === "missing" && (
          <span className="text-[9px] font-black bg-amber-50 border border-amber-200 text-amber-700 px-1.5 py-0.5 rounded-md normal-case tracking-normal">
            Urdu missing — English will show
          </span>
        )}
        {status === "outdated" && (
          <span className="text-[9px] font-black bg-orange-50 border border-orange-200 text-orange-700 px-1.5 py-0.5 rounded-md normal-case tracking-normal">
            Urdu outdated — English changed, please review
          </span>
        )}
        {canDraft && (
          <button
            type="button"
            onClick={handleAutoDraft}
            disabled={drafting}
            className="ml-auto text-[10px] font-black normal-case tracking-normal bg-[var(--iris)] text-white px-2.5 py-1 rounded-md hover:opacity-90 disabled:opacity-50 disabled:cursor-wait transition-opacity"
          >
            {drafting ? "Drafting…" : "Auto-draft Urdu"}
          </button>
        )}
      </label>
      {rows ? (
        <textarea
          name={name}
          value={value || ""}
          onChange={onChange}
          rows={rows}
          dir="rtl"
          lang="ur"
          placeholder={placeholder}
          className={`${inputClass} resize-none`}
        />
      ) : (
        <input
          type="text"
          name={name}
          value={value || ""}
          onChange={onChange}
          dir="rtl"
          lang="ur"
          placeholder={placeholder}
          className={inputClass}
        />
      )}
      {draftNote && (
        <p className="text-[11px] font-semibold text-emerald-700">{draftNote}</p>
      )}
      {draftError && (
        <p className="text-[11px] font-semibold text-red-600">{draftError}</p>
      )}
    </div>
  );
}
