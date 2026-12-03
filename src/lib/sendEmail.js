import nodemailer from "nodemailer";

/**
 * Server-only SMTP email sender utility for HostMaria / cPanel SMTP server.
 * Uses port 465 with SSL/TLS (secure: true).
 *
 * SECURITY: SMTP credentials come ONLY from environment variables
 * (SMTP_USER / SMTP_PASSWORD). There is deliberately NO hardcoded fallback
 * password — if the env vars are missing, sending fails with a clear error
 * instead of silently using a credential committed to source control.
 */
export async function sendEmail({ to, subject, html }) {
  const host = process.env.SMTP_HOST || "smtp.stackmail.com";
  const port = Number(process.env.SMTP_PORT) || 465;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASSWORD;

  if (!to) {
    console.warn("[sendEmail] Missing recipient email address.");
    return { success: false, error: "Recipient email is missing" };
  }

  if (!user || !pass) {
    console.error(
      "[sendEmail] SMTP credentials are not configured. Set SMTP_USER and SMTP_PASSWORD in the server environment."
    );
    return {
      success: false,
      error:
        "Email service is not configured on the server (SMTP credentials missing).",
    };
  }

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465, // true for 465, false for 587
      auth: {
        user,
        pass,
      },
      tls: {
        // Verify the SMTP server's TLS certificate by default. Only set
        // SMTP_ALLOW_INSECURE_TLS=true if the hosting provider's certificate
        // is genuinely broken (last-resort escape hatch).
        rejectUnauthorized: process.env.SMTP_ALLOW_INSECURE_TLS !== "true",
      },
    });

    const mailOptions = {
      from: `"Haji Murad Eye Hospital Trust" <${user}>`,
      to,
      subject,
      html,
    };

    const info = await transporter.sendMail(mailOptions);
    console.log(`[sendEmail] Email successfully sent to ${to}. MessageId: ${info.messageId}`);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error("[sendEmail] Error sending email via SMTP:", error);
    return { success: false, error: error.message };
  }
}
