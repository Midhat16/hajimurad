"use client";

import React, { useState, useEffect } from "react";
import { FileText, FileCheck, Award } from "lucide-react";
import {
  subscribeToReports,
  getReportUrl,
  getReportDocType,
  getReportTitle,
  getReportCategory,
  getReportTitleLocalized,
  getReportCategoryLocalized,
  isReportActive,
} from "@/lib/reportUtils";
import { PdfFilterBar, PdfDocumentCard } from "@/components/PdfSectionUI";
import { useLanguage } from "@/lib/language/LanguageProvider";

export default function AboutReportsClient({
  docType = "annual",
  showCertificates = false,
}) {
  const { t, lang } = useLanguage();
  const eyebrow = t(`reports.${docType}.eyebrow`);
  const heading = t(`reports.${docType}.heading`);
  const subtext = t(`reports.${docType}.subtext`);
  const sectionTitle = t(`reports.${docType}.sectionTitle`);
  const emptyTitle = t(`reports.${docType}.emptyTitle`);
  const emptyText = t(`reports.${docType}.emptyText`);
  const [documents, setDocuments] = useState([]);
  const [auditTabIds, setAuditTabIds] = useState(() => new Set());
  const [tabMap, setTabMap] = useState(() => new Map());
  const [tabMapUr, setTabMapUr] = useState(() => new Map());
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState("All");
  const [activeYear, setActiveYear] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const unsub = subscribeToReports({
      onData: ({ documents: docs, auditTabIds: nextAuditTabs, tabMap: nextTabMap, tabMapUr: nextTabMapUr, settled }) => {
        setDocuments(docs);
        setAuditTabIds(nextAuditTabs);
        setTabMap(nextTabMap);
        setTabMapUr(nextTabMapUr || new Map());
        if (settled || docs.length > 0) {
          setLoading(false);
        }
      },
      onError: () => {
        setLoading(false);
      },
    });

    return () => unsub();
  }, []);

  const activeDocs = documents.filter((d) => isReportActive(d));
  const pageDocs = activeDocs.filter((d) => getReportDocType(d, auditTabIds) === docType);
  const certificates = showCertificates
    ? activeDocs.filter((d) => getReportDocType(d, auditTabIds) === "certificate")
    : [];

  const categoryCounts = new Map();
  pageDocs.forEach((d) => {
    const cat = getReportCategory(d, tabMap);
    categoryCounts.set(cat, (categoryCounts.get(cat) || 0) + 1);
  });

  const categoryLabels = new Map();
  pageDocs.forEach((d) => {
    const cat = getReportCategory(d, tabMap);
    if (!categoryLabels.has(cat)) {
      categoryLabels.set(cat, getReportCategoryLocalized(d, tabMap, tabMapUr, lang));
    }
  });

  const filterTabs = [
    { key: "All", label: t("common.all"), count: pageDocs.length },
    ...Array.from(categoryCounts.entries()).map(([cat, count]) => ({
      key: cat,
      label: categoryLabels.get(cat) || cat,
      count,
    })),
  ];

  const years = Array.from(
    new Set(
      pageDocs
        .map((d) => (d.year ? String(d.year).trim() : ""))
        .filter(Boolean)
    )
  ).sort((a, b) => b.localeCompare(a));

  const queryLower = searchQuery.trim().toLowerCase();
  const visibleDocs = pageDocs.filter((d) => {
    if (activeCategory !== "All" && getReportCategory(d, tabMap) !== activeCategory) {
      return false;
    }
    if (activeYear !== "All" && String(d.year || "").trim() !== activeYear) {
      return false;
    }
    if (queryLower) {
      const haystack = [
        getReportTitle(d, tabMap, ""),
        getReportTitleLocalized(d, tabMap, tabMapUr, "", "ur"),
        getReportCategory(d, tabMap),
        getReportCategoryLocalized(d, tabMap, tabMapUr, "ur"),
        d.year,
        d.yearUr,
        d.description,
        d.descriptionUr,
      ]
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
        <div className="absolute right-0 top-0 w-96 h-96 bg-white/5 rounded-full blur-3xl pointer-events-none" />
        <div className="max-w-7xl mx-auto relative z-10 text-center space-y-4">
          <span className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-widest text-[#5EEAD4] bg-white/10 px-4 py-1.5 rounded-full border border-white/10">
            <FileText className="w-4 h-4" /> {eyebrow}
          </span>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight leading-tight max-w-3xl mx-auto">
            {heading}
          </h1>
          <p className="text-xs sm:text-base text-slate-200 max-w-2xl mx-auto font-medium leading-relaxed">
            {subtext}
          </p>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {loading ? (
          <div className="bg-white rounded-2xl p-16 text-center border border-[var(--line)] shadow-sm max-w-md mx-auto">
            <div className="w-10 h-10 border-4 border-[var(--iris)] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-xs font-extrabold text-[#2B1F1A] uppercase tracking-wider">{t(`reports.${docType}.loading`)}</p>
          </div>
        ) : pageDocs.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 text-center border border-[var(--line)] shadow-sm space-y-3 max-w-lg mx-auto">
            <FileText className="w-12 h-12 text-slate-300 mx-auto" />
            <h3 className="text-lg font-extrabold text-[#2B1F1A]">{emptyTitle}</h3>
            <p className="text-xs text-slate-500 font-medium">{emptyText}</p>
          </div>
        ) : (
          <section className="space-y-6">
            {/* Filter Tabs, Year Dropdown & Search Bar */}
            <PdfFilterBar
              tabs={filterTabs}
              activeTab={activeCategory}
              onTabChange={setActiveCategory}
              years={years}
              activeYear={activeYear}
              onYearChange={setActiveYear}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              searchPlaceholder={t(`reports.${docType}.searchPlaceholder`)}
            />

            {/* Section Title + Document Count Pill */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-1">
              <div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#2B1F1A] tracking-tight leading-tight">
                  {sectionTitle}
                </h2>
                {subtext && (
                  <p className="text-xs sm:text-sm text-[#4A4A4A] font-medium mt-1">
                    {subtext}
                  </p>
                )}
              </div>
              <span className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-white border border-[var(--line)] text-xs font-bold text-[#2B1F1A] shadow-2xs self-start sm:self-auto whitespace-nowrap">
                {visibleDocs.length} {visibleDocs.length === 1 ? t("common.document") : t("common.documents")}
              </span>
            </div>

            {visibleDocs.length === 0 ? (
              <div className="bg-white rounded-2xl p-10 text-center border border-[var(--line)] shadow-sm">
                <p className="text-xs sm:text-sm text-slate-500 font-semibold">
                  {t("common.noDocumentsMatch")}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {visibleDocs.map((report, idx) => {
                  const url = getReportUrl(report);
                  return (
                    <PdfDocumentCard
                      key={`${report._collection}-${report.id}`}
                      href={url ? `/media/view?url=${encodeURIComponent(url)}` : "#"}
                      title={getReportTitleLocalized(report, tabMap, tabMapUr, t("reports.fallbackTitle"), lang)}
                      badge={getReportCategoryLocalized(report, tabMap, tabMapUr, lang, t("reports.fallbackCategory"))}
                      buttonLabel={t("common.viewReport")}
                      icon={FileCheck}
                      index={idx}
                    />
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Accreditations & Certifications (Annual Reports page only) */}
        {!loading && certificates.length > 0 && (
          <section className="space-y-6 pt-2">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#2B1F1A] tracking-tight leading-tight">
                  {t("reports.certificates.heading")}
                </h2>
                <p className="text-xs sm:text-sm text-[#4A4A4A] font-medium mt-1">
                  {t("reports.certificates.sub")}
                </p>
              </div>
              <span className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-white border border-[var(--line)] text-xs font-bold text-[#2B1F1A] shadow-2xs self-start sm:self-auto whitespace-nowrap">
                {certificates.length} {certificates.length === 1 ? t("common.document") : t("common.documents")}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {certificates.map((cert, idx) => {
                const url = getReportUrl(cert);
                return (
                  <PdfDocumentCard
                    key={`${cert._collection}-${cert.id}`}
                    href={url ? `/media/view?url=${encodeURIComponent(url)}` : "#"}
                    title={getReportTitleLocalized(cert, tabMap, tabMapUr, t("reports.certificates.fallbackTitle"), lang)}
                    badge={(lang === "ur" && cert.categoryUr?.trim()) || cert.category?.trim() || t("reports.certificates.badgeFallback")}
                    buttonLabel={t("common.viewCertificate")}
                    icon={Award}
                    index={idx}
                  />
                );
              })}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
