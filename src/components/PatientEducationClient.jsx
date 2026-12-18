"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { BookOpen, Search, ArrowRight, ArrowLeft, Clock, Calendar, Sparkles, Filter, ShieldCheck, Phone } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useLanguage } from "@/lib/language/LanguageProvider";
import ArticleAppointmentButton from "@/components/ArticleAppointmentButton";

export default function PatientEducationClient() {
  const { t, pick } = useLanguage();
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "articles"),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => {
          const dateA = new Date(a.publishedAt || a.createdAt?.seconds * 1000 || 0);
          const dateB = new Date(b.publishedAt || b.createdAt?.seconds * 1000 || 0);
          return dateB - dateA;
        });
        setArticles(list);
        setLoading(false);
      },
      (err) => {
        console.warn("PatientEducation articles notice:", err);
        setLoading(false);
      }
    );

    return () => unsub();
  }, []);

  // Category filter keys stay the English Firestore values; only the
  // displayed label is localized (from the first article in that category).
  const categories = ["All", ...Array.from(new Set(articles.map((a) => a.category).filter(Boolean)))];
  const categoryLabels = {};
  articles.forEach((art) => {
    if (art.category && !(art.category in categoryLabels)) {
      categoryLabels[art.category] = pick(art, "category");
    }
  });
  const categoryLabel = (cat) => (cat === "All" ? t("common.all") : categoryLabels[cat] || cat);

  const filteredArticles = articles.filter((art) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch = [art.title, art.titleUr, art.excerpt, art.excerptUr].some(
      (value) => (value || "").toLowerCase().includes(q)
    );
    const matchesCategory = selectedCategory === "All" || art.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  // Keep the highlighted count span while allowing Urdu word order:
  // split the translated template around the {n} placeholder.
  const [showingBefore, showingAfter] = t("articles.showing", { n: "\u0001" }).split("\u0001");

  return (
    <div className="min-h-screen bg-[var(--fog)] py-12 sm:py-16 font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">

        {/* Page Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-[var(--line)] shadow-2xs">
            <BookOpen className="w-4 h-4 text-[var(--iris)]" />
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--iris)]">
              {t("articles.eyebrow")}
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-[#2B1F1A] tracking-tight leading-tight">
            {t("articles.heading")}
          </h1>

          <p className="text-sm sm:text-base text-[var(--slate)] font-medium leading-relaxed">
            {t("articles.sub")}
          </p>
        </div>

        {/* Search & Category Filter Control */}
        <div className="bg-white p-4 sm:p-6 rounded-3xl border border-[var(--line)] shadow-sm space-y-4">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            {/* Search Input */}
            <div className="relative w-full md:w-96">
              <Search className="w-4.5 h-4.5 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("articles.searchPlaceholder")}
                aria-label={t("articles.searchPlaceholder")}
                className="w-full ps-10 pe-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm font-medium text-slate-800 focus:outline-none focus:border-[var(--iris)]"
              />
            </div>

            {/* Total Articles Counter */}
            <div className="text-xs font-bold text-slate-500 shrink-0">
              {showingBefore}<span className="text-[var(--iris)] font-extrabold">{filteredArticles.length}</span>{showingAfter}
            </div>
          </div>

          {/* Category Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-2 border-t border-slate-100">
            {categories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer ${
                    active
                      ? "bg-[var(--ink)] text-white shadow-md"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                  }`}
                >
                  {categoryLabel(cat)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Article Cards Grid */}
        {loading ? (
          <div className="bg-white rounded-3xl p-16 text-center border border-[var(--line)] shadow-sm">
            <div className="w-10 h-10 border-4 border-[var(--iris)] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-xs font-extrabold text-[#2B1F1A] uppercase tracking-wider">
              {t("articles.loading")}
            </p>
          </div>
        ) : filteredArticles.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-[var(--line)] shadow-sm space-y-3">
            <BookOpen className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="text-lg font-extrabold text-[#2B1F1A]">{t("articles.emptyTitle")}</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {t("articles.emptyText")}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredArticles.map((art, idx) => (
              <motion.article
                key={art.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: idx * 0.05 }}
                className="bg-white rounded-3xl border border-[var(--line)] shadow-xs hover:shadow-xl hover:border-[var(--iris)] transition-all duration-300 overflow-hidden flex flex-col justify-between group mb-[10px]"
              >
                <div>
                  {/* Optional Featured Cover Image */}
                  {art.featuredImage ? (
                    <div className="relative h-48 sm:h-52 bg-slate-100 overflow-hidden">
                      <Image
                        src={art.featuredImage}
                        alt={pick(art, "title")}
                        width={400}
                        height={220}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      {art.category && (
                        <div className="absolute top-3 start-3">
                          <span className="bg-[#1E1433]/90 backdrop-blur-md text-white text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-wider shadow-sm">
                            {pick(art, "category")}
                          </span>
                        </div>
                      )}
                    </div>
                  ) : (
                    art.category && (
                      <div className="p-5 pb-0">
                        <span className="inline-block bg-slate-100 text-[var(--iris)] text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-wider border border-slate-200">
                          {pick(art, "category")}
                        </span>
                      </div>
                    )
                  )}

                  {/* Card Main Info */}
                  <div className="p-6 space-y-3">
                    <div className="flex items-center gap-2 text-[11px] font-bold text-slate-400">
                      <Calendar className="w-3.5 h-3.5 text-[var(--iris)]" />
                      {art.publishedAt ? (
                        <span dir="ltr">{art.publishedAt}</span>
                      ) : (
                        <span>{t("articles.recentlyPublished")}</span>
                      )}
                    </div>

                    <h2 className="text-lg font-black text-[#2B1F1A] group-hover:text-[var(--iris)] transition-colors leading-snug line-clamp-2">
                      <Link href={`/patient-education/${art.slug || art.id}`}>
                        {pick(art, "title")}
                      </Link>
                    </h2>

                    <p className="text-xs sm:text-sm font-medium text-[var(--slate)] line-clamp-3 leading-relaxed">
                      {pick(art, "excerpt") || t("articles.excerptFallback")}
                    </p>
                  </div>
                </div>

                {/* Read Full Article Footer Link */}
                <div className="p-6 pt-0 border-t border-slate-100/60 mt-4 flex items-center justify-between">
                  <Link
                    href={`/patient-education/${art.slug || art.id}`}
                    className="inline-flex items-center gap-1.5 text-xs font-black text-[var(--ink)] group-hover:text-[var(--iris)] transition-colors"
                  >
                    <span>{t("articles.readFull")}</span>
                    <ArrowRight className="w-4 h-4 text-[var(--iris)] rtl:-scale-x-100 group-hover:translate-x-1 rtl:group-hover:-translate-x-1 transition-transform" />
                  </Link>
                </div>
              </motion.article>
            ))}
          </div>
        )}

      </div>
    </div>
  );
}

