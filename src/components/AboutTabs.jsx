"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { collection, onSnapshot, query, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { motion } from "framer-motion";
import { FileText, Link2, ExternalLink, PlayCircle } from "lucide-react";
import { getYoutubeEmbedUrl, isDirectVideoUrl } from "@/lib/cloudinaryVideoUtil";

function sortByOrder(list) {
  return [...list].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

function VisualItemCard({ item, index, featured = false }) {
  const title = item.title || "Untitled";
  const description = item.description || "";
  const url = (item.url || "").trim();

  if (item.type === "image" && url) {
    if (featured) {
      return (
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: index * 0.05 }}
          className="max-w-4xl mx-auto bg-white rounded-3xl border border-[var(--line)] shadow-md hover:shadow-xl transition-all duration-300 overflow-hidden grid grid-cols-1 md:grid-cols-12 group"
        >
          <div className="md:col-span-5 bg-slate-50/90 p-4 sm:p-5 flex items-center justify-center border-b md:border-b-0 md:border-r border-[var(--line)]">
            <Image
              src={url}
              alt={title}
              width={800}
              height={600}
              className="w-full h-auto max-h-[320px] object-contain rounded-xl group-hover:scale-[1.02] transition-transform duration-500"
            />
          </div>
          <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-2.5">
            <h3 className="text-lg sm:text-xl font-extrabold text-[#2B1F1A] leading-snug">{title}</h3>
            {description && (
              <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">{description}</p>
            )}
          </div>
        </motion.div>
      );
    }

    return (
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: index * 0.05 }}
        className="bg-white rounded-3xl border border-[var(--line)] shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden flex flex-col group"
      >
        <div className="bg-slate-50/90 p-3 sm:p-4 border-b border-[var(--line)] flex items-center justify-center">
          <Image
            src={url}
            alt={title}
            width={800}
            height={600}
            className="w-full h-auto max-h-[280px] object-contain rounded-xl group-hover:scale-[1.02] transition-transform duration-500"
          />
        </div>
        <div className="p-5 space-y-1.5">
          <h3 className="text-sm sm:text-base font-extrabold text-[#2B1F1A] leading-snug">{title}</h3>
          {description && (
            <p className="text-xs sm:text-sm text-slate-500 font-medium leading-relaxed">{description}</p>
          )}
        </div>
      </motion.div>
    );
  }

  const youtubeEmbed = getYoutubeEmbedUrl(url);
  const directVideo = isDirectVideoUrl(url);
  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.05 }}
      className={`bg-white rounded-3xl border border-[var(--line)] shadow-md hover:shadow-xl transition-all duration-300 overflow-hidden flex flex-col ${
        featured ? "max-w-2xl mx-auto w-full" : ""
      }`}
    >
      <div className="relative w-full aspect-video bg-black">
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
          <video src={url} controls preload="metadata" className="absolute inset-0 w-full h-full">
            Your browser does not support the video tag.
          </video>
        ) : (
          <a
            href={url || "#"}
            target="_blank"
            rel="noopener noreferrer"
            className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white"
          >
            <PlayCircle className="w-12 h-12 text-white/80" />
            <span className="text-xs font-bold">Watch Video</span>
          </a>
        )}
      </div>
      <div className="p-5 space-y-1.5">
        <h3 className="text-sm sm:text-base font-extrabold text-[#2B1F1A] leading-snug">{title}</h3>
        {description && (
          <p className="text-xs sm:text-sm text-slate-500 font-medium leading-relaxed">{description}</p>
        )}
      </div>
    </motion.div>
  );
}

