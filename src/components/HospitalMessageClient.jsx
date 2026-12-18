"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { UserCheck, ShieldCheck, HeartPulse, Award, Building2, User, Sparkles, ChevronRight, Quote } from "lucide-react";
import { motion } from "framer-motion";
import { Noto_Nastaliq_Urdu } from "next/font/google";
import MessageSidebarStickyWrapper from "./MessageSidebarStickyWrapper";
import { useLanguage } from "@/lib/language/LanguageProvider";
import { translate } from "@/lib/language/core.mjs";

const notoNastaliq = Noto_Nastaliq_Urdu({
  subsets: ["arabic"],
  weight: ["400", "700"],
  display: "swap",
  fallback: ["serif", "system-ui"],
});

const DEFAULT_LATE_CHAIRMAN_URDU = `حاجی مراد ٹرسٹ آئی ہسپتال کے قیام کا بنیادی مقصد انسانیت کی خدمت اور قابلِ علاج اندھے پن کا خاتمہ ہے۔ 1980 سے ہم مریضوں کو جدید ترین سہولیات، عالمی معیار کے آپریشن اور مخلصانہ نگہداشت فراہم کر رہے ہیں۔

ہمارا منشور ہے کہ کوئی بھی شخص مالی تنگدستی کی وجہ سے آنکھوں کے علاج اور بینائی کی نعمت سے محروم نہ رہے۔ ان شاء اللہ یہ ہسپتال آنے والے وقت میں مزید جدید ٹیکنالوجی اور اعلیٰ ترین معیارِ صحت کے ساتھ عوام کی خدمت جاری رکھے گا۔`;

const DEFAULT_CHAIRMAN_URDU = `بسم اللہ الرحمٰن الرحیم

ہمارا عزم آنکھوں کی عالمی معیار کی دیکھ بھال ہر فرد تک پہنچانا ہے۔ حاجی مراد آئی ہسپتال جدید ترین فیمٹو لیزر، موتیابند سرجری اور جدید ڈائیگنوسٹکس کے ساتھ مریضوں کو بہترین اور باوقار علاج فراہم کر رہا ہے۔

ہم جدید طب اور ہمدردانہ دیکھ بھال کا حسین امتزاج پیش کرتے ہیں تاکہ ہر مریض بینائی کی نعمت سے دوبارہ لطف اندوز ہو سکے۔`;

const DEFAULT_ADMIN_URDU = `بسم اللہ الرحمٰن الرحیم

حاجی مراد ٹرسٹ آئی ہسپتال میں انتظامیہ کا اولین مقصد تمام مریضوں کو منظم، بروقت اور اعلیٰ ترین طبی سہولیات کی فراہمی کو یقینی بنانا ہے۔

ہم جدید ترین ڈائیگنوسٹک آلات، اسٹیٹ آف دی آرٹ آپریشن تھیٹرز اور تربیت یافتہ پیرامیڈیکل سٹاف کے ذریعے انتظامی امور کو شفاف اور موثر بناتے ہیں۔ ہماری ترجیح مریضوں کا اطمینان، باوقار دیکھ بھال اور بغیر کسی تاخیر کے علاج کی سہولت فراہم کرنا ہے۔`;

const MENU_ITEMS = [
  { id: "late-chairman-message", labelKey: "messages.lateChairman", badgeKey: "messages.foundingVision", icon: UserCheck },
  { id: "chairman-message", labelKey: "messages.chairman", badgeKey: "messages.leadershipVision", icon: Award },
  { id: "admin-message", labelKey: "messages.admin", badgeKey: "messages.managementVision", icon: Building2 },
];

