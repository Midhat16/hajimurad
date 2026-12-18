"use client";

// Admin Urdu backfill review tool (Phase 7).
// Scans admin-managed collections and lists English display fields whose
// Urdu counterpart is missing or outdated. Each item is reviewed and
// saved individually (auto-draft or manual) — saving writes ONLY the
// *Ur field (+ source hash) with merge. English data is never touched
// and there is no bulk overwrite. Admin UI stays English.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { collection, doc, getDoc, getDocs, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import UrduField from "@/components/admin/UrduField";
import {
  COLLECTION_LABELS,
  extractItems,
  extractGallerySubcategoryItems,
  extractInternshipItems,
  buildWrites,
  summarize,
  filterItems,
  sourceHash,
} from "@/lib/urduBackfill.mjs";
import { Languages, RefreshCw, Save, AlertCircle, CheckCircle2, Search } from "lucide-react";

const SCAN_COLLECTIONS = [
  "siteContent",
  "services",
  "technologies",
  "doctors",
  "articles",
  "faqs",
  "events",
  "successStories",
  "newsletters",
  "galleryImages",
  "aboutTabs",
  "annualReports",
];

const PAGE_SIZE = 15;

export default function AdminUrduBackfillPage() {
  const [items, setItems] = useState([]);
  const [edits, setEdits] = useState({});
  const [loading, setLoading] = useState(true);
  const [collectionErrors, setCollectionErrors] = useState([]);
  const [savingKey, setSavingKey] = useState(null);
  const [itemMessages, setItemMessages] = useState({});
  const [collectionFilter, setCollectionFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("todo");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const runScan = useCallback(async () => {
    const found = [];
    const errors = [];

    for (const name of SCAN_COLLECTIONS) {
      try {
        const snap = await getDocs(collection(db, name));
        for (const docSnap of snap.docs) {
          found.push(...extractItems(name, docSnap.id, docSnap.data()));
          if (name === "galleryImages") {
            try {
              const subSnap = await getDocs(collection(db, "galleryImages", docSnap.id, "subcategories"));
              for (const sub of subSnap.docs) {
                found.push(...extractGallerySubcategoryItems(docSnap.id, sub.id, sub.data()));
              }
            } catch (err) {
              errors.push(`Gallery subcategories of "${docSnap.id}": ${err?.message || "read failed"}`);
            }
          }
        }
      } catch (err) {
        errors.push(`${COLLECTION_LABELS[name] || name}: ${err?.message || "read failed"}`);
      }
    }

    try {
      const [detailsSnap, sliderSnap] = await Promise.all([
        getDoc(doc(db, "internships", "details")),
        getDoc(doc(db, "internships", "imageSlider")),
      ]);
      found.push(
        ...extractInternshipItems(
          detailsSnap.exists() ? detailsSnap.data() : {},
          sliderSnap.exists() ? sliderSnap.data() : {}
        )
      );
    } catch (err) {
      errors.push(`Internships: ${err?.message || "read failed"}`);
    }

    const order = { missing: 0, outdated: 1, ok: 2 };
    found.sort(
      (a, b) =>
        order[a.status] - order[b.status] ||
        a.collection.localeCompare(b.collection) ||
        a.docLabel.localeCompare(b.docLabel) ||
        a.fieldLabel.localeCompare(b.fieldLabel)
    );
    return { found, errors };
  }, []);

  const applyScan = useCallback(({ found, errors }) => {
    setItems(found);
    setEdits(Object.fromEntries(found.map((i) => [i.key, i.urdu])));
    setCollectionErrors(errors);
    setPage(1);
    setLoading(false);
  }, []);

  const scan = useCallback(() => {
    setLoading(true);
    setCollectionErrors([]);
    runScan().then(applyScan);
  }, [runScan, applyScan]);

  useEffect(() => {
    let cancelled = false;
    runScan().then((result) => {
      if (!cancelled) applyScan(result);
    });
    return () => {
      cancelled = true;
    };
  }, [runScan, applyScan]);

  const counts = useMemo(() => summarize(items), [items]);
  const visible = useMemo(
    () => filterItems(items, { collection: collectionFilter, status: statusFilter, search }),
    [items, collectionFilter, statusFilter, search]
  );
  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pageItems = visible.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  function setMessage(key, type, text) {
    setItemMessages((prev) => ({ ...prev, [key]: { type, text } }));
  }

  // After a save, refresh local snapshots so saving another field of the
  // same nested array/program does not overwrite the Urdu just saved.
  function applyLocalWrites(savedItem, writes, urduText) {
    setItems((prev) =>
      prev.map((item) => {
        if (item.key === savedItem.key) {
          return { ...item, urdu: urduText, status: "ok", savedHash: sourceHash(item.english) };
        }
        let next = item;
        for (const write of writes) {
          if (item.kind === "nested" && write.data[item.arrayField] && item.docPath?.join("/") === write.path.join("/")) {
            next = { ...next, snapshot: { array: write.data[item.arrayField].map((e) => ({ ...e })) } };
          }
          if (item.kind === "parallel" && write.data[item.urField] && item.docPath?.join("/") === write.path.join("/")) {
            next = {
              ...next,
              snapshot: {
                ...next.snapshot,
                urArr: [...write.data[item.urField]],
                hashes: [...(write.data[item.urField + "SourceHashes"] || [])],
              },
            };
          }
          if ((item.kind === "program" || item.kind === "programNested") && write.data.programs) {
            const program = write.data.programs.find((p) => p.id === item.docId);
            next = {
              ...next,
              snapshot: { programs: write.data.programs.map((p) => ({ ...p })), program: program ? { ...program } : next.snapshot.program },
            };
          }
          if (item.kind === "slide" && write.data.slides) {
            next = { ...next, snapshot: { slides: write.data.slides.map((s) => ({ ...s })) } };
          }
        }
        return next;
      })
    );
  }

  async function handleSave(item) {
    if (savingKey) return;
    const urduText = (edits[item.key] || "").trim();
    if (!urduText) {
      setMessage(item.key, "error", "Urdu text is empty — write or auto-draft it first, then Save.");
      return;
    }
    if (
      item.urdu.trim() &&
      urduText !== item.urdu.trim() &&
      typeof window !== "undefined" &&
      !window.confirm("This field already has Urdu saved. Replace it with the reviewed text above?")
    ) {
      return;
    }
    const writes = buildWrites(item, urduText);
    if (!writes.length) {
      setMessage(item.key, "error", "Nothing to save for this item.");
      return;
    }
    setSavingKey(item.key);
    setMessage(item.key, "info", "Saving…");
    try {
      const warnings = [];
      for (const write of writes) {
        try {
          await setDoc(doc(db, ...write.path), write.data, { merge: true });
        } catch (err) {
          if (write.primary) throw err;
          warnings.push(write.path.join("/"));
        }
      }
      applyLocalWrites(item, writes, urduText);
      setMessage(
        item.key,
        warnings.length ? "error" : "success",
        warnings.length
          ? `Saved to main copy. Secondary copy failed: ${warnings.join(", ")} — please retry Save.`
          : "Saved. Urdu is now live for this field."
      );
    } catch (err) {
      setMessage(item.key, "error", `Save failed: ${err?.message || "unknown error"}. Nothing was changed for this field.`);
    } finally {
      setSavingKey(null);
    }
  }

  const selectClass =
    "bg-white border border-[var(--line)] rounded-xl px-3 py-2.5 text-sm font-semibold text-[#2B1F1A] focus:outline-none focus:ring-4 focus:ring-[var(--iris)]/20";

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#2B1F1A] flex items-center gap-2">
            <Languages className="w-6 h-6 text-[var(--iris)]" /> Urdu Backfill
          </h1>
          <p className="text-sm text-slate-600 font-medium mt-1 max-w-2xl">
            Existing content whose Urdu is missing or outdated. Review each item — auto-draft or type
            manually — then Save. Saving writes only the Urdu field; English content is never changed.
          </p>
        </div>
        <button
          type="button"
          onClick={scan}
          disabled={loading}
          className="flex items-center gap-2 bg-[var(--iris)] text-white text-sm font-bold px-4 py-2.5 rounded-xl hover:opacity-90 disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> Rescan
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          ["Total fields", counts.total],
          ["Urdu missing", counts.missing],
          ["Urdu outdated", counts.outdated],
          ["Done", counts.done],
        ].map(([label, value]) => (
          <div key={label} className="bg-white border border-[var(--line)] rounded-2xl px-4 py-3">
            <p className="text-[11px] font-black uppercase tracking-wider text-slate-500">{label}</p>
            <p className="text-2xl font-extrabold text-[#2B1F1A]">{loading ? "…" : value}</p>
          </div>
        ))}
      </div>

      {collectionErrors.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 space-y-1">
          <p className="text-sm font-bold text-amber-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4" /> Some collections could not be read:
          </p>
          {collectionErrors.map((e) => (
            <p key={e} className="text-xs font-semibold text-amber-700">{e}</p>
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-3 items-center">
        <select
          aria-label="Filter by section"
          value={collectionFilter}
          onChange={(e) => { setCollectionFilter(e.target.value); setPage(1); }}
          className={selectClass}
        >
          <option value="all">All sections</option>
          {Object.entries(COLLECTION_LABELS).map(([key, label]) => (
            <option key={key} value={key}>{label}</option>
          ))}
        </select>
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          className={selectClass}
        >
          <option value="todo">Needs Urdu (missing + outdated)</option>
          <option value="missing">Missing only</option>
          <option value="outdated">Outdated only</option>
          <option value="ok">Done only</option>
          <option value="all">All statuses</option>
        </select>
        <label className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search content…"
            className="w-full bg-white border border-[var(--line)] rounded-xl pl-9 pr-3 py-2.5 text-sm font-semibold text-[#2B1F1A] focus:outline-none focus:ring-4 focus:ring-[var(--iris)]/20"
          />
        </label>
      </div>

      {loading ? (
        <div className="bg-white border border-[var(--line)] rounded-2xl px-6 py-14 text-center">
          <div className="w-10 h-10 border-4 border-[var(--iris)] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-bold text-slate-600">Scanning content for missing Urdu…</p>
        </div>
      ) : visible.length === 0 ? (
        <div className="bg-white border border-[var(--line)] rounded-2xl px-6 py-14 text-center">
          <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-3" />
          <p className="text-sm font-bold text-[#2B1F1A]">
            {items.length === 0
              ? "No translatable content found yet. Add content in the admin sections first, then rescan."
              : "Nothing matches this filter. Urdu for the selected content is complete."}
          </p>
        </div>
      ) : (
        <>
          <p className="text-xs font-bold text-slate-500">
            Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, visible.length)} of {visible.length}
          </p>
          <div className="space-y-4">
            {pageItems.map((item) => {
              const message = itemMessages[item.key];
              return (
                <section key={item.key} className="bg-white border border-[var(--line)] rounded-2xl p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-wider bg-[var(--fog)] border border-[var(--line)] text-[var(--iris)] px-2 py-0.5 rounded-md">
                      {COLLECTION_LABELS[item.collection] || item.collection}
                    </span>
                    <span className="text-sm font-extrabold text-[#2B1F1A]">{item.docLabel}</span>
                    <span className="text-xs font-bold text-slate-500">· {item.fieldLabel}</span>
                    {item.status === "ok" && (
                      <span className="text-[10px] font-black bg-emerald-50 border border-emerald-200 text-emerald-700 px-2 py-0.5 rounded-md">
                        Done
                      </span>
                    )}
                  </div>
                  <div className="bg-[var(--fog)] border border-[var(--line)] rounded-xl px-4 py-3">
                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">English</p>
                    <p className="text-sm font-medium text-[#2B1F1A] whitespace-pre-wrap break-words max-h-40 overflow-y-auto">
                      {item.english}
                    </p>
                    {item.html && (
                      <p className="text-[11px] font-semibold text-slate-500 mt-2">
                        This is article HTML — keep the tags, translate only the text inside them.
                      </p>
                    )}
                  </div>
                  <UrduField
                    label={`${item.fieldLabel} (Urdu)`}
                    name={item.key}
                    value={edits[item.key] || ""}
                    onChange={(e) => setEdits((prev) => ({ ...prev, [item.key]: e.target.value }))}
                    englishValue={item.english}
                    rows={item.rows || undefined}
                    savedSourceHash={item.savedHash || undefined}
                  />
                  <div className="flex items-center gap-3 flex-wrap">
                    <button
                      type="button"
                      onClick={() => handleSave(item)}
                      disabled={savingKey !== null}
                      className="flex items-center gap-2 bg-[var(--ink)] text-white text-sm font-bold px-4 py-2.5 rounded-xl hover:opacity-90 disabled:opacity-50 disabled:cursor-wait"
                    >
                      <Save className="w-4 h-4" />
                      {savingKey === item.key ? "Saving…" : "Review done — Save Urdu"}
                    </button>
                    {message && (
                      <p
                        className={`text-xs font-bold ${
                          message.type === "success"
                            ? "text-emerald-700"
                            : message.type === "error"
                              ? "text-red-600"
                              : "text-slate-500"
                        }`}
                      >
                        {message.text}
                      </p>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
          {pageCount > 1 && (
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage(safePage - 1)}
                className="bg-white border border-[var(--line)] rounded-xl px-4 py-2 text-sm font-bold disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-sm font-bold text-slate-600">Page {safePage} of {pageCount}</span>
              <button
                type="button"
                disabled={safePage >= pageCount}
                onClick={() => setPage(safePage + 1)}
                className="bg-white border border-[var(--line)] rounded-xl px-4 py-2 text-sm font-bold disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
