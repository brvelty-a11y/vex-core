import { useState } from "react";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CirclePause,
  CirclePlay,
  Eye,
  Pencil,
  Plus,
  Search,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AppShell } from "@/components/vex/shell";
import { accessQuery } from "@/features/auth/queries";
import { masterQuery } from "./queries";
import { StatusConfirmDialog, WorkspaceFormDialog, type WorkspaceRow } from "./workspace-dialogs";

type WorkspaceWithOwner = WorkspaceRow & { created_at: string; owner: { name: string; email: string } | null };

export function MasterList() {
  const { data: access } = useSuspenseQuery(accessQuery);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [draftSearch, setDraftSearch] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "suspended">("all");
  const { data } = useSuspenseQuery(masterQuery(page, search, status));
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<WorkspaceRow | null>(null);
  const [statusTarget, setStatusTarget] = useState<WorkspaceRow | null>(null);
  const cache = useQueryClient();
  const navigate = useNavigate();

  async function openCreated(id: string) {
    await cache.invalidateQueries({ queryKey: ["master"] });
    await navigate({ to: "/master/workspaces/$workspaceId", params: { workspaceId: id } });
  }

  return (
    <AppShell master name={access.profile?.name ?? ""} email={access.email}>
      <div className="page-heading">
        <div>
          <div className="section-eyebrow">AMBIENTE MASTER</div>
          <h1>Workspaces</h1>
          <p>Gerencie os espaços de trabalho da plataforma VEX.</p>
        </div>
        <Button onClick={() => setCreating(true)}>
          <Plus />
          Novo Workspace
        </Button>
      </div>

      <div className="stats-row">
        <div className="stat-item">
          <div className="stat-icon">
            <Building2 />
          </div>
          <div>
            <strong>{data.total}</strong>
            <p>Total de Workspaces</p>
          </div>
        </div>
        <div className="stat-item stat-success">
          <div className="stat-icon">
            <CircleCheck />
          </div>
          <div>
            <strong>{data.active}</strong>
            <p>Workspaces ativos</p>
          </div>
        </div>
        <div className="stat-item stat-warning">
          <div className="stat-icon">
            <CirclePause />
          </div>
          <div>
            <strong>{data.suspended}</strong>
            <p>Workspaces suspensos</p>
          </div>
        </div>
      </div>

      <section>
        <div className="list-heading">
          <h2>
            Todos os Workspaces<small>{data.count}</small>
          </h2>
          <div className="list-tools">
            <form
              className="search-field"
              onSubmit={(e) => {
                e.preventDefault();
                setPage(0);
                setSearch(draftSearch);
              }}
            >
              <Search />
              <Input
                aria-label="Buscar Workspace"
                placeholder="Buscar Workspace…"
                value={draftSearch}
                onChange={(e) => {
                  setDraftSearch(e.target.value);
                  if (!e.target.value) {
                    setSearch("");
                    setPage(0);
                  }
                }}
              />
            </form>
            <select
              className="status-select"
              aria-label="Filtrar por situação"
              value={status}
              onChange={(e) => {
                const value = e.target.value;
                if (value === "all" || value === "active" || value === "suspended") {
                  setStatus(value);
                  setPage(0);
                }
              }}
            >
              <option value="all">Todas as situações</option>
              <option value="active">Ativos</option>
              <option value="suspended">Suspensos</option>
            </select>
          </div>
        </div>

        <div className="workspace-table">
          {data.rows.length ? (
            <table>
              <thead>
                <tr>
                  <th>WORKSPACE</th>
                  <th>RESPONSÁVEL</th>
                  <th>SITUAÇÃO</th>
                  <th>CRIADO EM</th>
                  <th aria-label="Ações" />
                </tr>
              </thead>
              <tbody>
                {data.rows.map((w: WorkspaceWithOwner) => (
                  <tr key={w.id}>
                    <td>
                      <div className="workspace-cell">
                        <span className="workspace-symbol">{w.name.slice(0, 2).toUpperCase()}</span>
                        <div>
                          <strong>{w.name}</strong>
                          <small>{w.slug}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      {w.owner ? (
                        <div className="min-w-0">
                          <strong className="block truncate text-sm">{w.owner.name || "—"}</strong>
                          <small className="block truncate text-muted-foreground">{w.owner.email}</small>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-2 text-muted-foreground">
                          <UserRound size={14} />
                          Não cadastrado
                        </span>
                      )}
                    </td>
                    <td>
                      <span
                        className={`status-badge ${w.status === "suspended" ? "status-suspended" : ""}`}
                      >
                        <i />
                        {w.status === "suspended" ? "Suspenso" : "Ativo"}
                      </span>
                    </td>
                    <td className="text-muted-foreground">
                      {new Date(w.created_at).toLocaleDateString("pt-BR", { timeZone: "UTC" })}
                    </td>
                    <td>
                      <div className="flex justify-end gap-1">
                        <Button asChild variant="ghost" size="icon">
                          <Link
                            to="/master/workspaces/$workspaceId"
                            params={{ workspaceId: w.id }}
                            title={`Ver detalhes de ${w.name}`}
                            aria-label={`Ver detalhes de ${w.name}`}
                          >
                            <Eye />
                          </Link>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          title={`Editar ${w.name}`}
                          aria-label={`Editar ${w.name}`}
                          onClick={() => setEditing(w)}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          title={w.status === "suspended" ? `Reativar ${w.name}` : `Suspender ${w.name}`}
                          aria-label={
                            w.status === "suspended" ? `Reativar ${w.name}` : `Suspender ${w.name}`
                          }
                          onClick={() => setStatusTarget(w)}
                        >
                          {w.status === "suspended" ? <CirclePlay /> : <CirclePause />}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="table-empty">
              <div className="empty-icon">
                <Building2 size={26} />
              </div>
              <h3>
                {search || status !== "all"
                  ? "Nenhum resultado encontrado"
                  : "Seu primeiro Workspace começa aqui"}
              </h3>
              <p>
                {search || status !== "all"
                  ? "Tente outro nome ou altere o filtro de situação."
                  : "Ainda não há Workspaces cadastrados na plataforma."}
              </p>
              {!search && status === "all" && (
                <Button variant="outline" onClick={() => setCreating(true)}>
                  <Plus />
                  Criar Workspace
                </Button>
              )}
            </div>
          )}
        </div>

        <div className="table-pagination">
          <span>
            {data.count
              ? `${page * 12 + 1}–${Math.min((page + 1) * 12, data.count)} de ${data.count} Workspaces`
              : "0 Workspaces"}
          </span>
          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="icon"
              disabled={page === 0}
              aria-label="Página anterior"
              onClick={() => setPage(page - 1)}
            >
              <ChevronLeft />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              disabled={(page + 1) * 12 >= data.count}
              aria-label="Próxima página"
              onClick={() => setPage(page + 1)}
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
      </section>

      <WorkspaceFormDialog
        open={creating}
        onOpenChange={setCreating}
        workspace={null}
        onCreated={(id) => void openCreated(id)}
      />
      <WorkspaceFormDialog
        open={Boolean(editing)}
        onOpenChange={(open) => !open && setEditing(null)}
        workspace={editing}
      />
      <StatusConfirmDialog workspace={statusTarget} onOpenChange={(open) => !open && setStatusTarget(null)} />
    </AppShell>
  );
}
