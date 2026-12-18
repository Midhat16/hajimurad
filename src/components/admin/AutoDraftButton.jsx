"use client";

import React, { useState } from "react";
import { shouldConfirmOverwrite } from "@/lib/translateDraft.mjs";
import { fetchUrduDraft } from "@/lib/translateDraftClient";

// "Auto-draft Urdu" button for admin fields that are not UrduField
// inputs (e.g. the article rich-text editor). Fills a DRAFT only via
// onDraft(text); the admin reviews/edits and saves with the form's
// normal Save button. Never overwrites existing Urdu without confirm.
export default function AutoDraftButton({
  englishValue,
  currentUrdu,
  onDraft,
  className = "",
}) {
  const [drafting, setDrafting] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const canDraft =
    typeof englishValue === "string" &&
    englishValue.trim() !== "" &&
    englishValue.trim() !== "<p></p>";

  if (!canDraft) return null;

  async function handleClick() {
    if (drafting) return;
    const existing =
      typeof currentUrdu === "string" ? currentUrdu.trim() : "";
    if (
      shouldConfirmOverwrite(existing === "<p></p>" ? "" : existing) &&
      typeof window !== "undefined" &&
      !window.confirm(
        "Urdu content already exists. Replace it with a new auto-draft? Your current Urdu will be lost unless you copy it first."
      )
    ) {
      return;
    }
    setDrafting(true);
    setError("");
    setNote("");
    try {
      const result = await fetchUrduDraft(englishValue);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      onDraft(result.translation);
      setNote("Draft filled — please review/edit, then Save.");
    } catch {
      setError("Auto-draft failed. Manual Urdu typing still works.");
    } finally {
      setDrafting(false);
    }
  }

  return (
    <span className={`inline-flex flex-col items-start gap-1 ${className}`}>
      <button
        type="button"
        onClick={handleClick}
        disabled={drafting}
        className="text-[10px] font-black normal-case tracking-normal bg-[var(--iris)] text-white px-2.5 py-1 rounded-md hover:opacity-90 disabled:opacity-50 disabled:cursor-wait transition-opacity"
      >
        {drafting ? "Drafting…" : "Auto-draft Urdu"}
      </button>
      {note && (
        <span className="text-[11px] font-semibold text-emerald-700 normal-case tracking-normal">
          {note}
        </span>
      )}
      {error && (
        <span className="text-[11px] font-semibold text-red-600 normal-case tracking-normal">
          {error}
        </span>
      )}
    </span>
  );
}
