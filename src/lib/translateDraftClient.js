"use client";

// Browser wrapper: gets the signed-in admin's Firebase ID token and calls
// the same-origin PHP endpoint. The Gemini API key never reaches the
// browser — it lives only in translate_config.php on the hosting.
import { auth } from "@/lib/firebase";
import { requestDraft } from "@/lib/translateDraft.mjs";

export async function fetchUrduDraft(text) {
  return requestDraft({
    text,
    fetchImpl: (url, opts) => fetch(url, opts),
    getToken: async () => {
      const user = auth.currentUser;
      return user ? user.getIdToken() : null;
    },
  });
}
