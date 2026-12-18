<?php
/**
 * Haji Murad — admin Urdu auto-draft endpoint (Phase 6).
 *
 * POST /api/translate.php   { "text": "English hospital content" }
 * Header: Authorization: Bearer <Firebase ID token of signed-in admin>
 * Returns: { "ok": true, "translation": "اردو مسودہ" }
 *
 * Security:
 * - The Gemini API key lives ONLY in translate_config.php on the hosting
 *   (searched OUTSIDE the web root first). It is never in this repo,
 *   never in JavaScript, and never sent to the browser.
 * - Caller must present a valid Firebase ID token (RS256 signature
 *   verified against Google's securetoken public certs, iss/aud/exp
 *   checked) whose verified email is in the configured admin allowlist.
 *   No token / not admin = 401/403. This is not an open relay.
 * - Same-origin only, POST only, max text length, per-admin/IP rate
 *   limit, generic error messages (no key/internal details leaked).
 * - Draft only: the admin reviews/edits in the form before saving.
 */

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function fail(int $status, string $code): void
{
    http_response_code($status);
    echo json_encode(['ok' => false, 'code' => $code]);
    exit;
}

// ---- Method + same-origin guard -------------------------------------------
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    fail(405, 'method_not_allowed');
}
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '') {
    $originHost = parse_url($origin, PHP_URL_HOST);
    $host = $_SERVER['HTTP_HOST'] ?? '';
    $hostOnly = preg_replace('/:\d+$/', '', $host);
    if (!$originHost || strcasecmp($originHost, (string) $hostOnly) !== 0) {
        fail(403, 'forbidden');
    }
}

// ---- Config (outside web root first) ---------------------------------------
// Layout on Hostmaria: this file is public_html/api/translate.php, so
// dirname(__DIR__, 2) is the home folder ABOVE public_html — the safest
// place for the key. Same-folder fallback is protected by .htaccess.
$config = null;
$configCandidates = [
    dirname(__DIR__, 2) . '/translate_config.php',
    dirname(__DIR__) . '/translate_config.php',
    __DIR__ . '/translate_config.php',
];
foreach ($configCandidates as $candidate) {
    if (is_file($candidate)) {
        $loaded = require $candidate;
        if (is_array($loaded)) {
            $config = $loaded;
            break;
        }
    }
}
$apiKey = is_array($config) ? trim((string) ($config['gemini_api_key'] ?? '')) : '';
$projectId = is_array($config) ? trim((string) ($config['firebase_project_id'] ?? '')) : '';
$adminEmails = is_array($config) && is_array($config['admin_emails'] ?? null)
    ? array_map(static fn ($e) => strtolower(trim((string) $e)), $config['admin_emails'])
    : [];
$model = is_array($config) && !empty($config['gemini_model'])
    ? preg_replace('/[^A-Za-z0-9._-]/', '', (string) $config['gemini_model'])
    : 'gemini-2.5-flash';

if ($apiKey === '' || $projectId === '' || $adminEmails === []) {
    // Fail closed with a clear, safe code the admin UI can explain.
    fail(503, 'config_missing');
}

// ---- Request body -----------------------------------------------------------
$raw = file_get_contents('php://input');
$body = json_decode((string) $raw, true);
$text = is_array($body) && isset($body['text']) ? trim((string) $body['text']) : '';
if ($text === '') {
    fail(400, 'empty');
}
if (mb_strlen($text) > 8000) {
    fail(413, 'too_long');
}

// ---- Firebase ID token verification ----------------------------------------
function b64urlDecode(string $s): string|false
{
    $pad = strlen($s) % 4;
    if ($pad) {
        $s .= str_repeat('=', 4 - $pad);
    }
    return base64_decode(strtr($s, '-_', '+/'), true);
}

