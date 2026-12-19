"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Calendar,
  User,
  Users,
  Mail,
  Phone,
  Stethoscope,
  Clock,
  CheckCircle2,
  ChevronRight,
  X,
  CreditCard,
  MapPin,
  Info
} from "lucide-react";
import { collection, addDoc, serverTimestamp, onSnapshot, doc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { sortDoctors, getAvailableDoctorsForFeatures, getIntersectedDoctorTiming } from "@/lib/doctorUtils";
import { notifyOnAppointmentBooked } from "@/lib/notificationService";
import { triggerEmailApi } from "@/lib/clientEmailHelper";
import { sendWhatsAppMessage } from "@/lib/whatsappApi";
import { buildWhatsAppTemplateParams } from "@/lib/whatsappDetails.mjs";
import { trackEvent } from "@/lib/analyticsClient";
import DatePicker from "react-datepicker";
import { useLanguage } from "@/lib/language/LanguageProvider";
import { generateAndOpenAppointmentPDF, openAppointmentPDFInNewTab } from "@/lib/pdfUtil";
import {
  WEEKDAYS,
  formatCNIC,
  formatLocalDateToYYYYMMDD,
  parseYYYYMMDDToLocalDate,
  calculateAgeFromDOB,
  formatDateInputString,
  parseDDMMYYYYToYYYYMMDD,
  generateSlotsForDoctor,
} from "@/lib/appointmentFormUtils";


export default function AppointmentModal({ preSelectedService: propPreSelectedService, isOpen: propIsOpen, onClose }) {
  const { t, lang, pick } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [appointmentFor, setAppointmentFor] = useState("Self"); // "Self" | "Someone Else"
  const [formData, setFormData] = useState({
    name: "",
    dob: "",
    age: "",
    gender: "Male",
    patientCnic: "",
    email: "",
    phone: "",
    patientAddress: "",
    guardianName: "",
    guardianRelation: "Father",
    guardianCnic: "",
    guardianPhone: "",
    guardianAddress: "",
    service: "",
    selectedFeatures: [],
    doctor: "",
    date: "",
    time: "",
  });

  const [errors, setErrors] = useState({});
  const [noticeMessage, setNoticeMessage] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [emailWarning, setEmailWarning] = useState(false);
  const [lastSubmittedAppt, setLastSubmittedAppt] = useState(null);
  const [showFeatures, setShowFeatures] = useState(false);

  const [servicesList, setServicesList] = useState([]);
  const [doctorsList, setDoctorsList] = useState([]);
  const [eventContext, setEventContext] = useState({
    isEvent: false,
    eventTitle: "",
    eventDate: "",
    eventTime: "",
    assignedDoctors: [],
  });

  const [contactInfo, setContactInfo] = useState({
    callNumber: "0324-1111691",
    emergencyNumber: "0324-1111691",
    uanNumber: "111 333 456",
  });

  useEffect(() => {
    try {
      const unsubContact = onSnapshot(
        doc(db, "siteContent", "contactInfo"),
        (docSnap) => {
          if (docSnap.exists()) {
            setContactInfo((prev) => ({ ...prev, ...docSnap.data() }));
          }
        },
        (err) => console.warn("AppointmentModal contactInfo error:", err)
      );
      return () => unsubContact();
    } catch (e) {
      console.warn("AppointmentModal contactInfo error:", e);
    }
  }, []);

  useEffect(() => {
    if (propIsOpen !== undefined) {
      setIsOpen(propIsOpen);
    }
    if (propPreSelectedService) {
      const sName = propPreSelectedService.title || propPreSelectedService.name || "";
      setFormData((prev) => ({
        ...prev,
        service: sName,
        selectedFeatures: [],
      }));
    }
  }, [propIsOpen, propPreSelectedService]);

  useEffect(() => {
    // Listen for custom events to open appointment modal and pre-select doctor or service
    const handleOpenModal = (e) => {
      const isEvt = !!(e?.detail?.isEvent || (e?.detail?.assignedDoctors && e.detail.assignedDoctors.length > 0));
      const evtTitle = e?.detail?.eventTitle || e?.detail?.serviceName || "";
      const evtDocs = e?.detail?.assignedDoctors || [];
      const evtDate = e?.detail?.eventDate || "";
      const evtTime = e?.detail?.eventTime || "";

      if (isEvt) {
        setEventContext({
          isEvent: true,
          eventTitle: evtTitle,
          eventDate: evtDate,
          eventTime: evtTime,
          assignedDoctors: evtDocs,
        });
      } else {
        setEventContext({
          isEvent: false,
          eventTitle: "",
          eventDate: "",
          eventTime: "",
          assignedDoctors: [],
        });
      }

      const docName = e?.detail?.doctorName || "";
      const serviceObj = e?.detail?.preSelectedService || e?.detail?.serviceObj || null;
      const serviceName = evtTitle || (serviceObj ? (serviceObj.title || serviceObj.name) : (e?.detail?.serviceName || ""));

      setFormData((prev) => ({
        ...prev,
        doctor: docName || (evtDocs.length === 1 ? evtDocs[0] : prev.doctor),
        service: serviceName || prev.service,
        date: evtDate || prev.date,
        time: evtTime || prev.time,
        selectedFeatures: [],
      }));
      setIsSuccess(false);
      setIsOpen(true);
    };

    window.addEventListener("open-appointment-modal", handleOpenModal);
    window.addEventListener("select-doctor", handleOpenModal);

    // Dynamic subscription to Firestore services collection
    const unsubServices = onSnapshot(
      collection(db, "services"),
      (snapshot) => {
        const items = snapshot.docs
          .map((docSnap) => ({
            id: docSnap.id,
            ...docSnap.data(),
          }))
          .filter((svc) => svc.isDeleted !== true);
        setServicesList(items);
      },
      (err) => console.warn("Services subscription notice:", err.message)
    );

    // Dynamic subscription to Firestore doctors collection
    const unsubDoctors = onSnapshot(
      collection(db, "doctors"),
      (snapshot) => {
        const items = snapshot.docs
          .map((docSnap) => ({
            id: docSnap.id,
            ...docSnap.data(),
          }))
          .filter((doc) => doc.isConsultant === true);
        setDoctorsList(sortDoctors(items));
      },
      (err) => console.warn("Doctors subscription notice:", err.message)
    );

    return () => {
      window.removeEventListener("open-appointment-modal", handleOpenModal);
      window.removeEventListener("select-doctor", handleOpenModal);
      unsubServices();
      unsubDoctors();
    };
  }, []);

  const activeDoctorObj = doctorsList.find(
    (d) => d.name === formData.doctor || d.id === formData.doctor
  );

  const selectedServiceObject = servicesList.find(
    (s) => (s.title || s.name) === formData.service || s.id === formData.service
  );

  // Dynamic INTERSECTION filtering for Doctors based on selected features
  const filteredDoctors = getAvailableDoctorsForFeatures(
    formData.selectedFeatures,
    selectedServiceObject?.featureDoctorMappings,
    doctorsList,
    selectedServiceObject?.doctorIds
  );

  // Helper to check if the current service has any assigned doctors at all (either general or per-feature)
  const serviceHasAssignedDoctors = !!(
    selectedServiceObject &&
    ((Array.isArray(selectedServiceObject.doctorIds) && selectedServiceObject.doctorIds.length > 0) ||
      (Array.isArray(selectedServiceObject.featureDoctorMappings) &&
        selectedServiceObject.featureDoctorMappings.some(
          (m) =>
            (Array.isArray(m.assignedDoctorIds) && m.assignedDoctorIds.length > 0) ||
            (Array.isArray(m.assignedDoctors) && m.assignedDoctors.length > 0)
        )))
  );

  // EMPTY Doctor Intersection alert should ONLY show if the service actually HAS assigned doctors,
  // but selecting this specific combination of features leaves 0 overlapping assigned doctors.
  const hasEmptyDoctorIntersection = !!(
    serviceHasAssignedDoctors &&
    formData.selectedFeatures &&
    formData.selectedFeatures.length > 0 &&
    filteredDoctors.length === 0
  );

  // Decide if Doctor Selection field should be rendered in the form
  const shouldShowDoctorField = eventContext.isEvent
    ? !!(eventContext.assignedDoctors && eventContext.assignedDoctors.length > 0)
    : (!!formData.doctor || (serviceHasAssignedDoctors && filteredDoctors.length > 0) || hasEmptyDoctorIntersection);

  // Dynamic INTERSECTION timing calculation across selected features
  const activeDoctorTiming = getIntersectedDoctorTiming(
    activeDoctorObj,
    selectedServiceObject,
    formData.selectedFeatures
  );

  const hasNoTimeOverlap = !!(activeDoctorObj && activeDoctorTiming && !activeDoctorTiming.hasOverlap);

  const minBookingDays = selectedServiceObject && selectedServiceObject.minBookingDays !== undefined && selectedServiceObject.minBookingDays !== null
    ? Math.max(0, Number(selectedServiceObject.minBookingDays))
    : 0;

  const rawMaxBookingDays = selectedServiceObject && selectedServiceObject.maxBookingDays !== undefined && selectedServiceObject.maxBookingDays !== null && selectedServiceObject.maxBookingDays !== ""
    ? Number(selectedServiceObject.maxBookingDays)
    : null;

  const getSelectableDateRange = () => {
    const getNormalizedToday = () => {
      const t = new Date();
      t.setHours(0, 0, 0, 0);
      return t;
    };

    const docWorkingDays = activeDoctorTiming
      ? activeDoctorTiming.days
      : (activeDoctorObj?.workingDays || ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]);

    const isValidWorkingDay = (d) => {
      const dayName = d.toLocaleDateString("en-US", { weekday: "long" });
      if (dayName === "Sunday") return false;
      return docWorkingDays.includes(dayName);
    };

    const today = getNormalizedToday();
    let current = new Date(today);
    current.setDate(current.getDate() + minBookingDays);

    while (!isValidWorkingDay(current)) {
      current.setDate(current.getDate() + 1);
    }
    const minSelectableDate = new Date(current);

    let maxSelectableDate = null;
    if (rawMaxBookingDays && rawMaxBookingDays > 0) {
      let validCount = 0;
      let maxRunner = new Date(minSelectableDate);
      let lastValid = new Date(minSelectableDate);

      while (validCount < rawMaxBookingDays && maxRunner.getFullYear() <= today.getFullYear() + 2) {
        if (isValidWorkingDay(maxRunner)) {
          validCount++;
          lastValid = new Date(maxRunner);
        }
        if (validCount < rawMaxBookingDays) {
          maxRunner.setDate(maxRunner.getDate() + 1);
        }
      }
      lastValid.setHours(23, 59, 59, 999);
      maxSelectableDate = lastValid;
    }

    return { minSelectableDate, maxSelectableDate };
  };

  const { minSelectableDate, maxSelectableDate } = getSelectableDateRange();

  useEffect(() => {
    if (formData.date) {
      const selectedDateObj = new Date(formData.date + "T00:00:00");
      selectedDateObj.setHours(0, 0, 0, 0);
      if (!isNaN(selectedDateObj.getTime())) {
        if (selectedDateObj < minSelectableDate || (maxSelectableDate && selectedDateObj > maxSelectableDate)) {
          setFormData((prev) => ({ ...prev, date: "" }));
          const serviceName = formData.service === "not_sure"
            ? t("appointment.generalOpd")
            : (selectedServiceObject
              ? (pick(selectedServiceObject, "title") || pick(selectedServiceObject, "name") || formData.service)
              : (formData.service || t("appointment.selectedServiceFallback")));
          setNoticeMessage({
            key: "appointment.dateResetNotice",
            params: { service: serviceName, date: minSelectableDate.toLocaleDateString("en-GB") },
          });
        }
      }
    }
  }, [formData.service]);


  const availableTimeSlots = generateSlotsForDoctor(
    formData.doctor === "not_sure" ? null : activeDoctorObj,
    activeDoctorTiming
  );

  const validateForm = () => {
    let tempErrors = {};
    if (!formData.name.trim()) tempErrors.name = "appointment.errPatientName";

    if (formData.patientCnic.trim() && formData.patientCnic.length < 15) {
      tempErrors.patientCnic = "appointment.errCnic";
    }

    const phoneClean = formData.phone.replace(/\D/g, "");
    if (!formData.phone.trim()) {
      tempErrors.phone = "appointment.errPhoneRequired";
    } else if (phoneClean.length !== 11) {
      tempErrors.phone = "appointment.errPhoneDigits";
    }

    // Guardian details required if "Someone Else"
    if (appointmentFor === "Someone Else") {
      if (!formData.guardianName.trim()) {
        tempErrors.guardianName = "appointment.errGuardianName";
      }
      const gPhoneClean = formData.guardianPhone.replace(/\D/g, "");
      if (!formData.guardianPhone.trim()) {
        tempErrors.guardianPhone = "appointment.errGuardianPhoneRequired";
      } else if (gPhoneClean.length !== 11) {
        tempErrors.guardianPhone = "appointment.errGuardianPhoneDigits";
      }

      if (formData.guardianCnic.trim() && formData.guardianCnic.length < 15) {
        tempErrors.guardianCnic = "appointment.errCnic";
      }
    }

    if (formData.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      tempErrors.email = "appointment.errEmail";
    }

    if (!formData.dob) {
      tempErrors.dob = "appointment.errDob";
    }

    if (!formData.gender) {
      tempErrors.gender = "appointment.errGender";
    }

    if (!formData.date) {
      tempErrors.date = "appointment.errDate";
    }

    setErrors(tempErrors);
    return Object.keys(tempErrors).length === 0;
  };

  const availableServiceFeatures = selectedServiceObject?.features || [];

  const handleChange = (e) => {
    let { name, value } = e.target;
    if (name === "service") {
      setFormData((prev) => ({
        ...prev,
        service: value,
        selectedFeatures: [],
      }));
      setShowFeatures(false);
      if (errors.service) setErrors((prev) => ({ ...prev, service: "" }));
      if (noticeMessage) setNoticeMessage(null);
      return;
    }
    if (name === "dob") {
      const calculatedAge = calculateAgeFromDOB(value);
      setFormData((prev) => ({
        ...prev,
        dob: value,
        age: calculatedAge,
      }));
      return;
    }
    if (name === "phone" || name === "guardianPhone") {
      const digits = value.replace(/\D/g, "").slice(0, 11);
      if (digits.length > 4) {
        value = `${digits.slice(0, 4)}-${digits.slice(4)}`;
      } else {
        value = digits;
      }
    }
    if (name === "patientCnic" || name === "guardianCnic") {
      value = formatCNIC(value);
    }
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
    if (noticeMessage) setNoticeMessage(null);
  };

  const handleFeatureToggle = (featureTitle) => {
    setFormData((prev) => {
      const current = prev.selectedFeatures || [];
      const exists = current.includes(featureTitle);
      const updated = exists
        ? current.filter((f) => f !== featureTitle)
        : [...current, featureTitle];

      // Re-calculate intersected available doctors
      const nextFilteredDocs = getAvailableDoctorsForFeatures(
        updated,
        selectedServiceObject?.featureDoctorMappings,
        doctorsList,
        selectedServiceObject?.doctorIds
      );

      let newDoctor = prev.doctor;
      if (prev.doctor && prev.doctor !== "not_sure") {
        const isStillValid = nextFilteredDocs.some((d) => d.name === prev.doctor || d.id === prev.doctor);
        if (!isStillValid) {
          newDoctor = "";
          setNoticeMessage({ key: "appointment.doctorResetNotice" });
        }
      }

      return {
        ...prev,
        selectedFeatures: updated,
        doctor: newDoctor,
      };
    });
  };

  const handleDoctorChange = (e) => {
    const newDocVal = e.target.value;
    const newDocObj = doctorsList.find((d) => d.name === newDocVal || d.id === newDocVal);

    let shouldReset = false;

    // Check date compatibility if already selected
    if (formData.date) {
      const dateObj = parseYYYYMMDDToLocalDate(formData.date);
      const dayIndex = dateObj ? dateObj.getDay() : 0;
      if (dayIndex === 0) {
        shouldReset = true;
      } else if (newDocVal && newDocVal !== "not_sure" && newDocObj) {
        const timing = getIntersectedDoctorTiming(newDocObj, selectedServiceObject, formData.selectedFeatures);
        const newDays = timing?.days || newDocObj.workingDays || ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
        if (!newDays.includes(WEEKDAYS[dayIndex])) {
          shouldReset = true;
        }
      }
    }

    // Check time slot compatibility if already selected
    if (formData.time) {
      const timing = getIntersectedDoctorTiming(newDocObj, selectedServiceObject, formData.selectedFeatures);
      const newSlots = generateSlotsForDoctor(newDocVal === "not_sure" ? null : newDocObj, timing);
      if (!newSlots.includes(formData.time)) {
        shouldReset = true;
      }
    }

    if (shouldReset && (formData.date || formData.time)) {
      setNoticeMessage({ key: "appointment.reselectDateTimeNotice" });
      setFormData((prev) => ({
        ...prev,
        doctor: newDocVal,
        date: "",
        time: "",
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        doctor: newDocVal,
      }));
    }

    if (errors.doctor) setErrors((prev) => ({ ...prev, doctor: "" }));
  };

  const filterAvailableDates = (date) => {
    const checkDate = new Date(date);
    checkDate.setHours(0, 0, 0, 0);

    if (checkDate < minSelectableDate) {
      return false;
    }

    if (maxSelectableDate) {
      const maxCutoff = new Date(maxSelectableDate);
      maxCutoff.setHours(23, 59, 59, 999);
      if (checkDate > maxCutoff) {
        return false;
      }
    }

    const dayName = date.toLocaleDateString("en-US", { weekday: "long" });
    if (dayName === "Sunday") return false;
    const docDays = activeDoctorTiming?.days || activeDoctorObj?.workingDays || ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    return docDays.includes(dayName);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);
    setSubmitError("");
    setEmailWarning(false);

    try {
      const selectedDocObj = formData.doctor === "not_sure"
        ? null
        : doctorsList.find((d) => d.name === formData.doctor || d.id === formData.doctor);

      const doctorIdToSave = selectedDocObj ? selectedDocObj.id : "";
      const doctorNameToSave = formData.doctor === "not_sure"
        ? "Not Sure / Let Front Desk Decide"
        : (selectedDocObj?.name || formData.doctor || "General OPD");

      const apptDoc = {
        appointmentFor,
        name: formData.name.trim(),
        dob: formData.dob,
        age: formData.age,
        gender: formData.gender,
        patientCnic: formData.patientCnic,
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        patientAddress: formData.patientAddress.trim(),
        guardianName: appointmentFor === "Someone Else" ? formData.guardianName.trim() : "",
        guardianRelation: appointmentFor === "Someone Else" ? formData.guardianRelation : "",
        guardianCnic: appointmentFor === "Someone Else" ? formData.guardianCnic : "",
        guardianPhone: appointmentFor === "Someone Else" ? formData.guardianPhone.trim() : "",
        guardianAddress: appointmentFor === "Someone Else" ? formData.guardianAddress.trim() : "",
        service: formData.service === "not_sure" ? "Not Sure / Let Front Desk Decide" : formData.service,
        selectedFeatures: formData.selectedFeatures || [],
        doctor: doctorNameToSave,
        doctorId: doctorIdToSave,
        date: formData.date,
        time: formData.time,
        status: "pending",
        actionToken: typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2) + Date.now().toString(36),
        createdAt: serverTimestamp(),
      };

      const docRef = await addDoc(collection(db, "appointments"), apptDoc);
      // Analytics: service category only, never patient details.
      trackEvent("appointment_booked", { service_category: apptDoc.service });
      const generatedId = docRef?.id ? docRef.id.slice(0, 8).toUpperCase() : `HM-${new Date().getFullYear()}`;
      const finalApptData = {
        ...apptDoc,
        id: docRef?.id || `HM-${new Date().getFullYear()}-0001`,
        firestoreId: docRef?.id || `HM-${new Date().getFullYear()}-0001`,
        appointmentId: `HM-${generatedId}`,
        actionToken: apptDoc.actionToken,
      };
      setLastSubmittedAppt(finalApptData);

      // Automatically generate PDF and open in a new browser tab
      openAppointmentPDFInNewTab(finalApptData);

      // Trigger automatic dual notifications for Doctor & Admin
      await notifyOnAppointmentBooked(apptDoc, docRef.id);

      // Trigger automatic dual emails to User & Admin via SMTP
      const emailResult = await triggerEmailApi({
        type: "BOOKING_RECEIVED",
        data: finalApptData,
      }).catch((err) => ({ success: false, error: err.message }));
      if (!emailResult?.success) {
        // Booking IS saved in Firestore — only the email copy failed (e.g.
        // static hosting has no email API). Tell the patient honestly.
        console.warn("Booking email could not be sent:", emailResult?.error);
        setEmailWarning(true);
      }

      // Trigger automatic WhatsApp notifications via Vercel backend API (Non-blocking)
      const patientPhone = formData.phone || apptDoc.phone || "";
      const patientName = formData.fullName || apptDoc.name || "Patient";
      const doctorName = apptDoc.doctor || "Medical Specialist";
      const apptDate = formData.date || apptDoc.date || "Scheduled Date";
      const apptTime = formData.time || apptDoc.time || "";
      // Admin WhatsApp number comes from site config (env) — a personal
      // number must never be hardcoded in source.
      const adminPhone = process.env.NEXT_PUBLIC_ADMIN_WHATSAPP_NUMBER || "";

      if (patientPhone) {
        sendWhatsAppMessage(
          patientPhone,
          "appointment_confirmation_pending",
          buildWhatsAppTemplateParams("appointment_confirmation_pending", apptDoc, {
            patientName,
            doctorName,
            date: apptDate,
            time: apptTime,
          }),
          { appointmentId: docRef.id }
        ).catch((err) => console.error("WhatsApp patient send failed:", err));
      }

      if (adminPhone) {
        sendWhatsAppMessage(
          adminPhone,
          "admin_new_appointment",
          buildWhatsAppTemplateParams("admin_new_appointment", apptDoc, {
            patientName,
            doctorName,
            date: apptDate,
            time: apptTime,
            patientPhone: patientPhone || "N/A",
          }),
          { appointmentId: docRef.id }
        ).catch((err) => console.error("WhatsApp admin send failed:", err));
      }

      setIsSubmitting(false);
      setIsSuccess(true);
    } catch (error) {
      // REAL failure path: the appointment was NOT saved, so show an honest
      // error and keep the patient on the form. (Previously this showed a
      // fake success screen with a demo ID and a PDF for a booking the
      // hospital never received.)
      console.error("Appointment booking failed:", error);
      setSubmitError("appointment.submitError");
      setIsSubmitting(false);
    }
  };

  const closeModal = () => {
    setIsOpen(false);
    if (onClose) onClose();
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-x-hidden overflow-y-auto w-screen max-w-full"
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            closeModal();
          }
        }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          transition={{ type: "spring", stiffness: 260, damping: 25 }}
          className="relative w-full max-w-[calc(100vw-24px)] sm:max-w-2xl bg-white rounded-3xl p-4 sm:p-8 lg:p-10 shadow-2xl border border-[var(--line)] max-h-[90vh] overflow-y-auto overflow-x-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Top colored indicator bar */}
          <div className="h-1.5 w-full bg-[#C4232C] hover:bg-[#a81c24] absolute top-0 left-0 right-0 z-20" />
          {/* Close Button */}
          <button
            onClick={closeModal}
            className="absolute top-5 right-5 p-2 rounded-full bg-[var(--fog)] text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer"
            aria-label={t("appointment.closeForm")}
          >
            <X className="w-5 h-5" />
          </button>

          {/* Modal Header */}
          <div className="text-center max-w-lg mx-auto mb-6 sm:mb-8">
            <span className="text-[11px] font-bold tracking-widest text-[var(--iris)] uppercase bg-[var(--fog)] px-3 py-1 rounded-full border border-[var(--line)]">
              {t("appointment.desk")}
            </span>
            <h2 className="mt-3 text-2xl sm:text-3xl font-extrabold text-[#2B1F1A] tracking-tight">
              {t("appointment.title")}
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-[var(--slate)] font-medium">
              {t("appointment.subtitle")}
            </p>
          </div>

          <AnimatePresence mode="wait">
            {!isSuccess ? (
              <motion.form
                key="modal-form"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onSubmit={handleSubmit}
                noValidate
                className="space-y-4"
              >
                {/* ================= TOP TOGGLE: SELF / SOMEONE ELSE ================= */}
                <div className="bg-[var(--fog)] p-2 rounded-2xl border border-[var(--line)]">
                  <label className="text-[11px] font-bold text-[var(--slate)] uppercase tracking-wider block mb-1 px-1">
                    {t("appointment.whoFor")}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAppointmentFor("Self");
                        setErrors((prev) => ({ ...prev, guardianPhone: "" }));
                      }}
                      className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${appointmentFor === "Self"
                        ? "bg-white text-[var(--iris)] shadow-md border border-[var(--iris)]/20"
                        : "text-[var(--slate)] hover:bg-white/60"
                        }`}
                    >
                      <User className="w-4 h-4" />
                      <span>{t("appointment.self")}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAppointmentFor("Someone Else")}
                      className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${appointmentFor === "Someone Else"
                        ? "bg-white text-[var(--iris)] shadow-md border border-[var(--iris)]/20"
                        : "text-[var(--slate)] hover:bg-white/60"
                        }`}
                    >
                      <Users className="w-4 h-4" />
                      <span>{t("appointment.someoneElse")}</span>
                    </button>
                  </div>
                </div>

                {/* Reset Notice Banner */}
                {noticeMessage && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold flex items-center gap-2">
                    <Info className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>{t(noticeMessage.key, noticeMessage.params)}</span>
                  </div>
                )}

                {/* Booking failure banner — shown only when the booking
                    could NOT be saved */}
                {submitError && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2" role="alert">
                    <Info className="w-4 h-4 text-red-500 shrink-0" />
                    <span>{t(submitError)}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* ================= PORTION 1: PATIENT INFORMATION ================= */}
                  <div className="md:col-span-2 pt-1 pb-1 border-b border-[var(--line)] flex items-center justify-between">
                    <span className="text-[11px] font-extrabold tracking-wider text-[var(--iris)] uppercase flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5" /> {t("appointment.patientDetails")}
                    </span>
                  </div>

                  {/* Patient Full Name */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block">
                      {t("appointment.patientName")}
                    </label>
                    <div className="relative">
                      <User className="absolute left-4 top-3.5 w-4 h-4 text-slate-400" />
                      <input
                        type="text"
                        name="name"
                        value={formData.name}
                        onChange={handleChange}
                        placeholder=""
                        required
                        className={`w-full bg-[var(--fog)] border ${errors.name
                          ? "border-red-300 focus:ring-red-200"
                          : "border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20"
                          } rounded-xl pl-11 pr-4 py-3 text-xs sm:text-sm text-[#2B1F1A] font-semibold focus:outline-none focus:ring-4 transition-all`}
                      />
                    </div>
                    {errors.name && (
                      <p className="text-[11px] text-red-500 font-semibold">{t(errors.name)}</p>
                    )}
                  </div>

                  {/* Patient Phone Number */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block">
                      {t("appointment.phone")}
                    </label>
                    <div className="relative">
                      <Phone className="absolute left-4 top-3.5 w-4 h-4 text-slate-400" />
                      <input
                        type="tel"
                        name="phone"
                        dir="ltr"
                        value={formData.phone}
                        onChange={handleChange}
                        placeholder=""
                        maxLength={12}
                        required
                        className={`w-full bg-[var(--fog)] border ${errors.phone
                          ? "border-red-300 focus:ring-red-200"
                          : "border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20"
                          } rounded-xl pl-11 pr-4 py-3 text-xs sm:text-sm text-[#2B1F1A] font-semibold focus:outline-none focus:ring-4 transition-all`}
                      />
                    </div>
                    {errors.phone && (
                      <p className="text-[11px] text-red-500 font-semibold">{t(errors.phone)}</p>
                    )}
                  </div>

                  {/* Patient Residential Address */}
                  <div className="space-y-1.5 md:col-span-2">
                    <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block">
                      {t("appointment.address")}
                    </label>
                    <div className="relative">
                      <MapPin className="absolute left-4 top-3.5 w-4 h-4 text-slate-400" />
                      <input
                        type="text"
                        name="patientAddress"
                        value={formData.patientAddress}
                        onChange={handleChange}
                        placeholder=""
                        className="w-full bg-[var(--fog)] border border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20 rounded-xl pl-11 pr-4 py-3 text-xs sm:text-sm text-[#2B1F1A] font-semibold focus:outline-none focus:ring-4 transition-all"
                      />
                    </div>
                  </div>

                  {/* Patient Date of Birth, Gender & CNIC */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 md:col-span-2">
                    {/* Date of Birth Calendar */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block whitespace-nowrap">
                        {t("appointment.dob")}{formData.age ? ` ${t("appointment.dobAge", { age: formData.age })}` : " "}
                      </label>
                      <div className="relative" dir="ltr">
                        <Calendar className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400 z-10 pointer-events-none" />
                        <DatePicker
                          selected={parseYYYYMMDDToLocalDate(formData.dob)}
                          onChange={(date) => {
                            if (!date) {
                              setFormData((prev) => ({ ...prev, dob: "", age: "" }));
                              if (errors.dob) setErrors((prev) => ({ ...prev, dob: "" }));
                              return;
                            }
                            const dateStr = formatLocalDateToYYYYMMDD(date);
                            const calculatedAge = calculateAgeFromDOB(dateStr);
                            setFormData((prev) => ({
                              ...prev,
                              dob: dateStr,
                              age: calculatedAge,
                            }));
                            if (errors.dob) setErrors((prev) => ({ ...prev, dob: "" }));
                          }}
                          onChangeRaw={(e) => {
                            const rawVal = e.target.value;
                            const currentYear = new Date().getFullYear();
                            const formatted = formatDateInputString(rawVal, currentYear);
                            e.target.value = formatted;
                            const validDate = parseDDMMYYYYToYYYYMMDD(formatted, currentYear);
                            if (validDate) {
                              const calculatedAge = calculateAgeFromDOB(validDate);
                              setFormData((prev) => ({
                                ...prev,
                                dob: validDate,
                                age: calculatedAge,
                              }));
                              if (errors.dob) setErrors((prev) => ({ ...prev, dob: "" }));
                            }
                          }}
                          maxDate={new Date()}
                          showYearDropdown
                          showMonthDropdown
                          dropdownMode="select"
                          yearDropdownItemNumber={100}
                          scrollableYearDropdown
                          dateFormat="dd MMMM yyyy"
                          placeholderText={t("appointment.dobPlaceholder")}
                          required
                          className={`w-full bg-[var(--fog)] border ${errors.dob
                            ? "border-red-300 focus:ring-red-200"
                            : "border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20"
                            } rounded-xl pl-10 pr-2 py-3 text-xs sm:text-sm text-black font-semibold placeholder:text-black placeholder:font-medium focus:outline-none focus:ring-4 transition-all`}
                        />
                      </div>
                      {errors.dob && (
                        <p className="text-[11px] text-red-500 font-semibold">{t(errors.dob)}</p>
                      )}
                    </div>

                    {/* Gender */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block">{t("appointment.gender")}</label>
                      <div className="relative">
                        <User className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400 pointer-events-none" />
                        <select
                          name="gender"
                          value={formData.gender}
                          onChange={handleChange}
                          required
                          className={`w-full bg-[var(--fog)] border ${errors.gender
                            ? "border-red-300 focus:ring-red-200"
                            : "border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20"
                            } rounded-xl pl-10 pr-2 py-3.5 text-xs sm:text-sm text-[#2B1F1A] font-semibold focus:outline-none focus:ring-4 transition-all appearance-none`}
                        >
                          <option value="Male">{t("appointment.male")}</option>
                          <option value="Female">{t("appointment.female")}</option>
                          <option value="Other">{t("appointment.other")}</option>
                        </select>
                      </div>
                      {errors.gender && (
                        <p className="text-[11px] text-red-500 font-semibold">{t(errors.gender)}</p>
                      )}
                    </div>

                    {/* Patient CNIC / B-Form Number */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block">
                        {t("appointment.patientCnic")}
                      </label>
                      <div className="relative">
                        <CreditCard className="absolute left-4 top-3.5 w-4 h-4 text-slate-400 pointer-events-none" />
                        <input
                          type="text"
                          name="patientCnic"
                          dir="ltr"
                          value={formData.patientCnic}
                          onChange={handleChange}
                          maxLength={15}
                          placeholder=""
                          className={`w-full bg-[var(--fog)] border ${errors.patientCnic
                            ? "border-red-300 focus:ring-red-200"
                            : "border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20"
                            } rounded-xl pl-11 pr-4 py-3 text-xs sm:text-sm text-[#2B1F1A] font-semibold focus:outline-none focus:ring-4 transition-all font-mono`}
                        />
                      </div>
                      {errors.patientCnic && (
                        <p className="text-[11px] text-red-500 font-semibold">{t(errors.patientCnic)}</p>
                      )}
                    </div>
                  </div>

                  {/* Email Address */}
                  <div className="space-y-1.5 md:col-span-2">
                    <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block">
                      {t("appointment.email")}
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-4 top-3.5 w-4 h-4 text-slate-400" />
                      <input
                        type="email"
                        name="email"
                        dir="ltr"
                        value={formData.email}
                        onChange={handleChange}
                        placeholder=""
                        className={`w-full bg-[var(--fog)] border ${errors.email
                          ? "border-red-300 focus:ring-red-200"
                          : "border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20"
                          } rounded-xl pl-11 pr-4 py-3 text-xs sm:text-sm text-[#2B1F1A] font-semibold focus:outline-none focus:ring-4 transition-all`}
                      />
                    </div>
                    {errors.email && (
                      <p className="text-[11px] text-red-500 font-semibold">{t(errors.email)}</p>
                    )}
                  </div>

                  {/* ================= PORTION 2: GUARDIAN DETAILS (ONLY IF SOMEONE ELSE) ================= */}
                  {appointmentFor === "Someone Else" && (
                    <>
                      <div className="md:col-span-2 pt-3 pb-1 border-b border-[var(--line)] flex items-center justify-between">
                        <span className="text-[11px] font-extrabold tracking-wider text-[var(--iris)] uppercase flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5" /> {t("appointment.guardianDetails")}
                        </span>
                      </div>

                      {/* Guardian Name */}
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block">
                          {t("appointment.guardianName")}
                        </label>
                        <div className="relative">
                          <Users className="absolute left-4 top-3.5 w-4 h-4 text-slate-400" />
                          <input
                            type="text"
                            name="guardianName"
                            value={formData.guardianName}
                            onChange={handleChange}
                            placeholder=""
                            required
                            className={`w-full bg-[var(--fog)] border ${errors.guardianName
                              ? "border-red-300 focus:ring-red-200"
                              : "border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20"
                              } rounded-xl pl-11 pr-4 py-3 text-xs sm:text-sm text-[#2B1F1A] font-semibold focus:outline-none focus:ring-4 transition-all`}
                          />
                        </div>
                        {errors.guardianName && (
                          <p className="text-[11px] text-red-500 font-semibold">{t(errors.guardianName)}</p>
                        )}
                      </div>

                      {/* Guardian Phone Number (REQUIRED) */}
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block">
                          {t("appointment.guardianPhone")}
                        </label>
                        <div className="relative">
                          <Phone className="absolute left-4 top-3.5 w-4 h-4 text-slate-400" />
                          <input
                            type="tel"
                            name="guardianPhone"
                            dir="ltr"
                            value={formData.guardianPhone}
                            onChange={handleChange}
                            placeholder=""
                            maxLength={12}
                            required
                            className={`w-full bg-[var(--fog)] border ${errors.guardianPhone
                              ? "border-red-300 focus:ring-red-200"
                              : "border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20"
                              } rounded-xl pl-11 pr-4 py-3 text-xs sm:text-sm text-[#2B1F1A] font-semibold focus:outline-none focus:ring-4 transition-all`}
                          />
                        </div>
                        {errors.guardianPhone && (
                          <p className="text-[11px] text-red-500 font-semibold">{t(errors.guardianPhone)}</p>
                        )}
                      </div>

                      {/* Guardian Address */}
                      <div className="space-y-1.5 md:col-span-2">
                        <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block">
                          {t("appointment.guardianAddress")}
                        </label>
                        <div className="relative">
                          <MapPin className="absolute left-4 top-3.5 w-4 h-4 text-slate-400" />
                          <input
                            type="text"
                            name="guardianAddress"
                            value={formData.guardianAddress}
                            onChange={handleChange}
                            placeholder=""
                            className="w-full bg-[var(--fog)] border border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20 rounded-xl pl-11 pr-4 py-3 text-xs sm:text-sm text-[#2B1F1A] font-semibold focus:outline-none focus:ring-4 transition-all"
                          />
                        </div>
                      </div>

                      {/* Guardian Relation */}
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block">
                          {t("appointment.guardianRelation")}
                        </label>
                        <div className="relative">
                          <User className="absolute left-4 top-3.5 w-4 h-4 text-slate-400" />
                          <select
                            name="guardianRelation"
                            value={formData.guardianRelation}
                            onChange={handleChange}
                            className="w-full bg-[var(--fog)] border border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20 rounded-xl pl-11 pr-4 py-3 text-xs sm:text-sm text-[#2B1F1A] font-semibold focus:outline-none focus:ring-4 transition-all appearance-none"
                          >
                            <option value="Father">{t("appointment.relationFather")}</option>
                            <option value="Husband">{t("appointment.relationHusband")}</option>
                            <option value="Mother">{t("appointment.relationMother")}</option>
                            <option value="Brother/Sister">{t("appointment.relationBrotherSister")}</option>
                            <option value="Son/Daughter">{t("appointment.relationSonDaughter")}</option>
                            <option value="Legal Guardian">{t("appointment.relationLegalGuardian")}</option>
                          </select>
                        </div>
                      </div>

                      {/* Guardian CNIC Number */}
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block">
                          {t("appointment.guardianCnic")}
                        </label>
                        <div className="relative">
                          <CreditCard className="absolute left-4 top-3.5 w-4 h-4 text-slate-400" />
                          <input
                            type="text"
                            name="guardianCnic"
                            dir="ltr"
                            value={formData.guardianCnic}
                            onChange={handleChange}
                            maxLength={15}
                            placeholder=""
                            className={`w-full bg-[var(--fog)] border ${errors.guardianCnic
                              ? "border-red-300 focus:ring-red-200"
                              : "border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20"
                              } rounded-xl pl-11 pr-4 py-3 text-xs sm:text-sm text-[#2B1F1A] font-semibold focus:outline-none focus:ring-4 transition-all font-mono`}
                          />
                        </div>
                        {errors.guardianCnic && (
                          <p className="text-[11px] text-red-500 font-semibold">{t(errors.guardianCnic)}</p>
                        )}
                      </div>
                    </>
                  )}

                  {/* ================= PORTION 3: APPOINTMENT DETAILS (ALWAYS VISIBLE) ================= */}
                  <div className="md:col-span-2 pt-3 pb-1 border-b border-[var(--line)] flex items-center justify-between">
                    <span className="text-[11px] font-extrabold tracking-wider text-[var(--iris)] uppercase flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" /> {t("appointment.appointmentDetails", { n: appointmentFor === "Someone Else" ? "3" : "2" })}
                    </span>
                  </div>

                  {/* Eye Treatment / Service */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block">
                      {t("appointment.serviceLabel")}
                    </label>
                    <div className="relative">
                      <Stethoscope className="absolute left-4 top-3.5 w-4 h-4 text-slate-400" />
                      <select
                        name="service"
                        value={formData.service}
                        onChange={handleChange}
                        className={`w-full bg-[var(--fog)] border ${errors.service
                          ? "border-red-300 focus:ring-red-200"
                          : "border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20"
                          } rounded-xl pl-11 pr-4 py-3 text-xs sm:text-sm text-[#2B1F1A] font-semibold focus:outline-none focus:ring-4 transition-all appearance-none`}
                      >
                        {eventContext.isEvent && eventContext.eventTitle ? (
                          <option value={eventContext.eventTitle}>
                            {eventContext.eventTitle}
                          </option>
                        ) : (
                          <>
                            <option value="">{t("appointment.selectTreatment")}</option>
                            <option value="not_sure" className="font-bold text-[var(--iris)]">
                              {t("appointment.notSure")}
                            </option>
                            {servicesList.map((s) => (
                              <option key={s.id || s.title} value={s.title || s.name}>
                                {pick(s, "title") || pick(s, "name")}
                              </option>
                            ))}
                          </>
                        )}
                      </select>
                    </div>
                    {formData.service && formData.service !== "not_sure" && (
                      <div className="mt-1.5 p-2 rounded-xl bg-blue-50/90 border border-blue-200 text-blue-900 text-[11px] font-semibold flex items-center justify-between gap-2 shadow-xs">
                        <span className="flex items-center gap-1 font-bold">
                          <Calendar className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                          {t("appointment.earliestBookable")}
                        </span>
                        <span className="font-black text-blue-700">
                          {minSelectableDate.toLocaleDateString("en-GB")}
                          {maxSelectableDate
                            ? t("appointment.bookableUntil", { date: maxSelectableDate.toLocaleDateString("en-GB"), days: rawMaxBookingDays })
                            : t("appointment.bookableOnwards")}
                        </span>
                      </div>
                    )}
                    {errors.service && (
                      <p className="text-[11px] text-red-500 font-semibold">{t(errors.service)}</p>
                    )}
                  </div>

                  {/* Specific Service Features Multi-Select Section */}
                  {availableServiceFeatures && availableServiceFeatures.length > 0 && (
                    <div className="md:col-span-2 bg-[var(--fog)] border border-[var(--line)] rounded-2xl p-3.5 sm:p-4 space-y-2.5 my-1">
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => setShowFeatures((prev) => !prev)}
                          className="text-xs font-extrabold text-[var(--iris)] hover:text-[var(--ink)] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer focus:outline-none transition-colors"
                        >
                          <CheckCircle2 className="w-4 h-4 text-[var(--iris)]" />
                          <span>{showFeatures ? t("appointment.hideOptions") : t("appointment.selectOptions")}</span>
                          {formData.selectedFeatures && formData.selectedFeatures.length > 0 && (
                            <span className="text-[10px] font-bold text-white bg-[var(--iris)] px-2 py-0.5 rounded-full ml-1 normal-case">
                              {t("appointment.selectedCount", { n: formData.selectedFeatures.length })}
                            </span>
                          )}
                        </button>
                        <span className="text-[10px] font-bold text-slate-500 bg-white px-2 py-0.5 rounded-full border border-[var(--line)]">
                          {t("appointment.optionalMulti")}
                        </span>
                      </div>
                      {showFeatures && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 transition-all">
                          {availableServiceFeatures.map((feat, fIdx) => {
                            const isChecked = (formData.selectedFeatures || []).includes(feat);
                            const featLabel = lang === "ur" && Array.isArray(selectedServiceObject?.featuresUr) && selectedServiceObject.featuresUr[fIdx]
                              ? selectedServiceObject.featuresUr[fIdx]
                              : feat;
                            return (
                              <label
                                key={fIdx}
                                className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-xs sm:text-sm font-semibold cursor-pointer transition-all ${isChecked
                                  ? "bg-white border-[var(--iris)] text-[var(--iris)] shadow-xs ring-2 ring-[var(--iris)]/20"
                                  : "bg-white/70 border-[var(--line)] text-[#2B1F1A] hover:bg-white hover:border-slate-300"
                                  }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => handleFeatureToggle(feat)}
                                  className="mt-0.5 rounded border-slate-300 text-[var(--iris)] focus:ring-[var(--iris)] cursor-pointer w-4 h-4"
                                />
                                <span className="leading-snug">{featLabel}</span>
                              </label>
                            );
                          })}
                        </div>
                      )}

                      {/* Friendly Alert Banner when no doctor covers all selected features */}
                      {hasEmptyDoctorIntersection && (
                        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-semibold flex items-start gap-2.5 shadow-xs mt-3">
                          <Info className="w-4.5 h-4.5 text-rose-600 shrink-0 mt-0.5" />
                          <div className="space-y-0.5">
                            <p className="font-extrabold text-rose-950 text-xs">{t("appointment.noDoctorTitle")}</p>
                            <p className="text-[11px] text-rose-800/90 font-medium leading-relaxed">
                              {t("appointment.noDoctorBodyBefore")}<strong className="text-rose-950" dir="ltr">051-8444400</strong>{t("appointment.noDoctorBodyAfter")}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Preferred Doctor with NOT SURE option (Shown ONLY if service/feature has assigned doctors) */}
                  {shouldShowDoctorField && (
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block">
                        {t("appointment.doctorLabel")}
                      </label>
                      <div className="relative">
                        <Stethoscope className="absolute left-4 top-3.5 w-4 h-4 text-slate-400" />
                        <select
                          name="doctor"
                          value={formData.doctor}
                          onChange={handleDoctorChange}
                          disabled={hasEmptyDoctorIntersection}
                          className={`w-full bg-[var(--fog)] border ${errors.doctor || hasEmptyDoctorIntersection
                            ? "border-red-300 focus:ring-red-200"
                            : "border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20"
                            } rounded-xl pl-11 pr-4 py-3 text-xs sm:text-sm text-[#2B1F1A] font-semibold focus:outline-none focus:ring-4 transition-all appearance-none disabled:opacity-60 disabled:cursor-not-allowed`}
                        >
                          <option value="">
                            {hasEmptyDoctorIntersection ? t("appointment.noMatchingDoctor") : t("appointment.selectDoctor")}
                          </option>
                          {!hasEmptyDoctorIntersection && (
                            <option value="not_sure" className="font-bold text-[var(--iris)]">
                              {t("appointment.notSure")}
                            </option>
                          )}
                          {eventContext.isEvent && eventContext.assignedDoctors && eventContext.assignedDoctors.length > 0 ? (
                            doctorsList
                              .filter((d) => eventContext.assignedDoctors.includes(d.name) || eventContext.assignedDoctors.includes(d.id))
                              .map((d) => (
                                <option key={d.id || d.name} value={d.name}>
                                  {pick(d, "name") || d.name} {pick(d, "specialty") ? `(${pick(d, "specialty")})` : ""}
                                </option>
                              ))
                          ) : (
                            filteredDoctors.map((d) => (
                              <option key={d.id || d.name} value={d.name}>
                                {pick(d, "name") || d.name} {pick(d, "specialty") ? `(${pick(d, "specialty")})` : ""}
                              </option>
                            ))
                          )}
                        </select>
                      </div>
                      {errors.doctor && (
                        <p className="text-[11px] text-red-500 font-semibold">{t(errors.doctor)}</p>
                      )}
                    </div>
                  )}

                  {/* Date & Time Slot */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block">
                      {eventContext.isEvent ? t("appointment.eventDateFixed") : t("appointment.preferredDate")}
                    </label>
                    <div className="relative" dir="ltr">
                      <Calendar className="absolute left-4 top-3.5 w-4 h-4 text-slate-400 z-10 pointer-events-none" />
                      {eventContext.isEvent && (eventContext.eventDate || formData.date) ? (
                        <input
                          type="text"
                          dir="ltr"
                          readOnly
                          value={formData.date || eventContext.eventDate}
                          className="w-full bg-[var(--fog)] border border-[var(--iris)]/40 rounded-xl pl-11 pr-4 py-3 text-xs sm:text-sm text-[var(--iris)] font-extrabold cursor-not-allowed select-none"
                        />
                      ) : (
                        <DatePicker
                          selected={parseYYYYMMDDToLocalDate(formData.date)}
                          onChange={(date) => {
                            if (!date) {
                              setFormData((prev) => ({ ...prev, date: "" }));
                              return;
                            }
                            const dateStr = formatLocalDateToYYYYMMDD(date);
                            setFormData((prev) => ({ ...prev, date: dateStr }));
                            if (errors.date) setErrors((prev) => ({ ...prev, date: "" }));
                            if (noticeMessage) setNoticeMessage(null);
                          }}
                          onChangeRaw={(e) => {
                            const rawVal = e.target.value;
                            const maxBookingYear = new Date().getFullYear() + 2;
                            const formatted = formatDateInputString(rawVal, maxBookingYear);
                            e.target.value = formatted;
                            const validDate = parseDDMMYYYYToYYYYMMDD(formatted, maxBookingYear);
                            if (validDate) {
                              setFormData((prev) => ({ ...prev, date: validDate }));
                              if (errors.date) setErrors((prev) => ({ ...prev, date: "" }));
                              if (noticeMessage) setNoticeMessage(null);
                            }
                          }}
                          filterDate={filterAvailableDates}
                          minDate={minSelectableDate}
                          maxDate={maxSelectableDate || undefined}
                          dateFormat="dd MMMM yyyy"
                          placeholderText={t("appointment.datePlaceholder")}
                          disabled={hasEmptyDoctorIntersection || hasNoTimeOverlap}
                          required
                          className={`w-full bg-[var(--fog)] border ${errors.date
                            ? "border-red-300 focus:ring-red-200"
                            : "border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20"
                            } rounded-xl pl-11 pr-4 py-3 text-xs sm:text-sm text-black font-semibold placeholder:text-black placeholder:font-medium focus:outline-none focus:ring-4 transition-all disabled:opacity-60 disabled:cursor-not-allowed`}
                        />
                      )}
                    </div>
                    {errors.date && (
                      <p className="text-[11px] text-red-500 font-semibold">{t(errors.date)}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block">
                      {eventContext.isEvent ? t("appointment.eventTimeSlot") : t("appointment.preferredSlot")}
                    </label>
                    <div className="relative">
                      <Clock className="absolute left-4 top-3.5 w-4 h-4 text-slate-400" />
                      <select
                        name="time"
                        value={formData.time}
                        onChange={handleChange}
                        disabled={hasEmptyDoctorIntersection || hasNoTimeOverlap}
                        className={`w-full bg-[var(--fog)] border ${errors.time
                          ? "border-red-300 focus:ring-red-200"
                          : "border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20"
                          } rounded-xl pl-11 pr-4 py-3 text-xs sm:text-sm text-[#2B1F1A] font-semibold focus:outline-none focus:ring-4 transition-all appearance-none disabled:opacity-60 disabled:cursor-not-allowed`}
                      >
                        {eventContext.isEvent && eventContext.eventTime ? (
                          <option value={eventContext.eventTime}>
                            {eventContext.eventTime}
                          </option>
                        ) : (
                          <>
                            <option value="">{t("appointment.timeSlot")}</option>
                            {availableTimeSlots.map((slot) => (
                              <option key={slot} value={slot}>
                                {slot}
                              </option>
                            ))}
                          </>
                        )}
                      </select>
                    </div>
                    {errors.time && (
                      <p className="text-[11px] text-red-500 font-semibold">{t(errors.time)}</p>
                    )}
                  </div>

                  {/* Friendly Alert Banner when Doctor's operating times for selected features do not overlap */}
                  {hasNoTimeOverlap && !hasEmptyDoctorIntersection && (
                    <div className="md:col-span-2 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-start gap-2.5 shadow-xs my-1">
                      <Info className="w-4.5 h-4.5 text-amber-600 shrink-0 mt-0.5" />
                      <div className="space-y-0.5">
                        <p className="font-extrabold text-amber-950 text-xs">{t("appointment.noOverlapTitle")}</p>
                        <p className="text-[11px] text-amber-900/90 font-medium leading-relaxed">
                          {t("appointment.noOverlapBody")}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Action Buttons: Request for Appointment & Call Now (UAN) */}
                <div className="pt-4 flex flex-col sm:flex-row gap-3 items-center">
                  <motion.button
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                    type="submit"
                    disabled={isSubmitting || hasEmptyDoctorIntersection || hasNoTimeOverlap}
                    className="flex-1 w-full flex items-center justify-center gap-2 bg-[#C4232C] hover:bg-[#a81c24] text-white py-3.5 rounded-xl font-extrabold text-sm shadow-md shadow-[var(--ink)]/15 hover:opacity-95 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {isSubmitting ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        {t("appointment.submitting")}
                      </>
                    ) : (
                      <>
                        <span>{t("appointment.request")}</span>
                        <ChevronRight className="w-5 h-5" />
                      </>
                    )}
                  </motion.button>

                  <a
                    href={`tel:${(contactInfo.uanNumber || contactInfo.callNumber || contactInfo.emergencyNumber || "111333456")?.replace(/\s+/g, "")}`}
                    className="w-full sm:w-auto flex items-center justify-center gap-2 bg-white text-[#1A1A1A] border-2 border-[#1A1A1A] hover:bg-[#1A1A1A] hover:text-white py-3.5 px-6 rounded-xl text-sm font-extrabold shadow-xs transition-colors cursor-pointer whitespace-nowrap"
                    title={t("appointment.callUanTitle", { number: contactInfo.uanNumber || "111 333 456" })}
                  >
                    <Phone className="w-4 h-4 text-red-600 group-hover:text-white flex-shrink-0" />
                    <span>{t("nav.callNow")}</span>
                  </a>
                </div>
              </motion.form>
            ) : (
              /* Success View */
              <motion.div
                key="modal-success"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="text-center py-6 space-y-5 max-w-md mx-auto"
              >
                <div className="w-16 h-16 rounded-full bg-teal-50 flex items-center justify-center mx-auto border-2 border-teal-100 shadow-md">
                  <CheckCircle2 className="w-10 h-10 text-teal-500" />
                </div>

                <div className="space-y-1.5">
                  <h3 className="text-xl font-extrabold text-slate-800">
                    {t("appointment.successTitle")}
                  </h3>
                  <p className="text-xs text-slate-600 font-medium">
                    {t("appointment.successThanks")}<strong className="text-slate-800">{formData.name}</strong>{t("appointment.successRequestFor")}
                    <strong>{formData.doctor === "not_sure" ? t("appointment.assignedSpecialist") : (pick(activeDoctorObj, "name") || formData.doctor)}</strong>{t("appointment.successOn")}<strong dir="ltr">{formData.date} ({formData.time})</strong>{t("appointment.successLogged")}
                  </p>
                </div>


                {emailWarning && (
                    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold" role="note">
                      {t("appointment.emailWarning")}
                    </div>
                  )}
                <div className="pt-3 flex items-center justify-center">
                  <button
                    onClick={closeModal}
                    className="bg-[var(--ink)] text-white hover:bg-[#1A1310] text-xs font-bold px-6 py-3 rounded-xl transition-all cursor-pointer shadow-sm"
                  >
                    {t("appointment.closeWindow")}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
