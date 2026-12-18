// Pure language helpers (no React) so they can be unit-tested with node --test.
import { en } from "./en.mjs";
import { ur } from "./ur.mjs";

export const LANGUAGES = ["en", "ur"];
export const DEFAULT_LANGUAGE = "en";
export const LANGUAGE_STORAGE_KEY = "hmeht-lang";

const DICTIONARIES = { en, ur };

export function isSupportedLanguage(value) {
  return LANGUAGES.includes(value);
}

// Resolve the starting language: explicit ?lang= wins, then the saved
// choice, then English (first-visit default).
export function resolveInitialLanguage({ queryLang, storedLang } = {}) {
  if (isSupportedLanguage(queryLang)) return queryLang;
  if (isSupportedLanguage(storedLang)) return storedLang;
  return DEFAULT_LANGUAGE;
}

// Dictionary lookup with English fallback, then the key itself.
// Supports {name} placeholders: translate("ur", "x", { name: "Ali" }).
export function translate(lang, key, params) {
  const dict = DICTIONARIES[lang] || en;
  let text = dict[key];
  if (text === undefined) text = en[key];
  if (text === undefined) {
    if (process.env.NODE_ENV !== "production") {
      console.warn(`[language] Missing dictionary key: ${key}`);
    }
    return key;
  }
  if (params) {
    for (const [name, value] of Object.entries(params)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
  }
  return text;
}

function isNonEmpty(value) {
  if (typeof value === "string") return value.trim() !== "";
  return value !== undefined && value !== null;
}

// Localized Firestore field picker: in Urdu mode returns doc[field + "Ur"]
// when the admin has filled it, otherwise the English field. English mode
// always returns the English field, byte-identical to pre-translation code.
export function pickField(doc, field, lang) {
  if (!doc || typeof doc !== "object") return undefined;
  if (lang === "ur") {
    const urduValue = doc[`${field}Ur`];
    if (isNonEmpty(urduValue)) return urduValue;
  }
  return doc[field];
}

// Array variant for parallel lists such as services.features/featuresUr.
export function pickList(doc, field, lang) {
  if (!doc || typeof doc !== "object") return [];
  if (lang === "ur") {
    const urduList = doc[`${field}Ur`];
    if (Array.isArray(urduList) && urduList.some(isNonEmpty)) return urduList;
  }
  return Array.isArray(doc[field]) ? doc[field] : [];
}

// True when a document still needs its Urdu field filled (admin badge use).
export function isUrduMissing(doc, field) {
  if (!doc || typeof doc !== "object") return false;
  return isNonEmpty(doc[field]) && !isNonEmpty(doc[`${field}Ur`]);
}
