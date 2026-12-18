import { normalizeAppointmentStatus } from "./appointmentStatus.mjs";

export function formatWhatsAppPhone(phoneStr) {
  if (!phoneStr) return "";
  let digits = String(phoneStr).replace(/\D/g, "");
  if (digits.startsWith("0092")) {
    digits = digits.slice(4);
  } else if (digits.startsWith("92")) {
    digits = digits.slice(2);
  } else if (digits.startsWith("0")) {
    digits = digits.slice(1);
  }
  return digits ? `92${digits}` : "";
}

function treatmentName(value) {
  if (!value) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "object") {
    return String(value.title || value.name || value.label || value.feature || "").trim();
  }
  return String(value).trim();
}

export function getSelectedTreatments(appointment = {}) {
  const candidates = [
    appointment.selectedFeatures,
    appointment.treatments,
    appointment.features,
    appointment.selectedTreatments,
  ];
  const selected = candidates.find((value) => Array.isArray(value) && value.length > 0) || [];
  return [...new Set(selected.map(treatmentName).filter(Boolean))];
}

export function formatServiceWithTreatments(appointment = {}) {
  const service =
    typeof appointment === "string"
      ? appointment
      : appointment.service || appointment.serviceName || "Ophthalmic Consultation";
  const treatments = typeof appointment === "string" ? [] : getSelectedTreatments(appointment);
  return treatments.length > 0 ? `${service} (${treatments.join(", ")})` : service;
}

export function formatAppointmentDateTime(date, time) {
  const safeDate = date || "Scheduled Date";
  return time ? `${safeDate} at ${time}` : safeDate;
}

export function buildAppointmentWhatsAppMessage(action, appointment = {}, dateStr = "", timeStr = "") {
  const name = appointment.name || appointment.patientName || "Patient";
  const service = appointment.service || appointment.serviceName || "Ophthalmic Consultation";
  const treatments = getSelectedTreatments(appointment);
  const doctor = appointment.doctor || appointment.doctorName || "Medical Specialist";
  const date = dateStr || appointment.date || "N/A";
  const time = timeStr || appointment.time || "N/A";
  const status = normalizeAppointmentStatus(action || appointment.status);

  const opening =
    status === "rescheduled"
      ? `Dear ${name}, your appointment at Haji Murad Eye Hospital Trust Gujranwala has been rescheduled.`
      : status === "confirmed"
        ? `Dear ${name}, your appointment at Haji Murad Eye Hospital Trust Gujranwala has been confirmed.`
        : status === "cancelled"
          ? `Dear ${name}, we regret to inform you that your requested appointment at Haji Murad Eye Hospital Trust Gujranwala could not be scheduled at this time.`
          : `Dear ${name}, your appointment request at Haji Murad Eye Hospital Trust Gujranwala has been received and is pending confirmation.`;

  const details = [
    `Service: ${service}`,
    treatments.length > 0 ? `Selected treatment(s): ${treatments.join(", ")}` : "",
    `Doctor: ${doctor}`,
    `Date: ${date}`,
    `Time: ${time}`,
  ].filter(Boolean);

  const closing =
    status === "cancelled"
      ? "Please contact us to arrange an alternative time. We apologize for the inconvenience."
      : status === "confirmed"
        ? "Please arrive 10 minutes early. For any queries, feel free to contact us. Thank you."
        : "Our team will contact you shortly. Thank you.";

  return [opening, ...details, closing].join("\n");
}

/**
 * Preserve the existing external WhatsApp template names and parameter counts.
 * Treatments are folded into the service parameter and time into the date
 * parameter where the old template did not have separate slots for them.
 */
export function buildWhatsAppTemplateParams(kind, appointment = {}, overrides = {}) {
  const patientName = overrides.patientName || appointment.name || appointment.patientName || "Patient";
  const serviceName = formatServiceWithTreatments(appointment);
  const doctorName = overrides.doctorName || appointment.doctor || appointment.doctorName || "Medical Specialist";
  const date = overrides.date || appointment.date || "Scheduled Date";
  const time = overrides.time || appointment.time || "";
  const dateTime = formatAppointmentDateTime(date, time);

  if (kind === "admin_new_appointment") {
    return [patientName, serviceName, doctorName, dateTime, overrides.patientPhone || appointment.phone || "N/A"];
  }
  if (kind === "appointment_status_update") {
    return [patientName, overrides.statusText || "Confirmed", serviceName, doctorName, date, time || "N/A"];
  }
  return [patientName, serviceName, doctorName, dateTime];
}
