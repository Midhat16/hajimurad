// Pure helpers for the admin Urdu backfill review tool (Phase 7).
// No Firebase/browser imports here so everything is unit-testable.
//
// The tool scans admin-managed collections, lists every English display
// field whose Urdu counterpart is missing or outdated, and lets the
// admin auto-draft/manual-edit -> review -> save ONE field at a time.
// Saves write ONLY the *Ur field (+ its source hash) with merge, so
// English and all other fields are never touched. No bulk overwrite.
//
// Item kinds:
//  - "simple":    doc[field] -> doc[fieldUr] (+ fieldUrSourceHash)
//  - "parallel":  doc[features][i] -> doc[featuresUr][i] (index-aligned)
//  - "nested":    doc[items][i][title] -> doc[items][i][titleUr]
//  - "program":   internship program field, written to all 3 copies
//  - "slide":     internship slider caption, written to both copies

import { sourceHash, urduStatus } from "./translateDraft.mjs";

export { sourceHash };

const S = (en, label, rows) => ({ en, ur: en + "Ur", label, rows: rows || 0 });

// Simple (top-level string) field specs per collection.
export const SIMPLE_SPECS = {
  services: [S("title", "Service Title"), S("description", "Service Description", 4)],
  technologies: [S("name", "Equipment Name"), S("category", "Category"), S("description", "Description / Specifications", 4)],
  doctors: [
    S("name", "Doctor Name"), S("role", "Role / Designation"), S("specialty", "Specialty"),
    S("education", "Education"), S("fellowship", "Fellowship"), S("languagesSpoken", "Languages Spoken"),
    S("bio", "Bio & Overview", 4),
  ],
  articles: [
    S("title", "Article Title"), S("category", "Category"), S("excerpt", "Excerpt / Summary", 3),
    { en: "contentHtml", ur: "contentHtmlUr", label: "Article Body (HTML)", rows: 6, html: true },
  ],
  faqs: [S("question", "Question"), S("category", "Category"), S("answer", "Answer", 4)],
  events: [
    S("title", "Event Title"), S("category", "Category"), S("status", "Status (display)"),
    S("date", "Date (display)"), S("time", "Time (display)"), S("location", "Venue / Location"),
    S("organizer", "Organizer / Speaker"), S("description", "Description", 4),
  ],
  successStories: [S("patientName", "Patient Name"), S("title", "Story Headline"), S("story", "Full Story", 5)],
  annualReports: [S("title", "Document Title"), S("category", "Category"), S("year", "Year / Period")],
  aboutTabs: [S("title", "Tab Title")],
};

// siteContent docs have per-document specs.
export const SITE_CONTENT_SPECS = {
  profile: [S("hospitalName", "Hospital Name")],
  contactInfo: [
    S("address", "Clinic Address", 2),
    S("uanHelplineTitle", "Helpline Title"),
    S("uanHelplineSubtitle", "Helpline Subtitle"),
  ],
  whyChooseUs: [S("badgeText", "Badge Text"), S("heading", "Heading"), S("description", "Description", 3)],
  about: [S("title", "Headline Title"), S("story", "Story", 4), S("mission", "Mission", 3), S("values", "Core Values")],
  lateChairmanMessage: [S("name", "Name"), S("designation", "Designation")],
  chairmanMessage: [S("name", "Name"), S("designation", "Designation")],
  adminsMessage: [S("name", "Name"), S("designation", "Designation")],
};

export const COLLECTION_LABELS = {
  siteContent: "Site Content",
  services: "Services",
  technologies: "Technologies",
  doctors: "Doctors",
  articles: "Articles",
  faqs: "FAQs",
  events: "Events",
  successStories: "Success Stories",
  newsletters: "Newsletters",
  galleryImages: "Gallery",
  aboutTabs: "About Tabs",
  annualReports: "Annual Reports",
  internships: "Internships",
};

function str(v) {
  return typeof v === "string" ? v : "";
}

function makeItem(base) {
  const status = urduStatus(base.english, base.urdu, base.savedHash || undefined);
  return { ...base, status };
}

