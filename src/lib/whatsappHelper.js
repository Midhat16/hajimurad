import {
  buildAppointmentWhatsAppMessage,
  formatWhatsAppPhone,
} from "@/lib/whatsappDetails.mjs";

export { formatWhatsAppPhone };

/**
 * Builds a pre-filled WhatsApp message URL for appointment status changes.
 * The message always carries service, selected treatments, doctor, date
 * and time when those values exist on the appointment record.
 */
export const getWhatsAppAppointmentUrl = (action, appt, dateStr = "", timeStr = "") => {
  const phone = formatWhatsAppPhone(appt?.phone || "");
  if (!phone) return "";
  const message = buildAppointmentWhatsAppMessage(action, appt, dateStr, timeStr);
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
};

/**
 * Builds a pre-filled WhatsApp reply URL for contact-form inquiries.
 */
export const getWhatsAppContactReplyUrl = (msg) => {
  const phone = formatWhatsAppPhone(msg?.phone || "");
  if (!phone) return "";
  const name = msg?.name || "Patient";
  const defaultText = `Dear ${name}, thank you for reaching out to Haji Murad Eye Hospital Trust Gujranwala. We have received your message and would like to follow up with you regarding your inquiry.`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(defaultText)}`;
};

export const getPublicWhatsAppUrl = (number, customMessage) => {
  const phone = formatWhatsAppPhone(number || "");
  if (!phone) return "";
  const message =
    customMessage ||
    "Assalam-o-Alaikum, I would like to inquire about Haji Murad Eye Hospital Trust Gujranwala.";
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
};

let whatsappWindow = null;

/**
 * Manual staff WhatsApp actions reuse one named window/tab instead of
 * spawning a fresh browser tab for every patient. The anchor href remains
 * the fallback if JavaScript or popups are unavailable.
 */
export const openWhatsAppWindow = (url) => {
  if (!url || typeof window === "undefined") return null;

  if (whatsappWindow && !whatsappWindow.closed) {
    whatsappWindow.location.href = url;
    whatsappWindow.focus();
    return whatsappWindow;
  }

  whatsappWindow = window.open(url, "haji-murad-whatsapp");
  if (!whatsappWindow) {
    window.location.assign(url);
    return null;
  }
  whatsappWindow.focus?.();
  return whatsappWindow;
};

export const handleWhatsAppLinkClick = (event, url) => {
  if (!url) return;
  event?.preventDefault();
  openWhatsAppWindow(url);
};
