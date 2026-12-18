// Pure helpers for GA4 + Tawk.to configuration and event safety.
// No patient PII ever reaches analytics: event params are allowlisted
// keys with short, pattern-checked values only.

export function normalizeGaMeasurementId(value) {
  const id = String(value || "").trim().toUpperCase();
  return /^G-[A-Z0-9]{6,20}$/.test(id) ? id : "";
}

export function isValidGaMeasurementId(value) {
  if (!String(value || "").trim()) return true; // empty = disabled
  return Boolean(normalizeGaMeasurementId(value));
}

export function normalizeTawkPropertyId(value) {
  const id = String(value || "").trim().toLowerCase();
  return /^[a-f0-9]{24}$/.test(id) ? id : "";
}

export function isValidTawkPropertyId(value) {
  if (!String(value || "").trim()) return true;
  return Boolean(normalizeTawkPropertyId(value));
}

export function normalizeTawkWidgetId(value) {
  const id = String(value || "").trim();
  return /^[A-Za-z0-9_-]{1,64}$/.test(id) ? id : "";
}

export function isValidTawkWidgetId(value) {
  if (!String(value || "").trim()) return true;
  return Boolean(normalizeTawkWidgetId(value));
}

// Admin Settings (Firestore siteContent/analytics) wins over env fallback,
// same pattern as the WhatsApp number. Invalid IDs resolve to "" so a
// typo can never inject an arbitrary script URL.
export function resolveAnalyticsConfig(adminConfig = {}, envConfig = {}) {
  return {
    gaMeasurementId:
      normalizeGaMeasurementId(adminConfig.gaMeasurementId) ||
      normalizeGaMeasurementId(envConfig.gaMeasurementId),
    tawkPropertyId:
      normalizeTawkPropertyId(adminConfig.tawkPropertyId) ||
      normalizeTawkPropertyId(envConfig.tawkPropertyId),
    tawkWidgetId:
      normalizeTawkWidgetId(adminConfig.tawkWidgetId) ||
      normalizeTawkWidgetId(envConfig.tawkWidgetId),
  };
}

export function gaScriptUrl(measurementId) {
  const id = normalizeGaMeasurementId(measurementId);
  return id
    ? `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`
    : "";
}

export function tawkScriptUrl(propertyId, widgetId) {
  const property = normalizeTawkPropertyId(propertyId);
  const widget = normalizeTawkWidgetId(widgetId);
  return property && widget
    ? `https://embed.tawk.to/${property}/${encodeURIComponent(widget)}`
    : "";
}

export function isPublicAnalyticsRoute(pathname) {
  if (!pathname) return false;
  if (pathname.startsWith("/admin")) return false;
  if (pathname === "/doctor/login" || pathname.startsWith("/doctor/")) return false;
  return true;
}

const ALLOWED_PARAM_KEYS = new Set([
  "page_path",
  "language",
  "service_category",
  "method",
]);

const PII_PATTERNS = [
  /[^\s@]+@[^\s@]+\.[^\s@]+/, // email
  /(\+?92|0)?3\d{9}/, // Pakistani mobile
  /\d{5}-\d{7}-\d/, // CNIC
  /\d{10,}/, // long digit runs (phone/account-like)
];

export function sanitizeEventParams(params = {}) {
  const clean = {};
  for (const [key, rawValue] of Object.entries(params || {})) {
    if (!ALLOWED_PARAM_KEYS.has(key)) continue;
    let value = String(rawValue ?? "").trim();
    if (!value) continue;
    if (key === "page_path") value = value.split(/[?#]/)[0];
    if (value.length > 80) value = value.slice(0, 80);
    if (PII_PATTERNS.some((pattern) => pattern.test(value))) continue;
    clean[key] = value;
  }
  return clean;
}

export const ANALYTICS_EVENTS = [
  "page_view",
  "appointment_booked",
  "whatsapp_click",
  "call_click",
  "language_switch",
  "internship_apply_submitted",
  "contact_message_sent",
];

export function buildAnalyticsEvent(name, params = {}) {
  if (!ANALYTICS_EVENTS.includes(name)) return null;
  return { name, params: sanitizeEventParams(params) };
}
