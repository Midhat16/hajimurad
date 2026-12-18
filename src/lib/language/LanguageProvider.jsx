"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react";
import {
  DEFAULT_LANGUAGE,
  LANGUAGE_STORAGE_KEY,
  isSupportedLanguage,
  pickField,
  pickList,
  resolveInitialLanguage,
  translate,
} from "./core.mjs";

const LanguageContext = createContext({
  lang: DEFAULT_LANGUAGE,
  setLang: () => {},
  t: (key, params) => translate(DEFAULT_LANGUAGE, key, params),
  pick: (doc, field) => pickField(doc, field, DEFAULT_LANGUAGE),
  pickList: (doc, field) => pickList(doc, field, DEFAULT_LANGUAGE),
});

export function useLanguage() {
  return useContext(LanguageContext);
}

// External store so the saved/?lang= choice can apply after hydration
// without a mismatch: the server snapshot is always English (matching the
// static HTML), the client snapshot resolves the visitor's real choice.
let cachedLang = null;
const listeners = new Set();

function readInitialLanguage() {
  let queryLang = null;
  let storedLang = null;
  try {
    queryLang = new URLSearchParams(window.location.search).get("lang");
    storedLang = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
  } catch {
    // Storage can be unavailable (private mode); fall back to English.
  }
  return resolveInitialLanguage({ queryLang, storedLang });
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  if (cachedLang === null) cachedLang = readInitialLanguage();
  return cachedLang;
}

function getServerSnapshot() {
  return DEFAULT_LANGUAGE;
}

function setLanguage(next) {
  if (!isSupportedLanguage(next) || next === cachedLang) return;
  cachedLang = next;
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
  } catch {
    // Non-fatal: language still switches for this session.
  }
  listeners.forEach((listener) => listener());
}

// Public-website-only language state. Mounted by PublicLayoutWrapper for
// public routes; admin/doctor routes never mount it, so those panels stay
// English LTR.
export default function LanguageProvider({ children }) {
  const lang = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === "ur" ? "rtl" : "ltr";
    return () => {
      // Leaving the public site (e.g. into admin/doctor) restores English LTR.
      root.lang = DEFAULT_LANGUAGE;
      root.dir = "ltr";
    };
  }, [lang]);

  const setLang = useCallback((next) => setLanguage(next), []);

  const value = useMemo(
    () => ({
      lang,
      setLang,
      t: (key, params) => translate(lang, key, params),
      pick: (doc, field) => pickField(doc, field, lang),
      pickList: (doc, field) => pickList(doc, field, lang),
    }),
    [lang, setLang]
  );

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
}
