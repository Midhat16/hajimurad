"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { motion } from "framer-motion";
import { FileCheck, Link2, ExternalLink, PlayCircle, Award, Eye } from "lucide-react";
import { getYoutubeEmbedUrl, isDirectVideoUrl } from "@/lib/cloudinaryVideoUtil";
import { useLanguage } from "@/lib/language/LanguageProvider";

function sortByOrder(list) {
  return [...list].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

function preventContext(e) {
  e.preventDefault();
}

function CertificateStackItem({ item, index }) {
  const { t, pick } = useLanguage();
  const title = (pick(item, "title") || t("common.untitled")).trim();
  const description = (pick(item, "description") || "").trim();
  const url = (item.url || "").trim();

  if (item.type === "image" && url) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, delay: index * 0.04 }}
        onContextMenu={preventContext}
        className="w-full h-auto bg-white rounded-3xl border border-[var(--line)] shadow-sm hover:shadow-lg transition-all duration-300 overflow-hidden grid grid-cols-1 md:grid-cols-12 group select-none"
      >
        <div className="md:col-span-5 bg-slate-50/90 p-4 sm:p-5 flex items-center justify-center border-b md:border-b-0 md:border-e border-[var(--line)]">
          <Image
            src={url}
            alt={title}
            width={800}
            height={600}
            draggable={false}
            onContextMenu={preventContext}
            className="w-full h-auto max-h-[300px] object-contain rounded-xl group-hover:scale-[1.01] transition-transform duration-300 select-none pointer-events-auto"
          />
        </div>
        <div className="md:col-span-7 p-5 sm:p-7 flex flex-col justify-center">
          <h3 className="text-lg sm:text-xl font-extrabold text-[#2B1F1A] leading-snug">
            {title}
          </h3>
          {description && (
            <p className="mt-2 text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
              {description}
            </p>
          )}
        </div>
      </motion.div>
    );
  }

  if (item.type === "video" && url) {
    const youtubeEmbed = getYoutubeEmbedUrl(url);
    const directVideo = isDirectVideoUrl(url);
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, delay: index * 0.04 }}
        onContextMenu={preventContext}
        className="w-full h-auto bg-white rounded-3xl border border-[var(--line)] shadow-sm hover:shadow-lg transition-all duration-300 overflow-hidden grid grid-cols-1 md:grid-cols-12 select-none"
      >
        <div className="md:col-span-6 relative w-full aspect-video bg-black">
          {youtubeEmbed ? (
            <iframe
              src={youtubeEmbed.replace("autoplay=1", "autoplay=0")}
              title={title}
              className="absolute inset-0 w-full h-full border-0"
              allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              loading="lazy"
            />
          ) : directVideo ? (
            <video
              src={url}
              controls
              controlsList="nodownload"
              preload="metadata"
              onContextMenu={preventContext}
              className="absolute inset-0 w-full h-full"
            >
              {t("common.videoUnsupported")}
            </video>
          ) : (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              draggable={false}
              className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white"
            >
              <PlayCircle className="w-12 h-12 text-white/80" />
              <span className="text-xs font-bold">{t("common.watchVideo")}</span>
            </a>
          )}
        </div>
        <div className="md:col-span-6 p-5 sm:p-7 flex flex-col justify-center">
          <h3 className="text-lg sm:text-xl font-extrabold text-[#2B1F1A] leading-snug">
            {title}
          </h3>
          {description && (
            <p className="mt-2 text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
              {description}
            </p>
          )}
        </div>
      </motion.div>
    );
  }

  if (item.type === "pdf" && url) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, delay: index * 0.04 }}
      >
        <a
          href={`/media/view?url=${encodeURIComponent(url)}`}
          target="_blank"
          rel="noopener noreferrer"
          draggable={false}
          onContextMenu={preventContext}
          className="w-full h-auto bg-white rounded-2xl border border-slate-200 hover:border-[#C4232C] shadow-sm hover:shadow-lg transition-all duration-300 overflow-hidden relative p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 group cursor-pointer select-none"
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#1E1433] via-[#C4232C] to-[#1E1433]" />
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-teal-50 border border-teal-200/70 text-teal-700 group-hover:bg-teal-700 group-hover:text-white group-hover:border-teal-700 flex items-center justify-center transition-colors duration-300 flex-shrink-0">
              <FileCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-slate-600 bg-slate-100 border border-slate-200/80 px-2.5 py-0.5 rounded-full">
                {t("about.tabs.pdfBadge")}
              </span>
              <h3 className="mt-1.5 text-base sm:text-lg font-extrabold text-[#2B1F1A] group-hover:text-[#C4232C] transition-colors duration-200 leading-snug">
                {title}
              </h3>
              {description && (
                <p className="mt-1 text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
                  {description}
                </p>
              )}
            </div>
          </div>
          <span className="shrink-0 inline-flex items-center justify-center gap-2 bg-[#1E1433] group-hover:bg-[#2a1d47] text-white py-2.5 px-5 rounded-full text-xs sm:text-sm font-bold shadow-xs transition-colors">
            {t("common.viewDocument")}
            <Eye className="w-3.5 h-3.5" />
          </span>
        </a>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay: index * 0.04 }}
    >
      <a
        href={url || "#"}
        target="_blank"
        rel="noopener noreferrer"
        draggable={false}
        onContextMenu={preventContext}
        className="w-full h-auto bg-white rounded-2xl border border-slate-200 hover:border-[#C4232C] shadow-sm hover:shadow-lg transition-all duration-300 overflow-hidden relative p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 group cursor-pointer select-none"
      >
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#1E1433] via-[#C4232C] to-[#1E1433]" />
        <div className="flex items-start sm:items-center gap-4 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-teal-50 border border-teal-200/70 text-teal-700 group-hover:bg-teal-700 group-hover:text-white group-hover:border-teal-700 flex items-center justify-center transition-colors duration-300 flex-shrink-0">
            <Link2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-slate-600 bg-slate-100 border border-slate-200/80 px-2.5 py-0.5 rounded-full">
              {t("about.tabs.linkBadge")}
            </span>
            <h3 className="mt-1.5 text-base sm:text-lg font-extrabold text-[#2B1F1A] group-hover:text-[#C4232C] transition-colors duration-200 leading-snug">
              {title}
            </h3>
            {description && (
              <p className="mt-1 text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
                {description}
              </p>
            )}
          </div>
        </div>
        <span className="shrink-0 inline-flex items-center justify-center gap-2 bg-[#1E1433] group-hover:bg-[#2a1d47] text-white py-2.5 px-5 rounded-full text-xs sm:text-sm font-bold shadow-xs transition-colors">
          {t("common.openLink")}
          <ExternalLink className="w-3.5 h-3.5" />
        </span>
      </a>
    </motion.div>
  );
}

