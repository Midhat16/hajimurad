"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { collection, onSnapshot, query, orderBy, deleteDoc, doc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { FileText, Plus, Trash2, Edit, ExternalLink } from "lucide-react";
import { motion } from "framer-motion";

const TYPE_LABELS = {
  annual: "Annual Report",
  audit: "Audit Report",
  certificate: "Certificate",
};

// Documents saved before docType existed are Annual Reports.
function getDocType(report) {
  return report.docType === "audit" || report.docType === "certificate"
    ? report.docType
    : "annual";
}

export default function AdminAnnualReportsPage() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState("all");

  useEffect(() => {
    try {
      const q = query(collection(db, "annualReports"), orderBy("order", "asc"));
      const unsub = onSnapshot(
        q,
        (snap) => {
          const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          setReports(list);
          setLoading(false);
        },
        (err) => {
          console.warn("Annual reports snapshot fallback:", err);
          const unsubFallback = onSnapshot(
            collection(db, "annualReports"),
            (snap) => {
              const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
              setReports(list);
              setLoading(false);
            },
            (e) => {
              console.warn("Annual reports fallback notice:", e);
              setLoading(false);
            }
          );
          return () => unsubFallback();
        }
      );

      return () => unsub();
    } catch (err) {
      console.warn("Error fetching annual reports:", err);
      setLoading(false);
    }
  }, []);

  const filteredReports =
    typeFilter === "all"
      ? reports
      : reports.filter((r) => getDocType(r) === typeFilter);

  const handleDelete = async (report) => {
    if (!window.confirm(`Are you sure you want to delete this ${TYPE_LABELS[getDocType(report)]}?`)) return;
    const id = report.id;
    try {
      await deleteDoc(doc(db, "annualReports", id));
    } catch (err) {
      console.error("Error deleting report:", err);
      alert("Failed to delete report.");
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
            Manage official hospital annual audit reports and PDF links shown on /media/annual-reports.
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
            Click "Add Annual Report" to publish your first annual report PDF link.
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
                  : reports.filter((r) => getDocType(r) === f.key).length;
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setTypeFilter(f.key)}
                  className={`px-3.5 py-1.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider border transition-all cursor-pointer ${
                    typeFilter === f.key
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
                {filteredReports.map((report) => (
                  <tr key={report.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-4 px-6 font-extrabold text-[#2B1F1A]">
                      {report.title}
                    </td>
                    <td className="py-4 px-4 font-bold text-[var(--iris)]">
                      {report.year || "N/A"}
                    </td>
                    <td className="py-4 px-4">
                      <span className="inline-flex px-2 py-1 rounded-md bg-[var(--fog)] border border-[var(--line)] text-[10px] font-extrabold uppercase tracking-wider text-[#2B1F1A] whitespace-nowrap">
                        {TYPE_LABELS[getDocType(report)]}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-slate-600 font-bold whitespace-nowrap">
                      {report.category || <span className="text-slate-400">—</span>}
                    </td>
                    <td className="py-4 px-4">
                      {report.fileUrl ? (
                        <a
                          href={report.fileUrl}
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
                      #{report.order || 1}
                    </td>
                    <td className="py-4 px-6 text-right space-x-2">
                      <Link
                        href={`/admin/media/annual-reports/edit?id=${report.id}`}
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
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
