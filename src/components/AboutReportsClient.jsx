"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { collection, onSnapshot, query, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { FileText, Award, Eye } from "lucide-react";
import { motion } from "framer-motion";

function getCoverImageUrl(fileUrl) {
  if (!fileUrl) return "";
  if (fileUrl.includes("/image/upload/")) {
    return fileUrl
      .replace("/image/upload/", "/image/upload/pg_1/")
      .replace(/\.pdf$/i, ".jpg");
  }
  return "";
}

// Documents saved before docType existed are Annual Reports.
function getDocType(doc) {
  return doc.docType === "audit" || doc.docType === "certificate"
    ? doc.docType
    : "annual";
}

// Filter category: explicit category field, falling back to the year/period.
function getCategory(doc) {
  return (doc.category && doc.category.trim()) || doc.year || doc.title || "Report";
}

function ReportCard({ report, index }) {
  const [imgError, setImgError] = useState(false);
  const coverUrl = getCoverImageUrl(report.fileUrl);
  const showCover = coverUrl && !imgError;
  const category = getCategory(report);
  const heading = report.title || report.year || category;

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.05 }}
      className="mb-2.5"
    >
      <a
        href={report.fileUrl ? `/media/view?url=${encodeURIComponent(report.fileUrl)}` : "#"}
        target="_blank"
        rel="noopener noreferrer"
        className="bg-white rounded-none overflow-hidden border border-[var(--line)] shadow-md hover:shadow-2xl transition-all duration-300 flex flex-col group cursor-pointer h-full"
      >
        {/* Top Cover Thumbnail / Fallback Header */}
        <div className="relative w-full aspect-[3/4] bg-slate-100 border-b border-slate-100 overflow-hidden flex items-center justify-center">
          {showCover ? (
            <Image
              src={coverUrl}
              alt={heading}
              width={300}
              height={400}
              loading="lazy"
              decoding="async"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
          ) : (
            <div className="w-full h-full bg-[#0F172A] p-6 flex flex-col items-center justify-center text-center text-white relative overflow-hidden">
              <div className="absolute right-0 bottom-0 w-32 h-32 bg-white/5 rounded-full blur-2xl pointer-events-none" />
              <FileText className="w-16 h-16 text-[#5EEAD4] mb-3 opacity-90 group-hover:scale-110 transition-transform duration-300" />
              <span className="text-sm font-extrabold uppercase tracking-widest text-white">
                {heading}
              </span>
              <span className="text-xs text-slate-400 font-semibold mt-1">PDF Document</span>
            </div>
          )}
        </div>

        {/* Category Badge + View Report */}
        <div className="p-4 flex flex-col items-center justify-center gap-3 bg-white">
          <span className="text-sm font-extrabold uppercase tracking-wider text-[#2B1F1A] bg-[var(--fog)] px-4 py-2 border border-[var(--line)] text-center">
            {category}
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-white bg-[var(--ink)] group-hover:bg-[var(--iris-dark)] px-4 py-2 transition-colors">
            <Eye className="w-3.5 h-3.5" /> View Report
          </span>
        </div>
      </a>
    </motion.div>
  );
}

function CertificateCard({ cert, index }) {
  const [imgError, setImgError] = useState(false);
  const coverUrl = getCoverImageUrl(cert.fileUrl);
  const showCover = coverUrl && !imgError;
  const title = cert.title || cert.year || "Certificate";
  const issuer = (cert.category && cert.category.trim()) || "";

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.05 }}
      className="mb-2.5"
    >
      <a
        href={cert.fileUrl ? `/media/view?url=${encodeURIComponent(cert.fileUrl)}` : "#"}
        target="_blank"
        rel="noopener noreferrer"
        className="bg-white rounded-none overflow-hidden border border-[var(--line)] shadow-md hover:shadow-2xl transition-all duration-300 flex flex-col group cursor-pointer h-full"
      >
        {/* Top Cover Thumbnail / Fallback Header */}
        <div className="relative w-full aspect-[3/4] bg-slate-100 border-b border-slate-100 overflow-hidden flex items-center justify-center">
          {showCover ? (
            <Image
              src={coverUrl}
              alt={title}
              width={300}
              height={400}
              loading="lazy"
              decoding="async"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
          ) : (
            <div className="w-full h-full bg-[#0F172A] p-6 flex flex-col items-center justify-center text-center text-white relative overflow-hidden">
              <div className="absolute right-0 bottom-0 w-32 h-32 bg-white/5 rounded-full blur-2xl pointer-events-none" />
              <Award className="w-16 h-16 text-[#5EEAD4] mb-3 opacity-90 group-hover:scale-110 transition-transform duration-300" />
              <span className="text-sm font-extrabold uppercase tracking-widest text-white">
                {title}
              </span>
              <span className="text-xs text-slate-400 font-semibold mt-1">Certificate</span>
            </div>
          )}
        </div>

        {/* Title + Issuer + View Document */}
        <div className="p-4 flex flex-col items-center justify-center gap-2 bg-white text-center">
          <span className="text-sm font-extrabold text-[#2B1F1A] leading-snug">
            {title}
          </span>
          {issuer && (
            <span className="text-[11px] font-semibold text-slate-500">{issuer}</span>
          )}
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-white bg-[var(--ink)] group-hover:bg-[var(--iris-dark)] px-4 py-2 transition-colors mt-1">
            <Eye className="w-3.5 h-3.5" /> View Document
          </span>
        </div>
      </a>
    </motion.div>
  );
}