function docLabelFor(collection, docId, data) {
  const candidates = [data.title, data.name, data.hospitalName, data.question, data.patientName, data.categoryName, data.subCategoryName, data.date];
  for (const c of candidates) if (str(c).trim()) return str(c).trim().slice(0, 80);
  return docId;
}

// Extract backfill items from one document of a simple-spec collection.
export function extractSimpleItems(collection, docId, data, specs, docPath) {
  const items = [];
  const label = docLabelFor(collection, docId, data || {});
  for (const spec of specs) {
    const english = str(data?.[spec.en]);
    if (!english.trim() || english.trim() === "<p></p>") continue;
    items.push(
      makeItem({
        key: `${collection}/${docId}/${spec.ur}`,
        kind: "simple",
        collection,
        docId,
        docPath: docPath || [collection, docId],
        docLabel: label,
        fieldLabel: spec.label,
        enField: spec.en,
        urField: spec.ur,
        english,
        urdu: str(data?.[spec.ur]),
        savedHash: str(data?.[spec.ur + "SourceHash"]) || null,
        rows: spec.rows,
        html: !!spec.html,
      })
    );
  }
  return items;
}

// Parallel string arrays: features[]/featuresUr[], uses[]/usesUr[].
function extractParallelItems(collection, docId, data, enField, urField, labelPrefix) {
  const items = [];
  const enArr = Array.isArray(data?.[enField]) ? data[enField] : [];
  const urArr = Array.isArray(data?.[urField]) ? data[urField] : [];
  const hashes = Array.isArray(data?.[urField + "SourceHashes"]) ? data[urField + "SourceHashes"] : [];
  const label = docLabelFor(collection, docId, data || {});
  enArr.forEach((english, index) => {
    if (!str(english).trim()) return;
    items.push(
      makeItem({
        key: `${collection}/${docId}/${urField}[${index}]`,
        kind: "parallel",
        collection,
        docId,
        docPath: [collection, docId],
        docLabel: label,
        fieldLabel: `${labelPrefix} #${index + 1}`,
        enField,
        urField,
        index,
        english: str(english),
        urdu: str(urArr[index]),
        savedHash: str(hashes[index]) || null,
        rows: 0,
        snapshot: { enArr: [...enArr], urArr: [...urArr], hashes: [...hashes], data },
      })
    );
  });
  return items;
}

// Nested array-of-objects fields: items[].title -> items[].titleUr etc.
function extractNestedItems(collection, docId, data, arrayField, specs, labelPrefix, docPath, extra) {
  const items = [];
  const arr = Array.isArray(data?.[arrayField]) ? data[arrayField] : [];
  const label = docLabelFor(collection, docId, data || {});
  arr.forEach((element, index) => {
    if (!element || typeof element !== "object") return;
    for (const spec of specs) {
      const english = str(element[spec.en]);
      if (!english.trim()) continue;
      items.push(
        makeItem({
          key: `${collection}/${docId}/${arrayField}[${index}].${spec.ur}`,
          kind: "nested",
          collection,
          docId,
          docPath: docPath || [collection, docId],
          docLabel: label,
          fieldLabel: `${labelPrefix} #${index + 1} — ${spec.label}`,
          arrayField,
          index,
          enField: spec.en,
          urField: spec.ur,
          english,
          urdu: str(element[spec.ur]),
          savedHash: str(element[spec.ur + "SourceHash"]) || null,
          rows: spec.rows || 0,
          snapshot: { array: arr.map((e) => ({ ...e })) },
          ...(extra || {}),
        })
      );
    }
  });
  return items;
}

