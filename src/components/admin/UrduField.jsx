"use client";

import React from "react";

// Urdu counterpart input for an English admin field (Phase 2 pattern;
// auto-draft button wires in during Phase 6). Admin UI stays English;
// only the input itself is RTL Urdu. Shows an "Urdu missing" badge when
// the English field has content but the Urdu field is still empty, so
// untranslated content is visible instead of silently falling back.
export default function UrduField({
  label,
  name,
  value,
  onChange,
  englishValue,
  rows,
  placeholder = "اردو ترجمہ یہاں لکھیں (اختیاری)",
  className = "",
}) {
  const missing =
    typeof englishValue === "string" &&
    englishValue.trim() !== "" &&
    !(value || "").trim();

  const inputClass =
    "w-full bg-white border border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20 rounded-xl px-4 py-3 text-sm text-[#2B1F1A] font-semibold focus:outline-none focus:ring-4 transition-all";

  return (
    <div className={`space-y-1.5 ${className}`}>
      <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider flex items-center gap-2">
        <span>{label}</span>
        <span className="text-[9px] font-black bg-[var(--fog)] border border-[var(--line)] text-[var(--iris)] px-1.5 py-0.5 rounded-md">
          UR
        </span>
        {missing && (
          <span className="text-[9px] font-black bg-amber-50 border border-amber-200 text-amber-700 px-1.5 py-0.5 rounded-md normal-case tracking-normal">
            Urdu missing — English will show
          </span>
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
    </div>
  );
}
