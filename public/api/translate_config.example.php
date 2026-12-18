<?php
/**
 * TEMPLATE ONLY — do not put a real key in this file in the repo.
 *
 * Hostmaria setup (Midhat):
 * 1. cPanel -> File Manager -> go to your HOME folder (the folder ABOVE
 *    public_html).
 * 2. Create a new file there named:  translate_config.php
 * 3. Paste the array below into it and fill in your own values:
 *    - gemini_api_key:      your Gemini API key (Google AI Studio)
 *    - admin_emails:        the admin login email(s) allowed to auto-draft
 *    - firebase_project_id: your Firebase project id
 * 4. Save. The key stays on the hosting only — never in GitHub, never
 *    in JavaScript/NEXT_PUBLIC_ variables, never in chat.
 *
 * If the home folder is not writable, the file may instead live beside
 * translate.php in public_html/api/ — the bundled .htaccess then blocks
 * web access to it. Home folder above public_html is still preferred.
 */
return [
    'gemini_api_key' => 'PASTE_YOUR_GEMINI_API_KEY_HERE',
    'admin_emails' => ['admin@example.com'],
    'firebase_project_id' => 'your-firebase-project-id',
    // Optional: 'gemini_model' => 'gemini-2.5-flash',
];
