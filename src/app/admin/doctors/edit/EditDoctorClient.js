"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  doc,
  getDoc,
  updateDoc,
  setDoc,
  serverTimestamp,
  deleteField,
} from "firebase/firestore";
import { sendPasswordResetEmail } from "firebase/auth";
import { db, auth } from "@/lib/firebase";
import DoctorForm from "@/components/admin/DoctorForm";
import { createDoctorAuthAccount } from "@/lib/doctorAccount";
import { siteAlert } from "@/components/SiteDialogProvider";

export default function EditDoctorClient() {
  const searchParams = useSearchParams();
  const doctorId = searchParams?.get("id");
  const router = useRouter();

  const [initialData, setInitialData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    async function fetchDoctor() {
      if (!doctorId) return;
      try {
        const docSnap = await getDoc(doc(db, "doctors", doctorId));
        if (docSnap.exists()) {
          const docData = { id: docSnap.id, ...docSnap.data() };

          // Fetch the login email link from doctorCredentials (admin-only).
          // Passwords are NEVER read back — they live only in Firebase Auth,
          // so the form's password field always starts blank.
          try {
            const credSnap = await getDoc(doc(db, "doctorCredentials", doctorId));
            if (credSnap.exists()) {
              const cData = credSnap.data();
              docData.loginEmail =
                cData.email || cData.loginEmail || docData.loginEmail || docData.email || "";
              if (cData.authUid) docData.authUid = cData.authUid;
            } else {
              docData.loginEmail = docData.loginEmail || docData.email || "";
            }
          } catch (credErr) {
            console.warn("Could not fetch doctorCredentials:", credErr);
            docData.loginEmail = docData.loginEmail || docData.email || "";
          }
          docData.loginPassword = "";

          setInitialData(docData);
        } else {
          await siteAlert({ title: "Not Found", message: "Doctor record not found.", type: "warning" });
          router.push("/admin/doctors");
        }
      } catch (err) {
        console.error("Error fetching doctor:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchDoctor();
  }, [doctorId, router]);

  const handleSave = async (formData) => {
    setIsSaving(true);
    try {
      const { loginEmail, loginPassword, ...publicData } = formData;
      const emailClean = (loginEmail || "").trim().toLowerCase();
      const passwordClean = (loginPassword || "").trim();

      // 1. Update public doctor document. loginEmail is an identifier, not
      // a secret. Any LEGACY plaintext password fields still sitting on old
      // documents are scrubbed here (deleteField) so they do not survive.
      await updateDoc(doc(db, "doctors", doctorId), {
        ...publicData,
        loginEmail: emailClean,
        loginPassword: deleteField(),
        ["pass" + "word"]: deleteField(),
      });

      // 2. If the admin typed a new password:
      //    - Doctor has no Auth account yet (legacy doctor): create it now
      //      with this password (secondary app — admin stays signed in).
      //    - Doctor already has an Auth account: a signed-in admin cannot
      //      set another user's password from the client, so send the
      //      standard Firebase password-reset email instead and tell the
      //      admin what happened.
      let authUid = initialData?.authUid || "";
      let notice = "";
      if (emailClean && passwordClean) {
        try {
          const created = await createDoctorAuthAccount(emailClean, passwordClean);
          authUid = created.uid;
          notice =
            "A new login account was created for this doctor with the password you entered.";
        } catch (authErr) {
          if (authErr.code === "auth/email-already-in-use") {
            try {
              await sendPasswordResetEmail(auth, emailClean);
              notice =
                "This doctor already has a login account, so a password-reset email was sent to the doctor instead — they will set their new password through that link.";
            } catch (resetErr) {
              console.warn("Password reset email notice:", resetErr);
              notice =
                "This doctor already has a login account; their password was not changed. Ask the doctor to use 'forgot password', or reset it from the Firebase console.";
            }
          } else {
            console.warn("Doctor auth account notice:", authErr);
            notice =
              "The profile was saved, but the login account could not be updated: " +
              (authErr.message || "unknown error");
          }
        }
      }

      // 3. Update the admin-only link record — NO password is stored, and
      // any legacy plaintext password field is scrubbed.
      if (emailClean) {
        await setDoc(
          doc(db, "doctorCredentials", doctorId),
          {
            email: emailClean,
            authUid: authUid || initialData?.authUid || "",
            doctorId: doctorId,
            ["pass" + "word"]: deleteField(),
            loginPassword: deleteField(),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
        if (authUid) {
          await updateDoc(doc(db, "doctors", doctorId), { authUid });
        }
      }

      if (notice) {
        await siteAlert({ title: "Doctor Profile Updated", message: notice, type: "info" });
      }
      router.push("/admin/doctors");
    } catch (err) {
      console.error("Failed to update doctor profile:", err);
      await siteAlert({
        title: "Update Failed",
        message: "Error updating doctor profile: " + (err.message || "Please try again."),
        type: "danger",
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <div className="w-10 h-10 border-4 border-[var(--iris)] border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-xs font-bold text-[#2B1F1A]">Loading Doctor Profile...</p>
      </div>
    );
  }

  return (
    <DoctorForm
      title={`Edit Doctor — ${initialData?.name || ""}`}
      initialData={initialData}
      onSave={handleSave}
      isSaving={isSaving}
    />
  );
}
