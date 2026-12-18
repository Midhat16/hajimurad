"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import ImagePicker from "./ImagePicker";
import UrduField from "./UrduField";
import DoctorPhotoFrame from "@/components/DoctorPhotoFrame";
import { Save, ArrowLeft, Calendar, Lock } from "lucide-react";
import Link from "next/link";
import { motion } from "framer-motion";
import { siteAlert } from "@/components/SiteDialogProvider";

const GRADIENT_OPTIONS = [
  { label: "Sky Blue to Deep Blue", value: "from-sky-400 to-blue-500" },
  { label: "Teal to Emerald Green", value: "from-teal-400 to-emerald-500" },
  { label: "Rose Red to Vibrant Pink", value: "from-rose-400 to-pink-500" },
  { label: "Violet to Indigo Purple", value: "from-violet-400 to-indigo-500" },
  { label: "Amber Yellow to Orange", value: "from-amber-400 to-orange-500" },
];

const DAYS_OF_WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function DoctorForm({ initialData = null, onSave, isSaving = false, title = "Add New Doctor" }) {
  const router = useRouter();

  const [formData, setFormData] = useState({
    name: initialData?.name || "",
    nameUr: initialData?.nameUr || "",
    role: initialData?.role || "",
    roleUr: initialData?.roleUr || "",
    specialty: initialData?.specialty || "",
    specialtyUr: initialData?.specialtyUr || "",
    education: initialData?.education || "",
    educationUr: initialData?.educationUr || "",
    fellowship: initialData?.fellowship || "",
    fellowshipUr: initialData?.fellowshipUr || "",
    pmdcNo: initialData?.pmdcNo || "",
    bio: initialData?.bio || "",
    bioUr: initialData?.bioUr || "",
    metrics: initialData?.metrics || "",
    gradient: initialData?.gradient || "from-sky-400 to-blue-500",
    frameColor: initialData?.frameColor || "black",
    displayOrder: initialData?.displayOrder !== undefined && initialData?.displayOrder !== null ? initialData.displayOrder : "",
    initials: initialData?.initials || "",
    photoUrl: initialData?.photoUrl || initialData?.photo || initialData?.imageUrl || "",
    loginEmail: initialData?.loginEmail || initialData?.email || "",
    loginPassword: "",
    isConsultant: initialData?.isConsultant === true,
    workingDays: initialData?.workingDays && Array.isArray(initialData.workingDays) && initialData.workingDays.length > 0
      ? initialData.workingDays
      : ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    workingHours: initialData?.workingHours || { start: "09:00", end: "15:00" },
    experienceYears: initialData?.experienceYears || "",
    languagesSpoken: initialData?.languagesSpoken || "",
    languagesSpokenUr: initialData?.languagesSpokenUr || "",
  });

  useEffect(() => {
    if (initialData) {
      setFormData({
        name: initialData.name || "",
        nameUr: initialData.nameUr || "",
        role: initialData.role || "",
        roleUr: initialData.roleUr || "",
        specialty: initialData.specialty || "",
        specialtyUr: initialData.specialtyUr || "",
        education: initialData.education || "",
        educationUr: initialData.educationUr || "",
        fellowship: initialData.fellowship || "",
        fellowshipUr: initialData.fellowshipUr || "",
        pmdcNo: initialData.pmdcNo || "",
        bio: initialData.bio || "",
        bioUr: initialData.bioUr || "",
        metrics: initialData.metrics || "",
        gradient: initialData.gradient || "from-sky-400 to-blue-500",
        frameColor: initialData.frameColor || "black",
        displayOrder: initialData.displayOrder !== undefined && initialData.displayOrder !== null ? initialData.displayOrder : "",
        initials: initialData.initials || "",
        photoUrl: initialData.photoUrl || initialData.photo || initialData.imageUrl || "",
        loginEmail: initialData.loginEmail || initialData.email || "",
        loginPassword: "",
        isConsultant: initialData.isConsultant === true,
        workingDays: initialData.workingDays && Array.isArray(initialData.workingDays) && initialData.workingDays.length > 0
          ? initialData.workingDays
          : ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
        workingHours: initialData.workingHours || { start: "09:00", end: "15:00" },
        experienceYears: initialData.experienceYears || "",
        languagesSpoken: initialData.languagesSpoken || "",
        languagesSpokenUr: initialData.languagesSpokenUr || "",
      });
    }
  }, [initialData]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    const val = type === "checkbox" ? checked : value;
    setFormData((prev) => {
      const updated = { ...prev, [name]: val };
      // Auto compute initials if name changed and initials is empty or matching old initials
      if (name === "name" && typeof val === "string" && val.trim()) {
        const parts = val.trim().replace(/^Dr\.\s*/i, "").split(" ");
        if (parts.length >= 2) {
          updated.initials = (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
        } else if (parts[0]?.length >= 2) {
          updated.initials = parts[0].slice(0, 2).toUpperCase();
        }
      }
      return updated;
    });
  };

  const handleDayToggle = (day) => {
    setFormData((prev) => {
      const current = prev.workingDays || [];
      const updated = current.includes(day)
        ? current.filter((d) => d !== day)
        : [...current, day];
      return { ...prev, workingDays: updated };
    });
  };

  const handleHoursChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      workingHours: {
        ...(prev.workingHours || { start: "09:00", end: "15:00" }),
        [name]: value,
      },
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      await siteAlert({ title: "Missing Field", message: "Doctor Name is required.", type: "warning" });
      return;
    }
    if (!formData.role.trim()) {
      await siteAlert({ title: "Missing Field", message: "Hospital Role is required.", type: "warning" });
      return;
    }
    if (!formData.education.trim()) {
      await siteAlert({ title: "Missing Field", message: "Education is required.", type: "warning" });
      return;
    }
    if (!formData.loginEmail.trim()) {
      await siteAlert({ title: "Missing Field", message: "Login Email is required.", type: "warning" });
      return;
    }
    // Password is required only when CREATING a doctor (a Firebase Auth
    // account is created with it). When editing, leaving it blank keeps the
    // doctor's current password — passwords live only in Firebase Auth and
    // are never read back into this form.
    if (!initialData && !formData.loginPassword.trim()) {
      await siteAlert({ title: "Missing Field", message: "Login Password is required.", type: "warning" });
      return;
    }
    if (!formData.workingDays || formData.workingDays.length === 0) {
      await siteAlert({ title: "Missing Field", message: "At least one Working Day must be selected.", type: "warning" });
      return;
    }
    if (!formData.workingHours?.start || !formData.workingHours?.end) {
      await siteAlert({ title: "Missing Field", message: "Working Hours (Start and End time) are required.", type: "warning" });
      return;
    }

    // Compute initials fallback if empty
    let finalInitials = formData.initials;
    if (!finalInitials || !finalInitials.trim()) {
      const parts = formData.name.trim().replace(/^Dr\.\s*/i, "").split(" ");
      if (parts.length >= 2) {
        finalInitials = (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
      } else if (parts[0]?.length >= 2) {
        finalInitials = parts[0].slice(0, 2).toUpperCase();
      } else {
        finalInitials = "DR";
      }
    }

    onSave({
      ...formData,
      displayOrder: formData.displayOrder !== "" && formData.displayOrder !== null ? Number(formData.displayOrder) : null,
      initials: finalInitials,
    });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Top Header Navigation */}
      <div className="flex items-center justify-between border-b border-[var(--line)] pb-4">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/doctors"
            className="p-2 rounded-xl bg-white border border-[var(--line)] text-[#2B1F1A] hover:bg-[var(--fog)] transition-all"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-extrabold text-[#2B1F1A] tracking-tight">
              {title}
            </h1>
            <p className="text-xs font-semibold text-[var(--slate)] mt-0.5">
              Fill in all doctor credentials and upload a photo for the public doctor profile card.
            </p>
          </div>
        </div>
      </div>

      {/* Form Container */}
      <form onSubmit={handleSubmit} className="bg-white rounded-3xl p-6 sm:p-8 border border-[var(--line)] shadow-sm space-y-6">
        
        {/* Photo Picker & Frame Configuration Section */}
        <div className="p-5 rounded-2xl bg-[var(--fog)]/70 border border-[var(--line)] space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
            <div className="lg:col-span-2 space-y-4">
              <ImagePicker
                label="Doctor Photograph (Uploaded to ImgBB)"
                value={formData.photoUrl}
                onChange={(url) => setFormData((prev) => ({ ...prev, photoUrl: url }))}
              />

              {/* Photo Frame Color Selection */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block">
                  Photo Frame Color *
                </label>
                <div className="flex items-center gap-3">
                  <label
                    className={`flex-1 flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl border text-xs font-extrabold cursor-pointer transition-all ${
                      formData.frameColor === "black" || !formData.frameColor
                        ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                        : "bg-white text-slate-700 border-[var(--line)] hover:border-slate-300"
                    }`}
                  >
                    <input
                      type="radio"
                      name="frameColor"
                      value="black"
                      checked={formData.frameColor === "black" || !formData.frameColor}
                      onChange={handleChange}
                      className="sr-only"
                    />
                    <span className="w-3.5 h-3.5 rounded-full bg-slate-900 border border-white shrink-0 shadow-xs" />
                    <span>Black Frame (Default)</span>
                  </label>

                  <label
                    className={`flex-1 flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl border text-xs font-extrabold cursor-pointer transition-all ${
                      formData.frameColor === "red"
                        ? "bg-red-600 text-white border-red-600 shadow-sm"
                        : "bg-white text-slate-700 border-[var(--line)] hover:border-slate-300"
                    }`}
                  >
                    <input
                      type="radio"
                      name="frameColor"
                      value="red"
                      checked={formData.frameColor === "red"}
                      onChange={handleChange}
                      className="sr-only"
                    />
                    <span className="w-3.5 h-3.5 rounded-full bg-red-600 border border-white shrink-0 shadow-xs" />
                    <span>Red Frame</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Live Frame Preview */}
            <div className="flex flex-col items-center justify-center p-3 bg-white rounded-xl border border-[var(--line)]">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                Live Frame Preview
              </span>
              <DoctorPhotoFrame
                doctor={formData}
                frameColor={formData.frameColor}
                size="sm"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Mark as Consultant Toggle */}
          <div className="bg-[var(--fog)] p-4 rounded-2xl border border-[var(--line)] flex items-center justify-between gap-4 md:col-span-2 shadow-xs">
            <div className="space-y-0.5">
              <label htmlFor="isConsultant" className="text-xs font-extrabold text-[#2B1F1A] uppercase tracking-wider block cursor-pointer">
                Mark as Consultant Doctor
              </label>
              <p className="text-xs font-semibold text-slate-500">
                Controls whether a &quot;Book Consultant&quot; button shows on their card AND whether they appear as a selectable option in appointment booking forms.
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                id="isConsultant"
                name="isConsultant"
                checked={!!formData.isConsultant}
                onChange={handleChange}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[var(--iris)]" />
            </label>
          </div>

          {/* Full Name */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block">
              Doctor Full Name *
            </label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder=""
              required
              className="w-full bg-[var(--fog)] border border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20 rounded-xl px-4 py-3 text-sm text-[#2B1F1A] font-semibold focus:outline-none focus:ring-4 transition-all"
            />
          </div>

          <UrduField
            label="Doctor Full Name (Urdu)"
            name="nameUr"
            value={formData.nameUr}
            onChange={handleChange}
            englishValue={formData.name}
          />

          {/* Role */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block">
              Hospital Role / Designation
            </label>
            <input
              type="text"
              name="role"
              value={formData.role}
              onChange={handleChange}
              placeholder=""
              className="w-full bg-[var(--fog)] border border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20 rounded-xl px-4 py-3 text-sm text-[#2B1F1A] font-semibold focus:outline-none focus:ring-4 transition-all"
            />
          </div>

          <UrduField
            label="Hospital Role / Designation (Urdu)"
            name="roleUr"
            value={formData.roleUr}
            onChange={handleChange}
            englishValue={formData.role}
          />

          {/* Specialty */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block">
              Specialty Sub-Field
            </label>
            <input
              type="text"
              name="specialty"
              value={formData.specialty}
              onChange={handleChange}
              placeholder=""
              className="w-full bg-[var(--fog)] border border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20 rounded-xl px-4 py-3 text-sm text-[#2B1F1A] font-semibold focus:outline-none focus:ring-4 transition-all"
            />
          </div>

          <UrduField
            label="Specialty Sub-Field (Urdu)"
            name="specialtyUr"
            value={formData.specialtyUr}
            onChange={handleChange}
            englishValue={formData.specialty}
          />

          {/* Education */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block">
              Medical Education / Degree
            </label>
            <input
              type="text"
              name="education"
              value={formData.education}
              onChange={handleChange}
              placeholder=""
              className="w-full bg-[var(--fog)] border border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20 rounded-xl px-4 py-3 text-sm text-[#2B1F1A] font-semibold focus:outline-none focus:ring-4 transition-all"
            />
          </div>

          <UrduField
            label="Medical Education / Degree (Urdu)"
            name="educationUr"
            value={formData.educationUr}
            onChange={handleChange}
            englishValue={formData.education}
          />

          {/* Fellowship */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block">
              Fellowship Training
            </label>
            <input
              type="text"
              name="fellowship"
              value={formData.fellowship}
              onChange={handleChange}
              placeholder=""
              className="w-full bg-[var(--fog)] border border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20 rounded-xl px-4 py-3 text-sm text-[#2B1F1A] font-semibold focus:outline-none focus:ring-4 transition-all"
            />
          </div>

          <UrduField
            label="Fellowship Training (Urdu)"
            name="fellowshipUr"
            value={formData.fellowshipUr}
            onChange={handleChange}
            englishValue={formData.fellowship}
          />

          {/* PMDC Number */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block">
              PMDC Registration No.
            </label>
            <input
              type="text"
              name="pmdcNo"
              value={formData.pmdcNo}
              onChange={handleChange}
              placeholder=""
              className="w-full bg-[var(--fog)] border border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20 rounded-xl px-4 py-3 text-sm text-[#2B1F1A] font-semibold focus:outline-none focus:ring-4 transition-all"
            />
          </div>

          {/* Display Order */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider flex items-center justify-between">
              <span>Display Order (Position on Site)</span>
              <span className="text-[10px] text-[var(--iris)] font-extrabold lowercase">Lower numbers first</span>
            </label>
            <input
              type="number"
              name="displayOrder"
              min="1"
              value={formData.displayOrder}
              onChange={handleChange}
              placeholder=""
              className="w-full bg-[var(--fog)] border border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20 rounded-xl px-4 py-3 text-sm text-[#2B1F1A] font-semibold focus:outline-none focus:ring-4 transition-all"
            />
          </div>

          {/* Years of Experience */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block">
              Years of Experience (Optional)
            </label>
            <input
              type="number"
              name="experienceYears"
              min="0"
              value={formData.experienceYears}
              onChange={handleChange}
              placeholder="e.g. 15"
              className="w-full bg-[var(--fog)] border border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20 rounded-xl px-4 py-3 text-sm text-[#2B1F1A] font-semibold focus:outline-none focus:ring-4 transition-all"
            />
          </div>

          {/* Languages Spoken */}
          <div className="space-y-1.5 md:col-span-2">
            <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block">
              Languages Spoken (Optional, Comma-Separated)
            </label>
            <input
              type="text"
              name="languagesSpoken"
              value={formData.languagesSpoken}
              onChange={handleChange}
              placeholder="e.g. Urdu, English, Punjabi"
              className="w-full bg-[var(--fog)] border border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20 rounded-xl px-4 py-3 text-sm text-[#2B1F1A] font-semibold focus:outline-none focus:ring-4 transition-all"
            />
            {/* Quick Suggestion Pills */}
            <div className="flex items-center gap-1.5 pt-1 flex-wrap">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Quick Add:</span>
              {["Urdu", "English", "Punjabi", "Pashto", "Saraiki"].map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => {
                    setFormData((prev) => {
                      const current = (prev.languagesSpoken || "").trim();
                      if (!current) return { ...prev, languagesSpoken: lang };
                      const parts = current.split(",").map((s) => s.trim());
                      if (parts.includes(lang)) return prev;
                      return { ...prev, languagesSpoken: `${current}, ${lang}` };
                    });
                  }}
                  className="px-2.5 py-0.5 rounded-full bg-slate-100 hover:bg-[var(--iris)] hover:text-white text-slate-600 text-[11px] font-bold transition-colors cursor-pointer border border-slate-200"
                >
                  + {lang}
                </button>
              ))}
            </div>
          </div>


          <UrduField
            label="Languages Spoken (Urdu, Comma-Separated)"
            name="languagesSpokenUr"
            value={formData.languagesSpokenUr}
            onChange={handleChange}
            englishValue={formData.languagesSpoken}
            className="md:col-span-2"
          />

          {/* Structured Schedule Configuration Section */}
          <div className="md:col-span-2 p-5 rounded-2xl bg-[var(--fog)]/80 border border-[var(--line)] space-y-4">
            <div>
              <h3 className="text-xs font-extrabold text-[#2B1F1A] uppercase tracking-wider flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[var(--iris)]" /> Doctor Working Days & Hours (Required)
              </h3>
              <p className="text-xs text-[var(--slate)] mt-0.5 font-medium">
                Set doctor's official days & working hours. Sunday is permanently closed for appointments.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Working Days Checkboxes */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block">
                  Working Days * (Select Days)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {DAYS_OF_WEEK.map((day) => {
                    const isChecked = (formData.workingDays || []).includes(day);
                    return (
                      <label
                        key={day}
                        className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                          isChecked
                            ? "bg-white border-[var(--iris)] text-[var(--iris)] shadow-xs"
                            : "bg-white/50 border-[var(--line)] text-slate-500 hover:border-slate-300"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleDayToggle(day)}
                          className="w-4 h-4 rounded text-[var(--iris)] focus:ring-[var(--iris)]"
                        />
                        <span>{day.slice(0, 3)}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Working Hours Pickers */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block">
                  Working Hours * (Start & End Time)
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="text-[11px] font-bold text-slate-500 block mb-1">Start Time</span>
                    <input
                      type="time"
                      name="start"
                      value={formData.workingHours?.start || "09:00"}
                      onChange={handleHoursChange}
                      required
                      className="w-full bg-white border border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20 rounded-xl px-3 py-2.5 text-xs sm:text-sm font-semibold text-[#2B1F1A] focus:outline-none focus:ring-4 transition-all"
                    />
                  </div>
                  <div>
                    <span className="text-[11px] font-bold text-slate-500 block mb-1">End Time</span>
                    <input
                      type="time"
                      name="end"
                      value={formData.workingHours?.end || "15:00"}
                      onChange={handleHoursChange}
                      required
                      className="w-full bg-white border border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20 rounded-xl px-3 py-2.5 text-xs sm:text-sm font-semibold text-[#2B1F1A] focus:outline-none focus:ring-4 transition-all"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Metrics */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block">
              Track Record / Metrics Badge
            </label>
            <input
              type="text"
              name="metrics"
              value={formData.metrics}
              onChange={handleChange}
              placeholder=""
              className="w-full bg-[var(--fog)] border border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20 rounded-xl px-4 py-3 text-sm text-[#2B1F1A] font-semibold focus:outline-none focus:ring-4 transition-all"
            />
          </div>

          {/* Card Gradient Theme */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block">
              Card Avatar Gradient Accent
            </label>
            <select
              name="gradient"
              value={formData.gradient}
              onChange={handleChange}
              className="w-full bg-[var(--fog)] border border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20 rounded-xl px-4 py-3 text-sm text-[#2B1F1A] font-semibold focus:outline-none focus:ring-4 transition-all"
            >
              {GRADIENT_OPTIONS.map((g) => (
                <option key={g.value} value={g.value}>
                  {g.label}
                </option>
              ))}
            </select>
          </div>

          {/* Initials */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block">
              Fallback Initials (2 letters)
            </label>
            <input
              type="text"
              name="initials"
              value={formData.initials}
              onChange={handleChange}
              maxLength={3}
              placeholder=""
              className="w-full bg-[var(--fog)] border border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20 rounded-xl px-4 py-3 text-sm text-[#2B1F1A] font-semibold focus:outline-none focus:ring-4 transition-all"
            />
          </div>
        </div>

        {/* Account Credentials Section (Private for Doctor Login) */}
        <div className="p-5 rounded-2xl bg-[var(--fog)]/60 border border-[var(--line)] space-y-4">
          <div>
            <h3 className="text-sm font-extrabold text-[#2B1F1A] flex items-center gap-2">
              <Lock className="w-4 h-4 text-[var(--iris)]" /> Doctor Account Credentials
            </h3>
            <p className="text-xs text-[var(--slate)] mt-0.5 font-semibold">
              For doctor portal login authentication only. Passwords are stored securely by Firebase Auth — never in the database, never shown publicly.{initialData ? " Leave the password blank to keep the doctor's current password." : ""}
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block">
                Login Email
              </label>
              <input
                type="email"
                name="loginEmail"
                value={formData.loginEmail}
                onChange={handleChange}
                autoComplete="off"
                placeholder=""
                className="w-full bg-white border border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20 rounded-xl px-4 py-3 text-sm text-[#2B1F1A] font-semibold focus:outline-none focus:ring-4 transition-all"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block">
                Login Password
              </label>
              <input
                type="text"
                name="loginPassword"
                value={formData.loginPassword}
                onChange={handleChange}
                autoComplete="new-password"
                placeholder={initialData ? "Leave blank to keep current password" : "Password"}
                className="w-full bg-white border border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20 rounded-xl px-4 py-3 text-sm text-[#2B1F1A] font-semibold focus:outline-none focus:ring-4 transition-all"
              />
            </div>
          </div>
        </div>

        {/* Bio */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-[#2B1F1A] uppercase tracking-wider block">
            Doctor Bio & Overview
          </label>
          <textarea
            name="bio"
            value={formData.bio}
            onChange={handleChange}
            rows={4}
            placeholder=""
            className="w-full bg-[var(--fog)] border border-[var(--line)] focus:border-[var(--iris)] focus:ring-[var(--iris)]/20 rounded-xl px-4 py-3 text-sm text-[#2B1F1A] font-semibold focus:outline-none focus:ring-4 transition-all resize-none"
          />
        </div>

        <UrduField
          label="Doctor Bio & Overview (Urdu)"
          name="bioUr"
          value={formData.bioUr}
          onChange={handleChange}
          englishValue={formData.bio}
          rows={4}
        />

        {/* Form Footer Action */}
        <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
          <Link
            href="/admin/doctors"
            className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 transition-colors"
          >
            Cancel
          </Link>
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            type="submit"
            disabled={isSaving}
            className="flex items-center gap-2 bg-[#1E1433] hover:bg-[#2A1C47] text-white px-6 py-2.5 rounded-xl text-xs font-bold shadow-md hover:opacity-95 transition-opacity disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {isSaving ? "Saving Doctor..." : "Save Doctor Profile"}
          </motion.button>
        </div>
      </form>
    </div>
  );
}
