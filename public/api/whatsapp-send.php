<?php
/**
 * Haji Murad — WhatsApp auto-send endpoint (Batch 3).
 *
 * POST /api/whatsapp-send.php
 * Body: { "event": "...", "appointmentId": "...", "to": "923...",
 *         "params": ["...", ...], "dedupeKey": "..." }
 * Staff events also require: Authorization: Bearer <Firebase ID token>
 *
 * Sends FIXED Meta WhatsApp Cloud API template messages only:
 *   appointment_confirmation_pending (4 params, patient, public booking)
 *   admin_new_appointment            (5 params, configured admin number)
 *   appointment_status_update        (6 params, patient, staff only)
 *   test_message                     (admin number, admin only, fixed text)
 *
 * Security:
 * - Meta token lives ONLY in whatsapp_config.php on the hosting,
 *   searched OUTSIDE the web root first. Never in repo/JS/browser.
 * - No arbitrary relay: event whitelist, exact parameter counts/length
 *   caps, patient recipient must be a valid PK mobile, admin recipient
 *   always comes from config (client value ignored), fixed templates.
 * - Staff sends verify the Firebase ID token (RS256 vs Google
 *   securetoken certs, iss/aud/exp) + configured staff/admin allowlist.
 * - Public booking sends require a real-looking appointmentId, are
 *   deduped per appointment+event+recipient, and rate-limited per
 *   IP/phone. When firebase_service_account_path is configured, the
 *   appointment is additionally verified against Firestore (exists,
 *   phone matches, still pending, created recently) and any mismatch
 *   fails closed. Without it, residual abuse risk is limited to
 *   template spam to a supplied PK number at the rate limits below —
 *   configure the service account to close that gap. Firestore rules
 *   are NOT weakened: appointments stay staff-read-only.
 * - Generic JSON errors; token/params/phone never logged or returned.
 */

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function fail(int $status, string $code): void
{
    http_response_code($status);
    echo json_encode(['ok' => false, 'success' => false, 'code' => $code]);
    exit;
}

function ok(array $extra = []): void
{
    echo json_encode(array_merge(['ok' => true, 'success' => true], $extra));
    exit;
}

// ---- Method + same-origin guard -------------------------------------------
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    fail(405, 'method_not_allowed');
}
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '') {
    $originHost = parse_url($origin, PHP_URL_HOST);
    $hostOnly = preg_replace('/:\d+$/', '', $_SERVER['HTTP_HOST'] ?? '');
    if (!$originHost || strcasecmp($originHost, (string) $hostOnly) !== 0) {
        fail(403, 'forbidden');
    }
}

// ---- Config (outside web root first) ---------------------------------------
$config = null;
foreach ([
    dirname(__DIR__, 2) . '/whatsapp_config.php',
    dirname(__DIR__) . '/whatsapp_config.php',
    __DIR__ . '/whatsapp_config.php',
] as $candidate) {
    if (is_file($candidate)) {
        $loaded = require $candidate;
        if (is_array($loaded)) {
            $config = $loaded;
            break;
        }
    }
}
$cfg = static fn (string $key) => is_array($config) ? trim((string) ($config[$key] ?? '')) : '';
$enabled = is_array($config) && ($config['enabled'] ?? true) === true;
$metaToken = $cfg('meta_access_token');
$phoneNumberId = $cfg('meta_phone_number_id');
$adminNumberRaw = $cfg('admin_whatsapp_number');
$projectId = $cfg('firebase_project_id');
$templateLang = $cfg('template_language') !== '' ? $cfg('template_language') : 'en';
$graphVersion = preg_match('/^v\d+\.\d+$/', $cfg('graph_version')) ? $cfg('graph_version') : 'v21.0';
$staffEmails = is_array($config['staff_emails'] ?? null)
    ? array_map(static fn ($e) => strtolower(trim((string) $e)), $config['staff_emails']) : [];
$adminEmails = is_array($config['admin_emails'] ?? null)
    ? array_map(static fn ($e) => strtolower(trim((string) $e)), $config['admin_emails']) : [];
$templates = is_array($config['templates'] ?? null) ? $config['templates'] : [];
$serviceAccountPath = $cfg('firebase_service_account_path');

$placeholder = static fn (string $v): bool =>
    $v === '' || str_contains($v, 'PASTE_') || str_contains($v, 'your-') || str_contains($v, 'example');
if (!$enabled || $placeholder($metaToken) || $placeholder($phoneNumberId)
    || $placeholder($adminNumberRaw) || $placeholder($projectId) || $adminEmails === []) {
    fail(503, 'config_missing');
}

