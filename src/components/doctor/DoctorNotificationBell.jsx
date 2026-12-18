"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useDoctorAuth } from "@/context/DoctorAuthContext";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Bell, Calendar, MessageSquare, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { getDoctorUnreadKeys } from "@/lib/notificationReadState.mjs";
import {
  markAppointmentLinkedRead,
  markDoctorNotificationRead,
  markReadTargets,
} from "@/lib/notificationReadSync";

export default function DoctorNotificationBell() {
  const { doctorProfile, doctorId } = useDoctorAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const [toasts, setToasts] = useState([]);
  const isInitialRef = useRef(true);
  const toastIdRef = useRef(0);
  const collectionsRef = useRef({
    notifications: [],
    appointments: [],
    doctorMessages: [],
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
          recipientType: "doctor",
        });
        if (toast.collectionName && toast.docId) {
          await markReadTargets(
            [{ collectionName: toast.collectionName, id: toast.docId }],
            { readByDoctor: true }
          );
        }
      } else if (toast.collectionName && toast.docId) {
        await markDoctorNotificationRead(
          {
            collectionName: toast.collectionName,
            id: toast.docId,
            messageId: toast.messageId || "",
          },
          collectionsRef.current
        );
      }
    } catch (err) {
      console.warn("Notice: doctor toast read sync handled:", err);
    }
  };

  useEffect(() => {
    if (!doctorId && !doctorProfile?.name) return;
    const doctorName = doctorProfile?.name || "";

    const updateTotalUnread = () => {
      setUnreadCount(
        getDoctorUnreadKeys({
          ...collectionsRef.current,
          doctorId,
          doctorName,
        }).size
      );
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
        (err) => console.warn(`Doctor ${collectionName} subscription notice:`, err)
      );

    const unsubNotifs = subscribe("notifications", "notifications", (snap) => {
      if (!isInitialRef.current) {
        const doctorNameClean = doctorName.toLowerCase().trim();
        snap.docChanges().forEach((change) => {
          if (change.type !== "added") return;
          const data = change.doc.data();
          const isForDoctor =
            (data.recipient_type || "doctor") === "doctor" &&
            data.sender_type !== "doctor" &&
            ((data.recipient_id && doctorId && data.recipient_id === doctorId) ||
              (data.doctorName &&
                doctorNameClean &&
                data.doctorName.toLowerCase().includes(doctorNameClean)));
          if (!isForDoctor) return;
          addToast(
            data.type || "appointment",
            data.title || "New Notification",
            data.message || "",
            data.href || "/doctor/notifications",
            {
              docId: change.doc.id,
              collectionName: "notifications",
              appointmentId: data.appointmentId || "",
              messageId: data.messageId || "",
            }
          );
        });
      } else {
        isInitialRef.current = false;
      }
    });
    const unsubAppts = subscribe("appointments", "appointments");
    const unsubDocMsgs = subscribe("doctor_messages", "doctorMessages");

    return () => {
      unsubNotifs();
      unsubAppts();
      unsubDocMsgs();
    };
  }, [doctorId, doctorProfile]);

  return (
    <>
      <div className="relative">
        <Link
          href="/doctor/notifications"
          className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors relative cursor-pointer flex items-center justify-center border border-white/10"
          title="Open Doctor Notifications Center"
        >
          <Bell className="w-5 h-5 text-slate-100" />
          {unreadCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 bg-rose-500 text-white text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center border-2 border-[var(--ink)] animate-pulse shadow-md">
              {unreadCount}
            </span>
          )}
        </Link>
      </div>

      {/* Floating Toasts for Doctor */}
      <div className="fixed bottom-5 right-5 z-50 space-y-3 max-w-sm pointer-events-none">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, x: 50, scale: 0.9 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 50, scale: 0.9 }}
              className="pointer-events-auto bg-white rounded-2xl border border-slate-200 shadow-2xl p-4 flex items-start gap-3 border-l-4 border-l-sky-600"
            >
              <div className="w-9 h-9 rounded-xl bg-sky-600 flex items-center justify-center text-white flex-shrink-0 mt-0.5 shadow-xs">
                {t.type === "appointment" ? (
                  <Calendar className="w-5 h-5" />
                ) : (
                  <MessageSquare className="w-5 h-5" />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <h5 className="text-xs font-black text-[#2B1F1A] truncate">{t.title}</h5>
                <p className="text-xs font-semibold text-slate-700 mt-0.5 leading-snug">{t.subtitle}</p>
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
                className="text-slate-400 hover:text-slate-600 p-1"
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
