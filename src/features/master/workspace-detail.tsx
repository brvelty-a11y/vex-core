import { useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, CirclePause, CirclePlay, Mail, Pencil, UserPlus, UserRoundPen } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AppShell } from "@/components/vex/shell";
import { accessQuery } from "@/features/auth/queries";
import { workspaceQuery } from "./queries";
import { resendOwnerInvite } from "./master.functions";
import { OwnerDialog, StatusConfirmDialog, WorkspaceFormDialog, type WorkspaceRow } from "./workspace-dialogs";

export function WorkspaceDetail({ id }: { id: string }) {
  const { data: access } = useSuspenseQuery(accessQuery);
  const { data } = useSuspenseQuery(workspaceQuery(id));
  const [editing, setEditing] = useState(false);
  const [statusTarget, setStatusTarget] = useState<WorkspaceRow | null>(null);
  const [ownerOpen, setOwnerOpen] = useState(false);
  const [emailFailed, setEmailFailed] = useState(false);
  const [resending, setResending] = useState(false);
  const resend = useServerFn(resendOwnerInvite);
  const w = data.workspace;
  async function retry() {
    setResending(true);
    try {
      const result = await resend({ data: { workspaceId: id } });
      setEmailFailed(!result.emailSent);
      if (result.emailSent) toast.success("Link de acesso enviado ao responsável.");
      else toast.error("O e-mail não foi enviado. Aguarde um minuto e tente novamente.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível reenviar.");
    } finally {
      setResending(false);
    }
  }
  return (
    <AppShell master name={access.profile?.name ?? ""} email={access.email}>
      <Button asChild variant="link" className="mb-4 px-0">
        <Link to="/master">
          <ArrowLeft />
          Voltar para Workspaces
        </Link>
      </Button>
      {!w ? (
        <div className="table-empty">
          <h3>Workspace não encontrado</h3>
        </div>
      ) : (
        <>
          <div className="page-heading">
            <div className="min-w-0">
              <div className="section-eyebrow">WORKSPACE</div>
              <h1 className="truncate">{w.name}</h1>
              <p>{w.slug}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setEditing(true)}>
                <Pencil />
                Editar
              </Button>
              <Button variant="outline" onClick={() => setStatusTarget(w)}>
                {w.status === "suspended" ? <CirclePlay /> : <CirclePause />}
                {w.status === "suspended" ? "Reativar" : "Suspender"}
              </Button>
            </div>
          </div>
          <section className="workspace-table p-6">
            <dl className="grid gap-5 sm:grid-cols-2">
              <div>
                <dt className="field-label">Nome da empresa</dt>
                <dd>{w.name}</dd>
              </div>
              <div>
                <dt className="field-label">Identificador</dt>
                <dd>{w.slug}</dd>
              </div>
              <div>
                <dt className="field-label">Situação</dt>
                <dd>
                  <span className={`status-badge ${w.status === "suspended" ? "status-suspended" : ""}`}>
                    <i />
                    {w.status === "suspended" ? "Suspenso" : "Ativo"}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="field-label">Criado em</dt>
                <dd>{new Date(w.created_at).toLocaleDateString("pt-BR", { timeZone: "UTC" })}</dd>
              </div>
              <div>
                <dt className="field-label">Responsável principal</dt>
                <dd>{data.owner ? data.owner.name || "—" : "Não cadastrado"}</dd>
              </div>
              <div className="min-w-0">
                <dt className="field-label">E-mail do responsável</dt>
                <dd className="truncate">{data.owner?.email ?? "—"}</dd>
              </div>
            </dl>
            {emailFailed && (
              <div role="alert" className="form-error mt-6">
                O responsável foi vinculado, mas o e-mail com o link de acesso não foi enviado.
                Aguarde um minuto e tente novamente.
              </div>
            )}
            <div className="mt-6 flex flex-wrap gap-2">
              <Button onClick={() => setOwnerOpen(true)}>
                {data.owner ? <UserRoundPen /> : <UserPlus />}
                {data.owner ? "Alterar responsável" : "Adicionar responsável"}
              </Button>
              {data.owner && (
                <Button variant="outline" disabled={resending} onClick={() => void retry()}>
                  <Mail />
                  Reenviar link de acesso
                </Button>
              )}
            </div>
          </section>
          <WorkspaceFormDialog open={editing} onOpenChange={setEditing} workspace={w} />
          <StatusConfirmDialog workspace={statusTarget} onOpenChange={(o) => !o && setStatusTarget(null)} />
          <OwnerDialog
            open={ownerOpen}
            onOpenChange={setOwnerOpen}
            workspaceId={w.id}
            replacing={Boolean(data.owner)}
            onResult={(sent) => {
              setEmailFailed(!sent);
              if (sent) toast.success("Responsável cadastrado. O link de acesso foi enviado por e-mail.");
            }}
          />
        </>
      )}
    </AppShell>
  );
}
