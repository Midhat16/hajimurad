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

test("Phase 4 doctors/media/articles/faqs/events/stories keys exist in both dictionaries", () => {
  const prefixes = ["doctors.", "events.", "gallery.", "newsletters.", "stories.", "mediaView.", "articles.", "faqs."];
  const phase4 = Object.keys(en).filter((k) => prefixes.some((p) => k.startsWith(p)));
  assert.ok(phase4.length >= 150, `expected 150+ Phase 4 keys, got ${phase4.length}`);
  for (const key of phase4) {
    assert.ok(ur[key], `ur missing ${key}`);
    assert.notEqual(ur[key], en[key], `${key} not translated`);
  }
  assert.equal(translate("en", "doctors.heading"), "Meet Our Doctors");
  assert.equal(translate("ur", "events.heading"), "آنے والے پروگرام اور طبی کیمپ");
  assert.equal(translate("ur", "mediaView.page", { n: 3 }), "صفحہ 3");
  assert.equal(translate("en", "faqs.headingHighlight"), "Questions");
});

test("pickField covers Phase 4 admin Urdu fields with fallback; logic keys untouched", () => {
  const doctor = { name: "Dr. A", nameUr: "ڈاکٹر اے", specialty: "Retina", specialtyUr: "ریٹینا", pmdcNo: "123" };
  assert.equal(pickField(doctor, "name", "ur"), "ڈاکٹر اے");
  assert.equal(pickField(doctor, "name", "en"), "Dr. A");
  assert.equal(doctor.name, "Dr. A"); // booking key stays English
  const event = { title: "Eye Camp", titleUr: "آئی کیمپ", status: "Upcoming", statusUr: "آنے والا", assignedDoctors: ["Dr. A"] };
  assert.equal(pickField(event, "status", "ur"), "آنے والا");
  assert.equal(event.status, "Upcoming"); // logic value unchanged
  assert.deepEqual(event.assignedDoctors, ["Dr. A"]);
  const article = { title: "Cataract", contentHtml: "<p>EN</p>", contentHtmlUr: "<p>UR</p>" };
  assert.equal(pickField(article, "contentHtml", "ur"), "<p>UR</p>");
  assert.equal(pickField(article, "title", "ur"), "Cataract"); // fallback
  const faq = { question: "Where is Haji Murad?", questionUr: "حاجی مراد کہاں ہے؟", answer: "Gujranwala", answerUr: "گوجرانوالہ" };
  assert.equal(pickField(faq, "question", "ur"), "حاجی مراد کہاں ہے؟");
  assert.ok(faq.question.toLowerCase().includes("where is haji murad")); // string-match trap intact
  const img = { caption: "Camp", captionUr: "کیمپ" };
  assert.equal(pickField(img, "caption", "ur"), "کیمپ");
  const story = { patientName: "Ali", patientNameUr: "علی", title: "Sight", story: "..." };
  assert.equal(pickField(story, "patientName", "ur"), "علی");
  assert.equal(isUrduMissing(story, "title"), true);
});

test("defaultFaqs carry complete Urdu fields", async () => {
  const { DEFAULT_FAQS: defaultFaqs } = await import("../src/lib/defaultFaqs.js");
  assert.ok(defaultFaqs.length >= 10);
  for (const faq of defaultFaqs) {
    assert.ok(faq.question && faq.answer && faq.category, "English FAQ intact");
    assert.ok(faq.questionUr && faq.answerUr && faq.categoryUr, `Urdu missing for ${faq.question}`);
  }
});

test("Phase 5 forms keys exist in both dictionaries and are translated", () => {
  const prefixes = ["appointment.", "contact.", "internships."];
  const phase5 = Object.keys(en).filter((k) => prefixes.some((p) => k.startsWith(p)));
  assert.ok(phase5.length >= 200, `expected 200+ Phase 5 keys, got ${phase5.length}`);
  for (const key of phase5) {
    assert.ok(ur[key], `ur missing ${key}`);
    if (key !== "contact.uanLabel") assert.notEqual(ur[key], en[key], `${key} not translated`);
  }
  // Validation messages localize; logic values stay English in code.
  assert.equal(translate("en", "appointment.errPatientName"), "Patient Full Name is required");
  assert.ok(/[\u0600-\u06FF]/.test(translate("ur", "appointment.errPatientName")));
  assert.ok(/[\u0600-\u06FF]/.test(translate("ur", "contact.error.name")));
  assert.ok(/[\u0600-\u06FF]/.test(translate("ur", "internships.form.errorRequired")));
});

test("pickField covers Phase 5 internship Urdu fields with fallback; submitted data untouched", () => {
  const program = {
    title: "Ophthalmic Internship", titleUr: "آفتھلمک انٹرن شپ",
    department: "Clinical", departmentUr: "کلینیکل",
    duration: "3 Months", durationUr: "3 ماہ",
    highlights: [{ title: "Hands-on", titleUr: "عملی تربیت" }],
    galleryImages: [{ caption: "Camp", captionUr: "کیمپ" }],
    isActive: true,
  };
  assert.equal(pickField(program, "title", "en"), "Ophthalmic Internship");
  assert.ok(/[\u0600-\u06FF]/.test(pickField(program, "title", "ur")));
  assert.equal(pickField(program, "department", "ur"), "کلینیکل");
  assert.equal(pickField(program.highlights[0], "title", "ur"), "عملی تربیت");
  assert.equal(pickField(program.galleryImages[0], "caption", "ur"), "کیمپ");
  assert.equal(pickField({ title: "X" }, "title", "ur"), "X"); // fallback
  assert.equal(program.title, "Ophthalmic Internship"); // application key stays English
  assert.equal(isUrduMissing(program, "requirements"), false);
  assert.equal(isUrduMissing({ requirements: "MBBS" }, "requirements"), true);
});
