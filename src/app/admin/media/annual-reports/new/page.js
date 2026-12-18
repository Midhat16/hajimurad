"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { ArrowLeft, Save, AlertCircle } from "lucide-react";
import PdfPicker from "@/components/admin/PdfPicker";
import UrduField from "@/components/admin/UrduField";

export default function AdminNewAnnualReportPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [year, setYear] = useState(new Date().getFullYear().toString());
  const [fileUrl, setFileUrl] = useState("");
  const [order, setOrder] = useState(1);
  const [docType, setDocType] = useState("annual");
  const [category, setCategory] = useState("");
  const [titleUr, setTitleUr] = useState("");
  const [categoryUr, setCategoryUr] = useState("");
  const [yearUr, setYearUr] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!title.trim() && !year.trim()) return;

    setIsSubmitting(true);
    try {
      const cleanTitle = title.trim() || year.trim();
      const cleanYear = year.trim() || title.trim() || "Annual Report";
      await addDoc(collection(db, "annualReports"), {
        title: cleanTitle,
        year: cleanYear,
        fileUrl: fileUrl.trim(),
        order: Number(order) || 1,
        docType,
        category: category.trim(),
        titleUr: titleUr.trim(),
        categoryUr: categoryUr.trim(),
        yearUr: yearUr.trim(),
        createdAt: serverTimestamp(),
      });

      router.push("/admin/media/annual-reports");
    } catch (err) {
      console.error("Error creating report:", err);
      if (err?.code === "permission-denied" || err?.message?.includes("permission")) {
        setError("Firebase Permission Error: Please update Firestore Security Rules to allow write access to 'annualReports' collection.");
      } else {
        setError(err?.message || "Failed to save annual report.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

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
            Create Document
          </span>
          <h1 className="text-2xl font-extrabold text-[#2B1F1A] tracking-tight mt-1">
            Add New Annual Report
          </h1>
          <p className="text-xs font-semibold text-[var(--slate)] mt-0.5">
            Enter period year and upload PDF document from PC or paste cloud link.
          </p>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 p-4 rounded-2xl text-xs font-bold space-y-1">
            <p className="font-extrabold text-sm text-rose-900 flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 text-rose-600 inline" /> Firebase Security Rule Notice
            </p>
            <p>{error}</p>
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
                placeholder="Financial year / Period"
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
              {isSubmitting ? "Saving Report..." : "Save Annual Report"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
