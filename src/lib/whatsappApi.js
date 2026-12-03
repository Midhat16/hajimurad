/**
 * Helper function for sending WhatsApp messages via the hospital's
 * WhatsApp backend service.
 *
 * PRIVACY / CONFIG GATE: patient names and phone numbers are personal
 * data, so they are only sent to the third-party WhatsApp service when
 * the site owner has explicitly configured it:
 *   NEXT_PUBLIC_WHATSAPP_SERVICE_URL — the service endpoint
 *   NEXT_PUBLIC_WHATSAPP_SERVICE_KEY — optional shared key sent as a
 *                                      Bearer token when the service
 *                                      supports it
 * With no URL configured, this function is a safe no-op that reports
 * { success: false, skipped: true } — callers already treat WhatsApp as
 * non-blocking, and the booking itself (Firestore) is unaffected.
 */
export async function sendWhatsAppMessage(to, templateName, params = []) {
  try {
    if (!to) {
      console.warn("[WhatsApp API] Missing recipient phone number.");
      return { success: false, error: "Missing recipient phone number" };
    }

    const serviceUrl = process.env.NEXT_PUBLIC_WHATSAPP_SERVICE_URL;
    if (!serviceUrl) {
      console.warn(
        "[WhatsApp API] WhatsApp service is not configured (NEXT_PUBLIC_WHATSAPP_SERVICE_URL not set); skipping send."
      );
      return { success: false, skipped: true, error: "WhatsApp service not configured" };
    }

    // Phone formatting: "0" se shuru ho to "92" se replace karo, handle +92/0092
    let digits = String(to).replace(/\D/g, "");
    if (digits.startsWith("0092")) {
      digits = digits.slice(4);
    } else if (digits.startsWith("92")) {
      digits = digits.slice(2);
    } else if (digits.startsWith("0")) {
      digits = digits.slice(1);
    }
    const formattedPhone = `92${digits}`;

    const serviceKey = process.env.NEXT_PUBLIC_WHATSAPP_SERVICE_KEY;
    const response = await fetch(serviceUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(serviceKey ? { Authorization: `Bearer ${serviceKey}` } : {}),
      },
      body: JSON.stringify({
        to: formattedPhone,
        templateName,
        params: Array.isArray(params) ? params : [params],
      }),
    });

    const data = await response.json();
    return data;
  } catch (err) {
    console.error("WhatsApp send failed:", err);
    return { success: false, error: err.message };
  }
}

export default sendWhatsAppMessage;
