// Server-only: one-time provisioning of the first Master. Never import from browser code.
import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { isAuthorizedInitialEmail, isEmailLinkSession, normalizeEmail } from "./bootstrap-rules";

/**
 * While the platform has no Master, makes sure the authorized owner has an account and
 * records that a first-access link was requested. Grants nothing by itself.
 * Returns true when the first-access flow was opened for this e-mail.
 */
export async function prepareInitialMaster(
  email: string,
  authorizedEmail: string | undefined,
): Promise<boolean> {
  if (!isAuthorizedInitialEmail(email, authorizedEmail)) return false;
  const state = await supabaseAdmin.from("platform_state").select("status").maybeSingle();
  if (state.error || state.data?.status !== "not_initialized") return false;
  const created = await supabaseAdmin.auth.admin.createUser({
    email: normalizeEmail(email),
    email_confirm: true,
  });
  if (created.error) {
    const exists =
      created.error.code === "email_exists" || /already.*registered/i.test(created.error.message);
    if (!exists) {
      console.error("[first-access] account creation failed:", created.error.code);
      return false;
    }
  }
  const marked = await supabaseAdmin.rpc("mark_initial_master_requested");
  if (marked.error) {
    console.error("[first-access] could not record request:", marked.error.code);
    return false;
  }
  return marked.data === true;
}

/**
 * Grants Master to the authenticated user only if the platform is still uninitialized, a
 * first-access link was requested, the session came from the e-mailed link, and the account is
 * the authorized one. The decision and the state change happen atomically in the database.
 */
export async function completeInitialMaster(
  userId: string,
  authorizedEmail: string | undefined,
  sessionAmr: unknown,
): Promise<boolean> {
  if (!authorizedEmail || !normalizeEmail(authorizedEmail)) return false;
  if (!isEmailLinkSession(sessionAmr)) return false;
  const result = await supabaseAdmin.rpc("complete_initial_master", {
    p_user_id: userId,
    p_authorized_email: normalizeEmail(authorizedEmail),
  });
  if (result.error) throw new Error("first-access completion failed");
  return result.data === true;
}

/** Sends the standard password link. Unknown e-mails are silently ignored by the auth service. */
export async function sendPasswordLink(email: string, redirectTo: string): Promise<boolean> {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("backend not configured");
  const client = createClient(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`)
          headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
  const result = await client.auth.resetPasswordForEmail(normalizeEmail(email), { redirectTo });
  if (result.error) {
    console.error("[password-link] send failed:", result.error.code);
    return false;
  }
  return true;
}
