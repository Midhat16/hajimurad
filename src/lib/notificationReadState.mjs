import { normalizeAppointmentStatus } from "./appointmentStatus.mjs";

export function isReadRecord(record = {}, { doctor = false } = {}) {
  return (
    record.is_read === true ||
    record.read === true ||
    (doctor && record.readByDoctor === true)
  );
}

function isInternshipNotification(record = {}) {
  return (
    record.type === "internship_application" ||
    record.type === "internship" ||
    /internship/i.test(record.title || "") ||
    /internship/i.test(record.message || "")
  );
}

function isAdminAuthoredActivityLog(record = {}) {
  return (
    record.sender_type === "admin" ||
    record.source === "admin" ||
    /^admin appointment update$/i.test(record.details || "")
  );
}

export function getAdminUnreadKeys({
  notifications = [],
  appointments = [],
  messages = [],
  activityLogs = [],
  internshipApplications = null,
} = {}) {
  const keys = new Set();
  const activeInternshipIds = Array.isArray(internshipApplications)
    ? new Set(internshipApplications.map((item) => item.id).filter(Boolean))
    : null;

  notifications.forEach((item) => {
    if ((item.recipient_type || "admin") !== "admin") return;
    if (item.sender_type === "admin" || isReadRecord(item)) return;
    if (isInternshipNotification(item) && activeInternshipIds) {
      const valid = item.applicationId
        ? activeInternshipIds.has(item.applicationId)
        : activeInternshipIds.size > 0;
      if (!valid) return;
    }
    if (item.appointmentId) keys.add(`appt:${item.appointmentId}`);
    else if (item.applicationId) keys.add(`internship:${item.applicationId}`);
    else if (item.messageId) keys.add(`msg:${item.messageId}`);
    else keys.add(`notif:${item.id}`);
  });

  appointments.forEach((item) => {
    if (!isReadRecord(item) && normalizeAppointmentStatus(item.status) === "pending") {
      keys.add(`appt:${item.id}`);
    }
  });

  messages.forEach((item) => {
    if (item.sender_type !== "admin" && !isReadRecord(item)) {
      keys.add(`msg:${item.id}`);
    }
  });

  activityLogs.forEach((item) => {
    if (isReadRecord(item) || isAdminAuthoredActivityLog(item)) return;
    if (item.appointmentId) keys.add(`appt:${item.appointmentId}`);
    else if (item.applicationId) keys.add(`internship:${item.applicationId}`);
    else keys.add(`log:${item.id}`);
  });

  if (Array.isArray(internshipApplications)) {
    internshipApplications.forEach((item) => {
      if (!isReadRecord(item)) keys.add(`internship:${item.id}`);
    });
  }

  return keys;
}

function matchesDoctor(item, doctorId, doctorNameClean) {
  if (item.recipient_id && doctorId && item.recipient_id === doctorId) return true;
  if (item.doctorId && doctorId && item.doctorId === doctorId) return true;
  const names = [item.doctorName, item.doctor].filter(Boolean).map((name) => String(name).toLowerCase().trim());
  return Boolean(
    doctorNameClean &&
      names.some((name) => name.includes(doctorNameClean) || doctorNameClean.includes(name))
  );
}

export function getDoctorUnreadKeys({
  notifications = [],
  appointments = [],
  doctorMessages = [],
  doctorId = "",
  doctorName = "",
} = {}) {
  const keys = new Set();
  const doctorNameClean = String(doctorName || "").toLowerCase().trim();

  notifications.forEach((item) => {
    if ((item.recipient_type || "doctor") !== "doctor") return;
    if (item.sender_type === "doctor" || isReadRecord(item, { doctor: true })) return;
    if (!matchesDoctor(item, doctorId, doctorNameClean)) return;
    keys.add(
      item.appointmentId
        ? `appt:${item.appointmentId}`
        : item.messageId
          ? `msg:${item.messageId}`
          : `notif:${item.id}`
    );
  });

  appointments.forEach((item) => {
    if (isReadRecord(item, { doctor: true })) return;
    if (normalizeAppointmentStatus(item.status) !== "pending") return;
    if (!matchesDoctor(item, doctorId, doctorNameClean)) return;
    keys.add(`appt:${item.id}`);
  });

  doctorMessages.forEach((item) => {
    if (item.sender_type !== "admin" || isReadRecord(item, { doctor: true })) return;
    if (!matchesDoctor(item, doctorId, doctorNameClean)) return;
    keys.add(`msg:${item.id}`);
  });

  return keys;
}

function addTarget(targets, collectionName, id, options = {}) {
  if (!collectionName || !id) return;
  targets.set(`${collectionName}:${id}`, { collectionName, id, ...options });
}

