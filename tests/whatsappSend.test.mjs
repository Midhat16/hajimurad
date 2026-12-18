import test from "node:test";
import assert from "node:assert/strict";
import {
  WHATSAPP_EVENTS,
  buildDedupeKey,
  buildEndpointPayload,
  isLocalhostHostname,
  isValidPkWhatsAppNumber,
  normalizeParams,
  shouldFallbackToLegacy,
  whatsappErrorMessage,
} from "../src/lib/whatsappSend.mjs";
import { buildWhatsAppTemplateParams, formatWhatsAppPhone } from "../src/lib/whatsappDetails.mjs";

const appt = {
  name: "Ali Raza",
  phone: "0300-1234567",
  service: "Therapeutic Services",
  selectedFeatures: ["Laser Treatment", "Injection"],
  doctor: "Dr. Ahmed",
  date: "20 Dec 2026",
  time: "10:00 AM",
};

test("phone normalization mirrors PHP rules", () => {
  assert.equal(formatWhatsAppPhone("0300-1234567"), "923001234567");
  assert.equal(formatWhatsAppPhone("+92 300 1234567"), "923001234567");
  assert.equal(formatWhatsAppPhone("00923001234567"), "923001234567");
  assert.equal(formatWhatsAppPhone("3001234567"), "923001234567");
  assert.equal(isValidPkWhatsAppNumber("0300-1234567"), true);
  assert.equal(isValidPkWhatsAppNumber("042-35712345"), false); // landline
  assert.equal(isValidPkWhatsAppNumber("12345"), false);
  assert.equal(isValidPkWhatsAppNumber(""), false);
});

test("template parameter counts preserved (4/5/6) with treatments+time folded", () => {
  const pending = buildWhatsAppTemplateParams("appointment_confirmation_pending", appt);
  assert.equal(pending.length, WHATSAPP_EVENTS.appointment_confirmation_pending.params);
  assert.match(pending[1], /Therapeutic Services \(Laser Treatment, Injection\)/);
  assert.match(pending[3], /20 Dec 2026 at 10:00 AM/);

  const admin = buildWhatsAppTemplateParams("admin_new_appointment", appt, { patientPhone: appt.phone });
  assert.equal(admin.length, 5);
  assert.equal(admin[4], "0300-1234567");

  const status = buildWhatsAppTemplateParams("appointment_status_update", appt, { statusText: "Confirmed" });
  assert.equal(status.length, 6);
  assert.equal(status[1], "Confirmed");
});

test("payload validation: unknown event, wrong params, bad patient number rejected", () => {
  assert.equal(buildEndpointPayload({ event: "free_text", to: appt.phone, params: ["hi"] }), null);
  assert.equal(
    buildEndpointPayload({ event: "appointment_confirmation_pending", to: appt.phone, params: ["only"] }),
    null
  );
  assert.equal(
    buildEndpointPayload({
      event: "appointment_confirmation_pending",
      to: "042-35712345",
      params: ["A", "B", "C", "D"],
    }),
    null
  );
  assert.equal(normalizeParams("appointment_confirmation_pending", ["A", "", "C", "D"]), null);
  const long = normalizeParams("appointment_confirmation_pending", ["A".repeat(500), "B", "C", "D"]);
  assert.equal(long[0].length, 300);
});

test("admin-audience payload does not require client recipient (server uses config)", () => {
  const payload = buildEndpointPayload({
    event: "admin_new_appointment",
    appointmentId: "abc12345",
    to: "",
    params: ["Ali", "Service", "Dr", "Date", "0300-1234567"],
  });
  assert.ok(payload);
  assert.equal(payload.appointmentId, "abc12345");
});

test("dedupe key: same booking dedupes, genuine status change differs", () => {
  const a = buildDedupeKey("appointment_confirmation_pending", "id1", "0300-1234567", []);
  const b = buildDedupeKey("appointment_confirmation_pending", "id1", "+923001234567", []);
  assert.equal(a, b);
  const confirmed = buildDedupeKey("appointment_status_update", "id1", appt.phone, ["Ali", "Confirmed", "S", "Dr", "20 Dec", "10 AM"]);
  const rescheduled = buildDedupeKey("appointment_status_update", "id1", appt.phone, ["Ali", "Rescheduled", "S", "Dr", "21 Dec", "11 AM"]);
  const confirmedRetry = buildDedupeKey("appointment_status_update", "id1", appt.phone, ["Ali", "Confirmed", "S", "Dr", "20 Dec", "10 AM"]);
  assert.notEqual(confirmed, rescheduled);
  assert.equal(confirmed, confirmedRetry);
});

test("legacy fallback only on pre-send unavailability, never after Meta failure", () => {
  assert.equal(shouldFallbackToLegacy({ success: false, code: "config_missing" }), true);
  assert.equal(shouldFallbackToLegacy({ success: false, code: "endpoint_unavailable" }), true);
  assert.equal(shouldFallbackToLegacy({ success: false, code: "localhost" }), true);
  assert.equal(shouldFallbackToLegacy({ success: false, code: "send_failed" }), false);
  assert.equal(shouldFallbackToLegacy({ success: false, code: "rate_limited" }), false);
  assert.equal(shouldFallbackToLegacy({ success: true }), false);
});

test("localhost detection + safe error messages", () => {
  assert.equal(isLocalhostHostname("localhost"), true);
  assert.equal(isLocalhostHostname("127.0.0.1"), true);
  assert.equal(isLocalhostHostname("hmeht.com"), false);
  assert.match(whatsappErrorMessage("config_missing"), /not configured/);
  assert.doesNotMatch(whatsappErrorMessage("send_failed"), /token|Bearer/i);
});
