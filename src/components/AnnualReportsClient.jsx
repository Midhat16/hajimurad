"use client";

import React, { useState, useEffect } from "react";
import { FileText, FileCheck } from "lucide-react";
import {
  subscribeToReports,
  getReportUrl,
  getReportDocType,
  getReportTitle,
  getReportCategory,
  isReportActive,
} from "@/lib/reportUtils";
import { PdfFilterBar, PdfDocumentCard } from "@/components/PdfSectionUI";

export default function AnnualReportsClient() {
  const [reports, setReports] = useState([]);
  const [tabMap, setTabMap] = useState(() => new Map());
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState("All");
  const [activeYear, setActiveYear] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const unsub = subscribeToReports({
      onData: ({ documents: docs, auditTabIds, tabMap: nextTabMap, settled }) => {
        setReports(
          docs.filter(
            (d) => isReportActive(d) && getReportDocType(d, auditTabIds) !== "certificate"
          )
        );
        setTabMap(nextTabMap);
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

  const categoryCounts = new Map();
  reports.forEach((d) => {
    const cat = getReportCategory(d, tabMap);
    categoryCounts.set(cat, (categoryCounts.get(cat) || 0) + 1);
  });

  const filterTabs = [
    { key: "All", label: "All", count: reports.length },
    ...Array.from(categoryCounts.entries()).map(([cat, count]) => ({
      key: cat,
      label: cat,
      count,
    })),
  ];

  const years = Array.from(
    new Set(
      reports
        .map((d) => (d.year ? String(d.year).trim() : ""))
        .filter(Boolean)
    )
  ).sort((a, b) => b.localeCompare(a));

  const queryLower = searchQuery.trim().toLowerCase();
  const visibleReports = reports.filter((d) => {
    if (activeCategory !== "All" && getReportCategory(d, tabMap) !== activeCategory) {
      return false;
    }
    if (activeYear !== "All" && String(d.year || "").trim() !== activeYear) {
      return false;
    }
    if (queryLower) {
      const haystack = [
        getReportTitle(d, tabMap, ""),
        getReportCategory(d, tabMap),
        d.year,
        d.description,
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
            <FileText className="w-4 h-4" /> Hospital Publications
          </span>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight leading-tight max-w-3xl mx-auto">
            Annual Reports
          </h1>
          <p className="text-xs sm:text-base text-slate-200 max-w-2xl mx-auto font-medium leading-relaxed">
            Transparent hospital performance, surgical outcomes, financial statements, and welfare progress reports.
          </p>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {loading ? (
          <div className="bg-white rounded-2xl p-16 text-center border border-[var(--line)] shadow-sm max-w-md mx-auto">
            <div className="w-10 h-10 border-4 border-[var(--iris)] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-xs font-extrabold text-[#2B1F1A] uppercase tracking-wider">Loading Annual Reports...</p>
          </div>
        ) : reports.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 text-center border border-[var(--line)] shadow-sm space-y-3 max-w-lg mx-auto">
            <FileText className="w-12 h-12 text-slate-300 mx-auto" />
            <h3 className="text-lg font-extrabold text-[#2B1F1A]">No Annual Reports Published Yet</h3>
            <p className="text-xs text-slate-500 font-medium">
              Annual reports will appear here as soon as they are published by the management.
            </p>
          </div>
        ) : (
          <section className="space-y-6">
            <PdfFilterBar
              tabs={filterTabs}
              activeTab={activeCategory}
              onTabChange={setActiveCategory}
              years={years}
              activeYear={activeYear}
              onYearChange={setActiveYear}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              searchPlaceholder="Search annual reports..."
            />

            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-1">
              <div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#2B1F1A] tracking-tight leading-tight">
                  Published Annual Reports
                </h2>
                <p className="text-xs sm:text-sm text-[#4A4A4A] font-medium mt-1">
                  Transparent hospital performance, surgical outcomes, financial statements, and welfare progress reports.
                </p>
              </div>
              <span className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-white border border-[var(--line)] text-xs font-bold text-[#2B1F1A] shadow-2xs self-start sm:self-auto whitespace-nowrap">
                {visibleReports.length} {visibleReports.length === 1 ? "Document" : "Documents"}
              </span>
            </div>

            {visibleReports.length === 0 ? (
              <div className="bg-white rounded-2xl p-10 text-center border border-[var(--line)] shadow-sm">
                <p className="text-xs sm:text-sm text-slate-500 font-semibold">
                  No documents match the selected filters.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {visibleReports.map((report, idx) => {
                  const url = getReportUrl(report);
                  return (
                    <PdfDocumentCard
                      key={`${report._collection}-${report.id}`}
                      href={url ? `/media/view?url=${encodeURIComponent(url)}` : "#"}
                      title={getReportTitle(report, tabMap, "Annual Audit")}
                      badge={getReportCategory(report, tabMap)}
                      buttonLabel="View Report"
                      icon={FileCheck}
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
