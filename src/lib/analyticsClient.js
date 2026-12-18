"use client";

import { buildAnalyticsEvent } from "./analytics.mjs";

// Fire-and-forget analytics. Never throws, never blocks a form: if GA is
// not configured/loaded yet the event is queued (capped) for the
// AnalyticsScripts component to flush, or simply dropped.
export function trackEvent(name, params = {}) {
  try {
    if (typeof window === "undefined") return;
    const event = buildAnalyticsEvent(name, params);
    if (!event) return;
    if (typeof window.gtag === "function" && window.__hmehtGaReady) {
      window.gtag("event", event.name, event.params);
      return;
    }
    const queue = window.__hmehtAnalyticsQueue || [];
    if (queue.length < 20) queue.push(event);
    window.__hmehtAnalyticsQueue = queue;
  } catch {
    // Analytics must never break booking/forms.
  }
}
