import { test } from "node:test";
import assert from "node:assert/strict";
import {
  extractItems,
  extractGallerySubcategoryItems,
  extractInternshipItems,
  buildWrites,
  summarize,
  filterItems,
  sourceHash,
} from "../src/lib/urduBackfill.mjs";

test("simple fields: missing, ok and outdated detection", () => {
  const items = extractItems("doctors", "d1", {
    name: "Dr. A",
    role: "Consultant",
    roleUr: "کنسلٹنٹ",
    specialty: "Retina",
    specialtyUr: "ریٹینا",
    specialtyUrSourceHash: sourceHash("Old Specialty"),
    bio: "",
  });
  const byField = Object.fromEntries(items.map((i) => [i.urField, i]));
  assert.equal(byField.nameUr.status, "missing");
  assert.equal(byField.roleUr.status, "ok"); // legacy Urdu without hash counts done
  assert.equal(byField.specialtyUr.status, "outdated");
  assert.equal(byField.bioUr, undefined); // empty English skipped
});

test("simple save writes only Urdu field + hash with merge payload", () => {
  const [item] = extractItems("services", "s1", { title: "Cataract", description: "" });
  const writes = buildWrites(item, "موتیا");
  assert.equal(writes.length, 1);
  assert.deepEqual(writes[0].path, ["services", "s1"]);
  assert.deepEqual(Object.keys(writes[0].data).sort(), ["titleUr", "titleUrSourceHash"]);
  assert.equal(writes[0].data.titleUr, "موتیا");
  assert.equal(writes[0].data.titleUrSourceHash, sourceHash("Cataract"));
});

test("services features parallel array + mapping sync", () => {
  const items = extractItems("services", "s1", {
    title: "OPD",
    titleUr: "او پی ڈی",
    features: ["Checkup", "Laser"],
    featuresUr: ["چیک اپ", ""],
    featureDoctorMappings: [
      { featureName: "Checkup", featureNameUr: "چیک اپ", doctorId: "d1" },
      { featureName: "Laser", featureNameUr: "", doctorId: "d2" },
    ],
  });
  const laser = items.find((i) => i.kind === "parallel" && i.index === 1);
  assert.equal(laser.status, "missing");
  const [write] = buildWrites(laser, "لیزر");
  assert.deepEqual(write.data.featuresUr, ["چیک اپ", "لیزر"]);
  assert.equal(write.data.featureDoctorMappings[1].featureNameUr, "لیزر");
  assert.equal(write.data.featureDoctorMappings[0].featureNameUr, "چیک اپ");
  assert.equal(write.data.featureDoctorMappings[1].doctorId, "d2");
});

test("aboutTabs nested items preserve other keys", () => {
  const items = extractItems("aboutTabs", "t1", {
    title: "Reports",
    titleUr: "رپورٹس",
    items: [{ id: "a", type: "pdf", url: "x.pdf", title: "Annual", description: "Desc", titleUr: "" }],
  });
  const nested = items.find((i) => i.kind === "nested" && i.urField === "titleUr");
  const [write] = buildWrites(nested, "سالانہ");
  assert.equal(write.data.items[0].titleUr, "سالانہ");
  assert.equal(write.data.items[0].url, "x.pdf");
  assert.equal(write.data.items[0].type, "pdf");
  assert.ok(write.data.items[0].titleUrSourceHash);
});

test("siteContent whyChooseUs points + unknown doc ignored", () => {
  const items = extractItems("siteContent", "whyChooseUs", {
    heading: "Why Us",
    points: [{ title: "Expert", description: "Team", iconUrl: "i.png" }],
  });
  assert.ok(items.some((i) => i.urField === "headingUr"));
  const point = items.find((i) => i.kind === "nested" && i.urField === "titleUr");
  const [write] = buildWrites(point, "ماہر");
  assert.equal(write.data.points[0].iconUrl, "i.png");
  assert.deepEqual(extractItems("siteContent", "unknownDoc", { title: "X" }), []);
});

test("newsletter date writes both titleUr and dateUr", () => {
  const items = extractItems("newsletters", "n1", { title: "Jan 2026", date: "Jan 2026", description: "" });
  assert.equal(items.length, 1);
  const [write] = buildWrites(items[0], "جنوری 2026");
  assert.equal(write.data.dateUr, "جنوری 2026");
  assert.equal(write.data.titleUr, "جنوری 2026");
});

test("gallery category falls back to doc id, captions nested", () => {
  const items = extractItems("galleryImages", "Surgery", {
    images: [{ id: "1", url: "a.jpg", caption: "Operation theatre" }],
  });
  assert.ok(items.some((i) => i.urField === "categoryNameUr" && i.english === "Surgery"));
  const caption = items.find((i) => i.urField === "captionUr");
  const [write] = buildWrites(caption, "آپریشن تھیٹر");
  assert.equal(write.data.images[0].url, "a.jpg");
  const sub = extractGallerySubcategoryItems("Surgery", "Laser", { images: [] });
  assert.equal(sub[0].english, "Laser");
  assert.deepEqual(sub[0].docPath, ["galleryImages", "Surgery", "subcategories", "Laser"]);
});

test("internship program save writes all 3 copies, nested too", () => {
  const details = {
    programs: [
      { id: "p1", title: "Optometry", highlights: [{ title: "Hands-on", description: "Practice" }] },
      { id: "p2", title: "Nursing" },
    ],
  };
  const items = extractInternshipItems(details, { slides: [{ id: "sl1", caption: "Lab" }] });
  const title = items.find((i) => i.kind === "program" && i.urField === "titleUr");
  const writes = buildWrites(title, "آپٹومیٹری");
  assert.equal(writes.length, 3);
  assert.deepEqual(writes[0].path, ["internships", "details"]);
  assert.equal(writes[0].data.programs[0].titleUr, "آپٹومیٹری");
  assert.equal(writes[0].data.programs[1].title, "Nursing");
  assert.deepEqual(writes[1].path, ["internships", "p1"]);
  assert.deepEqual(writes[2].path, ["internships", "internshipdetail", "programs", "p1"]);
  assert.equal(writes[1].data.titleUr, "آپٹومیٹری");

  const highlight = items.find((i) => i.kind === "programNested");
  const hw = buildWrites(highlight, "عملی تربیت");
  assert.equal(hw[0].data.programs[0].highlights[0].titleUr, "عملی تربیت");
  assert.equal(hw[1].data.highlights[0].description, "Practice");

  const slide = items.find((i) => i.kind === "slide");
  const sw = buildWrites(slide, "لیب");
  assert.equal(sw.length, 2);
  assert.equal(sw[0].data.slides[0].captionUr, "لیب");
  assert.deepEqual(sw[1].path, ["internships", "internshipSlider", "slides", "sl1"]);
});

test("summarize + filter", () => {
  const items = extractItems("faqs", "f1", {
    question: "Q?",
    answer: "A.",
    answerUr: "جواب",
    category: "General",
  });
  const counts = summarize(items);
  assert.deepEqual(counts, { total: 3, missing: 2, outdated: 0, done: 1 });
  assert.equal(filterItems(items, { status: "todo" }).length, 2);
  assert.equal(filterItems(items, { collection: "doctors" }).length, 0);
  assert.equal(filterItems(items, { search: "general" }).length, 1);
});
