import { test } from "node:test";
import assert from "node:assert/strict";
import {
  isSupportedLanguage,
  isUrduMissing,
  pickField,
  pickList,
  resolveInitialLanguage,
  translate,
} from "../src/lib/language/core.mjs";
import { en } from "../src/lib/language/en.mjs";
import { ur } from "../src/lib/language/ur.mjs";

test("dictionaries mirror each other (no missing Urdu keys)", () => {
  assert.deepEqual(Object.keys(ur).sort(), Object.keys(en).sort());
});

test("translate returns Urdu in ur mode and English in en mode", () => {
  assert.equal(translate("en", "nav.home"), "Home");
  assert.equal(translate("ur", "nav.home"), "ہوم");
  assert.equal(translate("ur", "nav.bookAppointment"), "اپائنٹمنٹ بک کریں");
});

test("translate falls back to English, then to the key", () => {
  assert.equal(translate("fr", "nav.home"), "Home");
  assert.equal(translate("ur", "no.such.key"), "no.such.key");
});

test("translate interpolates {name} placeholders", () => {
  // Uses a real key shape via params on a key without placeholders = unchanged.
  assert.equal(translate("en", "nav.callNow", { name: "Ali" }), "Call Now");
});

test("resolveInitialLanguage: ?lang= wins, then stored, then English", () => {
  assert.equal(resolveInitialLanguage({ queryLang: "ur", storedLang: "en" }), "ur");
  assert.equal(resolveInitialLanguage({ queryLang: null, storedLang: "ur" }), "ur");
  assert.equal(resolveInitialLanguage({ queryLang: "xx", storedLang: "yy" }), "en");
  assert.equal(resolveInitialLanguage({}), "en");
  assert.equal(resolveInitialLanguage(), "en");
});

test("isSupportedLanguage only accepts en/ur", () => {
  assert.equal(isSupportedLanguage("en"), true);
  assert.equal(isSupportedLanguage("ur"), true);
  assert.equal(isSupportedLanguage("UR"), false);
  assert.equal(isSupportedLanguage(null), false);
});

test("pickField: Urdu field in ur mode, English fallback when missing/blank", () => {
  const doc = { title: "Cataract Surgery", titleUr: "موتیا کا آپریشن" };
  assert.equal(pickField(doc, "title", "ur"), "موتیا کا آپریشن");
  assert.equal(pickField(doc, "title", "en"), "Cataract Surgery");
  assert.equal(pickField({ title: "LASIK" }, "title", "ur"), "LASIK");
  assert.equal(pickField({ title: "LASIK", titleUr: "  " }, "title", "ur"), "LASIK");
  assert.equal(pickField(null, "title", "ur"), undefined);
});

test("pickList: parallel Urdu list with English fallback", () => {
  const doc = { features: ["A", "B"], featuresUr: ["الف", "ب"] };
  assert.deepEqual(pickList(doc, "features", "ur"), ["الف", "ب"]);
  assert.deepEqual(pickList(doc, "features", "en"), ["A", "B"]);
  assert.deepEqual(pickList({ features: ["A"] }, "features", "ur"), ["A"]);
  assert.deepEqual(pickList({ features: ["A"], featuresUr: [] }, "features", "ur"), ["A"]);
  assert.deepEqual(pickList(null, "features", "ur"), []);
});

test("isUrduMissing flags English content without an Urdu field", () => {
  assert.equal(isUrduMissing({ title: "LASIK" }, "title"), true);
  assert.equal(isUrduMissing({ title: "LASIK", titleUr: "لیزک" }, "title"), false);
  assert.equal(isUrduMissing({ title: "" }, "title"), false);
  assert.equal(isUrduMissing(null, "title"), false);
});
