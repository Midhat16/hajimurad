"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Cpu, Layers, Filter, CheckCircle2, ArrowRight, ChevronRight, Eye } from "lucide-react";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import TechnologyImageGallery from "./TechnologyImageGallery";
import TechSidebarStickyWrapper from "./TechSidebarStickyWrapper";
import { useLanguage } from "@/lib/language/LanguageProvider";

function parseDescription(descriptionText = "", usesArray = null) {
  if (Array.isArray(usesArray) && usesArray.length > 0) {
    return {
      intro: descriptionText,
      uses: usesArray,
    };
  }

  if (!descriptionText) return { intro: "", uses: [] };

  const usesIndex = descriptionText.search(/uses:/i);
  let intro = descriptionText;
  let uses = [];

  if (usesIndex !== -1) {
    intro = descriptionText.substring(0, usesIndex).trim();
    const usesRaw = descriptionText.substring(usesIndex + 5).trim();
    uses = usesRaw
      .split(/•|-|\n/)
      .map((item) => item.trim())
      .filter((item) => item.length > 0);
  } else if (descriptionText.includes("•")) {
    const parts = descriptionText.split("•");
    intro = parts[0].trim();
    uses = parts.slice(1).map((item) => item.trim()).filter(Boolean);
  }

  return { intro, uses };
}