export function buildAdminReadTargets(collections = {}, item = null) {
  const {
    notifications = [],
    appointments = [],
    messages = [],
    activityLogs = [],
    internshipApplications = [],
  } = collections;
  const targets = new Map();

  if (!item) {
    notifications
      .filter((record) => (record.recipient_type || "admin") === "admin" && !isReadRecord(record))
      .forEach((record) => addTarget(targets, "notifications", record.id));
    activityLogs
      .filter((record) => !isReadRecord(record))
      .forEach((record) => addTarget(targets, "activityLog", record.id));
    internshipApplications
      .filter((record) => !isReadRecord(record))
      .forEach((record) => addTarget(targets, "internshipApplications", record.id));
    appointments
      .filter((record) => !isReadRecord(record))
      .forEach((record) => addTarget(targets, "appointments", record.id));
    messages
      .filter((record) => !isReadRecord(record))
      .forEach((record) => addTarget(targets, "messages", record.id));
    return [...targets.values()];
  }

  addTarget(targets, item.collectionName, item.id);
  const appointmentId =
    item.appointmentId || (item.collectionName === "appointments" ? item.id : "");
  const applicationId =
    item.applicationId || (item.collectionName === "internshipApplications" ? item.id : "");

  if (appointmentId) {
    notifications
      .filter((record) => record.appointmentId === appointmentId && !isReadRecord(record))
      .forEach((record) => addTarget(targets, "notifications", record.id));
    activityLogs
      .filter((record) => record.appointmentId === appointmentId && !isReadRecord(record))
      .forEach((record) => addTarget(targets, "activityLog", record.id));
    appointments
      .filter((record) => record.id === appointmentId && !isReadRecord(record))
      .forEach((record) => addTarget(targets, "appointments", record.id));
    addTarget(targets, "appointments", appointmentId);
  }

  if (applicationId) {
    notifications
      .filter((record) => record.applicationId === applicationId && !isReadRecord(record))
      .forEach((record) => addTarget(targets, "notifications", record.id));
    activityLogs
      .filter((record) => record.applicationId === applicationId && !isReadRecord(record))
      .forEach((record) => addTarget(targets, "activityLog", record.id));
    internshipApplications
      .filter((record) => record.id === applicationId && !isReadRecord(record))
      .forEach((record) => addTarget(targets, "internshipApplications", record.id));
    addTarget(targets, "internshipApplications", applicationId);
  }

  const messageId = item.messageId || (item.collectionName === "messages" ? item.id : "");
  if (messageId) {
    notifications
      .filter((record) => record.messageId === messageId && !isReadRecord(record))
      .forEach((record) => addTarget(targets, "notifications", record.id));
    messages
      .filter((record) => record.id === messageId && !isReadRecord(record))
      .forEach((record) => addTarget(targets, "messages", record.id));
    addTarget(targets, "messages", messageId);
  }

  return [...targets.values()];
}

export function buildDoctorReadTargets(collections = {}, item = null) {
  const {
    notifications = [],
    appointments = [],
    activityLogs = [],
    doctorMessages = [],
  } = collections;
  const targets = new Map();
  const doctorRead = (record) => isReadRecord(record, { doctor: true });

  if (!item) {
    notifications.filter((record) => !doctorRead(record)).forEach((record) => addTarget(targets, "notifications", record.id));
    appointments.filter((record) => !doctorRead(record)).forEach((record) => addTarget(targets, "appointments", record.id, { doctorOnly: true }));
    activityLogs.filter((record) => !doctorRead(record)).forEach((record) => addTarget(targets, "activityLog", record.id, { doctorOnly: true }));
    doctorMessages
      .filter((record) => record.sender_type === "admin" && !doctorRead(record))
      .forEach((record) => addTarget(targets, "doctor_messages", record.id));
    return [...targets.values()];
  }

  addTarget(
    targets,
    item.collectionName,
    item.id,
    ["appointments", "activityLog"].includes(item.collectionName)
      ? { doctorOnly: true }
      : {}
  );
  const appointmentId =
    item.appointmentId || (item.collectionName === "appointments" ? item.id : "");
  if (appointmentId) {
    notifications
      .filter((record) => record.appointmentId === appointmentId && !doctorRead(record))
      .forEach((record) => addTarget(targets, "notifications", record.id));
    activityLogs
      .filter((record) => record.appointmentId === appointmentId && !doctorRead(record))
      .forEach((record) => addTarget(targets, "activityLog", record.id, { doctorOnly: true }));
    appointments
      .filter((record) => record.id === appointmentId && !doctorRead(record))
      .forEach((record) => addTarget(targets, "appointments", record.id, { doctorOnly: true }));
    addTarget(targets, "appointments", appointmentId, { doctorOnly: true });
  }

  const messageId =
    item.messageId || (item.collectionName === "doctor_messages" ? item.id : "");
  if (messageId) {
    notifications
      .filter((record) => record.messageId === messageId && !doctorRead(record))
      .forEach((record) => addTarget(targets, "notifications", record.id));
    doctorMessages
      .filter((record) => record.id === messageId && !doctorRead(record))
      .forEach((record) => addTarget(targets, "doctor_messages", record.id));
    addTarget(targets, "doctor_messages", messageId);
  }
  return [...targets.values()];
}

export function chunkArray(values = [], size = 450) {
  const chunks = [];
  for (let index = 0; index < values.length; index += size) {
    chunks.push(values.slice(index, index + size));
  }
  return chunks;
}
