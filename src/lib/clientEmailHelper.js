import { auth } from "@/lib/firebase";

/**
 * Pure client-side helper to trigger email notifications via Next.js API route.
 * Safe to import in React Client Components ('use client') without bringing Node.js modules (fs, net, dns) into the browser bundle.
 *
 * When a user is signed in (admin/doctor status emails), the Firebase ID
 * token is attached so the server can verify the caller. Anonymous booking
 * confirmations send no token — the server only accepts those from the
 * site's own origin and only with its fixed templates.
 *
 * The result is always explicit: callers can check `success` and surface a
 * visible notice when email delivery fails instead of failing silently.
 * (On static hosting the API route does not exist at all, so this returns
 * { success: false } — the booking itself is stored in Firestore and is
 * unaffected.)
 */
export async function triggerEmailApi(payload) {
  try {
    if (typeof window === "undefined") return { success: false };
    const headers = { "Content-Type": "application/json" };
    try {
      const currentUser = auth.currentUser;
      if (currentUser) {
        headers.Authorization = `Bearer ${await currentUser.getIdToken()}`;
      }
    } catch {
      // No signed-in user — public booking flow, proceed without a token.
    }
    const res = await fetch("/api/send-email", {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.warn("[triggerEmailApi] Email API rejected the request:", data);
      return {
        success: false,
        error: data.error || `Email service returned HTTP ${res.status}`,
      };
    }
    return data;
  } catch (err) {
    console.warn("[triggerEmailApi] Email API unreachable:", err);
    return { success: false, error: err.message };
  }
}
