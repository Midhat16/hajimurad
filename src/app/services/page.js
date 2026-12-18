import React, { Suspense } from "react";
import Services from "@/components/Services";
import PageLoading from "@/components/PageLoading";

export const metadata = {
  title: "Haji Murad Eye Hospital Trust Gujranwala | Eye Care Services & Cataract Surgery Gujranwala",
  description:
    "Comprehensive eye care services in Gujranwala including micro-incision cataract surgery (Phaco), LASIK, retina surgery, cornea care, and glaucoma treatment.",
};

export default function ServicesPage() {
  return (
    <Suspense
      fallback={<PageLoading labelKey="services.loading" />}
    >
      <Services />
    </Suspense>
  );
}