export default function Technology() {
  const { t, lang, pick, pickList } = useLanguage();
  const [techList, setTechList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState("All");

  useEffect(() => {
    try {
      const unsub = onSnapshot(
        collection(db, "technologies"),
        (snapshot) => {
          const dataArray = snapshot.docs.map((docSnap) => ({
            id: docSnap.id,
            ...docSnap.data(),
          }));
          // Sort by order ascending
          dataArray.sort((a, b) => (a.order || 99) - (b.order || 99));
          setTechList(dataArray);
          setLoading(false);
        },
        (error) => {
          console.warn("Firestore technologies fetch warning:", error.message);
          setLoading(false);
        }
      );
      return () => unsub();
    } catch (err) {
      console.warn("Firestore initialization error:", err);
      setLoading(false);
    }
  }, []);

  const displayList = techList;

  // Compute unique categories and item counts dynamically
  const categoryCounts = {};
  displayList.forEach((tech) => {
    const cat = tech.category && typeof tech.category === "string" && tech.category.trim() !== ""
      ? tech.category.trim()
      : "Uncategorized";
    categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
  });

  const categoriesList = ["All", ...Object.keys(categoryCounts)];

  // English category stays the filter key; only its label localizes.
  const categoryLabel = (catName) => {
    if (catName === "All") return t("common.all");
    if (catName === "Uncategorized") return t("tech.uncategorized");
    if (lang === "ur") {
      const match = displayList.find(
        (tech) => (tech.category || "").trim() === catName && tech.categoryUr?.trim()
      );
      if (match) return match.categoryUr.trim();
    }
    return catName;
  };

  const filteredList = selectedCategory === "All"
    ? displayList
    : displayList.filter((tech) => {
      const cat = tech.category && typeof tech.category === "string" && tech.category.trim() !== ""
        ? tech.category.trim()
        : "Uncategorized";
      return cat === selectedCategory;
    });

  return (
    <section id="technology" className="py-14 lg:py-16 bg-[var(--fog)] relative overflow-visible">
      {/* Background radial glow */}
      <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-slate-100/40 rounded-full blur-3xl pointer-events-none translate-x-1/4 translate-y-1/4" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">

        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-14">
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            <span className="text-[11px] font-bold tracking-widest text-[var(--iris)] uppercase bg-white px-3.5 py-1.5 rounded-full border border-[var(--line)] shadow-xs">
              {t("tech.eyebrow")}
            </span>
            <h2 className="mt-3.5 text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#2B1F1A] tracking-tight leading-tight">
              {t("tech.heading")}
            </h2>
            <p className="mt-3 text-base sm:text-lg text-[var(--slate)] leading-relaxed">
              {t("tech.sub")}
            </p>
          </motion.div>
        </div>

        {/* Loading Spinner */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-16">
            <div className="w-10 h-10 border-4 border-[var(--iris)] border-t-transparent rounded-full animate-spin mb-3" />
            <p className="text-xs font-bold text-[#2B1F1A]">{t("tech.loading")}</p>
          </div>
        ) : displayList.length === 0 ? (
          /* Empty State */
          <div className="bg-white rounded-3xl p-10 text-center border border-[var(--line)] max-w-xl mx-auto shadow-xs">
            <Cpu className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h3 className="text-lg font-extrabold text-[#2B1F1A]">{t("tech.emptyTitle")}</h3>
            <p className="text-xs text-slate-400 mt-1">
              {t("tech.emptyText")}
            </p>
          </div>
        ) : (
          /* Main Layout: Sticky Left Sidebar (Desktop) + Horizontal Filter Bar (Mobile) + Technology Stack */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">

            {/* MOBILE & TABLET HORIZONTAL FILTER PILLS (< 1024px) */}
            <div className="lg:hidden col-span-1 border-b border-[var(--line)] pb-4 mb-2">
              <div className="flex items-center gap-2 mb-2">
                <Filter className="w-3.5 h-3.5 text-[var(--iris)]" />
                <span className="text-xs font-extrabold text-[#2B1F1A] uppercase tracking-wider">
                  {t("tech.filterCategory")}
                </span>
              </div>
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {categoriesList.map((catName) => {
                  const count = catName === "All" ? displayList.length : (categoryCounts[catName] || 0);
                  const isSelected = selectedCategory === catName;

                  return (
                    <button
                      key={catName}
                      onClick={() => setSelectedCategory(catName)}
                      className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer ${isSelected
                        ? "bg-[var(--ink)] text-white shadow-md"
                        : "bg-white border border-[var(--line)] text-slate-700 hover:border-slate-300"
                        }`}
                    >
                      <span>{categoryLabel(catName)}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded-full font-extrabold ${isSelected ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                          }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* DESKTOP LEFT STICKY SIDEBAR (lg:col-span-3) */}
            <TechSidebarStickyWrapper>
              <div className="bg-white rounded-3xl p-5 border border-[var(--line)] shadow-sm space-y-3">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-[var(--fog)] text-[var(--iris)]">
                      <Layers className="w-4 h-4" />
                    </div>
                    <h3 className="text-sm font-extrabold text-[#2B1F1A] uppercase tracking-wider">
                      {t("tech.categories")}
                    </h3>
                  </div>
                  <span className="text-[10px] font-extrabold text-[#2B1F1A] bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
                    {t("tech.total", { n: categoriesList.length - 1 })}
                  </span>
                </div>

                <div className="space-y-1.5">
                  {categoriesList.map((catName) => {
                    const count = catName === "All" ? displayList.length : (categoryCounts[catName] || 0);
                    const isSelected = selectedCategory === catName;

                    return (
                      <button
                        key={catName}
                        onClick={() => setSelectedCategory(catName)}
                        className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer text-left ${isSelected
                          ? "bg-[var(--ink)] text-white shadow-sm ring-1 ring-[var(--ink)] font-extrabold"
                          : "text-slate-700 hover:bg-[var(--fog)] hover:text-[#2B1F1A]"
                          }`}
                      >
                        <span className="truncate pe-2">{categoryLabel(catName)}</span>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-extrabold shrink-0 ${isSelected
                            ? "bg-white/20 text-white"
                            : "bg-slate-100 text-slate-600"
                            }`}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </TechSidebarStickyWrapper>

            {/* MAIN CONTENT AREA: FILTERED TECHNOLOGIES LIST (lg:col-span-9) */}
            <div className="col-span-1 lg:col-span-9 space-y-8 sm:space-y-10">

              {/* Category Active Subheader */}
              <div className="flex items-center justify-between pb-2 border-b border-[var(--line)]">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-[#2B1F1A] uppercase tracking-wider">
                    {t("tech.showing")}
                  </span>
                  <span className="text-xs font-black text-[var(--iris)] bg-blue-50 border border-blue-200 px-3 py-1 rounded-full shadow-xs">
                    {categoryLabel(selectedCategory)}
                  </span>
                </div>

                <span className="text-xs font-black text-[#2B1F1A]">
                  {filteredList.length === 1 ? t("tech.foundOne", { n: filteredList.length }) : t("tech.foundMany", { n: filteredList.length })}
                </span>
              </div>

              {filteredList.length === 0 ? (
                <div className="bg-white rounded-3xl p-10 text-center border border-[var(--line)] shadow-xs">
                  <Cpu className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                  <h4 className="text-base font-extrabold text-[#2B1F1A]">{t("tech.noneInCategory")}</h4>
                  <p className="text-xs text-slate-500 mt-1">
                    {t("tech.noneInCategoryText", { category: categoryLabel(selectedCategory) })}
                  </p>
                  <button
                    onClick={() => setSelectedCategory("All")}
                    className="mt-4 px-4 py-2 rounded-xl bg-[var(--ink)] text-white text-xs font-bold hover:bg-[var(--iris)] transition-colors cursor-pointer"
                  >
                    {t("tech.viewAll")}
                  </button>
                </div>
              ) : (
                <div className="space-y-8 sm:space-y-10">
                  {filteredList.map((tech, index) => {
                    const parsed = parseDescription(pick(tech, "description"), pickList(tech, "uses"));
                    const isEven = index % 2 === 0;

                    return (
                      <motion.div
                        key={tech.id || index}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4 }}
                        className="glass-card bg-white rounded-3xl p-6 sm:p-8 border border-[var(--line)] shadow-md hover:border-[var(--iris)]/40 transition-all duration-300 group mb-[10px]"
                      >
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-8 items-center">

                          {/* Text Details Column */}
                          <div className={`md:col-span-7 flex flex-col justify-between space-y-4 ${isEven ? "order-2 md:order-1" : "order-2 md:order-2"
                            }`}>
                            <div>
                              <div className="flex items-center gap-2 mb-1">
                                <span className="text-[10px] font-extrabold text-[var(--iris)] bg-blue-50 border border-blue-100 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                                  {pick(tech, "category") || t("tech.uncategorized")}
                                </span>
                              </div>

                              <h3 className="text-2xl sm:text-3xl font-extrabold text-[#2B1F1A] mt-1 leading-tight group-hover:text-[var(--iris)] transition-colors">
                                {pick(tech, "name")}
                              </h3>
                              <div className="w-12 h-1 bg-[var(--iris)] rounded-full mt-2 mb-4" />

                              {/* Short Intro Snippet (Truncated 2-3 lines as requested) */}
                              {parsed.intro && (
                                <p className="text-slate-600 text-sm sm:text-base leading-relaxed font-normal line-clamp-3">
                                  {parsed.intro}
                                </p>
                              )}

                              {/* Action Footer: "View More Details" Button */}
                              <div className="pt-6 mt-4 border-t border-slate-100 flex items-center justify-start">
                                <Link
                                  href={`/technologies/details?id=${encodeURIComponent(tech.id)}`}
                                  className="inline-flex items-center gap-2 bg-[#C4232C] hover:bg-[#a81c24] hover:opacity-95 text-white px-5 py-2.5 rounded-xl text-xs font-extrabold shadow-md hover:shadow-lg transition-all cursor-pointer border border-white/20"
                                >
                                  <span>{t("common.viewMoreDetails")}</span>
                                  <ArrowRight className="w-4 h-4 text-[#5EEAD4] rtl:-scale-x-100" />
                                </Link>
                              </div>
                            </div>
                          </div>

                          {/* Image Column */}
                          <div className={`md:col-span-5 w-full ${isEven ? "order-1 md:order-2" : "order-1 md:order-1"
                            }`}>
                            <TechnologyImageGallery
                              images={
                                Array.isArray(tech.images) && tech.images.length > 0
                                  ? tech.images
                                  : (tech.imageUrl ? [tech.imageUrl] : [])
                              }
                              name={pick(tech, "name")}
                            />
                          </div>

                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}

            </div>

          </div>
        )}

      </div>
    </section>
  );
}