export default function HospitalMessageClient() {
  const { t, lang, pick } = useLanguage();
  const [activeSection, setActiveSection] = useState("late-chairman-message");
  const [loading, setLoading] = useState(false);

  const [lateChairmanData, setLateChairmanData] = useState({
    name: "Haji Murad Ali (Late)",
    designation: "Founder & Late Chairman, Haji Murad Eye Hospital Trust Gujranwala",
    message: DEFAULT_LATE_CHAIRMAN_URDU,
    imageUrl: "/images/chairman.jpg",
    nameUr: "",
    designationUr: "",
  });
  const [chairmanData, setChairmanData] = useState({
    name: "Dr. Zafar Iqbal",
    designation: "Chairman, Haji Murad Eye Hospital Trust Gujranwala",
    message: DEFAULT_CHAIRMAN_URDU,
    imageUrl: "/images/avatar-placeholder.svg",
    nameUr: "",
    designationUr: "",
  });
  const [adminData, setAdminData] = useState({
    name: "Hospital Administrator",
    designation: "Administrator, Haji Murad Eye Hospital Trust Gujranwala",
    message: DEFAULT_ADMIN_URDU,
    imageUrl: "/images/avatar-placeholder.svg",
    nameUr: "",
    designationUr: "",
  });

  // Subscribe to Firestore content updates
  useEffect(() => {
    let count = 0;
    const markLoaded = () => {
      count++;
      if (count >= 3) setLoading(false);
    };

    // 1. Late Chairman Message (Haji Murad Ali Late)
    const unsubLateChairman = onSnapshot(
      doc(db, "siteContent", "lateChairmanMessage"),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setLateChairmanData({
            name: d.name || "Haji Murad Ali (Late)",
            designation: d.designation ? d.designation.replace(/Haji Murad Trust Eye Hospital/g, "Haji Murad Eye Hospital Trust Gujranwala") : "Founder & Late Chairman, Haji Murad Eye Hospital Trust Gujranwala",
            nameUr: d.nameUr || "",
            designationUr: d.designationUr || "",
            message: d.message || DEFAULT_LATE_CHAIRMAN_URDU,
            imageUrl: d.imageUrl || "/images/chairman.jpg",
          });
        } else {
          setLateChairmanData({
            name: "Haji Murad Ali (Late)",
            designation: "Founder & Late Chairman, Haji Murad Eye Hospital Trust Gujranwala",
            message: DEFAULT_LATE_CHAIRMAN_URDU,
            imageUrl: "/images/chairman.jpg",
            nameUr: "",
            designationUr: "",
          });
        }
        markLoaded();
      },
      () => markLoaded()
    );

    // 2. Chairman Message (Current Chairman)
    const unsubChairman = onSnapshot(
      doc(db, "siteContent", "chairmanMessage"),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setChairmanData({
            name: d.name || "Dr. Zafar Iqbal",
            designation: d.designation ? d.designation.replace(/Haji Murad Trust Eye Hospital/g, "Haji Murad Eye Hospital Trust Gujranwala") : "Chairman, Haji Murad Eye Hospital Trust Gujranwala",
            nameUr: d.nameUr || "",
            designationUr: d.designationUr || "",
            message: d.message || DEFAULT_CHAIRMAN_URDU,
            imageUrl: d.imageUrl || "/images/avatar-placeholder.svg",
          });
        } else {
          setChairmanData({
            name: "Dr. Zafar Iqbal",
            designation: "Chairman, Haji Murad Eye Hospital Trust Gujranwala",
            message: DEFAULT_CHAIRMAN_URDU,
            imageUrl: "/images/avatar-placeholder.svg",
            nameUr: "",
            designationUr: "",
          });
        }
        markLoaded();
      },
      () => markLoaded()
    );

    // 3. Admin Message
    const unsubAdmin = onSnapshot(
      doc(db, "siteContent", "adminsMessage"),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setAdminData({
            name: d.name || "Hospital Administrator",
            designation: d.designation ? d.designation.replace(/Haji Murad Trust Eye Hospital/g, "Haji Murad Eye Hospital Trust Gujranwala") : "Administrator, Haji Murad Eye Hospital Trust Gujranwala",
            nameUr: d.nameUr || "",
            designationUr: d.designationUr || "",
            message: d.message || DEFAULT_ADMIN_URDU,
            imageUrl: d.imageUrl || "/images/avatar-placeholder.svg",
          });
        } else {
          setAdminData({
            name: "Hospital Administrator",
            designation: "Administrator, Haji Murad Eye Hospital Trust Gujranwala",
            message: DEFAULT_ADMIN_URDU,
            imageUrl: "/images/avatar-placeholder.svg",
            nameUr: "",
            designationUr: "",
          });
        }
        markLoaded();
      },
      () => markLoaded()
    );

    return () => {
      unsubLateChairman();
      unsubChairman();
      unsubAdmin();
    };
  }, []);

  // Auto-scroll to section if URL hash exists (e.g. #admin-message)
  useEffect(() => {
    if (loading || typeof window === "undefined") return;
    const hash = window.location.hash ? window.location.hash.replace("#", "") : null;
    if (hash) {
      const targetElem = document.getElementById(hash);
      if (targetElem) {
        setActiveSection(hash);
        setTimeout(() => {
          const yOffset = -100;
          const y = targetElem.getBoundingClientRect().top + window.pageYOffset + yOffset;
          window.scrollTo({ top: y, behavior: "smooth" });
        }, 250);
      }
    }
  }, [loading]);

  // IntersectionObserver to auto-update active sidebar link on scroll
  useEffect(() => {
    const handleObserver = (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          setActiveSection(entry.target.id);
        }
      });
    };

    const observer = new IntersectionObserver(handleObserver, {
      rootMargin: "-20% 0px -60% 0px",
      threshold: 0.1,
    });

    MENU_ITEMS.forEach((item) => {
      const el = document.getElementById(item.id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  // Smooth scroll handler
  const scrollToSection = (id) => {
    setActiveSection(id);
    const element = document.getElementById(id);
    if (element) {
      const yOffset = -100;
      const y = element.getBoundingClientRect().top + window.pageYOffset + yOffset;
      window.scrollTo({ top: y, behavior: "smooth" });
    }
  };

  // Helper to parse Bismillah header
  const parseUrduText = (rawMessage) => {
    const bismillahRegex = /^\s*(بسم\s*اللہ\s*الرحمٰن\s*الرحیم|بسم\s*الله\s*الرحمن\s*الرحيم|بسم\s*اللہ\s*الرحمن\s*الرحیم)/i;
    let bismillahHeader = "بسم اللہ الرحمٰن الرحیم";
    let paragraphs = rawMessage;

    if (bismillahRegex.test(rawMessage)) {
      const firstLineEnd = rawMessage.indexOf("\n");
      if (firstLineEnd !== -1) {
        bismillahHeader = rawMessage.slice(0, firstLineEnd).trim();
        paragraphs = rawMessage.slice(firstLineEnd).trim();
      } else {
        bismillahHeader = rawMessage.trim();
        paragraphs = "";
      }
    }
    return { bismillahHeader, paragraphs };
  };

  // Urdu name/designation from admin fields; known English defaults get
  // dictionary Urdu so the page is not half-English before backfill.
  const localizedPerson = (data, nameKey, designationKey) => ({
    name:
      lang === "ur" && !data.nameUr && data.name === translate("en", nameKey)
        ? t(nameKey)
        : pick(data, "name"),
    designation:
      lang === "ur" && !data.designationUr && data.designation === translate("en", designationKey)
        ? t(designationKey)
        : pick(data, "designation"),
  });
  const lateChairmanPerson = localizedPerson(lateChairmanData, "about.messages.lateChairmanDefaultName", "about.messages.lateChairmanDefaultDesignation");
  const chairmanPerson = localizedPerson(chairmanData, "about.messages.chairmanDefaultName", "about.messages.chairmanDefaultDesignation");
  const adminPerson = localizedPerson(adminData, "about.messages.adminDefaultName", "about.messages.adminDefaultDesignation");

  return (
    <main className="min-h-screen bg-[var(--fog)] pb-4 sm:pb-6 font-sans">
      {/* Top Hero Banner */}
      <section className="bg-[#1E1433] text-white py-6 sm:py-8 px-4 sm:px-6 lg:px-8 relative overflow-hidden mb-6 shadow-md">
        <div className="absolute right-0 top-0 w-96 h-96 bg-white/5 rounded-full blur-3xl pointer-events-none" />
        <div className="max-w-7xl mx-auto relative z-10 text-center space-y-4">
          <span className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-widest text-[#5EEAD4] bg-white/10 px-4 py-1.5 rounded-full border border-white/10">
            <UserCheck className="w-4 h-4" /> {t("about.messages.eyebrow")}
          </span>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight leading-tight max-w-3xl mx-auto">
            {t("nav.leadershipVision")}
          </h1>
          <p className="text-xs sm:text-base text-slate-200 max-w-2xl mx-auto font-medium leading-relaxed">
            {t("about.messages.sub")}
          </p>
        </div>
      </section>

      {/* Mobile Horizontal Section Bar (Flush with Navbar, 0px gap) */}
      <div className="lg:hidden sticky top-[56px] sm:top-[68px] z-40 bg-[var(--fog)] py-3 px-4 border-b border-[var(--line)] shadow-sm mb-8">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {MENU_ITEMS.map((item) => {
            const IconComp = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className={`px-4 py-2 rounded-full text-xs font-extrabold flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer border ${isActive
                  ? "bg-[var(--ink)] text-white border-[var(--ink)] shadow-md scale-105"
                  : "bg-white text-[#2B1F1A] border-[var(--line)] hover:bg-[#F7F3EA]"
                  }`}
              >
                <IconComp className="w-3.5 h-3.5" />
                <span>{t(item.labelKey)}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">

          {/* ================= LEFT STICKY SIDEBAR (DESKTOP) ================= */}
          <MessageSidebarStickyWrapper>
            <div className="bg-white rounded-3xl p-4 xl:p-5 border border-[var(--line)] shadow-lg space-y-3.5">
              <div className="flex items-center gap-2 pb-2.5 border-b border-[var(--line)]">
                <Sparkles className="w-3.5 h-3.5 text-[var(--iris)]" />
                <h3 className="text-[11px] font-black uppercase tracking-wider text-[#2B1F1A]">
                  {t("about.messages.navHeading")}
                </h3>
              </div>

              <div className="space-y-2">
                {MENU_ITEMS.map((item) => {
                  const IconComp = item.icon;
                  const isActive = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => scrollToSection(item.id)}
                      className={`w-full flex items-center justify-between p-2.5 xl:p-3 rounded-2xl text-[11px] xl:text-xs font-extrabold text-start transition-all duration-300 cursor-pointer border ${isActive
                        ? "bg-[var(--ink)] text-white border-[var(--ink)] shadow-md translate-x-0.5 rtl:-translate-x-0.5"
                        : "bg-white text-[#2B1F1A] border-[var(--line)] hover:border-[var(--iris)]/40 hover:bg-[#F7F3EA]"
                        }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${isActive ? "bg-white/20 text-white" : "bg-[var(--fog)] text-[var(--iris)]"
                          }`}>
                          <IconComp className="w-3.5 h-3.5" />
                        </div>
                        <div className="min-w-0">
                          <span className="block truncate">{t(item.labelKey)}</span>
                          <span className={`text-[9.5px] font-bold block truncate ${isActive ? "text-white/80" : "text-slate-400"}`}>
                            {t(item.badgeKey)}
                          </span>
                        </div>
                      </div>
                      <ChevronRight className={`w-3.5 h-3.5 shrink-0 transition-transform rtl:-scale-x-100 ${isActive ? "translate-x-0.5 rtl:-translate-x-0.5" : "opacity-40"}`} />
                    </button>
                  );
                })}
              </div>
            </div>
          </MessageSidebarStickyWrapper>

          {/* ================= RIGHT MAIN CONTENT AREA (3 SECTIONS IN ONE PAGE) ================= */}
          <div className="lg:col-span-9 space-y-8 mb-2 sm:mb-4">
            {loading ? (
              <div className="bg-white rounded-3xl p-8 border border-[var(--line)] shadow-xl space-y-6 animate-pulse">
                <div className="h-8 bg-slate-200 rounded-xl w-1/3 mx-auto" />
                <div className="h-48 w-44 bg-slate-200 rounded-2xl mx-auto" />
                <div className="h-6 bg-slate-200 rounded-lg w-1/2 mx-auto" />
                <div className="h-4 bg-slate-200 rounded-lg w-1/3 mx-auto" />
                <div className="space-y-3 pt-6">
                  <div className="h-4 bg-slate-200 rounded w-full" />
                  <div className="h-4 bg-slate-200 rounded w-5/6 mx-auto" />
                  <div className="h-4 bg-slate-200 rounded w-4/6 mx-auto" />
                </div>
              </div>
            ) : (
              <>
                {/* ---------------- SECTION 1: LATE CHAIRMAN'S MESSAGE ---------------- */}
                <motion.section
                  id="late-chairman-message"
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5 }}
                  className="bg-white rounded-3xl p-6 sm:p-10 border border-[var(--line)] shadow-xl relative overflow-hidden space-y-8 scroll-mt-28 mb-[10px]"
                >
                  <div className="flex items-center justify-between border-b border-[var(--line)] pb-4">
                    <span className="bg-amber-100 text-amber-900 border border-amber-300 px-3.5 py-1 rounded-full text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-xs">
                      <Award className="w-3.5 h-3.5 text-amber-700" /> {t("messages.foundingVision")}
                    </span>
                  </div>

                  {/* Profile Card Header (Centered Photo + Stacked Details) */}
                  <div className="flex flex-col items-center justify-center text-center gap-4 bg-[var(--fog)] p-6 sm:p-8 rounded-2xl border border-[var(--line)]">
                    <div className="relative w-44 sm:w-52 aspect-[3/4] rounded-2xl overflow-hidden border-2 border-[var(--iris)] shadow-md flex-shrink-0 bg-[#0c4b8e] mx-auto">
                      <Image
                        src={lateChairmanData.imageUrl}
                        alt={lateChairmanPerson.name}
                        fill
                        className="object-cover object-top"
                      />
                    </div>
                    <div className="text-center space-y-1.5 max-w-lg mx-auto">
                      <h2 className="text-2xl sm:text-3xl font-black text-[#0A192F] tracking-tight">
                        {lateChairmanPerson.name}
                      </h2>
                      <p className="text-xs sm:text-sm font-extrabold text-[#0C2340] uppercase tracking-wide">
                        {lateChairmanPerson.designation}
                      </p>
                      <p className="text-xs sm:text-sm text-[#1E293B] font-medium leading-relaxed">
                        {t("about.messages.lateChairmanBlurb")}
                      </p>
                    </div>
                  </div>

                  {/* Message Content in Urdu */}
                  {(() => {
                    const { bismillahHeader, paragraphs } = parseUrduText(lateChairmanData.message);
                    return (
                      <div className="space-y-6 text-right" dir="rtl">
                        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-center">
                          <p className={`${notoNastaliq.className} text-base sm:text-lg text-emerald-800 font-bold leading-loose`}>
                            {bismillahHeader}
                          </p>
                        </div>

                        <div className="space-y-4 text-slate-800">
                          {paragraphs.split("\n\n").map((para, idx) => (
                            <p key={idx} className={`${notoNastaliq.className} text-xs sm:text-sm lg:text-base font-normal leading-[2.0] tracking-normal text-justify`}>
                              {para}
                            </p>
                          ))}
                        </div>

                        {/* Red Left-Aligned Signature Sign-off Block */}
                        <div className="pt-6 border-t border-slate-100 flex justify-start text-start" dir={lang === "ur" ? "rtl" : "ltr"}>
                          <div className="text-start font-extrabold text-red-600 space-y-0.5 leading-snug">
                            <p className="text-base sm:text-lg tracking-tight font-extrabold text-red-600">
                              {lateChairmanPerson.name}
                            </p>
                            <p className="text-xs sm:text-sm font-bold text-red-600">
                              {lateChairmanPerson.designation}
                            </p>
                            <p className="text-xs sm:text-sm font-extrabold text-red-600">
                              {t("brand.full")}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </motion.section>


                {/* ---------------- SECTION 2: CHAIRMAN'S MESSAGE ---------------- */}
                <motion.section
                  id="chairman-message"
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5 }}
                  className="bg-white rounded-3xl p-6 sm:p-10 border border-[var(--line)] shadow-xl relative overflow-hidden space-y-8 scroll-mt-28 mb-[10px]"
                >
                  <div className="flex items-center justify-between border-b border-[var(--line)] pb-4">
                    <span className="bg-indigo-100 text-indigo-900 border border-indigo-300 px-3.5 py-1 rounded-full text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-xs">
                      <UserCheck className="w-3.5 h-3.5 text-indigo-700" /> {t("about.messages.chairmanBadge")}
                    </span>
                    <span className="text-xs font-extrabold text-slate-400">{t("about.messages.currentLeadership")}</span>
                  </div>

                  {/* Profile Card Header (Centered Photo + Stacked Details) */}
                  <div className="flex flex-col items-center justify-center text-center gap-4 bg-[var(--fog)] p-6 sm:p-8 rounded-2xl border border-[var(--line)]">
                    <div className="relative w-44 sm:w-52 aspect-[3/4] rounded-2xl overflow-hidden border-2 border-[var(--ink)] shadow-md flex-shrink-0 bg-[#0c4b8e] mx-auto">
                      <Image
                        src={chairmanData.imageUrl}
                        alt={chairmanPerson.name}
                        fill
                        className="object-cover object-top"
                      />
                    </div>
                    <div className="text-center space-y-1.5 max-w-lg mx-auto">
                      <h2 className="text-2xl sm:text-3xl font-black text-[#0A192F] tracking-tight">
                        {chairmanPerson.name}
                      </h2>
                      <p className="text-xs sm:text-sm font-extrabold text-[#0C2340] uppercase tracking-wide">
                        {chairmanPerson.designation}
                      </p>
                      <p className="text-xs sm:text-sm text-[#1E293B] font-medium leading-relaxed">
                        {t("about.messages.chairmanBlurb")}
                      </p>
                    </div>
                  </div>

                  {/* Message Content in Urdu */}
                  {(() => {
                    const { bismillahHeader, paragraphs } = parseUrduText(chairmanData.message);
                    return (
                      <div className="space-y-6 text-right" dir="rtl">
                        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-center">
                          <p className={`${notoNastaliq.className} text-base sm:text-lg text-emerald-800 font-bold leading-loose`}>
                            {bismillahHeader}
                          </p>
                        </div>

                        <div className="space-y-4 text-slate-800">
                          {paragraphs.split("\n\n").map((para, idx) => (
                            <p key={idx} className={`${notoNastaliq.className} text-xs sm:text-sm lg:text-base font-normal leading-[2.0] tracking-normal text-justify`}>
                              {para}
                            </p>
                          ))}
                        </div>

                        {/* Red Left-Aligned Signature Sign-off Block */}
                        <div className="pt-6 border-t border-slate-100 flex justify-start text-start" dir={lang === "ur" ? "rtl" : "ltr"}>
                          <div className="text-start font-extrabold text-red-600 space-y-0.5 leading-snug">
                            <p className="text-base sm:text-lg tracking-tight font-extrabold text-red-600">
                              {chairmanPerson.name}
                            </p>
                            <p className="text-xs sm:text-sm font-bold text-red-600">
                              {chairmanPerson.designation}
                            </p>
                            <p className="text-xs sm:text-sm font-extrabold text-red-600">
                              {t("brand.full")}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </motion.section>


                {/* ---------------- SECTION 3: ADMIN'S MESSAGE ---------------- */}
                <motion.section
                  id="admin-message"
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5 }}
                  className="bg-white rounded-3xl p-6 sm:p-10 border border-[var(--line)] shadow-xl relative overflow-hidden space-y-8 scroll-mt-28 mb-[10px]"
                >
                  <div className="flex items-center justify-between border-b border-[var(--line)] pb-4">
                    <span className="bg-teal-100 text-teal-900 border border-teal-300 px-3.5 py-1 rounded-full text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-xs">
                      <Building2 className="w-3.5 h-3.5 text-teal-700" /> {t("about.messages.adminBadge")}
                    </span>
                    <span className="text-xs font-extrabold text-slate-400">{t("about.messages.operationalExcellence")}</span>
                  </div>

                  {/* Profile Card Header (Centered Photo + Stacked Details) */}
                  <div className="flex flex-col items-center justify-center text-center gap-4 bg-[var(--fog)] p-6 sm:p-8 rounded-2xl border border-[var(--line)]">
                    <div className="relative w-44 sm:w-52 aspect-[3/4] rounded-2xl overflow-hidden border-2 border-teal-600 shadow-md flex-shrink-0 bg-[#0c4b8e] mx-auto">
                      <Image
                        src={adminData.imageUrl}
                        alt={adminPerson.name}
                        fill
                        className="object-cover object-top"
                      />
                    </div>
                    <div className="text-center space-y-1.5 max-w-lg mx-auto">
                      <h2 className="text-2xl sm:text-3xl font-black text-[#0A192F] tracking-tight">
                        {adminPerson.name}
                      </h2>
                      <p className="text-xs sm:text-sm font-extrabold text-[#0C2340] uppercase tracking-wide">
                        {adminPerson.designation}
                      </p>
                      <p className="text-xs sm:text-sm text-[#1E293B] font-medium leading-relaxed">
                        {t("about.messages.adminBlurb")}
                      </p>
                    </div>
                  </div>

                  {/* Message Content in Urdu */}
                  {(() => {
                    const { bismillahHeader, paragraphs } = parseUrduText(adminData.message);
                    return (
                      <div className="space-y-6 text-right" dir="rtl">
                        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-center">
                          <p className={`${notoNastaliq.className} text-base sm:text-lg text-emerald-800 font-bold leading-loose`}>
                            {bismillahHeader}
                          </p>
                        </div>

                        <div className="space-y-4 text-slate-800">
                          {paragraphs.split("\n\n").map((para, idx) => (
                            <p key={idx} className={`${notoNastaliq.className} text-xs sm:text-sm lg:text-base font-normal leading-[2.0] tracking-normal text-justify`}>
                              {para}
                            </p>
                          ))}
                        </div>

                        {/* Red Left-Aligned Signature Sign-off Block */}
                        <div className="pt-6 border-t border-slate-100 flex justify-start text-start" dir={lang === "ur" ? "rtl" : "ltr"}>
                          <div className="text-start font-extrabold text-red-600 space-y-0.5 leading-snug">
                            <p className="text-base sm:text-lg tracking-tight font-extrabold text-red-600">
                              {adminPerson.name}
                            </p>
                            <p className="text-xs sm:text-sm font-bold text-red-600">
                              {adminPerson.designation}
                            </p>
                            <p className="text-xs sm:text-sm font-extrabold text-red-600">
                              {t("brand.full")}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </motion.section>
              </>
            )}
          </div>

        </div>
      </div>
    </main>
  );
}
