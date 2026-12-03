import React from "react";
import AboutReportsClient from "@/components/AboutReportsClient";

export const metadata = {
  title: "Annual Reports | Haji Murad Eye Hospital Trust Gujranwala",
  description:
    "Transparent hospital performance, surgical outcomes, financial statements, and welfare progress reports of Haji Murad Eye Hospital Trust Gujranwala.",
};

export default function AboutAnnualReportsPage() {
  return (
    <AboutReportsClient
      docType="annual"
      eyebrow="Hospital Publications"
      heading="Annual Reports"
      subtext="Transparent hospital performance, surgical outcomes, financial statements, and welfare progress reports."
      sectionTitle="Published Annual Reports"
      emptyTitle="No Annual Reports Published Yet"
      emptyText="Annual reports will appear here as soon as they are published by the management."
      showCertificates
    />
  );
}
