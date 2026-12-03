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

function ItemCard({ item, index }) {
  const title = item.title || "Untitled";
  const description = item.description || "";
  const url = (item.url || "").trim();

  const header = (
    <div className="p-5 space-y-1.5">
      <h3 className="text-sm sm:text-base font-extrabold text-[#2B1F1A] leading-snug">{title}</h3>
      {description && (
        <p className="text-xs sm:text-sm text-slate-500 font-medium leading-relaxed">{description}</p>
      )}
    </div>
  );

  const shellCls =
    "bg-white rounded-3xl border border-[var(--line)] shadow-md overflow-hidden flex flex-col";

  if (item.type === "image" && url) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: index * 0.05 }}
        className={shellCls}
      >
        <div className="relative w-full aspect-video bg-slate-100">
          <Image
            src={url}
            alt={title}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover"
          />
        </div>
        {header}
      </motion.div>
    );
  }

  if (item.type === "video" && url) {
    const youtubeEmbed = getYoutubeEmbedUrl(url);
    const directVideo = isDirectVideoUrl(url);
    return (
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: index * 0.05 }}
        className={shellCls}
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
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white"
            >
              <PlayCircle className="w-12 h-12 text-white/80" />
              <span className="text-xs font-bold">Watch Video</span>
            </a>
          )}
        </div>
        {header}
      </motion.div>
    );
  }

  if (item.type === "pdf" && url) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: index * 0.05 }}
        className={shellCls}
      >
        <div className="flex-1">{header}</div>
        <div className="px-5 pb-5">
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 bg-[var(--ink)] text-white hover:bg-[var(--iris-dark)] px-5 py-2.5 rounded-xl font-bold text-xs shadow-md transition-all"
          >
            <FileText className="w-4 h-4" />
            Open PDF
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </motion.div>
    );
  }

  // "link" items (and any fallback) — a card that opens the URL in a new tab
  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.05 }}
      className={shellCls}
    >
      <div className="flex-1">{header}</div>
      <div className="px-5 pb-5">
        {url ? (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 bg-[var(--ink)] text-white hover:bg-[var(--iris-dark)] px-5 py-2.5 rounded-xl font-bold text-xs shadow-md transition-all"
          >
            <Link2 className="w-4 h-4" />
            Open Link
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        ) : (
          <span className="text-xs font-bold text-slate-400">No link attached</span>
        )}
      </div>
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

  return (
    <section className="py-14 lg:py-16 bg-white relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-10">
          <span className="text-[11px] font-bold tracking-widest text-[var(--iris)] uppercase bg-[var(--fog)] px-3 py-1 rounded-full border border-[var(--line)] shadow-xs">
            Explore More
          </span>
          <h2 className="mt-3 text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#2B1F1A] tracking-tight leading-tight">
            {activeTab.title}
          </h2>
        </div>

        {/* Tab bar — horizontally scrollable on small screens */}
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
                    : "bg-white text-[#2B1F1A] border-[var(--line)] hover:border-[var(--iris)]"
                }`}
              >
                {tab.title}
              </button>
            );
          })}
        </div>

        {/* Active tab content */}
        {items.length === 0 ? (
          <p className="text-center text-sm font-semibold text-slate-400 py-8">
            No content has been added to this tab yet.
          </p>
        ) : (
          <div key={activeTab.id} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {items.map((item, idx) => (
              <ItemCard key={item.id || idx} item={item} index={idx} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
