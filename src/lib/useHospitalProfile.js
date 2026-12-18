"use client";

import { useState, useEffect } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";

export const DEFAULT_HOSPITAL_PROFILE = {
  hospitalName: "Haji Murad Eye Hospital Trust Gujranwala",
  hospitalNameUr: "",
  logoUrl: "/images/logo.png",
};

// Brand lines for header/footer. English mode keeps the existing
// formatBrandName split. Urdu mode uses the admin-filled hospitalNameUr
// when present, otherwise the dictionary default Urdu name; Firestore
// data itself is never overwritten.
export function getLocalizedBrand(profile, lang, t) {
  if (lang === "ur") {
    const urduName = (profile?.hospitalNameUr || "").trim();
    if (urduName) {
      return { mainFirst: urduName, mainHighlight: "", sub: "", subLine1: "", subLine2: "" };
    }
    return {
      mainFirst: t("brand.main"),
      mainHighlight: "",
      sub: t("brand.sub"),
      subLine1: t("brand.sub"),
      subLine2: "",
    };
  }
  return formatBrandName(profile?.hospitalName);
}

// Full display name (copyright line, hero badge, alt text).
export function getLocalizedHospitalName(profile, lang, t) {
  if (lang === "ur") {
    return (profile?.hospitalNameUr || "").trim() || t("brand.full");
  }
  return profile?.hospitalName || DEFAULT_HOSPITAL_PROFILE.hospitalName;
}

export function formatBrandName(fullName) {
  const defaultRes = {
    mainFirst: "Haji",
    mainHighlight: "Murad",
    sub: "EYE HOSPITAL TRUST GUJRANWALA",
    subLine1: "Eye Hospital Trust",
    subLine2: "Gujranwala",
  };

  if (!fullName) return defaultRes;

  const cleanName = fullName.trim();
  if (!cleanName) return defaultRes;

  let mainPart = cleanName;
  let subPart = "Eye Hospital Trust Gujranwala";

  const suffixRegex = /^(.*?)\s+(eye\s+hospital\s+trust\s+gujranwala|eye\s+hospital\s+trust|trust\s+eye\s+hospital|eye\s+hospital|hospital\s+trust|hospital|clinic|center)$/i;
  const match = cleanName.match(suffixRegex);

  if (match) {
    mainPart = match[1].trim();
    subPart = match[2].trim();
  } else {
    const words = cleanName.split(/\s+/);
    if (words.length > 2) {
      mainPart = words.slice(0, -2).join(" ");
      subPart = words.slice(-2).join(" ");
    } else if (words.length === 2) {
      mainPart = words[0];
      subPart = words[1];
    } else {
      mainPart = cleanName;
      subPart = "";
    }
  }

  // If mainPart ends with "Eye" (case-insensitive), move "Eye" to subPart
  if (/\beye$/i.test(mainPart)) {
    mainPart = mainPart.replace(/\beye$/i, "").trim();
    if (!subPart.toUpperCase().includes("EYE")) {
      subPart = `Eye ${subPart}`.trim();
    }
  }

  let subLine1 = subPart;
  let subLine2 = "";
  const cityMatch = subPart.match(/^(.*?)\s+(gujranwala)$/i);
  if (cityMatch) {
    subLine1 = cityMatch[1].trim();
    subLine2 = cityMatch[2].trim();
  }

  const mainWords = mainPart.split(/\s+/).filter(Boolean);
  if (mainWords.length > 1) {
    const mainFirst = mainWords.slice(0, -1).join(" ");
    const mainHighlight = mainWords[mainWords.length - 1];
    return {
      mainFirst,
      mainHighlight,
      sub: subPart.toUpperCase(),
      subLine1,
      subLine2,
    };
  }

  return {
    mainFirst: mainPart,
    mainHighlight: "",
    sub: subPart.toUpperCase(),
    subLine1,
    subLine2,
  };
}

export function useHospitalProfile() {
  const [profile, setProfile] = useState(DEFAULT_HOSPITAL_PROFILE);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onSnapshot(
      doc(db, "siteContent", "profile"),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setProfile({
            hospitalName: data.hospitalName || DEFAULT_HOSPITAL_PROFILE.hospitalName,
            hospitalNameUr: data.hospitalNameUr || "",
            logoUrl: data.logoUrl || DEFAULT_HOSPITAL_PROFILE.logoUrl,
          });
        } else {
          setProfile(DEFAULT_HOSPITAL_PROFILE);
        }
        setLoading(false);
      },
      (err) => {
        console.error("Error subscribing to hospital profile:", err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  return { profile, loading };
}
