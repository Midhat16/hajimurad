"use client";

import React, { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import dynamic from "next/dynamic";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import LanguageProvider from "@/lib/language/LanguageProvider";

const AppointmentModal = dynamic(() => import("@/components/AppointmentModal"), {
  ssr: false,
});
const EveningServicesPopup = dynamic(() => import("@/components/EveningServicesPopup"), {
  ssr: false,
});
const MobileBottomBar = dynamic(() => import("@/components/MobileBottomBar"), {
  ssr: false,
});
const FloatingWhatsAppButton = dynamic(
  () => import("@/components/FloatingWhatsAppButton"),
  { ssr: false }
);
const AnalyticsScripts = dynamic(() => import("@/components/AnalyticsScripts"), {
  ssr: false,
});

export default function PublicLayoutWrapper({ children }) {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isPortalRoute =
    pathname?.startsWith("/admin") ||
    pathname === "/doctor/login" ||
    pathname?.startsWith("/doctor/");

  if (isPortalRoute) {
    // Admin/doctor stay English LTR: no LanguageProvider here, and
    // LanguageProvider's cleanup resets <html> when leaving public pages.
    return <>{children}</>;
  }

  if (pathname === "/media/view" || pathname?.startsWith("/media/view")) {
    // Standalone PDF viewer: language context for its chrome only, no
    // navbar/footer/bottom bar. The PDF itself stays as uploaded.
    return <LanguageProvider>{children}</LanguageProvider>;
  }

  return (
    <LanguageProvider>
      <Navbar />
      <main suppressHydrationWarning className="flex-1 overflow-x-clip overflow-y-visible w-full max-w-full relative" style={{ overflowX: "clip", overflowY: "visible" }}>{children}</main>
      <Footer />
      {mounted && (
        <>
          <MobileBottomBar />
          <FloatingWhatsAppButton />
          <AppointmentModal />
          <EveningServicesPopup />
          <AnalyticsScripts />
        </>
      )}
    </LanguageProvider>
  );
}
