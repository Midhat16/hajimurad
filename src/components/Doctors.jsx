"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { GraduationCap, Award, Stethoscope, Calendar, Phone, Globe, ChevronRight } from "lucide-react";
import { useLenis } from "lenis/react";
import { collection, onSnapshot, doc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { sortDoctors } from "@/lib/doctorUtils";

import DoctorPhotoFrame from "@/components/DoctorPhotoFrame";
import { useLanguage } from "@/lib/language/LanguageProvider";

function toTitleCase(str) {
  if (!str) return "";
  return str
    .toLowerCase()
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

const ALL_WORKING_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
// Display labels only: workingDays values themselves stay English keys.
const SHORT_DAY_NAME_KEYS = {
  Monday: "doctors.day.mon",
  Tuesday: "doctors.day.tue",
  Wednesday: "doctors.day.wed",
  Thursday: "doctors.day.thu",
  Friday: "doctors.day.fri",
  Saturday: "doctors.day.sat",
};

function formatTime12H(timeStr) {
  if (!timeStr) return "";
  const [hStr, mStr] = timeStr.split(":");
  let h = parseInt(hStr, 10);
  if (isNaN(h)) return timeStr;
  const period = h >= 12 ? "PM" : "AM";
  const displayH = h % 12 === 0 ? 12 : h % 12;
  return `${displayH.toString().padStart(2, "0")}:${mStr || "00"} ${period}`;
}

function formatWorkingDaysRange(workingDaysArray, dayLabel) {
  const indices = ALL_WORKING_DAYS
    .map((day, idx) => (workingDaysArray.includes(day) ? idx : -1))
    .filter((idx) => idx !== -1);

  if (indices.length === 0) return "";

  const groups = [];
  let currentGroup = [indices[0]];

  for (let i = 1; i < indices.length; i++) {
    if (indices[i] === indices[i - 1] + 1) {
      currentGroup.push(indices[i]);
    } else {
      groups.push(currentGroup);
      currentGroup = [indices[i]];
    }
  }
  groups.push(currentGroup);

  const formattedGroups = groups.map((grp) => {
    if (grp.length === 1) {
      return dayLabel(ALL_WORKING_DAYS[grp[0]]);
    } else if (grp.length === 2) {
      if (groups.length === 1) {
        return `${dayLabel(ALL_WORKING_DAYS[grp[0]])}, ${dayLabel(ALL_WORKING_DAYS[grp[1]])}`;
      } else {
        return `${dayLabel(ALL_WORKING_DAYS[grp[0]])} - ${dayLabel(ALL_WORKING_DAYS[grp[1]])}`;
      }
    } else {
      return `${dayLabel(ALL_WORKING_DAYS[grp[0]])} - ${dayLabel(ALL_WORKING_DAYS[grp[grp.length - 1]])}`;
    }
  });

  return formattedGroups.join(", ");
}

// Returns { daysText, hoursText } or null when no schedule is set.
// Hours values are never translated; callers wrap them in dir="ltr".
function formatDoctorSchedule(doctor, t) {
  if (
    !doctor ||
    !doctor.workingDays ||
    !Array.isArray(doctor.workingDays) ||
    doctor.workingDays.length === 0 ||
    !doctor.workingHours?.start ||
    !doctor.workingHours?.end
  ) {
    return null;
  }

  const daysText = formatWorkingDaysRange(doctor.workingDays, (day) =>
    t(SHORT_DAY_NAME_KEYS[day])
  );
  if (!daysText) return null;

  const start12 = formatTime12H(doctor.workingHours.start);
  const end12 = formatTime12H(doctor.workingHours.end);
  const hoursText = `${start12} - ${end12}`;

  return { daysText, hoursText };
}

function DoctorCard({ doctor, index, handleBookConsult, contactInfo }) {
  const { t, lang, pick } = useLanguage();
  const [isFlipped, setIsFlipped] = useState(false);
  const schedule = formatDoctorSchedule(doctor, t);
  // Display-only localization; doctor.name (booking key) stays English.
  // Urdu values are shown as entered; English fallbacks keep title case.
  const localizedTitle = (field) => {
    const value = pick(doctor, field);
    const urduValue = doctor?.[`${field}Ur`];
    return lang === "ur" && typeof urduValue === "string" && urduValue.trim()
      ? value
      : toTitleCase(value);
  };
  const scheduleNode = schedule ? (
    <>
      {schedule.daysText} {"•"} <span dir="ltr">{schedule.hoursText}</span>
    </>
  ) : (
    t("doctors.scheduleNotSet")
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.5, delay: index * 0.08 }}
      className="h-[430px] sm:h-[450px] w-full cursor-pointer select-none pt-6 mb-[10px]"
      style={{ perspective: "1200px" }}
      onMouseEnter={() => setIsFlipped(true)}
      onMouseLeave={() => setIsFlipped(false)}
      onClick={() => setIsFlipped((prev) => !prev)}
    >
      {/* Inner card wrapper for smooth 3D flip */}
      <motion.div
        className="w-full h-full relative"
        style={{ transformStyle: "preserve-3d" }}
        animate={{ rotateY: isFlipped ? 180 : 0 }}
        transition={{ duration: 0.6, ease: [0.23, 1, 0.32, 1] }}
      >
        {/* 1. FRONT SIDE (Exact match to Image 1) */}
        <div
          className="absolute inset-0 w-full h-full rounded-[28px] p-5 sm:p-6 glass-card bg-white flex flex-col justify-between border border-[var(--line)] shadow-xs overflow-visible"
          style={{
            backfaceVisibility: "hidden",
            WebkitBackfaceVisibility: "hidden",
          }}
        >
          {/* Doctor Profile Caduceus Framed Graphic */}
          <div className="flex flex-col items-center flex-1 justify-start">
            <div className="-mt-14 sm:-mt-16 mb-2">
              <DoctorPhotoFrame doctor={doctor} size="md" />
            </div>

            <h3 className="text-lg sm:text-xl font-bold text-[#2B1F1A] text-center leading-tight">
              {pick(doctor, "name")}
            </h3>
            <p className="text-xs sm:text-[13px] font-extrabold text-[var(--iris)] tracking-wide mt-0.5 text-center">
              {localizedTitle("role")}
            </p>
            <p className="text-xs sm:text-sm text-[var(--slate)] font-semibold mt-1 text-center line-clamp-2">
              {pick(doctor, "specialty")}
            </p>

            {doctor.experienceYears && (
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-teal-800 bg-teal-50 px-2.5 py-0.5 rounded-full border border-teal-200 mt-1.5 shadow-2xs">
                <Award className="w-3 h-3 text-teal-600" />
                {t("doctors.yearsExperienceShort", { n: doctor.experienceYears })}
              </span>
            )}
          </div>

          {/* Credentials Footer on Front */}
          <div className="border-t border-[var(--line)] pt-2 flex flex-col gap-1 h-[105px] flex-shrink-0 w-full min-w-0 justify-start">
            {/* 1. OPD Days / Schedule */}
            <div className="h-5 flex items-center justify-center w-full min-w-0">
              <div
                className={`flex items-center gap-1.5 text-[11px] font-bold justify-center w-full min-w-0 ${
                  !schedule ? "text-slate-400 font-semibold italic" : "text-slate-700"
                }`}
              >
                <Calendar className="w-3.5 h-3.5 text-[var(--iris)] flex-shrink-0" />
                <span className="truncate block">{scheduleNode}</span>
              </div>
            </div>

            {/* 2. PMDC Reg # Badge (Middle) */}
            <div className="h-6 flex items-center justify-center w-full min-w-0">
              {doctor.pmdcNo && (
                <div className="w-full text-[10px] font-bold text-[#2B1F1A] bg-[var(--fog)] py-0.5 px-2 rounded-md text-center border border-[var(--line)]">
                  {t("doctors.pmdcReg")}{" "}
                  <span dir="ltr" className="text-[var(--iris)] font-extrabold">{doctor.pmdcNo}</span>
                </div>
              )}
            </div>

            {/* 3. Full Education Qualifications */}
            <div className="h-[46px] flex items-center justify-center w-full min-w-0 pt-0.5">
              {pick(doctor, "education") && (
                <div className="flex items-start gap-1.5 text-[10px] sm:text-[11px] font-semibold text-[var(--slate)] justify-center w-full leading-snug text-center">
                  <GraduationCap className="w-3.5 h-3.5 text-[var(--iris)] flex-shrink-0 mt-0.5" />
                  <span className="break-words font-medium">{pick(doctor, "education")}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 2. BACK SIDE (Flipped by 180 degrees - Simplified as requested in Image 2) */}
        <div
          className="absolute inset-0 w-full h-full rounded-[28px] p-5 sm:p-6 bg-[#1E1433] flex flex-col justify-between text-white border border-[var(--ink)] shadow-xl overflow-y-auto custom-scrollbar"
          style={{
            backfaceVisibility: "hidden",
            WebkitBackfaceVisibility: "hidden",
            transform: "rotateY(180deg)",
          }}
        >
          <div className="space-y-3">
            {/* Header: Doctor Name & Specialty */}
            <div>
              <h4 className="text-lg sm:text-xl font-extrabold leading-tight text-white">{pick(doctor, "name")}</h4>
              <p className="text-xs font-extrabold text-slate-200 tracking-wide mt-0.5">
                {localizedTitle(doctor.specialty ? "specialty" : "role")}
              </p>
              {doctor.pmdcNo && (
                <p className="text-[11px] text-slate-300 font-bold mt-0.5">
                  {t("doctors.pmdcNo")} <span dir="ltr">{doctor.pmdcNo}</span>
                </p>
              )}
            </div>

            {/* Green Availability Block */}
            <div
              className={`p-2.5 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 ${
                !schedule
                  ? "bg-white/10 border-white/10 text-slate-300 italic"
                  : "bg-emerald-500/30 border-emerald-400/40 text-white shadow-xs"
              }`}
            >
              <Calendar className="w-4 h-4 flex-shrink-0 text-white" />
              <span className="text-white">
                {t("doctors.availability")} {scheduleNode}
              </span>
            </div>

            {/* Short Bio / Description Text */}
            {pick(doctor, "bio") && (
              <p className="text-xs sm:text-[13px] text-white leading-relaxed font-semibold">
                {pick(doctor, "bio")}
              </p>
            )}
          </div>

          {/* Stacked Action Buttons at Bottom of Back Card */}
          <div className="pt-2 flex flex-col gap-2 w-full mt-auto shrink-0">
            {/* 1. Book Consult Button (FIRST / ON TOP - ONLY IF doctor is marked as Consultant) */}
            {doctor.isConsultant === true && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleBookConsult(e, doctor.name);
                }}
                className="w-full flex items-center justify-center gap-2 bg-[#C4232C] hover:bg-[#a81c24] text-white py-2 rounded-xl text-xs font-bold shadow-md transition-all cursor-pointer border border-white/20"
              >
                <Calendar className="w-3.5 h-3.5 text-[#5EEAD4]" />
                <span>{t("doctors.bookConsult")}</span>
              </button>
            )}

            {/* 2. View More Button (SECOND / BELOW - ALWAYS SHOWN for all doctors) */}
            <Link
              href={`/doctors/details?id=${doctor.id}`}
              onClick={(e) => e.stopPropagation()}
              className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#1E1433] hover:bg-[#2A1C47] text-white font-extrabold text-xs transition-all border border-white/20 shadow-xs group cursor-pointer"
            >
              <span>{t("doctors.viewMore")}</span>
              <ChevronRight className="w-3.5 h-3.5 text-[#5EEAD4] rtl:-scale-x-100 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5 transition-transform" />
            </Link>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function Doctors() {
  const { t } = useLanguage();
  const [doctors, setDoctors] = useState([]);
  const [contactInfo, setContactInfo] = useState({
    callNumber: "0324-1111691",
    emergencyNumber: "0324-1111691",
    uanNumber: "111 333 456",
  });
  const lenis = useLenis();

  useEffect(() => {
    try {
      const doctorsCol = collection(db, "doctors");
      const unsubscribe = onSnapshot(
        doctorsCol,
        (snapshot) => {
          const dataArray = snapshot.docs.map((doc) => ({
            id: doc.id,
            ...doc.data(),
          }));
          setDoctors(sortDoctors(dataArray));
        },
        (error) => {
          console.warn("Firestore doctors fetch warning:", error.message);
        }
      );

      const unsubContact = onSnapshot(
        doc(db, "siteContent", "contactInfo"),
        (docSnap) => {
          if (docSnap.exists()) {
            setContactInfo((prev) => ({ ...prev, ...docSnap.data() }));
          }
        },
        (err) => console.warn("Doctors contactInfo error:", err)
      );

      return () => {
        unsubscribe();
        unsubContact();
      };
    } catch (err) {
      console.warn("Firestore initialization error:", err);
    }
  }, []);

  const handleBookConsult = (e, doctorName) => {
    if (e && e.preventDefault) e.preventDefault();
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("open-appointment-modal", { detail: { doctorName } })
      );
    }
  };

  return (
    <section id="doctors" className="py-10 sm:py-12 lg:py-16 bg-[var(--fog)] relative overflow-hidden">
      {/* Background radial soft blur */}
      <div className="absolute bottom-0 end-0 w-[450px] h-[450px] bg-slate-100/40 rounded-full blur-3xl pointer-events-none translate-x-1/3 rtl:-translate-x-1/3 translate-y-1/3" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">

        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-12">
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            <span className="inline-block text-[11px] font-bold tracking-widest text-[var(--iris)] uppercase bg-white px-3.5 py-1.5 rounded-full border border-[var(--line)] shadow-xs mb-3">
              {t("doctors.eyebrow")}
            </span>
            <h2 className="mt-3 text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#2B1F1A] tracking-tight leading-tight">
              {t("doctors.heading")}
            </h2>
            <p className="mt-3 text-base sm:text-lg text-[var(--slate)] leading-relaxed">
              {t("doctors.sub")}
            </p>
          </motion.div>
        </div>

        {/* Doctors Grid with 3D Flip Card Effect */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
          {doctors.map((doctor, index) => (
            <DoctorCard
              key={doctor.id || index}
              doctor={doctor}
              index={index}
              handleBookConsult={handleBookConsult}
              contactInfo={contactInfo}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
