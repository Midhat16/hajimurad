"use client";

import { initializeApp, deleteApp } from "firebase/app";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signOut as secondarySignOut,
} from "firebase/auth";
import { app } from "@/lib/firebase";

/**
 * Creates a Firebase Auth account for a doctor WITHOUT disturbing the
 * admin's own signed-in session: the account is created through a
 * throwaway secondary Firebase app instance, which is signed out and
 * deleted immediately afterwards.
 *
 * Doctor passwords live ONLY in Firebase Auth — they are never written to
 * Firestore (previously they were stored in plaintext in the publicly
 * readable `doctorCredentials` / `doctors` collections).
 *
 * Returns { uid } on success. Throws the Firebase error otherwise
 * (e.g. auth/email-already-in-use when the doctor already has an account).
 */
export async function createDoctorAuthAccount(email, password) {
  const secondaryApp = initializeApp(
    app.options,
    `doctor-account-${Date.now()}`
  );
  try {
    const secondaryAuth = getAuth(secondaryApp);
    const credential = await createUserWithEmailAndPassword(
      secondaryAuth,
      email,
      password
    );
    const uid = credential.user.uid;
    try {
      await secondarySignOut(secondaryAuth);
    } catch {
      // best effort — the app instance is deleted right after anyway
    }
    return { uid };
  } finally {
    try {
      await deleteApp(secondaryApp);
    } catch {
      // best effort cleanup
    }
  }
}
