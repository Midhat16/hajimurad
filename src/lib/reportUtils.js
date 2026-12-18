import { collection, doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";

export const REPORT_COLLECTIONS = ["annualReports", "auditReports", "audit_reports", "reports"];

function firstNonEmpty(...values) {
  for (const val of values) {
    if (typeof val === "string" && val.trim()) {
      return val.trim();
    }
    if (typeof val === "number" && !Number.isNaN(val)) {
      return String(val);
    }
  }
  return "";
}

/**
 * Resolve PDF/document URL across current and legacy Firestore field names.
 */
export function getReportUrl(report) {
  if (!report) return "";
  return firstNonEmpty(
    report.fileUrl,
    report.media_url,
    report.mediaUrl,
    report.pdfUrl,
    report.pdf_url,
    report.url,
    report.documentUrl,
    report.file_url,
    report.link
  );
}

/**
 * Documents missing is_active/isActive are treated as active; only explicit false hides them.
 */
export function isReportActive(report) {
  if (!report) return false;
  if (report.is_active === false || report.isActive === false || report.active === false) {
    return false;
  }
  if (report.isPublished === false) {
    return false;
  }
  return true;
}

/**
 * Determine document type ("annual" | "audit" | "certificate") across legacy & current schemas.
 */
export function getReportDocType(report, auditTabIds = new Set()) {
  if (!report) return "annual";

  const rawType = firstNonEmpty(report.docType, report.doc_type, report.type).toLowerCase();
  if (rawType === "certificate" || rawType === "cert") return "certificate";
  if (
    rawType === "audit" ||
    rawType === "audit_report" ||
    rawType === "audit-report" ||
    rawType === "auditreport"
  ) {
    return "audit";
  }
  if (
    rawType === "annual" ||
    rawType === "annual_report" ||
    rawType === "annual-report" ||
    rawType === "annualreport"
  ) {
    return "annual";
  }

  if (report._collection === "auditReports" || report._collection === "audit_reports") {
    return "audit";
  }

  const tabId = firstNonEmpty(report.tabId, report.tab_id);
  if (tabId && auditTabIds.has(tabId)) {
    return "audit";
  }

  const labelHint = firstNonEmpty(report.tabName, report.tab_name, report.category).toLowerCase();
  if (labelHint.includes("audit")) return "audit";
  if (labelHint.includes("certificate")) return "certificate";

  const titleHint = firstNonEmpty(report.title, report.name).toLowerCase();
  if (titleHint.includes("audit report")) return "audit";

  return "annual";
}

export function getReportTitle(report, tabMap = new Map(), fallback = "Report") {
  if (!report) return fallback;
  const tabId = firstNonEmpty(report.tabId, report.tab_id);
  return (
    firstNonEmpty(
      report.title,
      report.name,
      report.documentTitle,
      report.year,
      report.tabName,
      report.tab_name,
      tabId ? tabMap.get(tabId) : "",
      report.category
    ) || fallback
  );
}

export function getReportCategory(report, tabMap = new Map()) {
  if (!report) return "Report";
  const tabId = firstNonEmpty(report.tabId, report.tab_id);
  return (
    firstNonEmpty(
      report.category,
      report.tabName,
      report.tab_name,
      tabId ? tabMap.get(tabId) : "",
      report.year,
      report.title,
      report.name
    ) || "Report"
  );
}

/**
 * Localized display title: Urdu fields first in Urdu mode, English chain
 * otherwise. Filter/docType logic always uses the English helpers above.
 */
export function getReportTitleLocalized(report, tabMap = new Map(), tabMapUr = new Map(), fallback = "Report", lang = "en") {
  if (!report) return fallback;
  if (lang === "ur") {
    const tabId = firstNonEmpty(report.tabId, report.tab_id);
    const urdu = firstNonEmpty(
      report.titleUr,
      report.nameUr,
      report.documentTitleUr,
      report.tabNameUr,
      tabId ? tabMapUr.get(tabId) : "",
      report.categoryUr,
      report.yearUr
    );
    if (urdu) return urdu;
  }
  return getReportTitle(report, tabMap, fallback);
}

/**
 * Localized category label. The English category remains the filter key;
 * only the displayed label changes.
 */
export function getReportCategoryLocalized(report, tabMap = new Map(), tabMapUr = new Map(), lang = "en", fallback = "Report") {
  if (!report) return fallback;
  if (lang === "ur") {
    const tabId = firstNonEmpty(report.tabId, report.tab_id);
    const urdu = firstNonEmpty(
      report.categoryUr,
      report.tabNameUr,
      tabId ? tabMapUr.get(tabId) : ""
    );
    if (urdu) return urdu;
    const english = getReportCategory(report, tabMap);
    return english === "Report" ? fallback : english;
  }
  return getReportCategory(report, tabMap);
}

function getTimestampMillis(ts) {
  if (!ts) return 0;
  if (typeof ts.toMillis === "function") return ts.toMillis();
  if (typeof ts.seconds === "number") return ts.seconds * 1000;
  return 0;
}

export function sortReports(list) {
  return [...list].sort((a, b) => {
    const orderA = Number.isFinite(Number(a.order)) ? Number(a.order) : Number.MAX_SAFE_INTEGER;
    const orderB = Number.isFinite(Number(b.order)) ? Number(b.order) : Number.MAX_SAFE_INTEGER;
    if (orderA !== orderB) return orderA - orderB;

    const timeDiff =
      getTimestampMillis(b.createdAt || b.updatedAt) -
      getTimestampMillis(a.createdAt || a.updatedAt);
    if (timeDiff !== 0) return timeDiff;

    return getReportTitle(a).localeCompare(getReportTitle(b));
  });
}

/**
 * Subscribe to all report collections and tab metadata without orderBy/where
 * filters that would drop legacy documents missing optional fields.
 */
export function subscribeToReports({ onData, onError } = {}) {
  const docsByCollection = new Map(REPORT_COLLECTIONS.map((c) => [c, []]));
  const auditTabIds = new Set();
  const tabMap = new Map();
  const tabMapUr = new Map();
  let settledCollections = 0;
  const seenCollections = new Set();

  const emit = () => {
    const merged = [];
    for (const colName of REPORT_COLLECTIONS) {
      merged.push(...(docsByCollection.get(colName) || []));
    }
    onData?.({
      documents: sortReports(merged),
      auditTabIds: new Set(auditTabIds),
      tabMap: new Map(tabMap),
      tabMapUr: new Map(tabMapUr),
      settled: settledCollections >= REPORT_COLLECTIONS.length,
    });
  };

  const unsubs = [];

  for (const colName of REPORT_COLLECTIONS) {
    try {
      const unsub = onSnapshot(
        collection(db, colName),
        (snap) => {
          docsByCollection.set(
            colName,
            snap.docs.map((d) => ({
              id: d.id,
              _collection: colName,
              ...d.data(),
            }))
          );
          if (!seenCollections.has(colName)) {
            seenCollections.add(colName);
            settledCollections += 1;
          }
          emit();
        },
        (err) => {
          console.warn(`Reports subscription notice (${colName}):`, err?.message || err);
          if (!seenCollections.has(colName)) {
            seenCollections.add(colName);
            settledCollections += 1;
          }
          emit();
          if (colName === "annualReports") {
            onError?.(err);
          }
        }
      );
      unsubs.push(unsub);
    } catch (err) {
      console.warn(`Reports setup notice (${colName}):`, err?.message || err);
      if (!seenCollections.has(colName)) {
        seenCollections.add(colName);
        settledCollections += 1;
      }
    }
  }

  for (const tabDocId of ["auditReportsTabs", "annualReportsTabs"]) {
    try {
      const unsub = onSnapshot(
        doc(db, "siteContent", tabDocId),
        (snap) => {
          if (snap.exists()) {
            const tabs = Array.isArray(snap.data()?.tabs) ? snap.data().tabs : [];
            for (const tab of tabs) {
              if (tab?.id && tab?.name) {
                tabMap.set(tab.id, tab.name);
              }
              if (tab?.id && tab?.nameUr) {
                tabMapUr.set(tab.id, tab.nameUr);
              }
              if (tabDocId === "auditReportsTabs" && tab?.id) {
                auditTabIds.add(tab.id);
              }
            }
            emit();
          }
        },
        (err) => {
          console.warn(`Report tabs notice (${tabDocId}):`, err?.message || err);
        }
      );
      unsubs.push(unsub);
    } catch (err) {
      console.warn(`Report tabs setup notice (${tabDocId}):`, err?.message || err);
    }
  }

  return () => {
    unsubs.forEach((unsub) => {
      try {
        unsub();
      } catch {}
    });
  };
}
