"use client";

import React, { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { MessageCircle } from "lucide-react";
import { db } from "@/lib/firebase";
import { getPublicWhatsAppUrl } from "@/lib/whatsappHelper";
import { useLanguage } from "@/lib/language/LanguageProvider";

export default function FloatingWhatsAppButton() {
  const { t } = useLanguage();
  const [whatsappNumber, setWhatsappNumber] = useState(
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || ""
  );

  useEffect(() => {
    const unsubscribe = onSnapshot(
      doc(db, "siteContent", "contactInfo"),
      (snapshot) => {
        const configuredNumber = snapshot.exists()
          ? snapshot.data().whatsappNumber || ""
          : "";
        setWhatsappNumber(
          configuredNumber || process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || ""
        );
      },
      (error) => {
        console.warn("FloatingWhatsAppButton contactInfo error:", error);
      }
    );
    return () => unsubscribe();
  }, []);

  const whatsappUrl = getPublicWhatsAppUrl(whatsappNumber, t("whatsapp.message"));
  if (!whatsappUrl) return null;

  return (
    <a
      href={whatsappUrl}
      aria-label={t("whatsapp.chatAria")}
      title={t("whatsapp.chat")}
      className="fixed right-4 bottom-24 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-2xl ring-4 ring-white/80 transition-transform hover:scale-105 focus:outline-none focus:ring-4 focus:ring-emerald-300 active:scale-95 md:right-6 md:bottom-6"
    >
      <MessageCircle className="h-7 w-7" aria-hidden="true" />
      <span className="sr-only">{t("whatsapp.chat")}</span>
    </a>
  );
}
