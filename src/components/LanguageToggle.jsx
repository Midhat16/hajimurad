"use client";

import React from "react";
import { useLanguage } from "@/lib/language/LanguageProvider";

// Compact EN | اردو switch for the public header. Kept in LTR order in both
// modes so the control itself never jumps sides when the page flips to RTL.
export default function LanguageToggle({ className = "" }) {
  const { lang, setLang, t } = useLanguage();

  const optionClass = (active) =>
    `px-2 py-1 rounded-full text-[11px] xl:text-xs font-bold leading-none transition-colors cursor-pointer whitespace-nowrap ${
      active
        ? "bg-[var(--ink)] text-white"
        : "text-[#2B1F1A]/70 hover:text-[var(--ink)]"
    }`;

  return (
    <div
      dir="ltr"
      role="group"
      aria-label={t("language.switch")}
      className={`flex items-center gap-0.5 p-0.5 rounded-full bg-white border border-[#2B1F1A]/15 shadow-2xs flex-shrink-0 ${className}`}
    >
      <button
        type="button"
        aria-pressed={lang === "en"}
        onClick={() => setLang("en")}
        className={optionClass(lang === "en")}
      >
        EN
      </button>
      <button
        type="button"
        aria-pressed={lang === "ur"}
        lang="ur"
        onClick={() => setLang("ur")}
        className={`${optionClass(lang === "ur")} font-urdu`}
      >
        اردو
      </button>
    </div>
  );
}
