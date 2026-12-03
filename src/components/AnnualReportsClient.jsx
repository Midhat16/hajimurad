"use client";

import React, { useState, useEffect } from "react";
import { collection, onSnapshot, query, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { FileText } from "lucide-react";
import { motion } from "framer-motion";

function ReportCard({ report, index }) {
  const title = (report.title && report.title.trim()) || report.year || "Annual Audit";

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

export default function AnnualReportsClient() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);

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

  return (
    <main className="min-h-screen bg-[var(--fog)] pb-0 font-sans">
      {/* Top Banner */}
      <section className="bg-[#1E1433] text-white py-6 sm:py-8 px-4 sm:px-6 lg:px-8 relative overflow-hidden mb-6 shadow-md">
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

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {loading ? (
          <div className="bg-white rounded-none p-16 text-center border border-[var(--line)] shadow-sm max-w-md mx-auto">
            <div className="w-10 h-10 border-4 border-[var(--iris)] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-xs font-extrabold text-[#2B1F1A] uppercase tracking-wider">Loading Annual Reports...</p>
          </div>
        ) : reports.length === 0 ? (
          <div className="bg-white rounded-none p-12 text-center border border-[var(--line)] shadow-sm space-y-3 max-w-lg mx-auto">
            <FileText className="w-12 h-12 text-slate-300 mx-auto" />
            <h3 className="text-lg font-extrabold text-[#2B1F1A]">No Annual Reports Published Yet</h3>
            <p className="text-xs text-slate-500 font-medium">
              Annual reports will appear here as soon as they are published by the management.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {reports.map((report, idx) => (
              <ReportCard key={report.id} report={report} index={idx} />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
