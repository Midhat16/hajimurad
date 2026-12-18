<?php
/**
 * TEMPLATE ONLY — do not put real secrets in this file in the repo.
 *
 * Hostmaria setup (Midhat):
 * 1. cPanel -> File Manager -> go to your HOME folder (the folder ABOVE
 *    public_html).
 * 2. Create a new file there named:  whatsapp_config.php
 * 3. Paste the array below into it and fill in your own values.
 * 4. Save. Secrets stay on the hosting only — never in GitHub, never
 *    in JavaScript/NEXT_PUBLIC_ variables, never in chat.
 *
 * Values:
 * - meta_access_token:   permanent System User token from Meta
 *                        (WhatsApp -> API Setup / Business Settings)
 * - meta_phone_number_id: Phone Number ID shown in WhatsApp API Setup
 *                        (NOT the phone number itself)
 * - admin_whatsapp_number: hospital admin mobile that receives new
 *                        appointment alerts, e.g. 03XXXXXXXXX
 * - staff_emails:        admin + doctor login emails allowed to trigger
 *                        status-update WhatsApp sends
 * - admin_emails:        admin login email(s); also the only accounts
 *                        allowed to send the Admin Settings test message
 * - firebase_project_id: your Firebase project id
 * - templates:           approved Meta template names. Keep the default
 *                        names unless you created them differently.
 * - firebase_service_account_path (RECOMMENDED): absolute path to a
 *   Firebase service-account JSON stored OUTSIDE public_html, e.g.
 *   /home/USERNAME/firebase-service-account.json
 *   With it, public booking sends are verified against Firestore
 *   before sending. Without it, rate limits + dedupe still apply.
 */
return [
    'enabled' => true,
    'meta_access_token' => 'PASTE_YOUR_META_ACCESS_TOKEN_HERE',
    'meta_phone_number_id' => 'PASTE_YOUR_PHONE_NUMBER_ID_HERE',
    'admin_whatsapp_number' => '03XXXXXXXXX',
    'staff_emails' => ['admin@example.com'],
    'admin_emails' => ['admin@example.com'],
    'firebase_project_id' => 'your-firebase-project-id',
    'template_language' => 'en',
    'templates' => [
        'appointment_confirmation_pending' => 'appointment_confirmation_pending',
        'admin_new_appointment' => 'admin_new_appointment',
        'appointment_status_update' => 'appointment_status_update',
        'test_message' => 'appointment_confirmation_pending',
    ],
    // 'firebase_service_account_path' => '/home/USERNAME/firebase-service-account.json',
    // 'graph_version' => 'v21.0',
];
