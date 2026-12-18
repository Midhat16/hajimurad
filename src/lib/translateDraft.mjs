// Pure helpers for the admin Urdu auto-draft feature (Phase 6).
// No Firebase/browser imports here so everything is unit-testable.
// The actual translation happens server-side in public/api/translate.php;
// the browser only sends the English text + the admin's Firebase ID token.

// Small stable hash of the English source text. Used to detect when the
// English changed after an Urdu draft/translation was made ("outdated").
export function sourceHash(text) {
  const s = String(text || "");
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 + c, 0x85ebca6b) >>> 0;
  }
  return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
}

// Badge state for an English/Urdu field pair.
// savedHash: hash of the English text at the time the Urdu was drafted/saved
// (optional; when unknown we can only report missing/ok).
export function urduStatus(englishValue, urduValue, savedHash) {
  const en = typeof englishValue === "string" ? englishValue.trim() : "";
  const ur = typeof urduValue === "string" ? urduValue.trim() : "";
  if (!en) return "none";
  if (!ur) return "missing";
  if (savedHash && savedHash !== sourceHash(englishValue)) return "outdated";
  return "ok";
}

export function shouldConfirmOverwrite(urduValue) {
  return typeof urduValue === "string" && urduValue.trim() !== "";
}

export const MAX_DRAFT_CHARS = 8000;

export function validateDraftText(text) {
  const t = typeof text === "string" ? text.trim() : "";
  if (!t) return { ok: false, code: "empty", message: "Write the English text first, then auto-draft." };
  if (t.length > MAX_DRAFT_CHARS)
    return { ok: false, code: "too_long", message: "Text is too long for auto-draft. Translate it in smaller parts." };
  return { ok: true, text: t };
}

// Admin-facing messages. Never include server internals or keys.
export function draftErrorMessage(code, status) {
  switch (code) {
    case "config_missing":
      return "Auto-draft is not configured on the hosting yet (translate_config.php missing). You can still type the Urdu manually.";
    case "unauthorized":
    case "forbidden":
      return "Auto-draft needs the signed-in admin account. Please sign in again and retry.";
    case "rate_limited":
      return "Too many auto-draft requests. Please wait a little and try again.";
    case "too_long":
      return "Text is too long for auto-draft. Translate it in smaller parts.";
    case "empty":
      return "Write the English text first, then auto-draft.";
    case "unavailable":
      return "Auto-draft endpoint not reachable. It works on the live hosting after setup — on localhost (Next dev) PHP cannot run. Manual Urdu typing still works.";
    default:
      return status
        ? `Auto-draft failed (HTTP ${status}). Manual Urdu typing still works.`
        : "Auto-draft failed. Manual Urdu typing still works.";
  }
}

// Core request with injected fetch + token getter (testable).
// Returns { ok:true, translation } or { ok:false, code, message }.
export async function requestDraft({ text, fetchImpl, getToken, endpoint = "/api/translate.php", timeoutMs = 30000 }) {
  const valid = validateDraftText(text);
  if (!valid.ok) return { ok: false, code: valid.code, message: valid.message };

  let token = null;
  try {
    token = getToken ? await getToken() : null;
  } catch {
    token = null;
  }
  if (!token) return { ok: false, code: "unauthorized", message: draftErrorMessage("unauthorized") };

  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  let res;
  try {
    res = await fetchImpl(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ text: valid.text }),
      signal: controller ? controller.signal : undefined,
    });
  } catch {
    return { ok: false, code: "unavailable", message: draftErrorMessage("unavailable") };
  } finally {
    if (timer) clearTimeout(timer);
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok || !data || data.ok !== true || typeof data.translation !== "string" || !data.translation.trim()) {
    // A 404/HTML response usually means PHP is not running (localhost dev).
    const code =
      data && typeof data.code === "string"
        ? data.code
        : res.status === 404 || !data
          ? "unavailable"
          : res.status === 401
            ? "unauthorized"
            : res.status === 403
              ? "forbidden"
              : res.status === 429
                ? "rate_limited"
                : "failed";
    return { ok: false, code, message: draftErrorMessage(code, res.status) };
  }
  return { ok: true, translation: data.translation.trim() };
}