function ResourceItemCard({ item, index }) {
  const title = item.title || "Untitled";
  const description = item.description || "";
  const url = (item.url || "").trim();

  if (item.type === "pdf" && url) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: index * 0.05 }}
      >
        <a
          href={`/media/view?url=${encodeURIComponent(url)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="w-[190px] sm:w-[210px] aspect-square bg-[#1E1433] text-white rounded-2xl border border-white/10 shadow-lg hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 flex flex-col items-center justify-center p-5 text-center gap-3.5 relative overflow-hidden group cursor-pointer"
        >
          <div className="absolute right-0 bottom-0 w-24 h-24 bg-white/5 rounded-full blur-2xl pointer-events-none" />
          <div className="w-13 h-13 rounded-2xl bg-white/10 text-[#5EEAD4] group-hover:bg-[var(--iris)] group-hover:text-white flex items-center justify-center transition-colors duration-300 flex-shrink-0 relative z-10">
            <FileText className="w-6 h-6" />
          </div>
          <h3 className="text-sm sm:text-base font-extrabold text-white leading-snug line-clamp-3 relative z-10">
            {title}
          </h3>
        </a>
      </motion.div>
    );
  }

  // "link" items (and any fallback) — compact card that opens the URL in a new tab
  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.05 }}
    >
      <a
        href={url || "#"}
        target="_blank"
        rel="noopener noreferrer"
        className="w-[220px] sm:w-[240px] min-h-[190px] bg-white rounded-2xl border border-[var(--line)] shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col items-center justify-center p-5 text-center gap-3 group cursor-pointer"
      >
        <div className="w-12 h-12 rounded-2xl bg-[#1E1433]/5 text-[var(--iris)] group-hover:bg-[var(--ink)] group-hover:text-white flex items-center justify-center transition-colors duration-300 flex-shrink-0">
          <Link2 className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h3 className="text-sm font-extrabold text-[#2B1F1A] leading-snug line-clamp-2">{title}</h3>
          {description && (
            <p className="text-xs text-slate-500 font-medium line-clamp-2">{description}</p>
          )}
        </div>
        {url && (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--iris)]">
            Open Link <ExternalLink className="w-3 h-3" />
          </span>
        )}
      </a>
    </motion.div>
  );
}

export default function AboutTabs() {
  const [tabs, setTabs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTabId, setActiveTabId] = useState(null);

  useEffect(() => {
    let unsubFallback = null;
    try {
      const q = query(collection(db, "aboutTabs"), orderBy("order", "asc"));
      const unsub = onSnapshot(
        q,
        (snap) => {
          setTabs(sortByOrder(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
          setLoading(false);
        },
        (err) => {
          console.warn("About tabs snapshot fallback:", err);
          unsubFallback = onSnapshot(
            collection(db, "aboutTabs"),
            (snap) => {
              setTabs(sortByOrder(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
              setLoading(false);
            },
            (e) => {
              console.warn("About tabs fallback notice:", e);
              setLoading(false);
            }
          );
        }
      );
      return () => {
        unsub();
        if (unsubFallback) unsubFallback();
      };
    } catch (err) {
      console.warn("About tabs section error:", err);
      setLoading(false);
    }
  }, []);

  // No tabs configured (or still loading): render nothing so the About
  // page looks exactly as it did before this feature existed.
  if (loading || tabs.length === 0) {
    return null;
  }

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];
  const items = sortByOrder(activeTab.items || []);
  const visualItems = items.filter((i) => (i.type === "image" || i.type === "video") && (i.url || "").trim());
  const resourceItems = items.filter((i) => !((i.type === "image" || i.type === "video") && (i.url || "").trim()));

  const visualGridCls =
    visualItems.length === 2
      ? "grid grid-cols-1 sm:grid-cols-2 max-w-4xl mx-auto gap-6"
      : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6";

  return (
    <section className="py-14 lg:py-16 bg-[var(--fog)] border-t border-[#2B1F1A]/10 relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-10">
          <span className="text-[11px] font-bold tracking-widest text-[var(--iris)] uppercase bg-white px-3 py-1 rounded-full border border-[var(--line)] shadow-xs">
            Explore More
          </span>
          <h2 className="mt-3 text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#2B1F1A] tracking-tight leading-tight">
            {activeTab.title}
          </h2>
        </div>

        {/* Tab bar — horizontally scrollable on small screens */}
        {tabs.length > 1 && (
          <div
            className="flex gap-2 overflow-x-auto pb-3 mb-8 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap sm:justify-center"
            role="tablist"
            aria-label="About page sections"
          >
            {tabs.map((tab) => {
              const isActive = tab.id === activeTab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTabId(tab.id)}
                  className={`whitespace-nowrap px-5 py-2.5 rounded-full border text-xs sm:text-sm font-extrabold transition-all cursor-pointer flex-shrink-0 ${
                    isActive
                      ? "bg-[var(--ink)] text-white border-[var(--ink)] shadow-md"
                      : "bg-white text-[#2B1F1A] border-[var(--line)] hover:border-[var(--iris)] shadow-xs"
                  }`}
                >
                  {tab.title}
                </button>
              );
            })}
          </div>
        )}

        {/* Active tab content */}
        {items.length === 0 ? (
          <div className="bg-white/80 rounded-3xl p-10 text-center border border-[var(--line)] max-w-lg mx-auto">
            <p className="text-sm font-semibold text-slate-500">
              No content has been added to this tab yet.
            </p>
          </div>
        ) : (
          <div key={activeTab.id} className="space-y-8">
            {/* Pictures & Videos Showcase (uncropped full image visibility) */}
            {visualItems.length === 1 ? (
              <VisualItemCard item={visualItems[0]} index={0} featured />
            ) : visualItems.length > 1 ? (
              <div className={visualGridCls}>
                {visualItems.map((item, idx) => (
                  <VisualItemCard key={item.id || idx} item={item} index={idx} />
                ))}
              </div>
            ) : null}

            {/* PDFs & Resource Tiles (compact square cards with distinct UI) */}
            {resourceItems.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-5">
                {resourceItems.map((item, idx) => (
                  <ResourceItemCard key={item.id || idx} item={item} index={idx} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
