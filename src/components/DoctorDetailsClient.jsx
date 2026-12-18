"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  ArrowLeft,
  GraduationCap,
  Award,
  Stethoscope,
  Calendar,
  Phone,
  Globe,
  CheckCircle2,
  FileText,
  Clock,
  Building2,
  AlertCircle,
  Sparkles,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import DoctorPhotoFrame from "@/components/DoctorPhotoFrame";
import { useLanguage } from "@/lib/language/LanguageProvider";
import { motion } from "framer-motion";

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

function DoctorDetailsContent() {
  const { t, lang, pick } = useLanguage();
  const searchParams = useSearchParams();
  const id = searchParams.get("id");

  const [doctor, setDoctor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) {
      setError("noId");
      setLoading(false);
      return;
    }

    async function fetchDoctor() {
      try {
        const docRef = doc(db, "doctors", id);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setDoctor({ id: docSnap.id, ...docSnap.data() });
        } else {
          setError("notFound");
        }
      } catch (err) {
        console.warn("Error fetching doctor details:", err);
        setError("loadFailed");
      } finally {
        setLoading(false);
      }
    }

    fetchDoctor();
  }, [id]);

  const handleBookConsult = (doctorName) => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("open-appointment-modal", { detail: { doctorName } })
      );
    }
  };

  if (loading) {
    return (
      <div className="min-h-[65vh] flex items-center justify-center">
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 shadow-sm">
          <div className="w-10 h-10 border-4 border-[var(--iris)] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-xs font-extrabold text-[#2B1F1A] uppercase tracking-wider">
            {t("doctors.details.loading")}
          </p>
        </div>
      </div>
    );
  }

  if (error || !doctor) {
    return (
      <div className="max-w-xl mx-auto py-16 px-4">
        <div className="bg-white rounded-3xl p-8 border border-slate-200 text-center space-y-4 shadow-md">
          <AlertCircle className="w-12 h-12 text-rose-500 mx-auto" />
          <h2 className="text-xl font-extrabold text-[#2B1F1A]">{t("doctors.details.notFoundTitle")}</h2>
          <p className="text-xs text-slate-500 font-semibold">
            {error === "noId"
              ? t("doctors.details.noId")
              : error === "notFound"
                ? t("doctors.details.notFound")
                : error === "loadFailed"
                  ? t("doctors.details.loadFailed")
                  : t("doctors.details.unavailable")}
          </p>
          <Link
            href="/doctors"
            className="inline-flex items-center gap-2 bg-[var(--ink)] text-white px-5 py-2.5 rounded-xl text-xs font-bold shadow-md hover:bg-[var(--iris)] transition-colors"
          >
            <ArrowLeft className="w-4 h-4 rtl:-scale-x-100" /> {t("doctors.details.backToBoard")}
          </Link>
        </div>
      </div>
    );
  }

  const schedule = formatDoctorSchedule(doctor, t);
  const scheduleNode = schedule ? (
    <>
      {schedule.daysText} {"("}
      <span dir="ltr">{schedule.hoursText}</span>
      {")"}
    </>
  ) : (
    t("doctors.scheduleNotSet")
  );
  // Display-only localization; doctor.name (booking key) stays English.
  // Urdu values are shown as entered; English fallbacks keep title case.
  const localizedTitle = (field) => {
    const value = pick(doctor, field);
    const urduValue = doctor?.[`${field}Ur`];
    return lang === "ur" && typeof urduValue === "string" && urduValue.trim()
      ? value
      : toTitleCase(value);
  };
  const education = pick(doctor, "education");
  const fellowship = pick(doctor, "fellowship");
  const bio = pick(doctor, "bio");
  const languagesSpoken = pick(doctor, "languagesSpoken");

  return (
    <div className="pb-16 bg-slate-50/50">
      {/* Top Banner Section */}
      <section className="bg-[#1E1433] text-white py-8 sm:py-10 lg:py-12 px-4 sm:px-6 lg:px-8 relative overflow-hidden shadow-xl mb-10">
        <div className="absolute end-0 top-0 w-96 h-96 bg-white/5 rounded-full blur-3xl pointer-events-none" />
        <div className="max-w-5xl mx-auto relative z-10 space-y-4">
          <Link
            href="/doctors"
            className="inline-flex items-center gap-2 text-xs font-extrabold text-[#5EEAD4] hover:text-white bg-white/10 hover:bg-white/20 px-4 py-2 rounded-xl transition-colors border border-white/10"
          >
            <ArrowLeft className="w-4 h-4 rtl:-scale-x-100" /> {t("doctors.details.backToDoctors")}
          </Link>
          <div className="flex items-center gap-2 flex-wrap pt-2">
            <span className="text-[10px] font-black uppercase tracking-wider bg-white/15 text-white px-3 py-1 rounded-full border border-white/20 flex items-center gap-1">
              <Stethoscope className="w-3.5 h-3.5 text-[#5EEAD4] shrink-0" /> {pick(doctor, "specialty") || t("doctors.details.eyeSpecialist")}
            </span>
            {doctor.isConsultant && (
              <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-400/20 text-emerald-200 px-3 py-1 rounded-full border border-emerald-400/30 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> {t("doctors.details.availableForConsultation")}
              </span>
            )}
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight leading-tight">
            {pick(doctor, "name")}
          </h1>
          <p className="text-xs sm:text-base text-slate-200 font-medium">
            {localizedTitle("role")} {"•"} {t("brand.full")}
          </p>
        </div>
      </section>

      {/* Main Profile Details Container */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="bg-white rounded-3xl p-6 sm:p-10 border border-slate-200 shadow-xl space-y-8">

          {/* Hero Header & Photo Card */}
          <div className="flex flex-col md:flex-row items-center md:items-start gap-8 border-b border-slate-100 pb-8">
            {/* Caduceus Framed Doctor Photo */}
            <div className="shrink-0">
              <DoctorPhotoFrame
                doctor={doctor}
                frameColor={doctor.frameColor || doctor.color}
                size="lg"
              />
            </div>

            {/* Profile Info Summary */}
            <div className="space-y-4 text-center md:text-start flex-1 min-w-0">
              <div>
                <span className="text-[11px] font-black uppercase tracking-wider text-[var(--iris)] bg-blue-50 border border-blue-100 px-3 py-1 rounded-full">
                  {pick(doctor, "specialty") || t("doctors.details.ophthalmicSurgeon")}
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#2B1F1A] mt-2">
                  {pick(doctor, "name")}
                </h2>
                <p className="text-sm font-extrabold text-slate-500 uppercase tracking-wide mt-0.5">
                  {localizedTitle("role")}
                </p>
              </div>

              {/* Quick Info Badges */}
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 pt-1">
                {doctor.experienceYears && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-800 bg-teal-50 px-3 py-1 rounded-full border border-teal-200 shadow-2xs">
                    <Award className="w-4 h-4 text-teal-600 shrink-0" />
                    {t("doctors.yearsExperience", { n: doctor.experienceYears })}
                  </span>
                )}

                {doctor.pmdcNo && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-slate-100 px-3 py-1 rounded-full border border-slate-200">
                    <ShieldCheck className="w-4 h-4 text-[var(--iris)] shrink-0" />
                    {t("doctors.pmdcNo")}{" "}
                    <span dir="ltr" className="text-[var(--iris)] font-extrabold">{doctor.pmdcNo}</span>
                  </span>
                )}

                {languagesSpoken && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-slate-100 px-3 py-1 rounded-full border border-slate-200">
                    <Globe className="w-4 h-4 text-slate-500 shrink-0" />
                    {languagesSpoken}
                  </span>
                )}
              </div>

              {/* OPD Schedule Highlight Card */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-1 text-start">
                <span className="text-[10px] font-black uppercase text-slate-400 block tracking-wider">
                  {t("doctors.details.clinicSchedule")}
                </span>
                <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-[#2B1F1A]">
                  <Calendar className="w-4 h-4 text-[var(--iris)] shrink-0" />
                  <span>{scheduleNode}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Details Grid: Education, Fellowship & Bio */}
          <div className="space-y-6">

            {/* Qualifications & Fellowship Section */}
            {(education || fellowship) && (
              <div className="space-y-4">
                <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-[#2B1F1A] flex items-center gap-2 border-b border-slate-100 pb-2">
                  <GraduationCap className="w-4.5 h-4.5 text-[var(--iris)]" /> {t("doctors.details.qualificationsHeading")}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {education && (
                    <div className="bg-slate-50 p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-1.5">
                      <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                        {t("doctors.details.academicQualifications")}
                      </span>
                      <p className="text-xs sm:text-sm font-bold text-slate-800 leading-snug">
                        {education}
                      </p>
                    </div>
                  )}

                  {fellowship && (
                    <div className="bg-slate-50 p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-1.5">
                      <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                        {t("doctors.details.subSpecialtyFellowship")}
                      </span>
                      <p className="text-xs sm:text-sm font-bold text-slate-800 leading-snug">
                        {fellowship}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Bio / About Doctor */}
            {bio && (
              <div className="space-y-3 pt-2">
                <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-[#2B1F1A] flex items-center gap-2 border-b border-slate-100 pb-2">
                  <FileText className="w-4.5 h-4.5 text-[var(--iris)]" /> {t("doctors.details.profileHeading")}
                </h3>
                <p className="text-xs sm:text-sm text-slate-700 font-medium leading-relaxed whitespace-pre-line bg-slate-50/50 p-5 rounded-2xl border border-slate-200/80">
                  {bio}
                </p>
              </div>
            )}

          </div>

          {/* END OF PAGE ACTION BUTTONS (Side-by-Side) */}
          <div className="pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-end gap-3.5">
            <a
              href="tel:111333456"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-800 px-6 py-3.5 rounded-2xl text-xs sm:text-sm font-extrabold border border-slate-300 transition-all shadow-xs"
            >
              <Phone className="w-4 h-4 text-emerald-600" />
              <span>
                {t("doctors.details.callNow")} {"("}
                <span dir="ltr">111 333 456</span>
                {")"}
              </span>
            </a>

            {doctor.isConsultant && (
              <button
                type="button"
                onClick={() => handleBookConsult(doctor.name)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#C4232C] hover:bg-[#a81c24] hover:opacity-95 text-white px-7 py-3.5 rounded-2xl text-xs sm:text-sm font-extrabold shadow-lg hover:shadow-xl transition-all cursor-pointer border border-white/20"
              >
                <Calendar className="w-4.5 h-4.5 text-[#5EEAD4]" />
                <span>{t("doctors.bookAppointment")}</span>
              </button>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}

export default function DoctorDetailsClient() {
  const { t } = useLanguage();
  return (
    <Suspense
      fallback={
        <div className="min-h-[65vh] flex items-center justify-center">
          <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 shadow-sm">
            <div className="w-10 h-10 border-4 border-[var(--iris)] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-xs font-extrabold text-[#2B1F1A] uppercase tracking-wider">
              {t("doctors.details.loading")}
            </p>
          </div>
        </div>
      }
    >
      <DoctorDetailsContent />
    </Suspense>
  );
}
