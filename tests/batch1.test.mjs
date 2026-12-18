import test from "node:test";
import assert from "node:assert/strict";

import {
  countPendingAppointments,
  matchesAppointmentStatusFilter,
  normalizeAppointmentStatus,
} from "../src/lib/appointmentStatus.mjs";
import {
  buildAdminReadTargets,
  buildDoctorReadTargets,
  getAdminUnreadKeys,
  getDoctorUnreadKeys,
} from "../src/lib/notificationReadState.mjs";
import {
  buildAppointmentWhatsAppMessage,
  buildWhatsAppTemplateParams,
  formatServiceWithTreatments,
  getSelectedTreatments,
} from "../src/lib/whatsappDetails.mjs";

test("appointment statuses normalize legacy variants", () => {
  assert.equal(normalizeAppointmentStatus(undefined), "pending");
  assert.equal(normalizeAppointmentStatus("Pending"), "pending");
  assert.equal(normalizeAppointmentStatus("awaiting_confirmation"), "pending");
  assert.equal(normalizeAppointmentStatus("Accepted"), "confirmed");
  assert.equal(normalizeAppointmentStatus("Canceled"), "cancelled");
  assert.equal(normalizeAppointmentStatus("REJECTED"), "cancelled");
  assert.equal(normalizeAppointmentStatus("Rescheduled"), "rescheduled");
});

test("pending count drops when one of 38 appointments is cancelled", () => {
  const appointments = Array.from({ length: 38 }, (_, index) => ({
    id: String(index),
    status: index % 2 ? "Pending" : "pending",
  }));
  assert.equal(countPendingAppointments(appointments), 38);
  appointments[0].status = "cancelled";
  assert.equal(countPendingAppointments(appointments), 37);
  assert.equal(matchesAppointmentStatusFilter(appointments[0], "pending"), false);
  assert.equal(matchesAppointmentStatusFilter(appointments[0], "cancelled"), true);
  assert.equal(matchesAppointmentStatusFilter({ status: "rescheduled" }, "confirmed"), true);
});

test("admin unread keys dedupe one appointment across every source", () => {
  const keys = getAdminUnreadKeys({
    notifications: [
      { id: "n1", appointmentId: "a1", recipient_type: "admin", sender_type: "patient" },
      { id: "n2", appointmentId: "a2", recipient_type: "admin", sender_type: "doctor", is_read: true },
      { id: "n3", recipient_type: "doctor", sender_type: "admin" },
    ],
    appointments: [
      { id: "a1", status: "Pending" },
      { id: "a2", status: "cancelled" },
      { id: "a3", status: "pending", read: true },
    ],
    messages: [{ id: "m1", sender_type: "patient" }],
    activityLogs: [
      { id: "l1", appointmentId: "a1" },
      { id: "l2", details: "Admin Appointment Update" },
    ],
    internshipApplications: [{ id: "i1" }],
  });

  assert.deepEqual([...keys].sort(), ["appt:a1", "internship:i1", "msg:m1"]);
});

test("admin mark-one targets include linked records and standalone messages", () => {
  const collections = {
    notifications: [{ id: "n1", appointmentId: "a1" }],
    appointments: [{ id: "a1", status: "pending" }],
    activityLogs: [{ id: "l1", appointmentId: "a1" }],
    messages: [{ id: "m1" }],
    internshipApplications: [],
  };

  assert.deepEqual(
    buildAdminReadTargets(collections, { collectionName: "notifications", id: "n1", appointmentId: "a1" })
      .map((target) => `${target.collectionName}:${target.id}`)
      .sort(),
    ["activityLog:l1", "appointments:a1", "notifications:n1"]
  );
  assert.deepEqual(
    buildAdminReadTargets(collections, { collectionName: "messages", id: "m1" }),
    [{ collectionName: "messages", id: "m1" }]
  );
});

test("doctor unread keys dedupe and respect readByDoctor", () => {
  const keys = getDoctorUnreadKeys({
    doctorId: "d1",
    doctorName: "Ayesha Khan",
    notifications: [
      { id: "n1", appointmentId: "a1", recipient_type: "doctor", recipient_id: "d1", sender_type: "patient" },
      { id: "n2", appointmentId: "a2", recipient_type: "doctor", recipient_id: "d1", sender_type: "admin", readByDoctor: true },
    ],
    appointments: [
      { id: "a1", doctorId: "d1", status: "Pending" },
      { id: "a2", doctorId: "d1", status: "pending", readByDoctor: true },
      { id: "a3", doctorId: "d1", status: "cancelled" },
    ],
    doctorMessages: [{ id: "m1", doctorId: "d1", sender_type: "admin" }],
  });

  assert.deepEqual([...keys].sort(), ["appt:a1", "msg:m1"]);
  assert.deepEqual(
    buildDoctorReadTargets(
      {
        notifications: [{ id: "n1", appointmentId: "a1" }],
        appointments: [{ id: "a1" }],
        activityLogs: [{ id: "l1", appointmentId: "a1" }],
        doctorMessages: [{ id: "m1", sender_type: "admin" }],
      },
      { collectionName: "notifications", id: "n1", appointmentId: "a1" }
    )
      .map((target) => `${target.collectionName}:${target.id}`)
      .sort(),
    ["activityLog:l1", "appointments:a1", "notifications:n1"]
  );
});

