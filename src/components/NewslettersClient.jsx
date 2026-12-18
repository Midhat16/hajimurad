"use client";

import React, { useState, useEffect } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Newspaper } from "lucide-react";
import { getReportUrl, sortReports } from "@/lib/reportUtils";
import { PdfFilterBar, PdfDocumentCard } from "@/components/PdfSectionUI";
import { useLanguage } from "@/lib/language/LanguageProvider";

export default function NewslettersClient() {
  const { t, pick } = useLanguage();
  const [newsletters, setNewsletters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("All");
  const [activeYear, setActiveYear] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "newsletters"),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setNewsletters(sortReports(list));
        setLoading(false);
      },
      (err) => {
        console.warn("Newsletters snapshot notice:", err);
        setLoading(false);
      }
    );

    return () => unsub();
  }, []);

  const getTabLabel = (nl) =>
    (nl.category && nl.category.trim()) ||
    (nl.date && nl.date.trim()) ||
    "Bulletin";

  const tabCounts = new Map();
  newsletters.forEach((nl) => {
    const lbl = getTabLabel(nl);
    tabCounts.set(lbl, (tabCounts.get(lbl) || 0) + 1);
  });

  // Tab keys stay the English category/date (grouping + year logic);
  // only the displayed label is localized via categoryUr/dateUr.
  const tabDisplayLabel = (key) => {
    const nl = newsletters.find((item) => getTabLabel(item) === key);
    if (!nl) return key;
    if (nl.category && nl.category.trim()) return pick(nl, "category") || key;
    if (nl.date && nl.date.trim()) return pick(nl, "date") || key;
    return t("newsletters.bulletin");
  };

  const filterTabs = [
    { key: "All", label: t("common.all"), count: newsletters.length },
    ...Array.from(tabCounts.entries()).map(([label, count]) => ({
      key: label,
      label: tabDisplayLabel(label),
      count,
    })),
  ];

  const years = Array.from(
    new Set(
      newsletters
        .map((nl) => {
          const match = String(nl.year || nl.date || "").match(/\b(19|20)\d{2}\b/);
          return match ? match[0] : "";
        })
        .filter(Boolean)
    )
  ).sort((a, b) => b.localeCompare(a));

  const queryLower = searchQuery.trim().toLowerCase();
  const visibleNewsletters = newsletters.filter((nl) => {
    if (activeTab !== "All" && getTabLabel(nl) !== activeTab) {
      return false;
    }
    if (activeYear !== "All") {
      const yrSource = String(nl.year || nl.date || "");
      if (!yrSource.includes(activeYear)) return false;
    }
    if (queryLower) {
      const haystack = [nl.title, nl.titleUr, nl.date, nl.dateUr, nl.category, nl.categoryUr, nl.description, nl.descriptionUr]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(queryLower)) return false;
    }
    return true;
  });

  return (
    <main className="min-h-screen bg-[var(--fog)] pb-16 font-sans">
      {/* Top Banner */}
      <section className="bg-[#1E1433] text-white py-6 sm:py-8 px-4 sm:px-6 lg:px-8 relative overflow-hidden mb-8 shadow-md">
        <div className="absolute end-0 top-0 w-96 h-96 bg-white/5 rounded-full blur-3xl pointer-events-none" />
        <div className="max-w-7xl mx-auto relative z-10 text-center space-y-4">
          <span className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-widest text-[#5EEAD4] bg-white/10 px-4 py-1.5 rounded-full border border-white/10">
            <Newspaper className="w-4 h-4" /> {t("newsletters.eyebrow")}
          </span>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight leading-tight max-w-3xl mx-auto">
            {t("newsletters.heading")}
          </h1>
          <p className="text-xs sm:text-base text-slate-200 max-w-2xl mx-auto font-medium leading-relaxed">
            {t("newsletters.subtext")}
          </p>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {loading ? (
          <div className="bg-white rounded-2xl p-16 text-center border border-[var(--line)] shadow-sm max-w-md mx-auto">
            <div className="w-10 h-10 border-4 border-[var(--iris)] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-xs font-extrabold text-[#2B1F1A] uppercase tracking-wider">{t("newsletters.loading")}</p>
          </div>
        ) : newsletters.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 text-center border border-[var(--line)] shadow-sm space-y-3 max-w-lg mx-auto">
            <Newspaper className="w-12 h-12 text-slate-300 mx-auto" />
            <h3 className="text-lg font-extrabold text-[#2B1F1A]">{t("newsletters.emptyTitle")}</h3>
            <p className="text-xs text-slate-500 font-medium">
              {t("newsletters.emptyText")}
            </p>
          </div>
        ) : (
          <section className="space-y-6">
            <PdfFilterBar
              tabs={filterTabs}
              activeTab={activeTab}
              onTabChange={setActiveTab}
              years={years}
              activeYear={activeYear}
              onYearChange={setActiveYear}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              searchPlaceholder={t("newsletters.searchPlaceholder")}
            />

            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-1">
              <div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#2B1F1A] tracking-tight leading-tight">
                  {t("newsletters.sectionTitle")}
                </h2>
                <p className="text-xs sm:text-sm text-[#4A4A4A] font-medium mt-1">
                  {t("newsletters.sectionSubtext")}
                </p>
              </div>
              <span className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-white border border-[var(--line)] text-xs font-bold text-[#2B1F1A] shadow-2xs self-start sm:self-auto whitespace-nowrap">
                <span dir="ltr">{visibleNewsletters.length}</span> {visibleNewsletters.length === 1 ? t("common.document") : t("common.documents")}
              </span>
            </div>

            {visibleNewsletters.length === 0 ? (
              <div className="bg-white rounded-2xl p-10 text-center border border-[var(--line)] shadow-sm">
                <p className="text-xs sm:text-sm text-slate-500 font-semibold">
                  {t("newsletters.noMatch")}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {visibleNewsletters.map((nl, idx) => {
                  const url = getReportUrl(nl);
                  return (
                    <PdfDocumentCard
                      key={nl.id}
                      href={url ? `/media/view?url=${encodeURIComponent(url)}` : "#"}
                      title={pick(nl, "title") || pick(nl, "date") || t("newsletters.latestBulletin")}
                      badge={pick(nl, "date") || t("newsletters.latestBulletin")}
                      buttonLabel={t("newsletters.viewNewsletter")}
                      icon={Newspaper}
                      index={idx}
                    />
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
