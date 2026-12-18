import React from "react";
import AboutTabs from "@/components/AboutTabs";
import CertificatesBanner from "@/components/CertificatesBanner";

export const metadata = {
  title: "Certificates and Affiliations | Haji Murad Eye Hospital Trust Gujranwala",
  description:
    "View official accreditations, certifications, and institutional affiliations of Haji Murad Eye Hospital Trust Gujranwala.",
};

export default function CertificatesPage() {
  return (
    <main className="min-h-screen bg-[var(--fog)] pb-12 font-sans">
      <CertificatesBanner />

      <AboutTabs standalone />
    </main>
  );
}
