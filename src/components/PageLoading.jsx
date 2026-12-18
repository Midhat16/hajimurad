"use client";

import React from "react";
import { useLanguage } from "@/lib/language/LanguageProvider";

// Localized Suspense fallback for server pages (metadata stays English).
export default function PageLoading({ labelKey }) {
  const { t } = useLanguage();
  return (
    <div className="py-20 text-center">
      <div className="w-10 h-10 border-4 border-[var(--iris)] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
      <p className="text-xs font-bold text-[#2B1F1A]">{t(labelKey)}</p>
    </div>
  );
}
