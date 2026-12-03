"use client";

import React, { useState, useEffect } from "react";
import { collection, onSnapshot, query, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { FileText, Award } from "lucide-react";
import { motion } from "framer-motion";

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
  const title = (report.title && report.title.trim()) || report.year || "Report";

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.05 }}
      className="max-w-[230px] w-full mx-auto sm:max-w-none"
    >
      <a
        href={report.fileUrl ? `/media/view?url=${encodeURIComponent(report.fileUrl)}` : "#"}
        target="_blank"
        rel="noopener noreferrer"
        className="aspect-square w-full bg-white rounded-2xl overflow-hidden border border-[var(--line)] shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col items-center justify-center p-5 text-center gap-3.5 group cursor-pointer"
      >
        <div className="w-14 h-14 rounded-2xl bg-[#1E1433]/5 text-[var(--iris)] group-hover:bg-[var(--ink)] group-hover:text-white flex items-center justify-center transition-colors duration-300 flex-shrink-0">
          <FileText className="w-7 h-7" />
        </div>
        <span className="text-sm sm:text-base font-extrabold text-[#2B1F1A] leading-snug line-clamp-3">
          {title}
        </span>
      </a>
    </motion.div>
  );
}

function CertificateCard({ cert, index }) {
  const title = (cert.title && cert.title.trim()) || cert.year || "Certificate";

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.05 }}
      className="max-w-[230px] w-full mx-auto sm:max-w-none"
    >
      <a
        href={cert.fileUrl ? `/media/view?url=${encodeURIComponent(cert.fileUrl)}` : "#"}
        target="_blank"
        rel="noopener noreferrer"
        className="aspect-square w-full bg-white rounded-2xl overflow-hidden border border-[var(--line)] shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col items-center justify-center p-5 text-center gap-3.5 group cursor-pointer"
      >
        <div className="w-14 h-14 rounded-2xl bg-[#1E1433]/5 text-[var(--iris)] group-hover:bg-[var(--ink)] group-hover:text-white flex items-center justify-center transition-colors duration-300 flex-shrink-0">
          <Award className="w-7 h-7" />
        </div>
        <span className="text-sm sm:text-base font-extrabold text-[#2B1F1A] leading-snug line-clamp-3">
          {title}
        </span>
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
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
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
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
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
