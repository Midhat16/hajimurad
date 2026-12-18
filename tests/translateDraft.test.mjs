import { test } from "node:test";
import assert from "node:assert/strict";
import {
  sourceHash,
  urduStatus,
  shouldConfirmOverwrite,
  validateDraftText,
  draftErrorMessage,
  requestDraft,
} from "../src/lib/translateDraft.mjs";

test("urduStatus: missing / ok / outdated / none", () => {
  assert.equal(urduStatus("Hello", ""), "missing");
  assert.equal(urduStatus("Hello", "سلام"), "ok");
  assert.equal(urduStatus("", ""), "none");
  assert.equal(urduStatus("Hello world", "سلام", sourceHash("Hello")), "outdated");
  assert.equal(urduStatus("Hello", "سلام", sourceHash("Hello")), "ok");
});

test("shouldConfirmOverwrite only when Urdu exists", () => {
  assert.equal(shouldConfirmOverwrite(""), false);
  assert.equal(shouldConfirmOverwrite("  "), false);
  assert.equal(shouldConfirmOverwrite("اردو"), true);
});

test("validateDraftText rejects empty and over-long", () => {
  assert.equal(validateDraftText("  ").ok, false);
  assert.equal(validateDraftText("x".repeat(8001)).code, "too_long");
  assert.deepEqual(validateDraftText("  Eye care "), { ok: true, text: "Eye care" });
});

test("requestDraft fills draft on success and sends bearer token", async () => {
  let seen = null;
  const result = await requestDraft({
    text: "Eye Hospital",
    getToken: async () => "token123",
    fetchImpl: async (url, opts) => {
      seen = { url, opts };
      return { ok: true, status: 200, json: async () => ({ ok: true, translation: "آنکھوں کا ہسپتال" }) };
    },
  });
  assert.equal(result.ok, true);
  assert.equal(result.translation, "آنکھوں کا ہسپتال");
  assert.equal(seen.url, "/api/translate.php");
  assert.equal(seen.opts.headers.Authorization, "Bearer token123");
  assert.deepEqual(JSON.parse(seen.opts.body), { text: "Eye Hospital" });
});

test("requestDraft: no token, config missing, localhost 404, network error", async () => {
  const noToken = await requestDraft({
    text: "Hello",
    getToken: async () => null,
    fetchImpl: async () => { throw new Error("must not be called"); },
  });
  assert.equal(noToken.code, "unauthorized");

  const configMissing = await requestDraft({
    text: "Hello",
    getToken: async () => "t",
    fetchImpl: async () => ({ ok: false, status: 503, json: async () => ({ ok: false, code: "config_missing" }) }),
  });
  assert.equal(configMissing.code, "config_missing");
  assert.match(configMissing.message, /not configured on the hosting/);

  const localhost = await requestDraft({
    text: "Hello",
    getToken: async () => "t",
    fetchImpl: async () => ({ ok: false, status: 404, json: async () => { throw new Error("html"); } }),
  });
  assert.equal(localhost.code, "unavailable");
  assert.match(localhost.message, /localhost/);

  const network = await requestDraft({
    text: "Hello",
    getToken: async () => "t",
    fetchImpl: async () => { throw new Error("down"); },
  });
  assert.equal(network.code, "unavailable");
});

test("draftErrorMessage never leaks internals", () => {
  for (const code of ["config_missing", "unauthorized", "forbidden", "rate_limited", "unavailable", "failed"]) {
    const msg = draftErrorMessage(code, 500);
    assert.ok(msg.length > 10);
    assert.doesNotMatch(msg, /api[_ ]?key|gemini|stack/i);
  }
});
