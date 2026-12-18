"use client";

/**
 * WhatsApp auto-send client (Batch 3).
 *
 * Precedence:
 *   1. Hostmaria PHP endpoint (/api/whatsapp-send.php) -> Meta WhatsApp
 *      Cloud API. The Meta token lives only in whatsapp_config.php on
 *      the hosting; patient data goes to Meta only through that fixed
 *      template endpoint. Skipped on localhost (Next dev cannot run
 *      PHP) unless NEXT_PUBLIC_WHATSAPP_PHP_ENDPOINT is set explicitly.
 *   2. Legacy external service (NEXT_PUBLIC_WHATSAPP_SERVICE_URL), only
 *      when the PHP endpoint is unconfigured/unavailable BEFORE sending,
 *      so a message can never be sent twice.
 *   3. Skipped otherwise. Booking/status flows are never blocked and
 *      never report a fake WhatsApp success.
 */
import { auth } from "@/lib/firebase";
import {
  buildEndpointPayload,
  isLocalhostHostname,
  shouldFallbackToLegacy,
  whatsappErrorMessage,
} from "@/lib/whatsappSend.mjs";

async function sendViaPhpEndpoint(payload) {
  const configured = process.env.NEXT_PUBLIC_WHATSAPP_PHP_ENDPOINT;
  const hostname = typeof window !== "undefined" ? window.location.hostname : "";
  if (!configured && isLocalhostHostname(hostname)) {
    return { success: false, skipped: true, code: "localhost", error: whatsappErrorMessage("localhost") };
  }
  const endpoint = configured || "/api/whatsapp-send.php";
  try {
    const user = auth.currentUser;
    const token = user ? await user.getIdToken().catch(() => null) : null;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => null);
    if (response.ok && data?.success) {
      return { success: true, messageId: data.messageId || "", deduped: Boolean(data.deduped) };
    }
    const code = data?.code || (response.status === 404 ? "endpoint_unavailable" : "send_failed");
    return { success: false, code, error: whatsappErrorMessage(code) };
  } catch {
    return {
      success: false,
      code: "endpoint_unavailable",
      error: whatsappErrorMessage("endpoint_unavailable"),
    };
  }
}

async function sendViaLegacyService(payload) {
  const serviceUrl = process.env.NEXT_PUBLIC_WHATSAPP_SERVICE_URL;
  if (!serviceUrl) return null;
  const serviceKey = process.env.NEXT_PUBLIC_WHATSAPP_SERVICE_KEY;
  try {
    const response = await fetch(serviceUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(serviceKey ? { Authorization: `Bearer ${serviceKey}` } : {}),
      },
      body: JSON.stringify({
        to: payload.to,
        templateName: payload.event,
        params: payload.params,
      }),
    });
    const data = await response.json().catch(() => null);
    if (response.ok && data && data.success !== false) return { success: true, legacy: true };
    return { success: false, code: "send_failed", error: whatsappErrorMessage("send_failed") };
  } catch {
    return { success: false, code: "send_failed", error: whatsappErrorMessage("send_failed") };
  }
}

/**
 * sendWhatsAppMessage(to, event, params, { appointmentId })
 * Events/parameter counts are fixed (see whatsappSend.mjs). For
 * admin-audience events the PHP endpoint ignores `to` and uses the
 * configured admin number.
 */
export async function sendWhatsAppMessage(to, event, params = [], options = {}) {
  const payload = buildEndpointPayload({
    event,
    appointmentId: options.appointmentId || "",
    to,
    params,
  });
  if (!payload) {
    console.warn("[WhatsApp] Invalid event/recipient/params; skipping send:", event);
    return { success: false, code: "invalid_request", error: whatsappErrorMessage("invalid_request") };
  }

  const phpResult = await sendViaPhpEndpoint(payload);
  if (phpResult.success) return phpResult;

  if (shouldFallbackToLegacy(phpResult)) {
    const legacyResult = await sendViaLegacyService(payload);
    if (legacyResult) return legacyResult;
    return { ...phpResult, skipped: true };
  }
  console.warn("[WhatsApp] Send failed:", phpResult.code);
  return phpResult;
}

/** Admin Settings test-send: fixed sample to the configured admin number. */
export async function sendWhatsAppTestMessage() {
  return sendWhatsAppMessage("", "test_message", ["Admin", "Test", "Hospital", "Today"], {});
}

export default sendWhatsAppMessage;
