"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Bell,
  MessageSquare,
  Calendar,
  X,
  Stethoscope,
} from "lucide-react";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { getAdminUnreadKeys } from "@/lib/notificationReadState.mjs";
import {
  markAdminNotificationRead,
  markAppointmentLinkedRead,
  markReadTargets,
} from "@/lib/notificationReadSync";

export default function NotificationBell() {
  const [unreadCount, setUnreadCount] = useState(0);
  const [toasts, setToasts] = useState([]);
  const isInitialNotificationsRef = useRef(true);
  const toastIdRef = useRef(0);
  const isInitialActivityRef = useRef(true);
  const collectionsRef = useRef({
    notifications: [],
    appointments: [],
    messages: [],
    activityLogs: [],
    internshipApplications: [],
  });

  const addToast = (type, title, subtitle, href, docInfo = {}) => {
    toastIdRef.current += 1;
    const id = toastIdRef.current;
    setToasts((prev) => [...prev, { id, type, title, subtitle, href, ...docInfo }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 6000);
  };

  const handleToastClick = async (toast) => {
    setToasts((prev) => prev.filter((item) => item.id !== toast.id));
    try {
      if (toast.appointmentId) {
        await markAppointmentLinkedRead(toast.appointmentId, {
          recipientType: "admin",
        });
        if (toast.collectionName && toast.docId) {
          await markReadTargets([
            { collectionName: toast.collectionName, id: toast.docId },
          ]);
        }
      } else if (toast.collectionName && toast.docId) {
        await markAdminNotificationRead(
          {
            collectionName: toast.collectionName,
            id: toast.docId,
            applicationId: toast.applicationId || "",
            messageId: toast.messageId || "",
          },
          collectionsRef.current
        );
      }
    } catch (err) {
      console.warn("Notice: handleToastClick error handled:", err);
    }
  };

  useEffect(() => {
    const updateTotalUnread = () => {
      setUnreadCount(getAdminUnreadKeys(collectionsRef.current).size);
    };
    const subscribe = (collectionName, key, onChanges) =>
      onSnapshot(
        collection(db, collectionName),
        (snap) => {
          collectionsRef.current = {
            ...collectionsRef.current,
            [key]: snap.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() })),
          };
          if (onChanges) onChanges(snap);
          updateTotalUnread();
        },
        (err) => console.warn(`Admin ${collectionName} subscription notice:`, err)
      );

    const unsubInternships = subscribe(
      "internshipApplications",
      "internshipApplications"
    );
    const unsubNotifs = subscribe("notifications", "notifications", (snap) => {
      if (!isInitialNotificationsRef.current) {
        snap.docChanges().forEach((change) => {
          if (change.type !== "added") return;
          const data = change.doc.data();
          if ((data.recipient_type || "admin") !== "admin" || data.sender_type === "admin") return;
          const targetHref =
            data.type === "appointment" ||
            data.type === "appointment_action" ||
            data.type === "doctor_action"
              ? "/admin/appointments"
              : data.href || "/admin/notifications";
          addToast(
            data.type || "notification",
            data.title || "New Notification",
            data.message || "",
            targetHref,
            {
              docId: change.doc.id,
              collectionName: "notifications",
              appointmentId: data.appointmentId || "",
              applicationId: data.applicationId || "",
              messageId: data.messageId || "",
            }
          );
        });
      } else {
        isInitialNotificationsRef.current = false;
      }
    });
    const unsubAppts = subscribe("appointments", "appointments");
    const unsubMsgs = subscribe("messages", "messages");
    const unsubLogs = subscribe("activityLog", "activityLogs", (snap) => {
      if (isInitialActivityRef.current) {
        isInitialActivityRef.current = false;
        return;
      }
      snap.docChanges().forEach((change) => {
        if (change.type !== "added") return;
        const log = change.doc.data();
        if (log.sender_type === "admin") return;
        const act = (log.action || "").toUpperCase();
        addToast(
          "doctor_action",
          `Doctor Action: ${act}`,
          log.message || `Appointment was ${log.action} by Dr. ${log.doctorName || "Doctor"}`,
          "/admin/appointments",
          {
            docId: change.doc.id,
            collectionName: "activityLog",
            appointmentId: log.appointmentId || "",
            applicationId: log.applicationId || "",
          }
        );
      });
    });

    return () => {
      unsubInternships();
      unsubNotifs();
      unsubAppts();
      unsubMsgs();
      unsubLogs();
    };
  }, []);

  return (
    <>
      {/* Bell Link Button navigating to /admin/notifications */}
      <div className="relative">
        <Link
          href="/admin/notifications"
          className="relative p-2.5 rounded-xl bg-white border border-[var(--line)] text-[#2B1F1A] hover:bg-[var(--fog)] transition-all cursor-pointer shadow-xs flex items-center justify-center"
          title="Open Notifications Center"
        >
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 bg-rose-500 text-white text-[10px] font-extrabold w-5 h-5 rounded-full flex items-center justify-center border-2 border-white animate-pulse">
              {unreadCount}
            </span>
          )}
        </Link>
      </div>

      {/* Real-Time Floating Toast Banners */}
      <div className="fixed bottom-5 right-5 z-50 space-y-3 max-w-sm pointer-events-none">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, x: 50, scale: 0.9 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 50, scale: 0.9 }}
              className={`pointer-events-auto bg-white rounded-2xl border shadow-2xl p-4 flex items-start gap-3 border-l-4 ${
                t.type === "doctor" || t.type === "doctor_action"
                  ? "border-l-emerald-600 border-slate-200"
                  : t.type === "appointment" || t.type === "appointment_booked"
                  ? "border-l-sky-600 border-slate-200"
                  : "border-l-amber-500 border-slate-200"
              }`}
            >
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center text-white flex-shrink-0 mt-0.5 shadow-xs ${
                  t.type === "doctor" || t.type === "doctor_action"
                    ? "bg-emerald-600"
                    : t.type === "appointment" || t.type === "appointment_booked"
                    ? "bg-sky-600"
                    : "bg-amber-600"
                }`}
              >
                {t.type === "doctor" || t.type === "doctor_action" ? (
                  <Stethoscope className="w-5 h-5" />
                ) : t.type === "appointment" || t.type === "appointment_booked" ? (
                  <Calendar className="w-5 h-5" />
                ) : (
                  <MessageSquare className="w-5 h-5" />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <h5 className="text-xs font-black text-[#2B1F1A] truncate">
                  {t.title}
                </h5>
                <p className="text-xs font-semibold text-slate-700 mt-0.5 leading-snug">
                  {t.subtitle}
                </p>
                <Link
                  href={t.href}
                  onClick={() => handleToastClick(t)}
                  className="mt-1.5 inline-block text-[11px] font-extrabold text-[#2B1F1A] underline hover:text-[var(--iris)]"
                >
                  View Details &rarr;
                </Link>
              </div>

              <button
                onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </>
  );
}
