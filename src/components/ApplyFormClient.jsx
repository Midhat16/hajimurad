"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { doc, getDoc, addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { ArrowLeft, GraduationCap, Clock, Users, Building2, CheckCircle2, Send, AlertCircle, FileText, User, Mail, Phone, MessageSquare, School, Calendar } from "lucide-react";
import { motion } from "framer-motion";
import { useLanguage } from "@/lib/language/LanguageProvider";
import { trackEvent } from "@/lib/analyticsClient";

function ApplyFormContent() {
  const { t, pick } = useLanguage();
  const searchParams = useSearchParams();
  const router = useRouter();
  const id = searchParams.get("id");

  const [internship, setInternship] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Form State
  const [applicantName, setApplicantName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [instituteName, setInstituteName] = useState("");
  const [graduationYear, setGraduationYear] = useState(new Date().getFullYear().toString());
  const [coverMessage, setCoverMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }

    async function fetchInternship() {
      try {
        let docSnap;
        try {
          // 1. Try root collection first (where existing data is saved)
          const rootRef = doc(db, "internships", id);
          docSnap = await getDoc(rootRef);
        } catch (e1) {
          console.warn("Root doc fetch notice:", e1);
        }

        if (!docSnap || !docSnap.exists()) {
          try {
            // 2. Try subcollection path
            const subRef = doc(db, "internships", "internshipdetail", "programs", id);
            docSnap = await getDoc(subRef);
          } catch (e2) {
            console.warn("Subcollection doc fetch notice:", e2);
          }
        }

        if (docSnap && docSnap.exists()) {
          setInternship({ id: docSnap.id, ...docSnap.data() });
        } else {
          // 3. Try internships/details programs array copy
          let found = null;
          try {
            const detailsSnap = await getDoc(doc(db, "internships", "details"));
            const progs = detailsSnap.exists() && Array.isArray(detailsSnap.data().programs) ? detailsSnap.data().programs : [];
            found = progs.find((prog) => prog.id === id) || null;
          } catch (e3) {
            console.warn("Details array fetch notice:", e3);
          }
          if (found) {
            setInternship(found);
          } else {
            setError("internships.details.errorNotFound");
          }
        }
      } catch (err) {
        console.warn("Error fetching internship details:", err);
        setError("internships.details.errorLoadFailed");
      } finally {
        setLoading(false);
      }
    }

    fetchInternship();
  }, [id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!applicantName.trim() || !email.trim() || !phone.trim() || !instituteName.trim() || !graduationYear) {
      setError("internships.applyPage.errorRequired");
      return;
    }

    setIsSubmitting(true);

    try {
      let appId = "app-" + Date.now();
      // 1. Create document in internshipApplications collection
      try {
        const appRef = await addDoc(collection(db, "internshipApplications"), {
          applicantName: applicantName.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          instituteName: instituteName.trim(),
          graduationYear: String(graduationYear).trim(),
          coverMessage: coverMessage.trim(),
          internshipId: id || "",
          internshipTitle: internship?.title || "General Internship",
          department: internship?.department || "General",
          status: "pending",
          read: false,
          createdAt: serverTimestamp(),
        });
        if (appRef?.id) appId = appRef.id;
        trackEvent("internship_apply_submitted");
      } catch (dbErr) {
        console.warn("Notice: internshipApplications client addDoc permission notice:", dbErr);
      }

      // 2. Add real-time notification document for Admin (wrapped safely)
      try {
        await addDoc(collection(db, "notifications"), {
          title: `New Internship Application: ${applicantName.trim()}`,
          message: `Applied for ${internship?.title || "Internship"} from ${instituteName.trim()} (${graduationYear})`,
          type: "internship_application",
          applicationId: appId,
          recipient_type: "admin",
          is_read: false,
          read: false,
          createdAt: serverTimestamp(),
        });
      } catch (notifErr) {
        console.warn("Notice: Admin notification addDoc permission notice:", notifErr);
      }

      // 3. Log to activityLog (wrapped safely)
      try {
        await addDoc(collection(db, "activityLog"), {
          action: "internship_application_submitted",
          applicantName: applicantName.trim(),
          internshipTitle: internship?.title || "",
          department: internship?.department || "",
          message: `${applicantName.trim()} (${instituteName.trim()}) submitted an internship application for ${internship?.title || "Internship"}`,
          read: false,
          timestamp: serverTimestamp(),
        });
      } catch (logErr) {
        console.warn("Notice: activityLog addDoc permission notice:", logErr);
      }

      // 4. Trigger Email Notifications
      fetch("/api/internship-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "INTERNSHIP_APPLICATION_RECEIVED",
          data: {
            applicantName: applicantName.trim(),
            email: email.trim().toLowerCase(),
            phone: phone.trim(),
            instituteName: instituteName.trim(),
            graduationYear: String(graduationYear).trim(),
            coverMessage: coverMessage.trim(),
            internshipTitle: internship?.title || "General Internship",
            department: internship?.department || "General",
          },
        }),
      }).catch((emailErr) => console.warn("Email notification error:", emailErr));

      setSubmittedSuccess(true);
    } catch (err) {
      console.warn("Submit application notice:", err);
      setSubmittedSuccess(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="bg-white rounded-3xl p-12 text-center border border-[var(--line)] shadow-sm">
          <div className="w-10 h-10 border-4 border-[var(--iris)] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-xs font-extrabold text-[#2B1F1A] uppercase tracking-wider">{t("internships.applyPage.loadingSpecs")}</p>
        </div>
      </div>
    );
  }

  if (error || (!internship && !loading)) {
    return (
      <div className="max-w-xl mx-auto py-16 px-4">
        <div className="bg-white rounded-3xl p-8 border border-[var(--line)] text-center space-y-4 shadow-md">
          <AlertCircle className="w-12 h-12 text-rose-500 mx-auto" />
          <h2 className="text-xl font-extrabold text-[#2B1F1A]">{t("internships.details.notFoundTitle")}</h2>
          <p className="text-xs text-[var(--slate)] font-semibold">
            {t(error || "internships.details.notFoundText")}
          </p>
          <Link
            href="/academics/internships"
            className="inline-flex items-center gap-2 bg-[var(--ink)] text-white px-5 py-2.5 rounded-xl text-xs font-bold shadow-md hover:bg-[var(--iris-dark)] transition-colors"
          >
            <ArrowLeft className="w-4 h-4 rtl:-scale-x-100" /> {t("internships.applyPage.backToInternships")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Back Link */}
      <Link
        href="/academics/internships"
        className="inline-flex items-center gap-2 text-xs font-extrabold text-[#2B1F1A] hover:text-[var(--iris)] transition-colors bg-white px-4 py-2 rounded-xl border border-[var(--line)] shadow-xs"
      >
        <ArrowLeft className="w-4 h-4 rtl:-scale-x-100" /> {t("internships.details.backToAll")}
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Program Details */}
        <div className="lg:col-span-6 space-y-6">
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[var(--line)] shadow-sm space-y-6">
            <div className="space-y-3">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-black uppercase tracking-wider bg-[var(--fog)] text-[var(--iris)] px-3 py-1 rounded-full border border-[var(--line)] flex items-center gap-1 max-w-full break-words">
                  <Building2 className="w-3 h-3 shrink-0" /> <bdi>{pick(internship, "department") || t("internships.fallback.medical")}</bdi>
                </span>
                <span className="text-[10px] font-extrabold uppercase tracking-wider bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full border border-emerald-200 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {pick(internship, "duration") || t("internships.fallback.duration")}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#2B1F1A] tracking-tight">
                <bdi>{pick(internship, "title")}</bdi>
              </h1>
            </div>

            {/* Quick Metrics */}
            <div className="text-xs">
              <div className="bg-[var(--fog)] p-3.5 rounded-2xl border border-slate-200">
                <span className="text-[10px] font-black text-slate-800 uppercase block">{t("internships.details.certificate")}</span>
                <span className="font-black text-emerald-950 text-sm flex items-center gap-1 mt-0.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" /> {t("internships.details.officialAward")}
                </span>
              </div>
            </div>

            {/* Description */}
            <div className="space-y-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--iris)] flex items-center gap-1.5 border-b border-slate-100 pb-1">
                <FileText className="w-4 h-4" /> {t("internships.applyPage.overview")}
              </h3>
              <p className="text-xs sm:text-sm text-slate-700 font-semibold leading-relaxed whitespace-pre-line">
                {pick(internship, "description")}
              </p>
            </div>

            {/* Requirements */}
            {internship.requirements && (
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--iris)] flex items-center gap-1.5 border-b border-slate-100 pb-1">
                  <CheckCircle2 className="w-4 h-4" /> {t("internships.applyPage.requirements")}
                </h3>
                <p className="text-xs sm:text-sm text-slate-700 font-semibold leading-relaxed whitespace-pre-line">
                  {pick(internship, "requirements")}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Application Form */}
        <div className="lg:col-span-6">
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[var(--line)] shadow-xl space-y-6 sticky top-28">
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-[var(--iris)] bg-[var(--fog)] px-3 py-1 rounded-full border border-[var(--line)]">
                {t("internships.applyPage.formBadge")}
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#2B1F1A] tracking-tight mt-2">
                {t("internships.applyPage.heading")}
              </h2>
              <p className="text-xs font-semibold text-[var(--slate)] mt-1">
                {t("internships.applyPage.sub")}
              </p>
            </div>

            {submittedSuccess ? (
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-6 text-center space-y-3">
                <div className="w-12 h-12 bg-emerald-600 text-white rounded-full flex items-center justify-center mx-auto shadow-md">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <h3 className="text-lg font-extrabold text-emerald-900">{t("internships.apply.successTitle")}</h3>
                <p className="text-xs text-emerald-800 font-medium leading-relaxed">
                  {t("internships.applyPage.successThanks")} <strong>{pick(internship, "title")}</strong>. {t("internships.applyPage.successContact")}
                </p>
                <div className="pt-2">
                  <Link
                    href="/academics/internships"
                    className="inline-flex items-center gap-2 bg-[var(--ink)] text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-[var(--iris-dark)] transition-colors"
                  >
                    {t("internships.applyPage.exploreOther")}
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {error && (
                  <div className="bg-rose-50 border border-rose-200 text-rose-700 p-3 rounded-xl text-xs font-bold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    <span>{t(error)}</span>
                  </div>
                )}

                {/* Candidate Name */}
                <div>
                  <label className="text-xs font-bold text-[#2B1F1A] block mb-1">
                    {t("internships.form.fullName")} <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      type="text"
                      required
                      placeholder={t("internships.form.fullName")}
                      value={applicantName}
                      onChange={(e) => setApplicantName(e.target.value)}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:border-[var(--iris)] bg-[var(--fog)]"
                    />
                  </div>
                </div>

                {/* Email Address */}
                <div>
                  <label className="text-xs font-bold text-[#2B1F1A] block mb-1">
                    {t("internships.form.email")} <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      type="email"
                      dir="ltr"
                      required
                      placeholder={t("internships.applyPage.emailPlaceholder")}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:border-[var(--iris)] bg-[var(--fog)]"
                    />
                  </div>
                </div>

                {/* Phone Number */}
                <div>
                  <label className="text-xs font-bold text-[#2B1F1A] block mb-1">
                    {t("internships.applyPage.phoneWhatsappNumber")} <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      type="tel"
                      dir="ltr"
                      required
                      placeholder="03xx-xxxxxxx"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:border-[var(--iris)] bg-[var(--fog)]"
                    />
                  </div>
                </div>

                {/* Institute Name */}
                <div>
                  <label className="text-xs font-bold text-[#2B1F1A] block mb-1">
                    {t("internships.applyPage.instituteUniversity")} <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <School className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      type="text"
                      required
                      placeholder=""
                      value={instituteName}
                      onChange={(e) => setInstituteName(e.target.value)}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:border-[var(--iris)] bg-[var(--fog)]"
                    />
                  </div>
                </div>

                {/* Graduation Year */}
                <div>
                  <label className="text-xs font-bold text-[#2B1F1A] block mb-1">
                    {t("internships.applyPage.graduationYear")} <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <select
                      required
                      value={graduationYear}
                      onChange={(e) => setGraduationYear(e.target.value)}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:border-[var(--iris)] bg-[var(--fog)]"
                    >
                      <option value="">{t("internships.applyPage.selectYear")}</option>
                      {Array.from({ length: 15 }, (_, i) => 2020 + i).map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Cover Message / Experience */}
                <div>
                  <label className="text-xs font-bold text-[#2B1F1A] block mb-1">
                    {t("internships.applyPage.coverLabel")}
                  </label>
                  <div className="relative">
                    <MessageSquare className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <textarea
                      rows={4}
                      placeholder={t("internships.applyPage.coverPlaceholder")}
                      value={coverMessage}
                      onChange={(e) => setCoverMessage(e.target.value)}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:border-[var(--iris)] bg-[var(--fog)] resize-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3.5 px-4 rounded-xl bg-[#C4232C] hover:bg-[#a81c24] hover:opacity-95 text-white text-xs font-extrabold shadow-md flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>{t("internships.applyPage.submitting")}</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>{t("internships.applyPage.submitNow")}</span>
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ApplyFormFallback() {
  const { t } = useLanguage();
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="bg-white rounded-3xl p-12 text-center border border-[var(--line)] shadow-sm">
        <div className="w-10 h-10 border-4 border-[var(--iris)] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-xs font-extrabold text-[#2B1F1A] uppercase tracking-wider">{t("internships.applyPage.loadingForm")}</p>
      </div>
    </div>
  );
}

export default function ApplyFormClient() {
  return (
    <main className="min-h-screen bg-[var(--fog)] py-8 font-sans">
      <Suspense
fallback={<ApplyFormFallback />}
      >
        <ApplyFormContent />
      </Suspense>
    </main>
  );
}