// ---- Helpers ----------------------------------------------------------------
function normalizePkPhone(string $value): string
{
    $digits = preg_replace('/\D/', '', $value) ?? '';
    if (str_starts_with($digits, '0092')) {
        $digits = substr($digits, 4);
    } elseif (str_starts_with($digits, '92')) {
        $digits = substr($digits, 2);
    } elseif (str_starts_with($digits, '0')) {
        $digits = substr($digits, 1);
    }
    return $digits !== '' ? '92' . $digits : '';
}

function isValidPkMobile(string $normalized): bool
{
    return (bool) preg_match('/^923\d{9}$/', $normalized);
}

function rateLimit(string $bucket, int $maxPerHour): void
{
    $file = sys_get_temp_dir() . '/hmeht_wa_rate_' . hash('sha256', $bucket) . '.json';
    $hits = [];
    if (is_file($file)) {
        $decoded = json_decode((string) file_get_contents($file), true);
        if (is_array($decoded)) {
            $hits = array_values(array_filter($decoded, static fn ($t) => is_int($t) && $t > time() - 3600));
        }
    }
    if (count($hits) >= $maxPerHour) {
        fail(429, 'rate_limited');
    }
    $hits[] = time();
    @file_put_contents($file, json_encode($hits), LOCK_EX);
}

function b64urlDecode(string $s): string|false
{
    $pad = strlen($s) % 4;
    if ($pad) {
        $s .= str_repeat('=', 4 - $pad);
    }
    return base64_decode(strtr($s, '-_', '+/'), true);
}

function b64urlEncode(string $s): string
{
    return rtrim(strtr(base64_encode($s), '+/', '-_'), '=');
}

/** Verify Firebase ID token; returns verified email or fails the request. */
function verifiedStaffEmail(string $projectId, array $allowlist): string
{
    $authHeader = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    if (!preg_match('/^Bearer\s+(\S+)$/', $authHeader, $m)) {
        fail(401, 'unauthorized');
    }
    $parts = explode('.', $m[1]);
    if (count($parts) !== 3) {
        fail(401, 'unauthorized');
    }
    [$h64, $p64, $s64] = $parts;
    $header = json_decode((string) b64urlDecode($h64), true);
    $claims = json_decode((string) b64urlDecode($p64), true);
    $signature = b64urlDecode($s64);
    if (!is_array($header) || !is_array($claims) || $signature === false
        || ($header['alg'] ?? '') !== 'RS256' || empty($header['kid'])) {
        fail(401, 'unauthorized');
    }
    $cacheFile = sys_get_temp_dir() . '/hmeht_securetoken_certs.json';
    $certs = null;
    if (is_file($cacheFile) && (time() - (int) filemtime($cacheFile)) < 3600) {
        $certs = json_decode((string) file_get_contents($cacheFile), true);
    }
    if (!is_array($certs) || $certs === []) {
        $ctx = stream_context_create(['http' => ['timeout' => 10]]);
        $json = @file_get_contents(
            'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
            false,
            $ctx
        );
        $certs = $json ? json_decode($json, true) : null;
        if (is_array($certs) && $certs !== []) {
            @file_put_contents($cacheFile, $json, LOCK_EX);
        }
    }
    $certPem = is_array($certs) ? ($certs[$header['kid']] ?? null) : null;
    $pubKey = $certPem ? openssl_pkey_get_public($certPem) : false;
    if ($pubKey === false
        || openssl_verify($h64 . '.' . $p64, $signature, $pubKey, OPENSSL_ALGO_SHA256) !== 1) {
        fail(401, 'unauthorized');
    }
    $now = time();
    if (($claims['iss'] ?? '') !== 'https://securetoken.google.com/' . $projectId
        || ($claims['aud'] ?? '') !== $projectId
        || !isset($claims['exp'], $claims['iat'], $claims['sub'])
        || (int) $claims['exp'] <= $now
        || (int) $claims['iat'] > $now + 300
        || (string) $claims['sub'] === '') {
        fail(401, 'unauthorized');
    }
    $email = strtolower(trim((string) ($claims['email'] ?? '')));
    if ($email === '' || ($claims['email_verified'] ?? false) !== true
        || !in_array($email, $allowlist, true)) {
        fail(403, 'forbidden');
    }
    return $email;
}

/**
 * Optional strong verification of a public booking against Firestore
 * using a service-account key stored OUTSIDE the web root. Fails closed
 * on any mismatch when configured.
 */
