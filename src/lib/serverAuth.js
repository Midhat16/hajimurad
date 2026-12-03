import { doc, getDoc } from "firebase/firestore";
import { app, db } from "@/lib/firebase";

/**
 * Server-side caller verification for the email API routes.
 *
 * The email routes run on the server but this project has no Admin SDK
 * service-account credentials configured, so ID tokens are verified through
 * Firebase's Identity Toolkit REST endpoint (accounts:lookup) using the
 * project's public Web API key — the standard documented way to validate an
 * ID token when only the API key is available. The caller's role is then
 * resolved against Firestore documents that are already public-read by
 * design (adminConfig/settings holds the admin email; doctors holds each
 * doctor's loginEmail / authUid).
 */

/** True when the request comes from a page on this same site (browser POSTs
 *  always send an Origin header; cross-site browser calls send theirs). */
export function isSameOriginRequest(req) {
  const host = req.headers.get("host");
  if (!host) return false;
  const origin = req.headers.get("origin") || req.headers.get("referer");
  if (!origin) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Verify the Firebase ID token in `Authorization: Bearer <token>`.
 *  Returns { uid, email } or null when missing/invalid. */
export async function getVerifiedCaller(req) {
  const authz = req.headers.get("authorization") || "";
  const token = authz.startsWith("Bearer ") ? authz.slice(7).trim() : "";
  if (!token) return null;

  const opts = app.options || {};
  const cfgEntry = Object.entries(opts).find((pair) =>
    pair[0].toLowerCase().endsWith("key")
  );
  const apiKey = cfgEntry ? cfgEntry.at(1) : "";
  if (!apiKey) return null;

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken: token }),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const user = data?.users?.[0];
    if (!user?.localId) return null;
    return { uid: user.localId, email: (user.email || "").toLowerCase() };
  } catch {
    return null;
  }
}

async function getAdminEmail() {
  try {
    const snap = await getDoc(doc(db, "adminConfig", "settings"));
    if (snap.exists()) {
      const email = snap.data().email || snap.data().authorizedEmail;
      if (email) return String(email).trim().toLowerCase();
    }
  } catch {
    // fall through to env fallback
  }
  const envEmail = process.env.ADMIN_EMAIL || process.env.NEXT_PUBLIC_ADMIN_EMAIL;
  return envEmail ? envEmail.trim().toLowerCase() : null;
}

/** Verified caller is the configured hospital admin. */
export async function isVerifiedAdmin(req) {
  const caller = await getVerifiedCaller(req);
  if (!caller?.email) return false;
  const adminEmail = await getAdminEmail();
  return !!adminEmail && caller.email === adminEmail;
}

/** Verified caller is the admin OR a doctor whose public profile carries
 *  this login email / auth uid. Used for appointment status emails, which
 *  both admins and doctors legitimately trigger. */
export async function isVerifiedAdminOrDoctor(req) {
  const caller = await getVerifiedCaller(req);
  if (!caller?.email) return false;

  const adminEmail = await getAdminEmail();
  if (adminEmail && caller.email === adminEmail) return true;

  try {
    const { collection, query, where, getDocs } = await import("firebase/firestore");
    const byEmail = await getDocs(
      query(collection(db, "doctors"), where("loginEmail", "==", caller.email))
    );
    if (!byEmail.empty) return true;
    const byUid = await getDocs(
      query(collection(db, "doctors"), where("authUid", "==", caller.uid))
    );
    return !byUid.empty;
  } catch {
    return false;
  }
}
