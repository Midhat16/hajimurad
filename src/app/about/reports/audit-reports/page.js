import React from "react";
import AboutReportsClient from "@/components/AboutReportsClient";

export const metadata = {
  title: "Audit Reports | Haji Murad Eye Hospital Trust Gujranwala",
  description:
    "Official chartered accountant audited financial statements, statutory compliance, and trust governance audit publications of Haji Murad Eye Hospital Trust Gujranwala.",
};

export default function AboutAuditReportsPage() {
  return (
    <AboutReportsClient
      docType="audit"
      eyebrow="Financial & Statutory Publications"
      heading="Audit Reports"
      subtext="Official chartered accountant audited financial statements, statutory compliance, and trust governance audit publications."
      sectionTitle="Published Audit Reports"
      emptyTitle="No Audit Reports Published Yet"
      emptyText="Audit reports will appear here as soon as they are published by the management."
    />
  );
}
