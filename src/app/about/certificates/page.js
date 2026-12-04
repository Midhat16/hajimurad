import React from "react";
import { Award } from "lucide-react";
import AboutTabs from "@/components/AboutTabs";

export const metadata = {
  title: "Certificates and Affiliations | Haji Murad Eye Hospital Trust Gujranwala",
  description:
    "View official accreditations, certifications, and institutional affiliations of Haji Murad Eye Hospital Trust Gujranwala.",
};

export default function CertificatesPage() {
  return (
    <main className="min-h-screen bg-[var(--fog)] pb-12 font-sans">
      {/* Top Banner */}
      <section className="bg-[#1E1433] text-white py-6 sm:py-8 px-4 sm:px-6 lg:px-8 relative overflow-hidden shadow-md">
        <div className="absolute right-0 top-0 w-96 h-96 bg-white/5 rounded-full blur-3xl pointer-events-none" />
        <div className="max-w-7xl mx-auto relative z-10 text-center space-y-4">
          <span className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-widest text-[#5EEAD4] bg-white/10 px-4 py-1.5 rounded-full border border-white/10">
            <Award className="w-4 h-4" /> Accreditations &amp; Recognition
          </span>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight leading-tight max-w-3xl mx-auto">
            Certificates and Affiliations
          </h1>
          <p className="text-xs sm:text-base text-slate-200 max-w-2xl mx-auto font-medium leading-relaxed">
            Official hospital recognitions, regulatory certifications, and institutional affiliations.
          </p>
        </div>
      </section>

      <AboutTabs standalone />
    </main>
  );
}
