"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { doc, getDoc, updateDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { ArrowLeft, Save, AlertCircle } from "lucide-react";
import PdfPicker from "@/components/admin/PdfPicker";
import UrduField from "@/components/admin/UrduField";
import {
  REPORT_COLLECTIONS,
  getReportUrl,
  getReportDocType,
  getReportTitle,
} from "@/lib/reportUtils";

function EditReportForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = searchParams.get("id");
  const requestedCol = searchParams.get("col");
  const targetCollection = REPORT_COLLECTIONS.includes(requestedCol)
    ? requestedCol
    : "annualReports";

  const [title, setTitle] = useState("");
  const [year, setYear] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  const [order, setOrder] = useState(1);
  const [docType, setDocType] = useState("annual");
  const [category, setCategory] = useState("");
  const [titleUr, setTitleUr] = useState("");
  const [categoryUr, setCategoryUr] = useState("");
  const [yearUr, setYearUr] = useState("");

  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) {
      router.push("/admin/media/annual-reports");
      return;
    }

    async function fetchReport() {
      try {
        const [snap, auditTabsSnap] = await Promise.all([
          getDoc(doc(db, targetCollection, id)),
          getDoc(doc(db, "siteContent", "auditReportsTabs")).catch(() => null),
        ]);
        const auditTabIds = new Set(
          (auditTabsSnap?.exists() && Array.isArray(auditTabsSnap.data()?.tabs)
            ? auditTabsSnap.data().tabs
            : []
          )
            .map((t) => t?.id)
            .filter(Boolean)
        );
        if (snap.exists()) {
          const data = { _collection: targetCollection, ...snap.data() };
          setTitle(getReportTitle(data, new Map(), ""));
          setYear(data.year || data.title || "");
          setFileUrl(getReportUrl(data));
          setOrder(data.order ?? 1);
          setDocType(getReportDocType(data, auditTabIds));
          setCategory(data.category || data.tabName || data.tab_name || "");
          setTitleUr(data.titleUr || data.nameUr || data.documentTitleUr || "");
          setCategoryUr(data.categoryUr || data.tabNameUr || "");
          setYearUr(data.yearUr || "");
        } else {
          setError("Annual Report document not found.");
        }
      } catch (err) {
        console.error("Error fetching report:", err);
        setError("Failed to fetch report details.");
      } finally {
        setLoading(false);
      }
    }

    fetchReport();
  }, [id, router, targetCollection]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if ((!title.trim() && !year.trim()) || !id) return;

    setIsSubmitting(true);
    try {
      const cleanTitle = title.trim() || year.trim();
      const cleanYear = year.trim() || title.trim() || "Annual Report";
      await updateDoc(doc(db, targetCollection, id), {
        title: cleanTitle,
        year: cleanYear,
        fileUrl: fileUrl.trim(),
        order: Number(order) || 1,
        docType,
        category: category.trim(),
        titleUr: titleUr.trim(),
        categoryUr: categoryUr.trim(),
        yearUr: yearUr.trim(),
        updatedAt: serverTimestamp(),
      });

      router.push("/admin/media/annual-reports");
    } catch (err) {
      console.error("Error updating report:", err);
      setError("Failed to update annual report.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <div className="w-10 h-10 border-4 border-[var(--iris)] border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-xs font-bold text-[#2B1F1A]">Loading Report Details...</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Link
        href="/admin/media/annual-reports"
        className="inline-flex items-center gap-2 text-xs font-extrabold text-[#2B1F1A] hover:text-[var(--iris)] transition-colors bg-white px-4 py-2 rounded-xl border border-[var(--line)] shadow-xs"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Annual Reports
      </Link>

      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[var(--line)] shadow-md space-y-6">
        <div>
          <span className="text-[10px] font-black uppercase tracking-widest text-[var(--iris)] bg-[var(--fog)] px-2.5 py-0.5 rounded-md border border-[var(--line)]">
            Edit Document
          </span>
          <h1 className="text-2xl font-extrabold text-[#2B1F1A] tracking-tight mt-1">
            Edit Annual Report
          </h1>
          <p className="text-xs font-semibold text-[var(--slate)] mt-0.5">
            Update report year/period and PDF document link.
          </p>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 p-4 rounded-2xl text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Title */}
            <div>
              <label className="text-xs font-bold text-[#2B1F1A] block mb-1">
                Document Title *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Annual Report 2025"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:border-[var(--iris)] bg-[var(--fog)]"
              />
            </div>

            {/* Year */}
            <div>
              <label className="text-xs font-bold text-[#2B1F1A] block mb-1">
                Year / Period *
              </label>
              <input
                type="text"
                required
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:border-[var(--iris)] bg-[var(--fog)]"
              />
            </div>

            {/* Order */}
            <div>
              <label className="text-xs font-bold text-[#2B1F1A] block mb-1">
                Display Order Position
              </label>
              <input
                type="number"
                min="1"
                value={order}
                onChange={(e) => setOrder(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:border-[var(--iris)] bg-[var(--fog)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Document Type */}
            <div>
              <label className="text-xs font-bold text-[#2B1F1A] block mb-1">
                Document Type *
              </label>
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:border-[var(--iris)] bg-[var(--fog)]"
              >
                <option value="annual">Annual Report</option>
                <option value="audit">Audit Report</option>
                <option value="certificate">Certificate</option>
              </select>
              <p className="text-[11px] font-medium text-slate-500 mt-1.5 leading-relaxed">
                Annual Reports show on About → Reports → Annual Reports, Audit Reports on
                About → Reports → Audit Reports. Certificates show in the Accreditations
                &amp; Certifications section of the Annual Reports page — for a certificate,
                enter its name (e.g. PCP Certificate 2026) in the Year / Period field above.
              </p>
            </div>

            {/* Category */}
            <div>
              <label className="text-xs font-bold text-[#2B1F1A] block mb-1">
                Category (optional)
              </label>
              <input
                type="text"
                placeholder="e.g. PCP, Annual Report 2025"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:border-[var(--iris)] bg-[var(--fog)]"
              />
              <p className="text-[11px] font-medium text-slate-500 mt-1.5 leading-relaxed">
                Used as the filter label on the website report pages. Leave blank to use the year.
                For a certificate, this is shown as the issuing body (e.g. Pakistan Centre for Philanthropy).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <UrduField label="Document Title (Urdu)" name="titleUr" value={titleUr} onChange={(e) => setTitleUr(e.target.value)} englishValue={title} />
            <UrduField label="Category (Urdu)" name="categoryUr" value={categoryUr} onChange={(e) => setCategoryUr(e.target.value)} englishValue={category} />
            <UrduField label="Year / Period (Urdu, optional)" name="yearUr" value={yearUr} onChange={(e) => setYearUr(e.target.value)} englishValue={year} />
          </div>

          {/* PDF File Picker */}
          <PdfPicker
            label="Annual Report Document (Upload PDF from PC OR Paste Link) *"
            value={fileUrl}
            onChange={setFileUrl}
            required
          />

          <div className="pt-3 flex justify-end">
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 bg-[var(--ink)] hover:bg-[var(--iris-dark)] text-white px-6 py-3 rounded-xl text-xs font-bold shadow-md disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {isSubmitting ? "Updating Report..." : "Update Annual Report"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function AdminEditAnnualReportPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col items-center justify-center py-20">
          <div className="w-10 h-10 border-4 border-[var(--iris)] border-t-transparent rounded-full animate-spin mb-3" />
          <p className="text-xs font-bold text-[#2B1F1A] font-sans">Loading Page...</p>
        </div>
      }
    >
      <EditReportForm />
    </Suspense>
  );
}
