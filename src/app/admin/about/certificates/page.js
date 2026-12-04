"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, ExternalLink } from "lucide-react";
import AboutTabsManager from "@/components/admin/AboutTabsManager";

export default function AdminAboutCertificatesPage() {
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin/about"
          className="inline-flex items-center gap-2 text-xs font-extrabold text-[#2B1F1A] hover:text-[var(--iris)] transition-colors bg-white px-4 py-2 rounded-xl border border-[var(--line)] shadow-xs"
        >
          <ArrowLeft className="w-4 h-4" /> Back to About &amp; Messages
        </Link>

        <Link
          href="/about/certificates"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--ink)] hover:text-[var(--iris)] transition-colors bg-white px-4 py-2 rounded-xl border border-[var(--line)] shadow-xs"
        >
          View Public Page <ExternalLink className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="border-b border-[var(--line)] pb-4">
        <span className="text-[10px] font-black uppercase tracking-widest text-[var(--iris)] bg-[var(--fog)] px-2.5 py-0.5 rounded-md border border-[var(--line)]">
          Accreditations &amp; Recognition
        </span>
        <h1 className="text-2xl font-extrabold text-[#2B1F1A] tracking-tight mt-1">
          Certificates &amp; Affiliations
        </h1>
        <p className="text-xs font-semibold text-[var(--slate)] mt-0.5">
          Manage certificates, affiliations, PDFs, images, videos, and web links shown on the public Certificates &amp; Affiliations page (/about/certificates).
        </p>
      </div>

      <AboutTabsManager />
    </div>
  );
}
