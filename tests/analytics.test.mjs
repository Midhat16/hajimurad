import test from "node:test";
import assert from "node:assert/strict";
import {
  buildAnalyticsEvent,
  gaScriptUrl,
  isPublicAnalyticsRoute,
  isValidGaMeasurementId,
  isValidTawkPropertyId,
  isValidTawkWidgetId,
  normalizeGaMeasurementId,
  resolveAnalyticsConfig,
  sanitizeEventParams,
  tawkScriptUrl,
} from "../src/lib/analytics.mjs";

test("GA measurement ID validation and normalization", () => {
  assert.equal(normalizeGaMeasurementId(" g-abc123xyz9 "), "G-ABC123XYZ9");
  assert.equal(normalizeGaMeasurementId("UA-12345-1"), "");
  assert.equal(normalizeGaMeasurementId("G-"), "");
  assert.equal(normalizeGaMeasurementId("javascript:alert(1)"), "");
  assert.equal(isValidGaMeasurementId(""), true);
  assert.equal(isValidGaMeasurementId("G-ABC123XYZ9"), true);
  assert.equal(isValidGaMeasurementId("not-an-id"), false);
});

test("Tawk ID validation", () => {
  assert.equal(isValidTawkPropertyId(""), true);
  assert.equal(isValidTawkPropertyId("0123456789abcdef01234567"), true);
  assert.equal(isValidTawkPropertyId("0123456789ABCDEF01234567"), true);
  assert.equal(isValidTawkPropertyId("short"), false);
  assert.equal(isValidTawkPropertyId("../../etc/passwd"), false);
  assert.equal(isValidTawkWidgetId(""), true);
  assert.equal(isValidTawkWidgetId("1a2b3c4d5e"), true);
  assert.equal(isValidTawkWidgetId("default"), true);
  assert.equal(isValidTawkWidgetId("bad/widget"), false);
});

test("admin config wins over env, invalid IDs resolve empty", () => {
  const resolved = resolveAnalyticsConfig(
    { gaMeasurementId: "G-ADMIN12345", tawkPropertyId: "bad", tawkWidgetId: "w1" },
    {
      gaMeasurementId: "G-ENV1234567",
      tawkPropertyId: "0123456789abcdef01234567",
      tawkWidgetId: "envwidget",
    }
  );
  assert.equal(resolved.gaMeasurementId, "G-ADMIN12345");
  assert.equal(resolved.tawkPropertyId, "0123456789abcdef01234567");
  assert.equal(resolved.tawkWidgetId, "w1");
  assert.deepEqual(resolveAnalyticsConfig({}, {}), {
    gaMeasurementId: "",
    tawkPropertyId: "",
    tawkWidgetId: "",
  });
});

test("script URLs are built only from validated IDs", () => {
  assert.equal(
    gaScriptUrl("G-ABC123XYZ9"),
    "https://www.googletagmanager.com/gtag/js?id=G-ABC123XYZ9"
  );
  assert.equal(gaScriptUrl("evil"), "");
  assert.equal(
    tawkScriptUrl("0123456789abcdef01234567", "1a2b3c"),
    "https://embed.tawk.to/0123456789abcdef01234567/1a2b3c"
  );
  assert.equal(tawkScriptUrl("0123456789abcdef01234567", ""), "");
  assert.equal(tawkScriptUrl("", "1a2b3c"), "");
});

test("analytics only on public routes", () => {
  assert.equal(isPublicAnalyticsRoute("/"), true);
  assert.equal(isPublicAnalyticsRoute("/services"), true);
  assert.equal(isPublicAnalyticsRoute("/admin/settings"), false);
  assert.equal(isPublicAnalyticsRoute("/admin"), false);
  assert.equal(isPublicAnalyticsRoute("/doctor/login"), false);
  assert.equal(isPublicAnalyticsRoute("/doctor/dashboard"), false);
  assert.equal(isPublicAnalyticsRoute(""), false);
  assert.equal(isPublicAnalyticsRoute(null), false);
});

test("event params strip PII and non-allowlisted keys", () => {
  const clean = sanitizeEventParams({
    page_path: "/services?phone=03001234567",
    language: "ur",
    service_category: "Therapeutic Services",
    name: "Patient Name",
    phone: "03001234567",
    email: "patient@example.com",
    message: "my eye hurts",
    method: "03001234567",
  });
  assert.deepEqual(clean, {
    page_path: "/services",
    language: "ur",
    service_category: "Therapeutic Services",
  });
  assert.deepEqual(
    sanitizeEventParams({ service_category: "35202-1234567-1" }),
    {}
  );
});

test("only known events are built", () => {
  assert.deepEqual(buildAnalyticsEvent("appointment_booked", { service_category: "OPD" }), {
    name: "appointment_booked",
    params: { service_category: "OPD" },
  });
  assert.equal(buildAnalyticsEvent("patient_name_leak", {}), null);
});
