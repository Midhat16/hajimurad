const STATUS_ALIASES = new Map([
  ["pending", "pending"],
  ["awaiting", "pending"],
  ["awaiting confirmation", "pending"],
  ["pending confirmation", "pending"],
  ["new", "pending"],
  ["requested", "pending"],
  ["request", "pending"],
  ["confirmed", "confirmed"],
  ["confirm", "confirmed"],
  ["accepted", "confirmed"],
  ["accept", "confirmed"],
  ["approved", "confirmed"],
  ["approve", "confirmed"],
  ["cancelled", "cancelled"],
  ["canceled", "cancelled"],
  ["cancel", "cancelled"],
  ["rejected", "cancelled"],
  ["reject", "cancelled"],
  ["declined", "cancelled"],
  ["decline", "cancelled"],
  ["rescheduled", "rescheduled"],
  ["reschedule", "rescheduled"],
  ["completed", "completed"],
  ["complete", "completed"],
  ["done", "completed"],
  ["visited", "completed"],
]);

export function normalizeAppointmentStatus(status) {
  if (status === null || status === undefined || String(status).trim() === "") {
    return "pending";
  }

  const normalized = String(status)
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");

  return STATUS_ALIASES.get(normalized) || normalized.replace(/\s+/g, "_");
}

export function appointmentStatusLabel(status) {
  const normalized = normalizeAppointmentStatus(status);
  return normalized.charAt(0).toUpperCase() + normalized.slice(1).replace(/_/g, " ");
}

export function isPendingAppointment(appointmentOrStatus) {
  const status =
    appointmentOrStatus && typeof appointmentOrStatus === "object"
      ? appointmentOrStatus.status
      : appointmentOrStatus;
  return normalizeAppointmentStatus(status) === "pending";
}

export function countPendingAppointments(appointments = []) {
  return appointments.filter(isPendingAppointment).length;
}

export function matchesAppointmentStatusFilter(appointment, filter = "all") {
  const normalizedFilter = String(filter || "all").trim().toLowerCase();
  if (normalizedFilter === "all") return true;

  const status = normalizeAppointmentStatus(appointment?.status);
  if (normalizedFilter === "confirmed") {
    return status === "confirmed" || status === "rescheduled";
  }
  return status === normalizeAppointmentStatus(normalizedFilter);
}
