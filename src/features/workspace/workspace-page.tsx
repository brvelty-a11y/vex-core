import { useSuspenseQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/vex/shell";
import { accessQuery } from "@/features/auth/queries";
export function WorkspacePage() {
  const { data: access } = useSuspenseQuery(accessQuery);
  const workspace = access.workspace;
  if (!workspace) return null;
  const labels = { owner: "Proprietário", manager: "Gestor", employee: "Colaborador" };
  return (
    <AppShell name={access.profile?.name ?? ""} email={access.email} workspaceName={workspace.name}>
      <div className="page-heading">
        <div>
          <div className="section-eyebrow">SEU WORKSPACE</div>
          <h1>Visão geral</h1>
          <p>Bem-vindo, {access.profile?.name || access.email}.</p>
        </div>
        <span className="status-badge">
          <i />
          Workspace ativo
        </span>
      </div>
      <section className="workspace-welcome">
        <div className="workspace-symbol">{workspace.name.slice(0, 2).toUpperCase()}</div>
        <h2>{workspace.name}</h2>
        <p>{workspace.slug}</p>
      </section>
      <dl className="workspace-info">
        <div>
          <dt>Usuário</dt>
          <dd>{access.profile?.name || "Nome não informado"}</dd>
        </div>
        <div>
          <dt>E-mail</dt>
          <dd>{access.email}</dd>
        </div>
        <div>
          <dt>Papel no Workspace</dt>
          <dd>{access.role ? labels[access.role] : "—"}</dd>
        </div>
      </dl>
    </AppShell>
  );
}
