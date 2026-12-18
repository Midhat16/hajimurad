import React from "react";
import AboutReportsClient from "@/components/AboutReportsClient";

export const metadata = {
  title: "Audit Reports | Haji Murad Eye Hospital Trust Gujranwala",
  description:
    "Official chartered accountant audited financial statements, statutory compliance, and trust governance audit publications of Haji Murad Eye Hospital Trust Gujranwala.",
};

export default function AboutAuditReportsPage() {
  return (
    <AboutReportsClient docType="audit" />
  );
}
