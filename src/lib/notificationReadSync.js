import {
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  buildAdminReadTargets,
  buildDoctorReadTargets,
  chunkArray,
  isReadRecord,
} from "@/lib/notificationReadState.mjs";

export async function markReadTargets(targets = [], extraFields = {}) {
  const uniqueTargets = [
    ...new Map(
      targets
        .filter((target) => target?.collectionName && target?.id)
        .map((target) => [`${target.collectionName}:${target.id}`, target])
    ).values(),
  ];

  for (const chunk of chunkArray(uniqueTargets, 450)) {
    const batch = writeBatch(db);
    chunk.forEach(({ collectionName, id, fields, doctorOnly }) => {
      batch.update(doc(db, collectionName, id), {
        ...(fields ||
          (doctorOnly
            ? { readByDoctor: true, doctorReadAt: serverTimestamp() }
            : {
                is_read: true,
                read: true,
                readAt: serverTimestamp(),
              })),
        ...extraFields,
      });
    });
    await batch.commit();
  }

  return uniqueTargets.length;
}

export function markAdminNotificationRead(item, collections) {
  return markReadTargets(buildAdminReadTargets(collections, item));
}

export function markAllAdminNotificationsRead(collections) {
  return markReadTargets(buildAdminReadTargets(collections));
}

export function markDoctorNotificationRead(item, collections) {
  return markReadTargets(buildDoctorReadTargets(collections, item), {
    readByDoctor: true,
  });
}

export function markAllDoctorNotificationsRead(collections) {
  return markReadTargets(buildDoctorReadTargets(collections), {
    readByDoctor: true,
  });
}

/**
 * Secondary, recipient-aware sync used after an appointment status write.
 * An admin action clears admin-facing linked records without clearing the
 * doctor's new notification; a doctor action clears doctor-facing records
 * without clearing the admin's new notification/activity log. Callers log
 * failures without turning the already-saved status change into a failure.
 */
export async function markAppointmentLinkedRead(
  appointmentId,
  { recipientType = "admin", extraFields = {} } = {}
) {
  if (!appointmentId) return 0;

  const [notificationSnap, activitySnap] = await Promise.all([
    getDocs(query(collection(db, "notifications"), where("appointmentId", "==", appointmentId))),
    getDocs(query(collection(db, "activityLog"), where("appointmentId", "==", appointmentId))),
  ]);

  const isDoctor = recipientType === "doctor";
  const targets = [
    {
      collectionName: "appointments",
      id: appointmentId,
      ...(isDoctor
        ? { fields: { readByDoctor: true, doctorReadAt: serverTimestamp() } }
        : {}),
    },
    ...notificationSnap.docs
      .filter((docSnap) => {
        const data = docSnap.data();
        return (
          (data.recipient_type || "admin") === recipientType &&
          !isReadRecord(data, { doctor: isDoctor })
        );
      })
      .map((docSnap) => ({ collectionName: "notifications", id: docSnap.id })),
    ...activitySnap.docs
      .filter((docSnap) => !isReadRecord(docSnap.data(), { doctor: isDoctor }))
      .map((docSnap) => ({
        collectionName: "activityLog",
        id: docSnap.id,
        ...(isDoctor
          ? { fields: { readByDoctor: true, doctorReadAt: serverTimestamp() } }
          : {}),
      })),
  ];

  return markReadTargets(targets, extraFields);
}

/**
 * Mark notifications linked to one or more chat messages read for one
 * recipient. Chat pages call this when a thread/inquiry is opened so the
 * bell count cannot return after refresh from the linked notification copy.
 */
export async function markMessageLinkedRead(messageIds = [], recipientType = "admin") {
  const ids = [...new Set((Array.isArray(messageIds) ? messageIds : [messageIds]).filter(Boolean))];
  if (!ids.length) return 0;
  const targets = [];
  for (const chunk of chunkArray(ids, 30)) {
    const snap = await getDocs(
      query(collection(db, "notifications"), where("messageId", "in", chunk))
    );
    snap.docs.forEach((docSnap) => {
      const data = docSnap.data();
      if (
        (data.recipient_type || "admin") === recipientType &&
        !isReadRecord(data, { doctor: recipientType === "doctor" })
      ) {
        targets.push({ collectionName: "notifications", id: docSnap.id });
      }
    });
  }
  return markReadTargets(
    targets,
    recipientType === "doctor" ? { readByDoctor: true } : {}
  );
}