function googleCerts(): array
{
    $cacheFile = sys_get_temp_dir() . '/hmeht_securetoken_certs.json';
    if (is_file($cacheFile) && (time() - (int) filemtime($cacheFile)) < 3600) {
        $cached = json_decode((string) file_get_contents($cacheFile), true);
        if (is_array($cached) && $cached !== []) {
            return $cached;
        }
    }
    $ctx = stream_context_create(['http' => ['timeout' => 10]]);
    $json = @file_get_contents(
        'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
        false,
        $ctx
    );
    $certs = $json ? json_decode($json, true) : null;
    if (!is_array($certs) || $certs === []) {
        return [];
    }
    @file_put_contents($cacheFile, $json, LOCK_EX);
    return $certs;
}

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
if (!is_array($header) || !is_array($claims) || $signature === false) {
    fail(401, 'unauthorized');
}
if (($header['alg'] ?? '') !== 'RS256' || empty($header['kid'])) {
    fail(401, 'unauthorized');
}
$certs = googleCerts();
$certPem = $certs[$header['kid']] ?? null;
if (!$certPem) {
    fail(401, 'unauthorized');
}
$pubKey = openssl_pkey_get_public($certPem);
if ($pubKey === false) {
    fail(401, 'unauthorized');
}
$verified = openssl_verify($h64 . '.' . $p64, $signature, $pubKey, OPENSSL_ALGO_SHA256);
if ($verified !== 1) {
    fail(401, 'unauthorized');
}
$now = time();
if (($claims['iss'] ?? '') !== 'https://securetoken.google.com/' . $projectId
    || ($claims['aud'] ?? '') !== $projectId
    || !isset($claims['exp'], $claims['iat'], $claims['sub'])
    || (int) $claims['exp'] <= $now
    || (int) $claims['iat'] > $now + 300
    || (string) $claims['sub'] === ''
) {
    fail(401, 'unauthorized');
}
$email = strtolower(trim((string) ($claims['email'] ?? '')));
if ($email === '' || ($claims['email_verified'] ?? false) !== true
    || !in_array($email, $adminEmails, true)
) {
    fail(403, 'forbidden');
}

// ---- Rate limit (per admin + IP, file-based) --------------------------------
$ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
$rateKey = hash('sha256', $email . '|' . $ip);
$rateFile = sys_get_temp_dir() . '/hmeht_translate_rate_' . $rateKey . '.json';
$window = 3600;
$maxPerWindow = 60;
$hits = [];
if (is_file($rateFile)) {
    $decoded = json_decode((string) file_get_contents($rateFile), true);
    if (is_array($decoded)) {
        $hits = array_values(array_filter($decoded, static fn ($t) => is_int($t) && $t > time() - $window));
    }
}
if (count($hits) >= $maxPerWindow) {
    fail(429, 'rate_limited');
}
$hits[] = time();
@file_put_contents($rateFile, json_encode($hits), LOCK_EX);

// ---- Cache by source-text hash ----------------------------------------------
$cacheKey = hash('sha256', $model . "\n" . $text);
$cacheFile = sys_get_temp_dir() . '/hmeht_translate_cache_' . $cacheKey . '.txt';
if (is_file($cacheFile) && (time() - (int) filemtime($cacheFile)) < 30 * 86400) {
    $cached = trim((string) file_get_contents($cacheFile));
    if ($cached !== '') {
        echo json_encode(['ok' => true, 'translation' => $cached, 'cached' => true], JSON_UNESCAPED_UNICODE);
        exit;
    }
}

// ---- Gemini call (key in header, never in URL/browser) ----------------------
$prompt = "Translate the following English hospital website content into natural, "
    . "respectful Urdu (Nastaliq script) suitable for patients in Pakistan. "
    . "Preserve all numbers, dates, phone numbers, proper names and medical terms "
    . "(transliterate names where natural). If the text contains HTML tags, keep "
    . "every tag and attribute exactly as-is and translate only the visible text. "
    . "Return ONLY the Urdu translation, with no explanation, quotes or markdown.\n\n"
    . $text;

$payload = json_encode([
    'contents' => [['parts' => [['text' => $prompt]]]],
    'generationConfig' => ['temperature' => 0.2],
]);

$ch = curl_init('https://generativelanguage.googleapis.com/v1beta/models/' . $model . ':generateContent');
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_POSTFIELDS => $payload,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 30,
    CURLOPT_HTTPHEADER => [
        'Content-Type: application/json',
        'x-goog-api-key: ' . $apiKey,
    ],
]);
$response = curl_exec($ch);
$httpCode = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
curl_close($ch);

if ($response === false || $httpCode < 200 || $httpCode >= 300) {
    error_log('translate.php: Gemini request failed with HTTP ' . $httpCode);
    fail(502, 'translation_failed');
}
$data = json_decode((string) $response, true);
$translation = trim((string) ($data['candidates'][0]['content']['parts'][0]['text'] ?? ''));
if ($translation === '') {
    error_log('translate.php: empty Gemini translation');
    fail(502, 'translation_failed');
}

@file_put_contents($cacheFile, $translation, LOCK_EX);
echo json_encode(['ok' => true, 'translation' => $translation], JSON_UNESCAPED_UNICODE);
