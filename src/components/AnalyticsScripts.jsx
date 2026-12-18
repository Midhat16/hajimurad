"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useLanguage } from "@/lib/language/LanguageProvider";
import {
  gaScriptUrl,
  isPublicAnalyticsRoute,
  resolveAnalyticsConfig,
  sanitizeEventParams,
  tawkScriptUrl,
} from "@/lib/analytics.mjs";
import { trackEvent } from "@/lib/analyticsClient";

const ENV_CONFIG = {
  gaMeasurementId: process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || "",
  tawkPropertyId: process.env.NEXT_PUBLIC_TAWK_PROPERTY_ID || "",
  tawkWidgetId: process.env.NEXT_PUBLIC_TAWK_WIDGET_ID || "",
};

function loadScriptOnce(src, id) {
  if (document.getElementById(id)) return;
  const script = document.createElement("script");
  script.id = id;
  script.async = true;
  script.src = src;
  script.charset = "UTF-8";
  script.setAttribute("crossorigin", "*");
  document.head.appendChild(script);
}

// GA4 + Tawk.to, public pages only, inactive until IDs are configured in
// Admin -> Settings (or env fallback). Scripts load lazily after idle so
// they never block rendering. No patient data is ever sent: events use
// the allowlisted params from analytics.mjs, GA runs with anonymize_ip
// and no user_id, and no Tawk visitor name/email attributes are set.
export default function AnalyticsScripts() {
  const pathname = usePathname();
  const { lang } = useLanguage();
  const [config, setConfig] = useState(() => resolveAnalyticsConfig({}, ENV_CONFIG));
  const [gaReady, setGaReady] = useState(false);
  const gaReadyRef = useRef(false);
  const lastPageRef = useRef("");
  const firstLangRef = useRef(true);
  const langRef = useRef(lang);
  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  const isPublic = isPublicAnalyticsRoute(pathname);

  // Admin-configured IDs (siteContent/analytics) override env fallback.
  useEffect(() => {
    if (!isPublic) return;
    const unsubscribe = onSnapshot(
      doc(db, "siteContent", "analytics"),
      (snapshot) => {
        const data = snapshot.exists() ? snapshot.data() : {};
        setConfig(resolveAnalyticsConfig(data, ENV_CONFIG));
      },
      (error) => console.warn("AnalyticsScripts config error:", error)
    );
    return () => unsubscribe();
  }, [isPublic]);

  // Lazy-load GA4 once an ID exists.
  useEffect(() => {
    if (!isPublic || !config.gaMeasurementId || gaReadyRef.current) return;
    let cancelled = false;
    const start = () => {
      if (cancelled || gaReadyRef.current) return;
      window.dataLayer = window.dataLayer || [];
      window.gtag =
        window.gtag ||
        function gtag() {
          window.dataLayer.push(arguments);
        };
      window.gtag("js", new Date());
      window.gtag("config", config.gaMeasurementId, {
        anonymize_ip: true,
        send_page_view: false,
      });
      loadScriptOnce(gaScriptUrl(config.gaMeasurementId), "hmeht-ga-script");
      gaReadyRef.current = true;
      setGaReady(true);
      window.__hmehtGaReady = true;
      // Flush events queued before GA loaded (e.g. an early booking).
      const queue = window.__hmehtAnalyticsQueue || [];
      window.__hmehtAnalyticsQueue = [];
      queue.forEach((event) => {
        try {
          window.gtag("event", event.name, event.params);
        } catch {
          // ignore
        }
      });
      lastPageRef.current = "";
    };
    const idle =
      typeof window.requestIdleCallback === "function"
        ? window.requestIdleCallback(start, { timeout: 3000 })
        : window.setTimeout(start, 2000);
    return () => {
      cancelled = true;
      if (typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idle);
      } else {
        window.clearTimeout(idle);
      }
    };
  }, [isPublic, config.gaMeasurementId]);

  // SPA pageviews on route change (initial page included once GA is ready).
  useEffect(() => {
    if (!isPublic || !gaReady) return;
    const pagePath = pathname || "/";
    if (lastPageRef.current === pagePath) return;
    lastPageRef.current = pagePath;
    try {
      window.gtag(
        "event",
        "page_view",
        sanitizeEventParams({ page_path: pagePath, language: langRef.current })
      );
    } catch {
      // ignore
    }
  }, [isPublic, pathname, gaReady]);

  // Language switch event (skip the initial language).
  useEffect(() => {
    if (firstLangRef.current) {
      firstLangRef.current = false;
      return;
    }
    trackEvent("language_switch", { language: lang });
    // Best effort: tell Tawk the site language. The widget UI language
    // itself is controlled by the Tawk property settings.
    try {
      if (window.Tawk_API?.setAttributes) {
        window.Tawk_API.setAttributes({ language: lang }, () => {});
      }
    } catch {
      // ignore
    }
  }, [lang]);

  // WhatsApp / call click tracking via one delegated listener. Only the
  // event name + language are sent, never the number.
  useEffect(() => {
    if (!isPublic) return;
    const onClick = (event) => {
      try {
        const anchor = event.target?.closest?.("a[href]");
        if (!anchor) return;
        const href = anchor.getAttribute("href") || "";
        if (href.startsWith("https://wa.me/") || href.includes("api.whatsapp.com")) {
          trackEvent("whatsapp_click", { language: langRef.current });
        } else if (href.startsWith("tel:")) {
          trackEvent("call_click", { language: langRef.current });
        }
      } catch {
        // ignore
      }
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [isPublic]);

  // Lazy-load Tawk.to once both IDs exist. customStyle offsets keep the
  // chat bubble above the floating WhatsApp button and the mobile
  // bottom bar instead of overlapping them.
  useEffect(() => {
    if (!isPublic) return;
    const src = tawkScriptUrl(config.tawkPropertyId, config.tawkWidgetId);
    if (!src) return;
    let cancelled = false;
    const start = () => {
      if (cancelled || document.getElementById("hmeht-tawk-script")) return;
      window.Tawk_API = window.Tawk_API || {};
      window.Tawk_API.customStyle = {
        visibility: {
          desktop: { position: "br", xOffset: 24, yOffset: 96 },
          mobile: { position: "br", xOffset: 16, yOffset: 168 },
        },
      };
      const previousOnLoad = window.Tawk_API.onLoad;
      window.Tawk_API.onLoad = function onLoad() {
        try {
          window.Tawk_API.setAttributes({ language: langRef.current }, () => {});
        } catch {
          // ignore
        }
        if (typeof previousOnLoad === "function") previousOnLoad();
      };
      window.Tawk_LoadStart = new Date();
      loadScriptOnce(src, "hmeht-tawk-script");
      document.documentElement.classList.add("tawk-active");
    };
    const idle =
      typeof window.requestIdleCallback === "function"
        ? window.requestIdleCallback(start, { timeout: 4000 })
        : window.setTimeout(start, 2500);
    return () => {
      cancelled = true;
      if (typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idle);
      } else {
        window.clearTimeout(idle);
      }
    };
  }, [isPublic, config.tawkPropertyId, config.tawkWidgetId]);

  return null;
}
