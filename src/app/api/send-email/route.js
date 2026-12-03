import { NextResponse } from "next/server";
import { sendEmail } from "@/lib/sendEmail";
import {
  getUserBookingReceivedEmail,
  getAdminNewBookingEmail,
  getConfirmedEmail,
  getCancelledEmail,
  getRescheduledEmail,
} from "@/lib/emailTemplates";
import {
  isSameOriginRequest,
  isVerifiedAdmin,
  isVerifiedAdminOrDoctor,
} from "@/lib/serverAuth";

/**
 * Email API — locked down (previously an open relay):
 * - BOOKING_RECEIVED / NEW_BOOKING: fixed templates only, accepted only from
 *   this site's own pages (same-origin check). This is the public booking
 *   flow; the recipient is the patient's own email from the booking plus the
 *   hospital admin inbox — no arbitrary content can be sent.
 * - STATUS_CONFIRMED / STATUS_CANCELLED / STATUS_RESCHEDULED: fixed templates,
 *   require a verified Firebase ID token of the admin or a registered doctor.
 * - ADMIN_REPLY: the admin's reply to a patient inquiry (admin Messages
 *   screen). Requires a verified ADMIN token. The body is plain text sent
 *   from the admin UI; it is HTML-escaped here — arbitrary HTML from callers
 *   is never accepted.
 * The old unauthenticated "send any { to, subject, html }" branch is gone.
 */

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const PUBLIC_TYPES = ["BOOKING_RECEIVED", "NEW_BOOKING"];
const STAFF_TYPES = ["STATUS_CONFIRMED", "STATUS_CANCELLED", "STATUS_RESCHEDULED"];

export async function POST(req) {
  try {
    const body = await req.json();
    const { type, to, subject, message, data } = body;

    const adminEmail = process.env.ADMIN_EMAIL || process.env.SMTP_USER;

    // -------------------------------------------------------------
    // ACTION TYPE 1: BOOKING_RECEIVED (Fires 2 emails: Patient + Admin)
    // Public booking flow — same-origin + fixed templates only.
    // -------------------------------------------------------------
    if (PUBLIC_TYPES.includes(type)) {
      if (!isSameOriginRequest(req)) {
        return NextResponse.json(
          { error: "Forbidden: booking emails can only be triggered from the hospital website." },
          { status: 403 }
        );
      }
      const bookingData = data || body;
      const patientEmail = bookingData.email || to;

      const results = { userEmail: null, adminEmail: null };

      // 1. Send Email A to Patient
      if (patientEmail) {
        const userTemplate = getUserBookingReceivedEmail(bookingData);
        results.userEmail = await sendEmail({
          to: patientEmail,
          subject: userTemplate.subject,
          html: userTemplate.html,
        });
      }

      // 2. Send Email B to Admin
      if (adminEmail) {
        const adminTemplate = getAdminNewBookingEmail(bookingData);
        results.adminEmail = await sendEmail({
          to: adminEmail,
          subject: adminTemplate.subject,
          html: adminTemplate.html,
        });
      }

      const anySent =
        results.userEmail?.success || results.adminEmail?.success;
      return NextResponse.json(
        {
          success: !!anySent,
          message: anySent
            ? "Booking emails processed."
            : "Booking saved, but email delivery failed.",
          results,
        },
        { status: anySent ? 200 : 502 }
      );
    }

    // -------------------------------------------------------------
    // ACTION TYPES 2–4: STATUS_CONFIRMED / STATUS_CANCELLED /
    // STATUS_RESCHEDULED — staff only (verified admin or doctor token).
    // -------------------------------------------------------------
    if (STAFF_TYPES.includes(type)) {
      if (!(await isVerifiedAdminOrDoctor(req))) {
        return NextResponse.json(
          { error: "Unauthorized: sign in as admin or doctor to send status emails." },
          { status: 401 }
        );
      }
      const bookingData = data || body;
      const recipient = bookingData.email || to;
      if (!recipient) {
        return NextResponse.json({ error: "Missing recipient email" }, { status: 400 });
      }
      const template =
        type === "STATUS_CONFIRMED"
          ? getConfirmedEmail(bookingData)
          : type === "STATUS_CANCELLED"
            ? getCancelledEmail(bookingData)
            : getRescheduledEmail(bookingData);
      const res = await sendEmail({
        to: recipient,
        subject: template.subject,
        html: template.html,
      });
      return NextResponse.json(res, { status: res.success ? 200 : 502 });
    }

    // -------------------------------------------------------------
    // ACTION TYPE 5: ADMIN_REPLY — admin replies to a patient inquiry
    // from the admin Messages screen. Verified admin token required;
    // the message is plain text and is HTML-escaped before sending.
    // -------------------------------------------------------------
    if (type === "ADMIN_REPLY" || (!type && to && (message || subject))) {
      if (!(await isVerifiedAdmin(req))) {
        return NextResponse.json(
          { error: "Unauthorized: only the hospital admin can send email replies." },
          { status: 401 }
        );
      }
      if (!to || !message) {
        return NextResponse.json(
          { error: "Missing recipient or message for admin reply." },
          { status: 400 }
        );
      }
      const safeSubject = String(subject || "Reply from Haji Murad Eye Hospital Trust Gujranwala").slice(0, 200);
      const safeHtml = `<div style="font-family: Arial, sans-serif; font-size: 14px; line-height: 1.6; color: #222;">${escapeHtml(
        message
      ).replace(/\n/g, "<br>")}</div>`;
      const res = await sendEmail({ to, subject: safeSubject, html: safeHtml });
      return NextResponse.json(res, { status: res.success ? 200 : 502 });
    }

    return NextResponse.json(
      { error: "Invalid email request payload or missing parameters." },
      { status: 400 }
    );
  } catch (error) {
    console.error("[API /api/send-email] Error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to process email request." },
      { status: 500 }
    );
  }
}
