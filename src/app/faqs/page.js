import React from "react";
import FaqsClient from "@/components/FaqsClient";

// /faqs is a short-URL alias of /about/faqs (same client component, single
// source of content). The canonical tag points search engines at the
// primary /about/faqs URL so the two routes are not treated as duplicate
// content.
export const metadata = {
  title: "Haji Murad Eye Hospital Trust Gujranwala | Eye Care FAQs & Patient Guide Gujranwala",
  description:
    "Find answers to common questions about appointment booking, cataract surgery costs, OPD timings, and eye tests at Haji Murad Eye Hospital Gujranwala.",
  alternates: {
    canonical: "/about/faqs",
  },
};

export default function FAQsPage() {
  return <FaqsClient />;
}
