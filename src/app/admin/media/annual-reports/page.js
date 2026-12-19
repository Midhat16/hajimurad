"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { deleteDoc, doc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { siteConfirm, siteAlert } from "@/components/SiteDialogProvider";
import { FileText, Plus, Trash2, Edit, ExternalLink } from "lucide-react";
import {
  subscribeToReports,
  getReportUrl,
  getReportDocType,
  getReportTitle,
  isReportActive,
} from "@/lib/reportUtils";

const TYPE_LABELS = {
  annual: "Annual Report",
  audit: "Audit Report",
  certificate: "Certificate",
};

export default function AdminAnnualReportsPage() {
  const [reports, setReports] = useState([]);
  const [auditTabIds, setAuditTabIds] = useState(() => new Set());
  const [tabMap, setTabMap] = useState(() => new Map());
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState("all");

  useEffect(() => {
    const unsub = subscribeToReports({
      onData: ({ documents, auditTabIds: nextAuditTabs, tabMap: nextTabMap, settled }) => {
        setReports(documents);
        setAuditTabIds(nextAuditTabs);
        setTabMap(nextTabMap);
        if (settled || documents.length > 0) {
          setLoading(false);
        }
      },
      onError: () => {
        setLoading(false);
      },
    });

    return () => unsub();
  }, []);

  const filteredReports =
    typeFilter === "all"
      ? reports
      : reports.filter((r) => getReportDocType(r, auditTabIds) === typeFilter);

  const handleDelete = async (report) => {
    const typeLabel = TYPE_LABELS[getReportDocType(report, auditTabIds)];
    const ok = await siteConfirm({
      title: `Delete ${typeLabel}?`,
      message: `Are you sure you want to delete this ${typeLabel}? This cannot be undone.`,
      confirmText: "Delete",
      type: "danger",
    });
    if (!ok) return;
    const id = report.id;
    const colName = report._collection || "annualReports";
    try {
      await deleteDoc(doc(db, colName, id));
    } catch (err) {
      console.error("Error deleting report:", err);
      await siteAlert({
        title: "Delete Failed",
        message: "Failed to delete report.",
        type: "danger",
      });
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--line)] pb-5">
        <div>
          <span className="text-[10px] font-black uppercase tracking-widest text-[var(--iris)] bg-[var(--fog)] px-2.5 py-0.5 rounded-md border border-[var(--line)]">
            Media Management
          </span>
          <h1 className="text-2xl font-extrabold text-[#2B1F1A] tracking-tight mt-1">
            Annual Reports
          </h1>
          <p className="text-xs font-semibold text-[var(--slate)] mt-0.5">
            Manage official hospital annual audit reports and PDF links shown on /about/reports/annual-reports.
            Each document also appears on the About → Reports pages (Annual Reports / Audit Reports) according to its document type; certificates appear in the Accreditations &amp; Certifications section of the Annual Reports page.
          </p>
        </div>

        <Link
          href="/admin/media/annual-reports/new"
          className="inline-flex items-center justify-center gap-2 bg-[var(--ink)] hover:bg-[var(--iris-dark)] text-white px-5 py-2.5 rounded-xl font-bold text-xs shadow-md transition-all cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" /> Add Annual Report
        </Link>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20">
          <div className="w-10 h-10 border-4 border-[var(--iris)] border-t-transparent rounded-full animate-spin mb-3" />
          <p className="text-xs font-bold text-[#2B1F1A]">Loading Annual Reports...</p>
        </div>
      ) : reports.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-[var(--line)] shadow-sm space-y-4 max-w-lg mx-auto">
          <FileText className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="text-lg font-extrabold text-[#2B1F1A]">No Annual Reports Added Yet</h3>
          <p className="text-xs text-slate-500 font-medium">
            Click &ldquo;Add Annual Report&rdquo; to publish your first annual report PDF link.
          </p>
          <Link
            href="/admin/media/annual-reports/new"
            className="inline-flex items-center gap-2 bg-[var(--ink)] text-white px-4 py-2 rounded-xl text-xs font-bold"
          >
            <Plus className="w-4 h-4" /> Add Report Now
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-[var(--line)] shadow-sm overflow-hidden">
          {/* Filter by document type */}
          <div className="flex flex-wrap items-center gap-2 px-6 py-4 border-b border-[var(--line)] bg-white">
            {[
              { key: "all", label: "All Documents" },
              { key: "annual", label: "Annual Reports" },
              { key: "audit", label: "Audit Reports" },
              { key: "certificate", label: "Certificates" },
            ].map((f) => {
              const count =
                f.key === "all"
                  ? reports.length
                  : reports.filter((r) => getReportDocType(r, auditTabIds) === f.key).length;
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setTypeFilter(f.key)}
                  className={`px-3.5 py-1.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider border transition-all cursor-pointer ${typeFilter === f.key
                    ? "bg-[var(--ink)] text-white border-[var(--ink)]"
                    : "bg-[var(--fog)] text-[#2B1F1A] border-[var(--line)] hover:border-[var(--ink)]"
                    }`}
                >
                  {f.label} ({count})
                </button>
              );
            })}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-semibold">
              <thead className="bg-[var(--fog)] border-b border-[var(--line)] text-[var(--slate)] font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-4 px-6">Report Title</th>
                  <th className="py-4 px-4">Year</th>
                  <th className="py-4 px-4">Type</th>
                  <th className="py-4 px-4">Category</th>
                  <th className="py-4 px-4">PDF Link</th>
                  <th className="py-4 px-4">Order</th>
                  <th className="py-4 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredReports.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 px-6 text-center text-slate-500 font-semibold">
                      No documents of this type yet. Use the Add Annual Report button and set the document type to add one.
                    </td>
                  </tr>
                ) : null}
                {filteredReports.map((report) => {
                  const docUrl = getReportUrl(report);
                  const docType = getReportDocType(report, auditTabIds);
                  const displayTitle = getReportTitle(report, tabMap, "Untitled");
                  const displayCategory =
                    report.category || report.tabName || report.tab_name || "";
                  const editHref = `/admin/media/annual-reports/edit?id=${report.id}${report._collection && report._collection !== "annualReports"
                    ? `&col=${encodeURIComponent(report._collection)}`
                    : ""
                    }`;
                  return (
                    <tr key={`${report._collection || "annualReports"}-${report.id}`} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-4 px-6 font-extrabold text-[#2B1F1A]">
                        {displayTitle}
                        {!(report.titleUr || report.nameUr || report.documentTitleUr)?.trim() && (
                          <span className="ml-2 inline-flex px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-bold">
                            Urdu missing
                          </span>
                        )}
                        {!isReportActive(report) && (
                          <span className="ml-2 inline-flex px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 text-[10px] font-bold">
                            Inactive
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-4 font-bold text-[var(--iris)]">
                        {report.year || "N/A"}
                      </td>
                      <td className="py-4 px-4">
                        <span className="inline-flex px-2 py-1 rounded-md bg-[var(--fog)] border border-[var(--line)] text-[10px] font-extrabold uppercase tracking-wider text-[#2B1F1A] whitespace-nowrap">
                          {TYPE_LABELS[docType]}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-slate-600 font-bold whitespace-nowrap">
                        {displayCategory || <span className="text-slate-400">—</span>}
                      </td>
                      <td className="py-4 px-4">
                        {docUrl ? (
                          <a
                            href={docUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-emerald-700 font-bold hover:underline inline-flex items-center gap-1"
                          >
                            View PDF <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="text-slate-400">No PDF attached</span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-slate-500 font-bold">
                        #{report.order ?? "—"}
                      </td>
                      <td className="py-4 px-6 text-right space-x-2">
                        <Link
                          href={editHref}
                          className="inline-flex items-center gap-1 p-2 rounded-lg text-slate-600 hover:bg-slate-100 font-bold"
                          title="Edit Report"
                        >
                          <Edit className="w-4 h-4" />
                        </Link>
                        <button
                          onClick={() => handleDelete(report)}
                          className="inline-flex items-center gap-1 p-2 rounded-lg text-rose-600 hover:bg-rose-50 font-bold cursor-pointer"
                          title="Delete Report"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
