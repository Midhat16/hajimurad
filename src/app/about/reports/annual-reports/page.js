import React from "react";
import AboutReportsClient from "@/components/AboutReportsClient";

export const metadata = {
  title: "Annual Reports | Haji Murad Eye Hospital Trust Gujranwala",
  description:
    "Transparent hospital performance, surgical outcomes, financial statements, and welfare progress reports of Haji Murad Eye Hospital Trust Gujranwala.",
};

export default function AboutAnnualReportsPage() {
  return (
    <AboutReportsClient docType="annual"
      showCertificates />
  );
}
