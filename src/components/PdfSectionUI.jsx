"use client";

import React from "react";
import { motion } from "framer-motion";
import { FileCheck, ExternalLink, Search } from "lucide-react";
import { useLanguage } from "@/lib/language/LanguageProvider";

/**
 * Shared top filter bar matching the unified Reports/Documents UI:
 * white rounded-2xl container with tab pills + item counts, year select, and search input.
 */
export function PdfFilterBar({
  tabs = [],
  activeTab,
  onTabChange,
  years = [],
  activeYear = "All",
  onYearChange,
  searchQuery = "",
  onSearchChange,
  searchPlaceholder,
}) {
  const { t } = useLanguage();
  const resolvedSearchPlaceholder = searchPlaceholder ?? t("common.searchDocuments");
  return (
    <div className="bg-white rounded-2xl p-3 sm:p-4 border border-[var(--line)] shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
      {/* Left: Tab filter pills with counts */}
      <div className="flex flex-wrap items-center gap-2">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onTabChange?.(tab.key)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${isActive
                ? "bg-[#1E1433] text-white shadow-xs"
                : "bg-slate-50 hover:bg-slate-100 text-[#2B1F1A] border border-slate-200"
                }`}
            >
              <span>{tab.label}</span>
              {typeof tab.count === "number" && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${isActive
                    ? "bg-white/20 text-white"
                    : "bg-slate-200/80 text-slate-600"
                    }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Right: Year filter + Search */}
      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
        {years.length > 0 && onYearChange && (
          <select
            value={activeYear}
            onChange={(e) => onYearChange(e.target.value)}
            aria-label={t("common.filterByYear")}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-[#2B1F1A] focus:outline-none focus:border-[#1E1433] cursor-pointer min-w-[130px]"
          >
            <option value="All">{t("common.allYears")}</option>
            {years.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
        )}

        {onSearchChange && (
          <div className="relative flex-1 sm:w-56">
            <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={resolvedSearchPlaceholder}
              aria-label={resolvedSearchPlaceholder}
              className="w-full ps-9 pe-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-medium text-[#2B1F1A] placeholder:text-slate-400 focus:outline-none focus:border-[#1E1433]"
            />
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Shared PDF document card matching the unified Reports/Documents UI:
 * top gradient accent bar, teal icon badge + category pill, title, divider, and full-width button.
 */
export function PdfDocumentCard({
  href = "#",
  title,
  badge,
  buttonLabel,
  icon: Icon = FileCheck,
  index = 0,
}) {
  const { t } = useLanguage();
  const resolvedButtonLabel = buttonLabel ?? t("common.viewReport");
  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.05 }}
      className="h-full"
    >
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        draggable={false}
        onContextMenu={(e) => e.preventDefault()}
        className="bg-white rounded-2xl border border-slate-200 hover:border-[#C4232C] shadow-sm hover:shadow-xl transition-all duration-300 overflow-hidden relative flex flex-col justify-between p-5 sm:p-6 group cursor-pointer h-full select-none"
      >
        {/* Top Gradient Accent Bar */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#1E1433] via-[#C4232C] to-[#1E1433]" />

        <div>
          {/* Top Row: Icon + Category Badge */}
          <div className="flex items-start justify-between gap-3">
            <div className="w-11 h-11 rounded-xl bg-teal-50 border border-teal-200/70 text-teal-700 group-hover:bg-teal-700 group-hover:text-white group-hover:border-teal-700 flex items-center justify-center transition-colors duration-300 flex-shrink-0">
              <Icon className="w-5 h-5" />
            </div>
            {badge && (
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 bg-slate-100 border border-slate-200/80 px-3 py-1 rounded-full truncate max-w-[175px]">
                {badge}
              </span>
            )}
          </div>

          {/* Document Title */}
          <h3 className="mt-5 text-lg sm:text-xl font-extrabold text-[#2B1F1A] group-hover:text-[#C4232C] transition-colors duration-200 leading-snug line-clamp-2">
            {title}
          </h3>
        </div>

        <div>
          <div className="border-t border-slate-100 my-4" />
          <span className="w-full inline-flex items-center justify-center gap-2 bg-[#1E1433] group-hover:bg-[#2a1d47] text-white py-2.5 px-4 rounded-full text-xs sm:text-sm font-bold shadow-xs transition-colors">
            {resolvedButtonLabel}
            <ExternalLink className="w-3.5 h-3.5" />
          </span>
        </div>
      </a>
    </motion.div>
  );
}
