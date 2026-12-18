import { formatWhatsAppPhone } from "./whatsappDetails.mjs";

/**
 * Batch 3 — WhatsApp auto-send (Meta Cloud API via Hostmaria PHP).
 *
 * Pure, testable logic shared by the browser client. The PHP endpoint
 * (public/api/whatsapp-send.php) mirrors these rules server-side and is
 * the authority: fixed template events only, fixed parameter counts,
 * recipients restricted to the booking patient or the configured admin
 * number. No arbitrary recipient + arbitrary text relay is possible.
 *
 * Precedence (documented, deterministic):
 *   1. PHP endpoint (/api/whatsapp-send.php) — Meta Cloud API, token on
 *      the hosting only. Skipped on localhost (Next dev cannot run PHP)
 *      unless NEXT_PUBLIC_WHATSAPP_PHP_ENDPOINT is explicitly set.
 *   2. Legacy external service (NEXT_PUBLIC_WHATSAPP_SERVICE_URL) — only
 *      when the PHP endpoint reports config_missing / is unavailable
 *      BEFORE any send, so a message is never sent twice.
 *   3. Otherwise skipped; booking/status flows are never blocked and
 *      never report a fake WhatsApp success.
 */

export const WHATSAPP_EVENTS = {
  appointment_confirmation_pending: { params: 4, audience: "patient", auth: "public-booking" },
  admin_new_appointment: { params: 5, audience: "admin", auth: "public-booking" },
  appointment_status_update: { params: 6, audience: "patient", auth: "staff" },
  test_message: { params: 4, audience: "admin", auth: "staff-admin" },
};

export const MAX_PARAM_LENGTH = 300;

export function isKnownWhatsAppEvent(event) {
  return Object.prototype.hasOwnProperty.call(WHATSAPP_EVENTS, event);
}

/** Pakistani mobile in international digits form: 923XXXXXXXXX (12 digits). */
export function isValidPkWhatsAppNumber(value) {
  return /^923\d{9}$/.test(formatWhatsAppPhone(value));
}

export function normalizeParams(event, params) {
  const spec = WHATSAPP_EVENTS[event];
  if (!spec) return null;
  const list = Array.isArray(params) ? params : [params];
  if (list.length !== spec.params) return null;
  const cleaned = list.map((p) => String(p ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_PARAM_LENGTH));
  return cleaned.every((p) => p.length > 0) ? cleaned : null;
}

/**
 * Idempotency key: one send per appointment + event + recipient.
 * Status updates include the status text + date/time params so a later
 * genuine reschedule is a new message, while a double-click/retry of the
 * same update dedupes.
 */
export function buildDedupeKey(event, appointmentId, to, params = []) {
  const phone = formatWhatsAppPhone(to);
  const base = `${event}|${appointmentId || "no-id"}|${phone}`;
  if (event === "appointment_status_update") {
    return `${base}|${params[1] || ""}|${params[4] || ""}|${params[5] || ""}`;
  }
  return base;
}

export function buildEndpointPayload({ event, appointmentId = "", to = "", params = [] }) {
  if (!isKnownWhatsAppEvent(event)) return null;
  const cleaned = normalizeParams(event, params);
  if (!cleaned) return null;
  const phone = formatWhatsAppPhone(to);
  if (WHATSAPP_EVENTS[event].audience === "patient" && !isValidPkWhatsAppNumber(phone)) return null;
  return {
    event,
    appointmentId: String(appointmentId || "").slice(0, 64),
    // For admin-audience events the server ignores this and uses the
    // configured admin number; it is sent only for the legacy fallback.
    to: phone,
    params: cleaned,
    dedupeKey: buildDedupeKey(event, appointmentId, phone, cleaned),
  };
}

/** Only pre-send unavailability may fall through to the legacy service. */
export function shouldFallbackToLegacy(result) {
  if (!result || result.success) return false;
  return ["config_missing", "endpoint_unavailable", "localhost"].includes(result.code);
}

export function isLocalhostHostname(hostname) {
  return ["localhost", "127.0.0.1", "::1"].includes(String(hostname || "").toLowerCase());
}

const ERROR_MESSAGES = {
  config_missing: "WhatsApp auto-send is not configured on the hosting yet (whatsapp_config.php missing).",
  endpoint_unavailable: "WhatsApp endpoint is unavailable (PHP hosting required).",
  localhost: "WhatsApp auto-send runs on the live PHP hosting, not on localhost.",
  unauthorized: "WhatsApp send needs a signed-in staff account.",
  forbidden: "This account is not allowed to send WhatsApp messages.",
  rate_limited: "Too many WhatsApp sends right now; please wait and retry.",
  duplicate: "This WhatsApp message was already sent.",
  invalid_request: "WhatsApp request was invalid.",
  send_failed: "WhatsApp message could not be sent.",
};

export function whatsappErrorMessage(code) {
  return ERROR_MESSAGES[code] || ERROR_MESSAGES.send_failed;
}