// Article detail UI. Lives here (named export) because the route file
// src/app/patient-education/[slug]/page.js must stay a server component for
// generateStaticParams/generateMetadata under static export, while language
// selection is client state. The server page fetches the article, sanitizes
// BOTH contentHtml and contentHtmlUr with the same DOMPurify config, and
// passes plain serializable props; pick() here only chooses between the
// already-sanitized English/Urdu bodies (English fallback when Urdu absent).
export function ArticleDetailClient({ article, related }) {
  const { t, pick } = useLanguage();

  return (
    <div className="min-h-screen bg-[var(--fog)] py-10 sm:py-16 font-sans">

      {/* Embedded CSS for image sizing and alignment */}
      <style>{`
        .article-content img,
        .article-content img.article-img {
          display: inline-block !important;
          max-width: 100% !important;
          height: auto;
          border-radius: 1.25rem;
          margin: 0.75rem 0.5rem 0.75rem 0;
          border: 1px solid #e2e8f0;
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.08);
          object-fit: cover;
          vertical-align: middle;
        }
        .article-content img.size-small,
        .article-content img[data-size="small"] {
          width: 33.333% !important;
          max-width: 100% !important;
        }
        .article-content img.size-medium,
        .article-content img[data-size="medium"] {
          width: 50% !important;
          max-width: 100% !important;
        }
        .article-content img.size-large,
        .article-content img[data-size="large"] {
          width: 75% !important;
          max-width: 100% !important;
        }
        .article-content img.size-full,
        .article-content img[data-size="full"] {
          width: 100% !important;
        }
        .article-content img.align-center,
        .article-content img[data-align="center"] {
          margin-left: auto !important;
          margin-right: auto !important;
          clear: both !important;
        }
        .article-content img.align-left,
        .article-content img[data-align="left"] {
          float: left !important;
          margin-right: 1.5rem !important;
          margin-bottom: 1rem !important;
        }
        .article-content img.align-right,
        .article-content img[data-align="right"] {
          float: right !important;
          margin-left: 1.5rem !important;
          margin-bottom: 1rem !important;
        }

        /* Orientation / Format Rules */
        .article-content img.shape-horizontal,
        .article-content img[data-orientation="horizontal"] {
          aspect-ratio: 16 / 9 !important;
          object-fit: cover !important;
          max-height: 420px !important;
        }
        .article-content img.shape-vertical,
        .article-content img[data-orientation="vertical"] {
          aspect-ratio: 3 / 4 !important;
          object-fit: cover !important;
          max-height: 480px !important;
        }
        .article-content img.shape-square,
        .article-content img[data-orientation="square"] {
          aspect-ratio: 1 / 1 !important;
          object-fit: cover !important;
          max-height: 380px !important;
        }
        .article-content img.shape-natural,
        .article-content img[data-orientation="natural"] {
          aspect-ratio: auto !important;
          height: auto !important;
          object-fit: contain !important;
        }
      `}</style>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">

        {/* Return Navigation */}
        <div>
          <Link
            href="/patient-education"
            className="inline-flex items-center gap-2 text-xs font-black text-slate-700 hover:text-[var(--iris)] transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-[var(--iris)] rtl:-scale-x-100" />
            <span>{t("articles.returnTo")}</span>
          </Link>
        </div>

        {/* Unified Article Header & Hero Section (NO separate card boxes) */}
        <header className="space-y-4 border-b border-slate-200/80 pb-8">
          {article.category && (
            <span className="inline-block bg-[#1E1433] text-white text-[10px] font-black px-3.5 py-1.5 rounded-full uppercase tracking-wider shadow-xs">
              {pick(article, "category")}
            </span>
          )}

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-[#2B1F1A] tracking-tight leading-tight">
            {pick(article, "title")}
          </h1>

          <div className="flex items-center gap-3 text-xs font-bold text-slate-500 pt-1">
            <div className="flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-[var(--iris)]" />
              <span>
                {t("articles.publishedOn")}{" "}
                {article.publishedAt ? (
                  <span dir="ltr">{article.publishedAt}</span>
                ) : (
                  t("articles.recently")
                )}
              </span>
            </div>
            <span>•</span>
            <span className="text-[var(--iris)] font-extrabold">{t("brand.full")}</span>
          </div>

          {pick(article, "excerpt") && (
            <p className="text-base sm:text-lg font-semibold text-slate-600 leading-relaxed border-s-4 border-[var(--iris)] ps-4 py-2 bg-white/80 rounded-e-2xl shadow-xs mt-4">
              {pick(article, "excerpt")}
            </p>
          )}

          {/* Cover Hero Banner Image (if added by Admin) */}
          {article.featuredImage && (
            <div className="pt-4">
              <div className="w-full max-h-[460px] rounded-3xl overflow-hidden shadow-lg border border-slate-200/80">
                <Image
                  src={article.featuredImage}
                  alt={pick(article, "title")}
                  width={800}
                  height={460}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          )}
        </header>

        {/* Unified Article Content Column (Flows directly on page without boxed card wrapper) */}
        <main className="max-w-3xl mx-auto py-2">
          <article
            className="article-content prose prose-slate max-w-none text-slate-800 text-base sm:text-lg leading-relaxed font-sans
              [&_h2]:text-2xl [&_h2]:sm:text-3xl [&_h2]:font-extrabold [&_h2]:text-[#1E1433] [&_h2]:mt-10 [&_h2]:mb-4 [&_h2]:border-b [&_h2]:border-slate-200/60 [&_h2]:pb-2.5
              [&_h3]:text-xl [&_h3]:font-bold [&_h3]:text-[#2B1F1A] [&_h3]:mt-7 [&_h3]:mb-3
              [&_p]:mb-6 [&_p]:text-slate-700 [&_p]:font-medium [&_p]:leading-relaxed
              [&_ul]:list-disc [&_ul]:ps-6 [&_ul]:space-y-2.5 [&_ul]:my-6 [&_ul]:text-slate-800
              [&_ol]:list-decimal [&_ol]:ps-6 [&_ol]:space-y-2.5 [&_ol]:my-6 [&_ol]:text-slate-800
              [&_li]:font-medium [&_li]:text-slate-700
              [&_blockquote]:border-s-4 [&_blockquote]:border-[var(--iris)] [&_blockquote]:bg-rose-50/60 [&_blockquote]:p-4 [&_blockquote]:rounded-e-2xl [&_blockquote]:italic [&_blockquote]:my-6"
            dangerouslySetInnerHTML={{ __html: pick(article, "contentHtml") || "" }}
          />
        </main>

        {/* Bottom CTA Banner */}
        <section className="bg-[#1E1433] text-white p-8 sm:p-10 rounded-3xl text-center space-y-4 shadow-xl mt-12">
          <h3 className="text-xl sm:text-2xl font-black text-white">
            {t("articles.ctaHeading")}
          </h3>
          <p className="text-xs sm:text-sm text-slate-200 max-w-xl mx-auto font-medium leading-relaxed">
            {t("articles.ctaText")}
          </p>
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <ArticleAppointmentButton className="w-full sm:w-auto px-8 py-3.5 text-xs sm:text-sm" />
            <a
              href="tel:03241111691"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 text-white font-extrabold px-6 py-3.5 rounded-2xl text-xs sm:text-sm border border-white/20 transition-colors"
            >
              <Phone className="w-4 h-4 text-[#5EEAD4]" />
              <span>{t("common.callHelpline")} <span dir="ltr">(0324-1111691)</span></span>
            </a>
          </div>
        </section>

        {/* Related Articles Section */}
        {related.length > 0 && (
          <section className="space-y-4 pt-8 border-t border-slate-200">
            <h3 className="text-lg font-black text-[#2B1F1A] flex items-center gap-2">
              <Sparkles className="w-4.5 h-4.5 text-[var(--iris)]" />
              <span>{t("articles.relatedHeading")}</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {related.map((rel) => (
                <Link
                  key={rel.id}
                  href={`/patient-education/${rel.slug || rel.id}`}
                  className="bg-white p-5 rounded-2xl border border-[var(--line)] shadow-2xs hover:shadow-md hover:border-[var(--iris)] transition-all flex flex-col justify-between group"
                >
                  <div className="space-y-2">
                    <span className="text-[10px] font-bold text-[var(--iris)] uppercase tracking-wider block">
                      {pick(rel, "category") || t("common.general")}
                    </span>
                    <h4 className="text-sm font-extrabold text-[#2B1F1A] group-hover:text-[var(--iris)] transition-colors line-clamp-2 leading-snug">
                      {pick(rel, "title")}
                    </h4>
                  </div>
                  <div className="pt-3 flex items-center gap-1 text-[11px] font-bold text-slate-500">
                    <span>{t("articles.readArticle")}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[var(--iris)] rtl:-scale-x-100 group-hover:translate-x-1 rtl:group-hover:-translate-x-1 transition-transform" />
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

      </div>
    </div>
  );
}