// Main extractor for a scanned document. `context` carries extra data
// for internships (all program copies) — see extractInternshipItems.
export function extractItems(collection, docId, data) {
  const d = data || {};
  let items = [];
  if (collection === "siteContent") {
    const specs = SITE_CONTENT_SPECS[docId];
    if (!specs) return [];
    items = extractSimpleItems(collection, docId, d, specs);
    if (docId === "whyChooseUs") {
      items = items.concat(
        extractNestedItems(collection, docId, d, "points", [S("title", "Highlight Title"), S("description", "Highlight Description", 2)], "Point")
      );
    }
    return items;
  }
  if (SIMPLE_SPECS[collection]) {
    items = extractSimpleItems(collection, docId, d, SIMPLE_SPECS[collection]);
  }
  if (collection === "services") {
    items = items.concat(extractParallelItems(collection, docId, d, "features", "featuresUr", "Feature"));
    // featureDoctorMappings[].featureNameUr mirrors featuresUr by name;
    // handled at save time of the parallel feature item (see buildWrites).
  }
  if (collection === "technologies") {
    items = items.concat(extractParallelItems(collection, docId, d, "uses", "usesUr", "Clinical Use"));
  }
  if (collection === "aboutTabs") {
    items = items.concat(
      extractNestedItems(collection, docId, d, "items", [S("title", "Item Title"), S("description", "Item Description", 3)], "Tab Item")
    );
  }
  if (collection === "newsletters") {
    // English title == date string; one Urdu value feeds titleUr + dateUr.
    const english = str(d.date) || str(d.title);
    if (english.trim()) {
      items.push(
        makeItem({
          key: `newsletters/${docId}/dateUr`,
          kind: "newsletterDate",
          collection,
          docId,
          docPath: [collection, docId],
          docLabel: docLabelFor(collection, docId, d),
          fieldLabel: "Publication Date / Title",
          enField: "date",
          urField: "dateUr",
          english,
          urdu: str(d.dateUr) || str(d.titleUr),
          savedHash: str(d.dateUrSourceHash) || null,
          rows: 0,
        })
      );
    }
    items = items.concat(extractSimpleItems(collection, docId, d, [S("description", "Description", 3)]));
  }
  if (collection === "galleryImages") {
    items = extractSimpleItems(collection, docId, d, [
      { en: "categoryName", ur: "categoryNameUr", label: "Category Name", rows: 0 },
    ]);
    // Category doc id itself is the English name when categoryName absent.
    if (!items.length && docId.trim()) {
      items.push(
        makeItem({
          key: `galleryImages/${docId}/categoryNameUr`,
          kind: "simple",
          collection,
          docId,
          docPath: [collection, docId],
          docLabel: docId,
          fieldLabel: "Category Name",
          enField: "categoryName",
          urField: "categoryNameUr",
          english: docId,
          urdu: str(d.categoryNameUr),
          savedHash: str(d.categoryNameUrSourceHash) || null,
          rows: 0,
        })
      );
    }
    items = items.concat(
      extractNestedItems(collection, docId, d, "images", [{ en: "caption", ur: "captionUr", label: "Caption", rows: 0 }], "Image")
    );
  }
  return items;
}

// Gallery subcategory document: galleryImages/{cat}/subcategories/{sub}
export function extractGallerySubcategoryItems(categoryId, subId, data) {
  const d = data || {};
  const docPath = ["galleryImages", categoryId, "subcategories", subId];
  let items = extractSimpleItems(
    "galleryImages",
    `${categoryId}/${subId}`,
    d,
    [{ en: "subCategoryName", ur: "subCategoryNameUr", label: "Sub-Category Name", rows: 0 }],
    docPath
  );
  if (!items.length && subId.trim()) {
    items.push(
      makeItem({
        key: `galleryImages/${categoryId}/${subId}/subCategoryNameUr`,
        kind: "simple",
        collection: "galleryImages",
        docId: `${categoryId}/${subId}`,
        docPath,
        docLabel: `${categoryId} / ${subId}`,
        fieldLabel: "Sub-Category Name",
        enField: "subCategoryName",
        urField: "subCategoryNameUr",
        english: subId,
        urdu: str(d.subCategoryNameUr),
        savedHash: str(d.subCategoryNameUrSourceHash) || null,
        rows: 0,
      })
    );
  }
  items = items.concat(
    extractNestedItems("galleryImages", `${categoryId}/${subId}`, d, "images", [{ en: "caption", ur: "captionUr", label: "Caption", rows: 0 }], "Image", docPath)
  );
  return items;
}