function verifyBookingInFirestore(
    string $serviceAccountPath,
    string $projectId,
    string $appointmentId,
    string $expectedPatientPhone
): void {
    $sa = is_file($serviceAccountPath)
        ? json_decode((string) file_get_contents($serviceAccountPath), true) : null;
    if (!is_array($sa) || empty($sa['client_email']) || empty($sa['private_key'])) {
        error_log('whatsapp-send.php: service account configured but unreadable');
        fail(503, 'config_missing');
    }
    $now = time();
    $jwtHeader = b64urlEncode(json_encode(['alg' => 'RS256', 'typ' => 'JWT']));
    $jwtClaims = b64urlEncode(json_encode([
        'iss' => $sa['client_email'],
        'scope' => 'https://www.googleapis.com/auth/datastore',
        'aud' => 'https://oauth2.googleapis.com/token',
        'iat' => $now,
        'exp' => $now + 3600,
    ]));
    $signingInput = $jwtHeader . '.' . $jwtClaims;
    $signature = '';
    if (!openssl_sign($signingInput, $signature, $sa['private_key'], OPENSSL_ALGO_SHA256)) {
        fail(502, 'verification_failed');
    }
    $assertion = $signingInput . '.' . b64urlEncode($signature);

    $ch = curl_init('https://oauth2.googleapis.com/token');
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => http_build_query([
            'grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer',
            'assertion' => $assertion,
        ]),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 15,
    ]);
    $tokenResponse = curl_exec($ch);
    curl_close($ch);
    $accessToken = json_decode((string) $tokenResponse, true)['access_token'] ?? '';
    if (!is_string($accessToken) || $accessToken === '') {
        fail(502, 'verification_failed');
    }

    $url = 'https://firestore.googleapis.com/v1/projects/' . rawurlencode($projectId)
        . '/databases/(default)/documents/appointments/' . rawurlencode($appointmentId);
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 15,
        CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $accessToken],
    ]);
    $docResponse = curl_exec($ch);
    $httpCode = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    curl_close($ch);
    $fields = json_decode((string) $docResponse, true)['fields'] ?? null;
    if ($httpCode !== 200 || !is_array($fields)) {
        fail(403, 'verification_failed');
    }
    $docPhone = normalizePkPhone((string) ($fields['phone']['stringValue'] ?? ''));
    $status = (string) ($fields['status']['stringValue'] ?? '');
    $createdAt = strtotime((string) ($fields['createdAt']['timestampValue'] ?? '')) ?: 0;
    if ($docPhone !== $expectedPatientPhone || $status !== 'pending'
        || $createdAt === 0 || $createdAt < time() - 7200 || $createdAt > time() + 300) {
        fail(403, 'verification_failed');
    }
}

// ---- Request ----------------------------------------------------------------
$raw = file_get_contents('php://input');
if (strlen((string) $raw) > 16384) {
    fail(413, 'invalid_request');
}
$body = json_decode((string) $raw, true);
if (!is_array($body)) {
    fail(400, 'invalid_request');
}
$event = (string) ($body['event'] ?? '');
$appointmentId = trim((string) ($body['appointmentId'] ?? ''));
$clientTo = normalizePkPhone((string) ($body['to'] ?? ''));
$paramsIn = is_array($body['params'] ?? null) ? $body['params'] : [];

$specs = [
    'appointment_confirmation_pending' => ['params' => 4, 'audience' => 'patient', 'auth' => 'public'],
    'admin_new_appointment' => ['params' => 5, 'audience' => 'admin', 'auth' => 'public'],
    'appointment_status_update' => ['params' => 6, 'audience' => 'patient', 'auth' => 'staff'],
    'test_message' => ['params' => 4, 'audience' => 'admin', 'auth' => 'admin'],
];
if (!isset($specs[$event])) {
    fail(400, 'invalid_request');
}
$spec = $specs[$event];

$params = [];
foreach ($paramsIn as $p) {
    $params[] = mb_substr(trim(preg_replace('/\s+/', ' ', (string) $p) ?? ''), 0, 300);
}
if ($event === 'test_message') {
    // Fixed server-side sample; client params are ignored entirely.
    $params = ['Admin', 'WhatsApp Auto-Send Test', 'Haji Murad Eye Hospital', date('d M Y')];
} elseif (count($params) !== $spec['params'] || in_array('', $params, true)) {
    fail(400, 'invalid_request');
}

$adminNumber = normalizePkPhone($adminNumberRaw);
if (!isValidPkMobile($adminNumber)) {
    fail(503, 'config_missing');
}
$recipient = $spec['audience'] === 'admin' ? $adminNumber : $clientTo;
if (!isValidPkMobile($recipient)) {
    fail(400, 'invalid_request');
}

$templateName = trim((string) ($templates[$event] ?? $event));
if (!preg_match('/^[a-z0-9_]{1,128}$/', $templateName)) {
    fail(503, 'config_missing');
}