test("WhatsApp details include selected therapeutic treatments and time", () => {
  const appointment = {
    name: "Fatima",
    phone: "0300-1234567",
    service: "Therapeutic Services",
    selectedFeatures: ["Anti-VEGF Injection", { title: "Retinal Laser" }, "Anti-VEGF Injection"],
    doctor: "Dr. Ayesha Khan",
    date: "2026-12-20",
    time: "10:30 AM",
    status: "pending",
  };

  assert.deepEqual(getSelectedTreatments(appointment), ["Anti-VEGF Injection", "Retinal Laser"]);
  assert.equal(
    formatServiceWithTreatments(appointment),
    "Therapeutic Services (Anti-VEGF Injection, Retinal Laser)"
  );

  const message = buildAppointmentWhatsAppMessage("pending", appointment);
  assert.match(message, /Service: Therapeutic Services/);
  assert.match(message, /Selected treatment\(s\): Anti-VEGF Injection, Retinal Laser/);
  assert.match(message, /Doctor: Dr\. Ayesha Khan/);
  assert.match(message, /Date: 2026-12-20/);
  assert.match(message, /Time: 10:30 AM/);

  assert.deepEqual(buildWhatsAppTemplateParams("appointment_confirmation_pending", appointment), [
    "Fatima",
    "Therapeutic Services (Anti-VEGF Injection, Retinal Laser)",
    "Dr. Ayesha Khan",
    "2026-12-20 at 10:30 AM",
  ]);
  assert.equal(buildWhatsAppTemplateParams("admin_new_appointment", appointment).length, 5);
  assert.equal(
    buildWhatsAppTemplateParams("appointment_status_update", appointment, { statusText: "Confirmed" }).length,
    6
  );
});

test("message notifications dedupe with message docs by messageId", () => {
  const adminKeys = getAdminUnreadKeys({
    notifications: [
      { id: "n1", messageId: "m1", recipient_type: "admin", sender_type: "patient" },
    ],
    messages: [{ id: "m1", sender_type: "patient" }],
    appointments: [],
    activityLogs: [],
    internshipApplications: [],
  });
  assert.deepEqual([...adminKeys], ["msg:m1"]);

  const doctorKeys = getDoctorUnreadKeys({
    doctorId: "d1",
    notifications: [
      { id: "n2", messageId: "m2", recipient_type: "doctor", recipient_id: "d1", sender_type: "admin" },
    ],
    appointments: [],
    doctorMessages: [{ id: "m2", doctorId: "d1", sender_type: "admin" }],
  });
  assert.deepEqual([...doctorKeys], ["msg:m2"]);
});

test("mark targets follow messageId links for admin and doctor", () => {
  assert.deepEqual(
    buildAdminReadTargets(
      {
        notifications: [{ id: "n1", messageId: "m1" }],
        messages: [{ id: "m1" }],
        appointments: [],
        activityLogs: [],
        internshipApplications: [],
      },
      { collectionName: "messages", id: "m1" }
    )
      .map((target) => `${target.collectionName}:${target.id}`)
      .sort(),
    ["messages:m1", "notifications:n1"]
  );

  assert.deepEqual(
    buildDoctorReadTargets(
      {
        notifications: [{ id: "n2", messageId: "m2" }],
        doctorMessages: [{ id: "m2", sender_type: "admin" }],
        appointments: [],
        activityLogs: [],
      },
      { collectionName: "notifications", id: "n2", messageId: "m2" }
    )
      .map((target) => `${target.collectionName}:${target.id}`)
      .sort(),
    ["doctor_messages:m2", "notifications:n2"]
  );
});

test("doctor appointment/activity targets are doctor-only", () => {
  const targets = buildDoctorReadTargets(
    {
      notifications: [{ id: "n1", appointmentId: "a1" }],
      appointments: [{ id: "a1" }],
      activityLogs: [{ id: "l1", appointmentId: "a1" }],
      doctorMessages: [],
    },
    { collectionName: "appointments", id: "a1" }
  );
  const byCollection = Object.fromEntries(
    targets.map((target) => [target.collectionName, target])
  );
  assert.equal(byCollection.appointments.doctorOnly, true);
  assert.equal(byCollection.activityLog.doctorOnly, true);
  assert.equal(byCollection.notifications.doctorOnly, undefined);
});