const PROGRAM_SIMPLE = [
  S("title", "Program Title"), S("department", "Department"), S("duration", "Duration"),
  S("timing", "Program Timing"), S("description", "Description", 4), S("requirements", "Requirements", 4),
];

// Internship programs live in 3 copies; scan the details-array copy and
// write every save to all copies (Phase 5 pattern).
export function extractInternshipItems(detailsData, imageSliderData) {
  const items = [];
  const programs = Array.isArray(detailsData?.programs) ? detailsData.programs : [];
  programs.forEach((program) => {
    if (!program || typeof program !== "object" || !program.id) return;
    const label = str(program.title).trim().slice(0, 80) || program.id;
    for (const spec of PROGRAM_SIMPLE) {
      const english = str(program[spec.en]);
      if (!english.trim()) continue;
      items.push(
        makeItem({
          key: `internships/${program.id}/${spec.ur}`,
          kind: "program",
          collection: "internships",
          docId: program.id,
          docLabel: label,
          fieldLabel: spec.label,
          enField: spec.en,
          urField: spec.ur,
          english,
          urdu: str(program[spec.ur]),
          savedHash: str(program[spec.ur + "SourceHash"]) || null,
          rows: spec.rows,
          snapshot: { programs: programs.map((p) => ({ ...p })), program: { ...program } },
        })
      );
    }
    const nestedSpecs = [
      ["highlights", [S("title", "Highlight Title"), S("description", "Highlight Description", 2)], "Highlight"],
      ["quotes", [S("title", "Quote Title")], "Quote"],
      ["galleryImages", [{ en: "caption", ur: "captionUr", label: "Caption", rows: 0 }], "Gallery Image"],
    ];
    for (const [arrayField, specs, prefix] of nestedSpecs) {
      const arr = Array.isArray(program[arrayField]) ? program[arrayField] : [];
      arr.forEach((element, index) => {
        if (!element || typeof element !== "object") return;
        for (const spec of specs) {
          const english = str(element[spec.en]);
          if (!english.trim()) continue;
          items.push(
            makeItem({
              key: `internships/${program.id}/${arrayField}[${index}].${spec.ur}`,
              kind: "programNested",
              collection: "internships",
              docId: program.id,
              docLabel: label,
              fieldLabel: `${prefix} #${index + 1} — ${spec.label}`,
              arrayField,
              index,
              enField: spec.en,
              urField: spec.ur,
              english,
              urdu: str(element[spec.ur]),
              savedHash: str(element[spec.ur + "SourceHash"]) || null,
              rows: spec.rows || 0,
              snapshot: { programs: programs.map((p) => ({ ...p })), program: { ...program } },
            })
          );
        }
      });
    }
  });
  const slides = Array.isArray(imageSliderData?.slides) ? imageSliderData.slides : [];
  slides.forEach((slide, index) => {
    if (!slide || typeof slide !== "object") return;
    const english = str(slide.caption);
    if (!english.trim()) return;
    items.push(
      makeItem({
        key: `internships/slide-${slide.id || index}/captionUr`,
        kind: "slide",
        collection: "internships",
        docId: slide.id || String(index),
        docLabel: "Internship Slider",
        fieldLabel: `Slide #${index + 1} Caption`,
        enField: "caption",
        urField: "captionUr",
        index,
        english,
        urdu: str(slide.captionUr),
        savedHash: str(slide.captionUrSourceHash) || null,
        rows: 0,
        snapshot: { slides: slides.map((s) => ({ ...s })) },
      })
    );
  });
  return items;
}