// ---- Authorization ------------------------------------------------------------
$ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
if ($spec['auth'] === 'staff') {
    $allowlist = array_values(array_unique(array_merge($staffEmails, $adminEmails)));
    if ($allowlist === []) {
        fail(503, 'config_missing');
    }
    $staffEmail = verifiedStaffEmail($projectId, $allowlist);
    rateLimit('staff|' . $staffEmail . '|' . $ip, 120);
} elseif ($spec['auth'] === 'admin') {
    $staffEmail = verifiedStaffEmail($projectId, $adminEmails);
    rateLimit('test|' . $staffEmail . '|' . $ip, 10);
} else {
    // Public booking: must reference a just-created appointment.
    if (!preg_match('/^[A-Za-z0-9_-]{8,64}$/', $appointmentId)) {
        fail(400, 'invalid_request');
    }
    rateLimit('public-ip|' . $ip, 10);
    rateLimit('public-phone|' . $recipient, 3);
    $patientPhone = $event === 'admin_new_appointment'
        ? normalizePkPhone($params[4]) : $recipient;
    if (!isValidPkMobile($patientPhone)) {
        fail(400, 'invalid_request');
    }
    if ($serviceAccountPath !== '') {
        verifyBookingInFirestore($serviceAccountPath, $projectId, $appointmentId, $patientPhone);
    }
}

// ---- Idempotency dedupe -------------------------------------------------------
$dedupeSeed = $event . '|' . $appointmentId . '|' . $recipient;
if ($event === 'appointment_status_update') {
    $dedupeSeed .= '|' . $params[1] . '|' . $params[4] . '|' . $params[5];
}
if ($event === 'test_message') {
    $dedupeSeed .= '|' . date('YmdHi'); // one test per minute at most
}
$dedupeFile = sys_get_temp_dir() . '/hmeht_wa_dedupe_' . hash('sha256', $dedupeSeed) . '.json';
$dedupeHandle = fopen($dedupeFile, 'c+');
if ($dedupeHandle === false || !flock($dedupeHandle, LOCK_EX)) {
    fail(502, 'send_failed');
}
$existing = json_decode((string) stream_get_contents($dedupeHandle), true);
if (is_array($existing) && ($existing['state'] ?? '') === 'sent'
    && (int) ($existing['at'] ?? 0) > time() - 7 * 86400) {
    flock($dedupeHandle, LOCK_UN);
    fclose($dedupeHandle);
    ok(['deduped' => true]);
}
if (is_array($existing) && ($existing['state'] ?? '') === 'sending'
    && (int) ($existing['at'] ?? 0) > time() - 120) {
    flock($dedupeHandle, LOCK_UN);
    fclose($dedupeHandle);
    ok(['deduped' => true]);
}
ftruncate($dedupeHandle, 0);
rewind($dedupeHandle);
fwrite($dedupeHandle, json_encode(['state' => 'sending', 'at' => time()]));
fflush($dedupeHandle);

// ---- Meta Cloud API template send ----------------------------------------------
$payload = json_encode([
    'messaging_product' => 'whatsapp',
    'recipient_type' => 'individual',
    'to' => $recipient,
    'type' => 'template',
    'template' => [
        'name' => $templateName,
        'language' => ['code' => $templateLang],
        'components' => [[
            'type' => 'body',
            'parameters' => array_map(
                static fn ($p) => ['type' => 'text', 'text' => $p],
                $params
            ),
        ]],
    ],
]);

$ch = curl_init('https://graph.facebook.com/' . $graphVersion . '/'
    . rawurlencode($phoneNumberId) . '/messages');
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_POSTFIELDS => $payload,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 20,
    CURLOPT_HTTPHEADER => [
        'Content-Type: application/json',
        'Authorization: Bearer ' . $metaToken,
    ],
]);
$response = curl_exec($ch);
$httpCode = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
curl_close($ch);

$messageId = json_decode((string) $response, true)['messages'][0]['id'] ?? null;
if ($response === false || $httpCode < 200 || $httpCode >= 300 || !$messageId) {
    // Clear the in-progress marker so a genuine retry can send.
    ftruncate($dedupeHandle, 0);
    flock($dedupeHandle, LOCK_UN);
    fclose($dedupeHandle);
    @unlink($dedupeFile);
    error_log('whatsapp-send.php: Meta send failed event=' . $event . ' http=' . $httpCode);
    fail(502, 'send_failed');
}

ftruncate($dedupeHandle, 0);
rewind($dedupeHandle);
fwrite($dedupeHandle, json_encode(['state' => 'sent', 'at' => time()]));
fflush($dedupeHandle);
flock($dedupeHandle, LOCK_UN);
fclose($dedupeHandle);

ok(['messageId' => (string) $messageId]);
