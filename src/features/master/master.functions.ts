import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { sendPasswordLink } from "@/features/auth/bootstrap.server";
import { ensureOwnerAccount } from "./owner.server";
import { ensureWorkspaceSettings } from "./workspace.server";
import { SLUG_PATTERN } from "./workspace-rules";

const workspaceFields = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().min(2).max(100).regex(SLUG_PATTERN),
});
async function requireMaster(context: { supabase: SupabaseClient<Database> }) {
  const master = await context.supabase.rpc("is_master");
  if (master.error || master.data !== true) throw new Error("Acesso não autorizado.");
}
function resetLink() {
  const request = getRequest();
  const origin = request.headers.get("origin") ?? new URL(request.url).origin;
  return `${origin}/reset-password`;
}
const slugError = (code: string | undefined, fallback: string) =>
  new Error(code === "23505" ? "Este identificador já está em uso." : fallback);
/** Admin operations need the server-only key. Fail with a clear message when it is missing. */
function requireServiceRole() {
  if (!process.env["SUPABASE_SERVICE_ROLE_KEY"])
    throw new Error(
      "O servidor não está configurado: falta a variável SUPABASE_SERVICE_ROLE_KEY. Configure-a e tente novamente.",
    );
}

export const getMasterData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      page: z.number().int().min(0),
      search: z.string().max(100),
      status: z.enum(["all", "active", "suspended"]),
    }),
  )
  .handler(async ({ context, data }) => {
    await requireMaster(context);
    let list = context.supabase
      .from("workspaces")
      .select("id,name,slug,status,created_at", { count: "exact" })
      .order("created_at", { ascending: false })
      .order("id")
      .range(data.page * 12, data.page * 12 + 11);
    if (data.search.trim())
      list = list.ilike("name", `%${data.search.trim().replace(/[%_\\]/g, "")}%`);
    if (data.status !== "all") list = list.eq("status", data.status);
    const [rows, total, active, suspended] = await Promise.all([
      list,
      context.supabase.from("workspaces").select("id", { count: "exact", head: true }),
      context.supabase.from("workspaces").select("id", { count: "exact", head: true }).eq("status", "active"),
      context.supabase.from("workspaces").select("id", { count: "exact", head: true }).eq("status", "suspended"),
    ]);
    if (rows.error || total.error || active.error || suspended.error)
      throw new Error("Não foi possível carregar os Workspaces.");
    const ids = (rows.data ?? []).map((w) => w.id);
    const owners = ids.length
      ? await context.supabase.rpc("master_workspace_owners", { p_workspace_ids: ids })
      : { data: [], error: null };
    if (owners.error) throw new Error("Não foi possível carregar os responsáveis.");
    return {
      rows: (rows.data ?? []).map((w) => {
        const owner = (owners.data ?? []).find((o) => o.workspace_id === w.id);
        return { ...w, owner: owner ? { name: owner.name, email: owner.email } : null };
      }),
      count: rows.count ?? 0,
      total: total.count ?? 0,
      active: active.count ?? 0,
      suspended: suspended.count ?? 0,
    };
  });

export const getWorkspace = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ context, data }) => {
    await requireMaster(context);
    const [workspace, owners] = await Promise.all([
      context.supabase
        .from("workspaces")
        .select("id,name,slug,status,created_at")
        .eq("id", data.id)
        .maybeSingle(),
      context.supabase.rpc("master_workspace_owners", { p_workspace_ids: [data.id] }),
    ]);
    if (workspace.error || owners.error) throw new Error("Não foi possível carregar o Workspace.");
    const owner = owners.data?.[0];
    return {
      workspace: workspace.data,
      owner: owner ? { name: owner.name, email: owner.email } : null,
    };
  });

export const createWorkspace = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(workspaceFields)
  .handler(async ({ context, data }) => {
    await requireMaster(context);
    requireServiceRole();
    const result = await context.supabase
      .from("workspaces")
      .insert({ ...data, status: "active" })
      .select("id")
      .single();
    if (result.error) throw slugError(result.error.code, "Não foi possível criar o Workspace.");
    await ensureWorkspaceSettings(result.data.id);
    return result.data;
  });

export const updateWorkspace = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(workspaceFields.extend({ id: z.string().uuid() }))
  .handler(async ({ context, data }) => {
    await requireMaster(context);
    const { id, ...values } = data;
    const result = await context.supabase.from("workspaces").update(values).eq("id", id).select("id").single();
    if (result.error) throw slugError(result.error.code, "Não foi possível atualizar o Workspace.");
    return result.data;
  });

export const setWorkspaceStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid(), status: z.enum(["active", "suspended"]) }))
  .handler(async ({ context, data }) => {
    await requireMaster(context);
    const result = await context.supabase
      .from("workspaces")
      .update({ status: data.status })
      .eq("id", data.id)
      .select("id")
      .single();
    if (result.error) throw new Error("Não foi possível alterar a situação do Workspace.");
    return result.data;
  });

/**
 * Sets the Workspace owner. Creates the account on the server when the e-mail has none, links
 * it as owner (the previous owner becomes manager) and e-mails a password link. Safe to retry.
 */
export const setOwner = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      workspaceId: z.string().uuid(),
      name: z.string().trim().min(2).max(100),
      email: z.email().max(254),
    }),
  )
  .handler(async ({ context, data }) => {
    await requireMaster(context);
    requireServiceRole();
    await ensureOwnerAccount(data.email, data.name);
    const linked = await context.supabase.rpc("set_workspace_owner", {
      p_workspace_id: data.workspaceId,
      p_email: data.email,
    });
    if (linked.error)
      throw new Error(
        linked.error.message.includes("master_cannot_be_member")
          ? "Uma conta Master não pode ser responsável por um Workspace."
          : "Não foi possível vincular o responsável.",
      );
    const emailSent = await sendPasswordLink(data.email, resetLink());
    return { emailSent };
  });

export const resendOwnerInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ workspaceId: z.string().uuid() }))
  .handler(async ({ context, data }) => {
    await requireMaster(context);
    const owners = await context.supabase.rpc("master_workspace_owners", {
      p_workspace_ids: [data.workspaceId],
    });
    const owner = owners.data?.[0];
    if (owners.error || !owner) throw new Error("Este Workspace ainda não tem responsável.");
    return { emailSent: await sendPasswordLink(owner.email, resetLink()) };
  });
