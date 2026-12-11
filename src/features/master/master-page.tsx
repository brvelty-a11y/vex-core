import { useState, type FormEvent } from "react";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Building2,
  CircleCheck,
  CirclePause,
  Plus,
  Search,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Users,
  LoaderCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { AppShell } from "@/components/vex/shell";
import { accessQuery } from "@/features/auth/queries";
import { masterQuery } from "./queries";
import { createWorkspace, updateWorkspace, linkMember } from "./master.functions";
type Workspace = { id: string; name: string; slug: string; status: string };
export function MasterPage() {
  const { data: access } = useSuspenseQuery(accessQuery);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [draftSearch, setDraftSearch] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "suspended">("all");
  const { data } = useSuspenseQuery(masterQuery(page, search, status));
  const [dialog, setDialog] = useState(false);
  const [selected, setSelected] = useState<Workspace | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [workspaceStatus, setWorkspaceStatus] = useState<"active" | "suspended">("active");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"owner" | "manager" | "employee">("employee");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const cache = useQueryClient();
  const create = useServerFn(createWorkspace);
  const update = useServerFn(updateWorkspace);
  const link = useServerFn(linkMember);
  function open(workspace: Workspace | null) {
    setSelected(workspace);
    setName(workspace?.name ?? "");
    setSlug(workspace?.slug ?? "");
    setWorkspaceStatus(workspace?.status === "suspended" ? "suspended" : "active");
    setEmail("");
    setRole("employee");
    setError("");
    setDialog(true);
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (selected) {
        await update({ data: { id: selected.id, name, slug, status: workspaceStatus } });
        toast.success("Workspace atualizado.");
      } else {
        await create({ data: { name, slug } });
        toast.success("Workspace criado.");
      }
      await cache.invalidateQueries({ queryKey: ["master"] });
      await cache.invalidateQueries({ queryKey: ["access"] });
      setDialog(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível salvar.");
    } finally {
      setBusy(false);
    }
  }
  async function associate(event: FormEvent) {
    event.preventDefault();
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      await link({ data: { workspaceId: selected.id, email, role } });
      toast.success("Usuário vinculado ao Workspace.");
      setEmail("");
      await cache.invalidateQueries({ queryKey: ["master"] });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível vincular.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <AppShell master name={access.profile?.name ?? ""} email={access.email}>
      <div className="page-heading">
        <div>
          <div className="section-eyebrow">AMBIENTE MASTER</div>
          <h1>Workspaces</h1>
          <p>Gerencie os espaços de trabalho da plataforma VEX.</p>
        </div>
        <Button onClick={() => open(null)}>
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
              aria-label="Filtrar por status"
              value={status}
              onChange={(e) => {
                const value = e.target.value;
                if (value === "all" || value === "active" || value === "suspended") {
                  setStatus(value);
                  setPage(0);
                }
              }}
            >
              <option value="all">Todos os status</option>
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
                  <th>STATUS</th>
                  <th>USUÁRIOS</th>
                  <th>CRIADO EM</th>
                  <th aria-label="Ações" />
                </tr>
              </thead>
              <tbody>
                {data.rows.map((w) => (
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
                      <span
                        className={`status-badge ${w.status === "suspended" ? "status-suspended" : ""}`}
                      >
                        <i />
                        {w.status === "active" ? "Ativo" : "Suspenso"}
                      </span>
                    </td>
                    <td>
                      <span className="inline-flex items-center gap-2 text-muted-foreground">
                        <Users size={14} />
                        {w.workspace_members.length}
                      </span>
                    </td>
                    <td className="text-muted-foreground">
                      {new Date(w.created_at).toLocaleDateString("pt-BR", { timeZone: "UTC" })}
                    </td>
                    <td>
                      <Button
                        variant="ghost"
                        size="icon"
                        title={`Administrar ${w.name}`}
                        aria-label={`Administrar ${w.name}`}
                        onClick={() => open(w)}
                      >
                        <ArrowUpRight />
                      </Button>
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
                  ? "Tente outro nome ou altere o filtro de status."
                  : "Ainda não há Workspaces cadastrados na plataforma."}
              </p>
              {!search && status === "all" && (
                <Button variant="outline" onClick={() => open(null)}>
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
      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent className="max-h-[90svh] max-w-[calc(100%-32px)] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{selected ? "Administrar Workspace" : "Novo Workspace"}</DialogTitle>
            <DialogDescription>
              {selected
                ? "Dados e acesso do espaço de trabalho."
                : "Cadastre o espaço de trabalho de uma empresa."}
            </DialogDescription>
          </DialogHeader>
          {error && (
            <div role="alert" className="form-error">
              {error}
            </div>
          )}
          <form className="dialog-form" onSubmit={save}>
            <div>
              <label htmlFor="workspace-name" className="field-label">
                Nome do Workspace
              </label>
              <Input
                id="workspace-name"
                value={name}
                minLength={2}
                maxLength={100}
                required
                onChange={(e) => {
                  setName(e.target.value);
                  if (!selected)
                    setSlug(
                      e.target.value
                        .normalize("NFD")
                        .replace(/[\u0300-\u036f]/g, "")
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, "-")
                        .replace(/^-|-$/g, ""),
                    );
                }}
              />
            </div>
            <div>
              <label htmlFor="workspace-slug" className="field-label">
                Identificador
              </label>
              <Input
                id="workspace-slug"
                value={slug}
                minLength={2}
                maxLength={100}
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                required
                onChange={(e) => setSlug(e.target.value)}
                placeholder="nome-da-empresa"
              />
            </div>
            {selected && (
              <div>
                <label htmlFor="workspace-status" className="field-label">
                  Status
                </label>
                <select
                  id="workspace-status"
                  className="status-select"
                  value={workspaceStatus}
                  onChange={(e) =>
                    setWorkspaceStatus(e.target.value === "suspended" ? "suspended" : "active")
                  }
                >
                  <option value="active">Ativo</option>
                  <option value="suspended">Suspenso</option>
                </select>
                {workspaceStatus === "suspended" && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Os usuários vinculados não poderão acessar este Workspace.
                  </p>
                )}
              </div>
            )}
            <Button type="submit" disabled={busy}>
              {busy && <LoaderCircle className="animate-spin" />}
              {selected ? "Salvar alterações" : "Criar Workspace"}
            </Button>
          </form>
          {selected && (
            <form className="dialog-form dialog-divider" onSubmit={associate}>
              <h3 className="dialog-section-title">Vincular usuário</h3>
              <div>
                <label htmlFor="member-email" className="field-label">
                  E-mail da conta existente
                </label>
                <Input
                  id="member-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="usuario@empresa.com"
                />
              </div>
              <div>
                <label htmlFor="member-role" className="field-label">
                  Papel no Workspace
                </label>
                <select
                  id="member-role"
                  className="status-select"
                  value={role}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === "owner" || v === "manager" || v === "employee") setRole(v);
                  }}
                >
                  <option value="employee">Colaborador</option>
                  <option value="manager">Gestor</option>
                  <option value="owner">Proprietário</option>
                </select>
              </div>
              <Button type="submit" variant="outline" disabled={busy}>
                <Users />
                Vincular usuário
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
