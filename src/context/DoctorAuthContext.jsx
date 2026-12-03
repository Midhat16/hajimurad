"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, signOut as firebaseSignOut } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";

const DoctorAuthContext = createContext({
  doctorUser: null,
  doctorProfile: null,
  doctorId: null,
  loading: true,
  isDoctorAuthorized: false,
  setDoctorSession: (id) => {},
  logoutDoctor: async () => {},
});

export function DoctorAuthProvider({ children }) {
  const [doctorUser, setDoctorUser] = useState(null);
  const [doctorId, setDoctorId] = useState(null);
  const [doctorProfile, setDoctorProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  // Initialize doctorId from localStorage
  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedId = localStorage.getItem("activeDoctorId");
      if (savedId) {
        setDoctorId(savedId);
      }
    }
  }, []);

  // Listen to Firebase Auth and fetch Doctor Profile
  useEffect(() => {
    let unsubProfile = null;

    const unsubAuth = onAuthStateChanged(auth, async (currentUser) => {
      setDoctorUser(currentUser);

      const activeId = doctorId || (typeof window !== "undefined" ? localStorage.getItem("activeDoctorId") : null);

      if (currentUser && activeId) {
        try {
          unsubProfile = onSnapshot(
            doc(db, "doctors", activeId),
            (docSnap) => {
              if (docSnap.exists()) {
                const profileData = { id: docSnap.id, ...docSnap.data() };
                // If this stored doctorId belongs to a DIFFERENT account
                // than the signed-in user, drop the stored session instead
                // of trusting localStorage.
                const belongsToUser =
                  (profileData.authUid && profileData.authUid === currentUser.uid) ||
                  (profileData.loginEmail &&
                    currentUser.email &&
                    profileData.loginEmail.toLowerCase() ===
                      currentUser.email.toLowerCase());
                if (belongsToUser) {
                  setDoctorProfile(profileData);
                } else {
                  setDoctorProfile(null);
                  setDoctorId(null);
                  if (typeof window !== "undefined") {
                    localStorage.removeItem("activeDoctorId");
                  }
                }
              } else {
                setDoctorProfile(null);
              }
              setLoading(false);
            },
            (err) => {
              console.warn("Doctor profile subscription warning:", err);
              setLoading(false);
            }
          );
        } catch (err) {
          console.warn("Error setting up doctor profile listener:", err);
          setLoading(false);
        }
      } else {
        setDoctorProfile(null);
        setLoading(false);
      }
    });

    return () => {
      unsubAuth();
      if (unsubProfile) unsubProfile();
    };
  }, [doctorId]);

  const setDoctorSession = (id) => {
    setDoctorId(id);
    if (typeof window !== "undefined") {
      if (id) {
        localStorage.setItem("activeDoctorId", id);
      } else {
        localStorage.removeItem("activeDoctorId");
      }
    }
  };

  const logoutDoctor = async () => {
    await firebaseSignOut(auth);
    setDoctorUser(null);
    setDoctorId(null);
    setDoctorProfile(null);
    if (typeof window !== "undefined") {
      localStorage.removeItem("activeDoctorId");
    }
  };

  // STRENGTHENED GUARD: previously any signed-in user with ANY value in
  // localStorage "activeDoctorId" counted as that doctor. Now the stored
  // doctor profile must actually belong to the signed-in Firebase Auth
  // user — its authUid must equal the user's uid, or its loginEmail must
  // equal the user's email. Forging localStorage alone no longer works.
  const profileMatchesUser =
    !!doctorUser &&
    !!doctorProfile &&
    ((doctorProfile.authUid && doctorProfile.authUid === doctorUser.uid) ||
      (doctorProfile.loginEmail &&
        doctorUser.email &&
        doctorProfile.loginEmail.toLowerCase() === doctorUser.email.toLowerCase()));

  const isDoctorAuthorized = !!doctorUser && !!doctorId && profileMatchesUser;


  return (
    <DoctorAuthContext.Provider
      value={{
        doctorUser,
        doctorProfile,
        doctorId,
        loading,
        isDoctorAuthorized,
        setDoctorSession,
        logoutDoctor,
      }}
    >
      {children}
    </DoctorAuthContext.Provider>
  );
}

export function useDoctorAuth() {
  return useContext(DoctorAuthContext);
}
