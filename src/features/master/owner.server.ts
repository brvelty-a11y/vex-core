// Server-only: account creation for Workspace owners. Call only after the Master check.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { normalizeEmail } from "@/features/auth/bootstrap-rules";

/** Creates a confirmed account without a known password when the e-mail has none. */
export async function ensureOwnerAccount(email: string, name: string): Promise<void> {
  const created = await supabaseAdmin.auth.admin.createUser({
    email: normalizeEmail(email),
    email_confirm: true,
    user_metadata: { name },
  });
  if (!created.error) return;
  const exists =
    created.error.code === "email_exists" || /already.*registered/i.test(created.error.message);
  if (!exists) {
    console.error("[owner] account creation failed:", created.error.code);
    throw new Error("Não foi possível criar o acesso do responsável.");
  }
}
