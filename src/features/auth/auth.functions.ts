import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  completeInitialMaster,
  prepareInitialMaster,
  sendPasswordLink,
} from "./bootstrap.server";
export const getAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [role, profile, membership] = await Promise.all([
      context.supabase.rpc("is_master"),
      context.supabase.from("profiles").select("id,name").eq("id", context.userId).maybeSingle(),
      context.supabase
        .from("workspace_members")
        .select("role,workspaces(id,name,slug,status,created_at)")
        .eq("user_id", context.userId)
        .order("created_at")
        .limit(1)
        .maybeSingle(),
    ]);
    if (role.error || profile.error || membership.error)
      throw new Error("Não foi possível verificar seu acesso. Tente novamente.");
    return {
      master: role.data === true,
      profile: profile.data,
      workspace: membership.data?.workspaces ?? null,
      role: membership.data?.role ?? null,
      email: typeof context.claims["email"] === "string" ? context.claims["email"] : "",
    };
  });
/**
 * "Esqueceu a senha?" — public. Always answers the same way so it never reveals whether an
 * e-mail is authorized, has an account, or whether a Master exists.
 */
export const requestPasswordLink = createServerFn({ method: "POST" })
  .inputValidator(z.object({ email: z.email().max(254) }))
  .handler(async ({ data }) => {
    try {
      const request = getRequest();
      const origin = request.headers.get("origin") ?? new URL(request.url).origin;
      await prepareInitialMaster(data.email, process.env["VEX_INITIAL_MASTER_EMAIL"]);
      await sendPasswordLink(data.email, `${origin}/reset-password`);
    } catch (error) {
      console.error("[password-link] request failed", error instanceof Error ? error.message : "");
    }
    return { ok: true };
  });
/**
 * Called after a new password is saved. The server decides, from the authenticated identity
 * alone, whether this account becomes the first Master; the browser sends no input.
 */
export const completeFirstAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await completeInitialMaster(
      context.userId,
      process.env["VEX_INITIAL_MASTER_EMAIL"],
      context.claims["amr"],
    );
    return { ok: true };
  });