export default function AboutTabs({ standalone = false }) {
  const { t, pick } = useLanguage();
  const [tabs, setTabs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTabId, setActiveTabId] = useState(null);

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "aboutTabs"),
      (snap) => {
        setTabs(sortByOrder(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
        setLoading(false);
      },
      (err) => {
        console.warn("About tabs snapshot notice:", err);
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  if (loading) {
    if (!standalone) return null;
    return (
      <section className="py-12 bg-[var(--fog)]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white rounded-2xl p-14 text-center border border-[var(--line)] shadow-sm max-w-md mx-auto">
            <div className="w-10 h-10 border-4 border-[var(--iris)] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-xs font-extrabold text-[#2B1F1A] uppercase tracking-wider">
              {t("about.certificates.loading")}
            </p>
          </div>
        </div>
      </section>
    );
  }

  if (tabs.length === 0) {
    if (!standalone) return null;
    return (
      <section className="py-12 bg-[var(--fog)]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white rounded-2xl p-12 text-center border border-[var(--line)] shadow-sm space-y-3 max-w-lg mx-auto">
            <Award className="w-12 h-12 text-slate-300 mx-auto" />
            <h3 className="text-lg font-extrabold text-[#2B1F1A]">
              {t("about.certificates.emptyTitle")}
            </h3>
            <p className="text-xs text-slate-500 font-medium">
              {t("about.certificates.emptyText")}
            </p>
          </div>
        </div>
      </section>
    );
  }

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];
  const items = sortByOrder(activeTab.items || []);

  return (
    <section
      className={
        standalone
          ? "py-10 lg:py-14 bg-[var(--fog)] relative overflow-hidden"
          : "py-14 lg:py-16 bg-[var(--fog)] border-t border-[#2B1F1A]/10 relative overflow-hidden"
      }
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Section Header (when embedded or when switching between multiple tabs) */}
        {(!standalone || tabs.length > 1) && (
          <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-10">
            {!standalone && (
              <span className="text-[11px] font-bold tracking-widest text-[var(--iris)] uppercase bg-white px-3 py-1 rounded-full border border-[var(--line)] shadow-xs">
                {t("about.tabs.exploreMore")}
              </span>
            )}
            <h2 className="mt-3 text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#2B1F1A] tracking-tight leading-tight">
              {pick(activeTab, "title")}
            </h2>
          </div>
        )}

        {/* Unified White Tabs Bar with Counts (shown only when multiple tabs exist) */}
        {tabs.length > 1 && (
          <div
            className="bg-white rounded-2xl p-3 sm:p-4 border border-[var(--line)] shadow-sm max-w-4xl mx-auto mb-8 flex flex-wrap items-center justify-center gap-2"
            role="tablist"
            aria-label={t("about.tabs.sectionsAria")}
          >
            {tabs.map((tab) => {
              const isActive = tab.id === activeTab.id;
              const tabCount = Array.isArray(tab.items) ? tab.items.length : 0;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTabId(tab.id)}
                  className={`whitespace-nowrap inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex-shrink-0 ${isActive
                    ? "bg-[#1E1433] text-white shadow-xs"
                    : "bg-slate-50 hover:bg-slate-100 text-[#2B1F1A] border border-slate-200"
                    }`}
                >
                  <span>{pick(tab, "title")}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${isActive
                      ? "bg-white/20 text-white"
                      : "bg-slate-200/80 text-slate-600"
                      }`}
                  >
                    {tabCount}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Active tab content */}
        {items.length === 0 ? (
          <div className="bg-white/80 rounded-2xl p-10 text-center border border-[var(--line)] max-w-lg mx-auto">
            <p className="text-sm font-semibold text-slate-500">
              {t("about.tabs.emptyTab")}
            </p>
          </div>
        ) : (
          <div key={activeTab.id} className="max-w-4xl mx-auto flex flex-col gap-5">
            {items.map((item, idx) => (
              <CertificateStackItem key={item.id || idx} item={item} index={idx} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