// Build merge writes for saving one item's reviewed Urdu text.
// Returns [{ path: [...segments], data: {...mergeFields}, primary }]
// Only *Ur fields (+ source hash) are ever written.
export function buildWrites(item, urduText) {
  const urdu = String(urduText || "").trim();
  const hash = sourceHash(item.english);
  const hashField = item.urField + "SourceHash";

  switch (item.kind) {
    case "simple":
      return [{ path: item.docPath, data: { [item.urField]: urdu, [hashField]: hash }, primary: true }];
    case "newsletterDate":
      return [{ path: item.docPath, data: { dateUr: urdu, titleUr: urdu, dateUrSourceHash: hash }, primary: true }];
    case "parallel": {
      const { enArr, urArr, hashes, data } = item.snapshot;
      const nextUr = enArr.map((_, i) => (i === item.index ? urdu : str(urArr[i])));
      const nextHashes = enArr.map((_, i) => (i === item.index ? hash : str(hashes[i])));
      const payload = { [item.urField]: nextUr, [item.urField + "SourceHashes"]: nextHashes };
      // Services: keep featureDoctorMappings[].featureNameUr in sync.
      if (item.collection === "services" && Array.isArray(data?.featureDoctorMappings)) {
        payload.featureDoctorMappings = data.featureDoctorMappings.map((m) => {
          const featureIdx = enArr.indexOf(m?.featureName);
          return featureIdx === -1 ? { ...m } : { ...m, featureNameUr: nextUr[featureIdx] || "" };
        });
      }
      return [{ path: item.docPath, data: payload, primary: true }];
    }
    case "nested": {
      const nextArray = item.snapshot.array.map((element, i) =>
        i === item.index ? { ...element, [item.urField]: urdu, [hashField]: hash } : { ...element }
      );
      return [{ path: item.docPath, data: { [item.arrayField]: nextArray }, primary: true }];
    }
    case "program":
    case "programNested": {
      const { programs, program } = item.snapshot;
      let updatedProgram;
      let copyField;
      if (item.kind === "program") {
        updatedProgram = { ...program, [item.urField]: urdu, [hashField]: hash };
        copyField = { [item.urField]: urdu, [hashField]: hash };
      } else {
        const arr = Array.isArray(program[item.arrayField]) ? program[item.arrayField] : [];
        const nextArray = arr.map((element, i) =>
          i === item.index ? { ...element, [item.urField]: urdu, [hashField]: hash } : { ...element }
        );
        updatedProgram = { ...program, [item.arrayField]: nextArray };
        copyField = { [item.arrayField]: nextArray };
      }
      const nextPrograms = programs.map((p) => (p.id === item.docId ? updatedProgram : { ...p }));
      return [
        { path: ["internships", "details"], data: { programs: nextPrograms }, primary: true },
        { path: ["internships", item.docId], data: copyField, primary: false },
        { path: ["internships", "internshipdetail", "programs", item.docId], data: copyField, primary: false },
      ];
    }
    case "slide": {
      const nextSlides = item.snapshot.slides.map((slide, i) =>
        i === item.index ? { ...slide, captionUr: urdu, captionUrSourceHash: hash } : { ...slide }
      );
      const writes = [{ path: ["internships", "imageSlider"], data: { slides: nextSlides }, primary: true }];
      if (item.snapshot.slides[item.index]?.id) {
        writes.push({
          path: ["internships", "internshipSlider", "slides", item.docId],
          data: { captionUr: urdu, captionUrSourceHash: hash },
          primary: false,
        });
      }
      return writes;
    }
    default:
      return [];
  }
}

export function summarize(items) {
  const counts = { total: items.length, missing: 0, outdated: 0, done: 0 };
  for (const item of items) {
    if (item.status === "missing") counts.missing += 1;
    else if (item.status === "outdated") counts.outdated += 1;
    else if (item.status === "ok") counts.done += 1;
  }
  return counts;
}

export function filterItems(items, { collection = "all", status = "all", search = "" } = {}) {
  const q = search.trim().toLowerCase();
  return items.filter((item) => {
    if (collection !== "all" && item.collection !== collection) return false;
    if (status === "todo" && item.status === "ok") return false;
    if (status !== "all" && status !== "todo" && item.status !== status) return false;
    if (q && !`${item.docLabel} ${item.fieldLabel} ${item.english}`.toLowerCase().includes(q)) return false;
    return true;
  });
}