export default function AboutReportsClient({
  docType = "annual",
  eyebrow,
  heading,
  subtext,
  sectionTitle,
  emptyTitle,
  emptyText,
  showCertificates = false,
}) {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState("All");

  useEffect(() => {
    const q = query(collection(db, "annualReports"), orderBy("order", "asc"));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setDocuments(list);
        setLoading(false);
      },
      (err) => {
        console.warn("Reports snapshot fallback:", err);
        const unsubFallback = onSnapshot(
          collection(db, "annualReports"),
          (snap) => {
            const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
            setDocuments(list);
            setLoading(false);
          },
          (e) => {
            console.warn("Reports fallback notice:", e);
            setLoading(false);
          }
        );
        return () => unsubFallback();
      }
    );

    return () => unsub();
  }, []);

  const pageDocs = documents.filter((d) => getDocType(d) === docType);
  const certificates = showCertificates
    ? documents.filter((d) => getDocType(d) === "certificate")
    : [];

  const categories = ["All"];
  pageDocs.forEach((d) => {
    const cat = getCategory(d);
    if (!categories.includes(cat)) categories.push(cat);
  });

  const visibleDocs =
    activeCategory === "All"
      ? pageDocs
      : pageDocs.filter((d) => getCategory(d) === activeCategory);

  return (
    <main className="min-h-screen bg-[var(--fog)] pb-16 font-sans">
      {/* Top Banner */}
      <section className="bg-[#1E1433] text-white py-6 sm:py-8 px-4 sm:px-6 lg:px-8 relative overflow-hidden mb-6 shadow-md">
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

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {loading ? (
          <div className="bg-white rounded-none p-16 text-center border border-[var(--line)] shadow-sm max-w-md mx-auto">
            <div className="w-10 h-10 border-4 border-[var(--iris)] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-xs font-extrabold text-[#2B1F1A] uppercase tracking-wider">Loading {heading}...</p>
          </div>
        ) : pageDocs.length === 0 ? (
          <div className="bg-white rounded-none p-12 text-center border border-[var(--line)] shadow-sm space-y-3 max-w-lg mx-auto">
            <FileText className="w-12 h-12 text-slate-300 mx-auto" />
            <h3 className="text-lg font-extrabold text-[#2B1F1A]">{emptyTitle}</h3>
            <p className="text-xs text-slate-500 font-medium">{emptyText}</p>
          </div>
        ) : (
          <section className="space-y-6">
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#2B1F1A] tracking-tight flex items-center gap-2.5">
              <FileText className="w-6 h-6 text-[var(--iris)]" /> {sectionTitle}
            </h2>

            {/* Category Filters */}
            <div className="flex flex-wrap items-center gap-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`px-4 py-2 rounded-full text-xs font-extrabold uppercase tracking-wider border transition-all cursor-pointer ${
                    activeCategory === cat
                      ? "bg-[var(--ink)] text-white border-[var(--ink)] shadow-md"
                      : "bg-white text-[#2B1F1A] border-[var(--line)] hover:border-[var(--ink)]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {visibleDocs.length === 0 ? (
              <div className="bg-white rounded-none p-10 text-center border border-[var(--line)] shadow-sm">
                <p className="text-xs text-slate-500 font-semibold">
                  No documents published in this category yet.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                {visibleDocs.map((report, idx) => (
                  <ReportCard key={report.id} report={report} index={idx} />
                ))}
              </div>
            )}
          </section>
        )}

        {/* Accreditations & Certifications (Annual Reports page only) */}
        {!loading && certificates.length > 0 && (
          <section className="space-y-6">
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#2B1F1A] tracking-tight flex items-center gap-2.5">
              <Award className="w-6 h-6 text-[var(--iris)]" /> Accreditations &amp; Certifications
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
              {certificates.map((cert, idx) => (
                <CertificateCard key={cert.id} cert={cert} index={idx} />
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
