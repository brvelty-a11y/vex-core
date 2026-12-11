// Server-only: guarantees the 1:1 settings row of a Workspace. Call only after the Master check.
import { supabaseAdmin } from "@/integrations/supabase/client.server";

/**
 * The database trigger creates the settings with the Workspace. This check keeps the
 * guarantee when the Workspace comes from another path, and never duplicates the row.
 */
export async function ensureWorkspaceSettings(workspaceId: string): Promise<void> {
  const existing = await supabaseAdmin
    .from("workspace_settings")
    .select("id")
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (existing.data) return;
  if (existing.error) {
    console.error("[workspace] settings read failed:", existing.error.code);
    throw new Error("Não foi possível preparar as configurações do Workspace.");
  }
  const inserted = await supabaseAdmin
    .from("workspace_settings")
    .insert({ workspace_id: workspaceId });
  if (inserted.error && inserted.error.code !== "23505") {
    console.error("[workspace] settings creation failed:", inserted.error.code);
    throw new Error("Não foi possível preparar as configurações do Workspace.");
  }
}
