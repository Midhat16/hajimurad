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

test("Phase 2 chrome/home keys exist in both dictionaries", () => {
  const keys = [
    "brand.full", "nav.reports", "nav.auditReports", "footer.quickLinks",
    "footer.slogan", "mobile.appointment", "whatsapp.chat", "popup.gotIt",
    "hero.title1", "hero.marquee.emergency", "gallery.campusCaption",
    "why.yearsLabel", "helpline.defaultTitle", "servicesPreview.opd.title",
    "servicesPreview.therapeutic.feature1", "messages.heading",
    "testimonials.heading", "testimonials.procedure",
  ];
  for (const key of keys) {
    assert.ok(en[key], `en missing ${key}`);
    assert.ok(ur[key], `ur missing ${key}`);
    assert.notEqual(ur[key], en[key], `${key} not translated`);
  }
});

test("Phase 2 Urdu strings render in ur mode, English unchanged in en mode", () => {
  assert.equal(translate("en", "hero.title1"), "Advanced Eye Care");
  assert.equal(translate("ur", "hero.title1"), "جدید آنکھوں کی دیکھ بھال");
  assert.equal(translate("en", "footer.quickLinks"), "Quick Links");
  assert.equal(translate("ur", "mobile.directions"), "راستہ");
  assert.equal(
    translate("ur", "nav.callHospitalTitle", { number: "111 333 456" }),
    "ہسپتال کو 24/7 کال کریں: 111 333 456"
  );
});

test("pickField covers Phase 2 siteContent Urdu fields with fallback", () => {
  const profile = { hospitalName: "Haji Murad Eye Hospital Trust Gujranwala", hospitalNameUr: "حاجی مراد آئی ہسپتال ٹرسٹ گوجرانوالہ" };
  assert.equal(pickField(profile, "hospitalName", "ur"), profile.hospitalNameUr);
  assert.equal(pickField(profile, "hospitalName", "en"), profile.hospitalName);
  const contact = { address: "G.T Road, Gujranwala", uanHelplineTitle: "24/7 UAN Helpline" };
  assert.equal(pickField(contact, "address", "ur"), "G.T Road, Gujranwala");
  assert.equal(isUrduMissing(contact, "uanHelplineTitle"), true);
  const why = { heading: "Why Choose Us", headingUr: "ہمیں کیوں منتخب کریں", points: [{ title: "Care", titleUr: "دیکھ بھال" }] };
  assert.equal(pickField(why, "heading", "ur"), "ہمیں کیوں منتخب کریں");
  assert.equal(pickField(why.points[0], "title", "ur"), "دیکھ بھال");
});

test("Phase 3 about/reports/services/tech keys exist in both dictionaries", () => {
  const keys = [
    "common.all", "common.viewReport", "about.legacyEyebrow", "about.missionHeading",
    "about.certificates.emptyTitle", "about.messages.navHeading",
    "reports.annual.heading", "reports.audit.subtext", "reports.certificates.heading",
    "services.heading", "services.details.symptoms", "services.details.doctors",
    "tech.heading", "tech.categories", "tech.details.uses", "tech.gallery.prev",
  ];
  for (const key of keys) {
    assert.ok(en[key], `en missing ${key}`);
    assert.ok(ur[key], `ur missing ${key}`);
    assert.notEqual(ur[key], en[key], `${key} not translated`);
  }
  assert.equal(translate("en", "reports.annual.heading"), "Annual Reports");
  assert.equal(translate("ur", "reports.audit.heading"), "آڈٹ رپورٹس");
  assert.equal(
    translate("ur", "services.details.whatIs", { title: "او پی ڈی" }),
    "او پی ڈی کیا ہے؟"
  );
  assert.equal(translate("en", "tech.total", { n: 5 }), "5 Total");
});

test("pickField/pickList cover Phase 3 admin Urdu fields with fallback", () => {
  const service = {
    title: "Laser Services", titleUr: "لیزر خدمات",
    features: ["YAG"], featuresUr: ["یاگ"],
    featureDoctorMappings: [{ featureName: "YAG", featureNameUr: "یاگ" }],
  };
  assert.equal(pickField(service, "title", "ur"), "لیزر خدمات");
  assert.deepEqual(pickList(service, "features", "ur"), ["یاگ"]);
  assert.equal(pickField(service.featureDoctorMappings[0], "featureName", "ur"), "یاگ");
  const tech = { name: "OCT", category: "Diagnostic", categoryUr: "تشخیصی", uses: ["Scan"], usesUr: ["اسکین"] };
  assert.equal(pickField(tech, "name", "ur"), "OCT");
  assert.equal(pickField(tech, "category", "ur"), "تشخیصی");
  assert.deepEqual(pickList(tech, "uses", "ur"), ["اسکین"]);
  const tab = { title: "Certificates", titleUr: "سرٹیفکیٹس", items: [{ title: "PCP", titleUr: "پی سی پی" }] };
  assert.equal(pickField(tab, "title", "ur"), "سرٹیفکیٹس");
  assert.equal(pickField(tab.items[0], "title", "ur"), "پی سی پی");
  const about = { values: "Safety, Care", valuesUr: "حفاظت، دیکھ بھال" };
  assert.equal(pickField(about, "values", "ur"), "حفاظت، دیکھ بھال");
  assert.equal(isUrduMissing({ title: "Annual Report 2025" }, "title"), true);
});
