"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { collection, addDoc, doc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import DoctorForm from "@/components/admin/DoctorForm";
import { createDoctorAuthAccount } from "@/lib/doctorAccount";
import { siteAlert } from "@/components/SiteDialogProvider";

export default function NewDoctorPage() {
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async (formData) => {
    setIsSaving(true);
    try {
      const { loginEmail, loginPassword, ...publicData } = formData;
      const emailClean = (loginEmail || "").trim().toLowerCase();
      const passwordClean = (loginPassword || "").trim();

      // 1. Create the doctor's Firebase Auth account FIRST (via a secondary
      // app instance, so the admin stays signed in). The password lives
      // only in Firebase Auth — it is NEVER stored in Firestore.
      let authUid = "";
      if (emailClean && passwordClean) {
        try {
          const created = await createDoctorAuthAccount(emailClean, passwordClean);
          authUid = created.uid;
        } catch (authErr) {
          if (authErr.code === "auth/email-already-in-use") {
            // A login account already exists for this email (e.g. a legacy
            // doctor being re-added). Keep the profile creation going; the
            // account is linked by email at login time.
            console.warn(
              "A Firebase Auth account already exists for this doctor email; linking by email."
            );
          } else {
            await siteAlert({
              title: "Login Account Error",
              message:
                "Could not create the doctor's login account: " +
                (authErr.message || "Please try again."),
              type: "danger",
            });
            setIsSaving(false);
            return;
          }
        }
      }

      // 2. Add public doctor document to "doctors" collection.
      // loginEmail / authUid are identifiers (not secrets) used to link the
      // signed-in Auth user to this profile at login.
      const docRef = await addDoc(collection(db, "doctors"), {
        ...publicData,
        loginEmail: emailClean,
        authUid,
        order: Date.now(),
        createdAt: serverTimestamp(),
      });

      // 3. Link record in "doctorCredentials" — admin-only collection
      // (Firestore rules). Contains NO password, only the email/uid link.
      if (emailClean) {
        await setDoc(doc(db, "doctorCredentials", docRef.id), {
          email: emailClean,
          authUid,
          doctorId: docRef.id,
          createdAt: serverTimestamp(),
        });
      }

      router.push("/admin/doctors");
    } catch (err) {
      console.error("Failed to add doctor to Firestore:", err);
      await siteAlert({
        title: "Save Failed",
        message: "Error adding doctor profile: " + (err.message || "Please try again."),
        type: "danger",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <DoctorForm
      title="Add New Doctor"
      onSave={handleSave}
      isSaving={isSaving}
    />
  );
}
