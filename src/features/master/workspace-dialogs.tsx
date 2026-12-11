import { useEffect, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { createWorkspace, setOwner, setWorkspaceStatus, updateWorkspace } from "./master.functions";
import { slugify } from "./workspace-rules";

export type WorkspaceRow = { id: string; name: string; slug: string; status: string };
const errorText = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback);

/** Create (workspace null) or edit name and identifier. */
export function WorkspaceFormDialog({
  open,
  onOpenChange,
  workspace,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspace: WorkspaceRow | null;
  onCreated?: (id: string) => void;
}) {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const cache = useQueryClient();
  const create = useServerFn(createWorkspace);
  const update = useServerFn(updateWorkspace);
  useEffect(() => {
    if (!open) return;
    setName(workspace?.name ?? "");
    setSlug(workspace?.slug ?? "");
    setError("");
  }, [open, workspace]);
  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (workspace) {
        await update({ data: { id: workspace.id, name, slug } });
        toast.success("Workspace atualizado.");
      } else {
        const created = await create({ data: { name, slug } });
        toast.success("Workspace criado.");
        onCreated?.(created.id);
      }
      await cache.invalidateQueries({ queryKey: ["master"] });
      onOpenChange(false);
    } catch (err) {
      setError(errorText(err, "Não foi possível salvar."));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] max-w-[calc(100%-32px)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{workspace ? "Editar Workspace" : "Novo Workspace"}</DialogTitle>
          <DialogDescription>
            {workspace
              ? "Altere o nome ou o identificador da empresa."
              : "Cadastre a empresa cliente. Ela começa com a situação Ativo."}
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
              Nome da empresa
            </label>
            <Input
              id="workspace-name"
              value={name}
              minLength={2}
              maxLength={100}
              required
              onChange={(e) => {
                setName(e.target.value);
                if (!workspace) setSlug(slugify(e.target.value));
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
              title="Use letras minúsculas, números e hífens."
              required
              onChange={(e) => setSlug(e.target.value)}
              placeholder="nome-da-empresa"
            />
            <p className="mt-2 text-xs text-muted-foreground">
              Letras minúsculas, números e hífens. Precisa ser único.
            </p>
          </div>
          <Button type="submit" disabled={busy}>
            {busy && <LoaderCircle className="animate-spin" />}
            {workspace ? "Salvar alterações" : "Criar Workspace"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Asks for confirmation, then suspends or reactivates. */
export function StatusConfirmDialog({
  workspace,
  onOpenChange,
}: {
  workspace: WorkspaceRow | null;
  onOpenChange: (open: boolean) => void;
}) {
  const [busy, setBusy] = useState(false);
  const cache = useQueryClient();
  const change = useServerFn(setWorkspaceStatus);
  const suspending = workspace?.status !== "suspended";
  async function confirm() {
    if (!workspace) return;
    setBusy(true);
    try {
      await change({ data: { id: workspace.id, status: suspending ? "suspended" : "active" } });
      toast.success(suspending ? "Workspace suspenso." : "Workspace reativado.");
      await cache.invalidateQueries({ queryKey: ["master"] });
      onOpenChange(false);
    } catch (err) {
      toast.error(errorText(err, "Não foi possível alterar a situação."));
    } finally {
      setBusy(false);
    }
  }
  return (
    <AlertDialog open={Boolean(workspace)} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {suspending ? "Suspender" : "Reativar"} {workspace?.name}?
          </AlertDialogTitle>
          <AlertDialogDescription>
            {suspending
              ? "Os usuários deste Workspace perdem o acesso até a reativação. Nenhum dado, usuário ou vínculo é excluído."
              : "Os usuários vinculados voltam a acessar este Workspace."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            disabled={busy}
            onClick={(e) => {
              e.preventDefault();
              void confirm();
            }}
          >
            {busy && <LoaderCircle className="animate-spin" />}
            {suspending ? "Suspender" : "Reativar"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Adds or replaces the Workspace owner and sends the password link. */
export function OwnerDialog({
  open,
  onOpenChange,
  workspaceId,
  replacing,
  onResult,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceId: string;
  replacing: boolean;
  onResult: (emailSent: boolean) => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const cache = useQueryClient();
  const save = useServerFn(setOwner);
  useEffect(() => {
    if (!open) return;
    setName("");
    setEmail("");
    setError("");
  }, [open]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await save({ data: { workspaceId, name, email } });
      await cache.invalidateQueries({ queryKey: ["master"] });
      onResult(result.emailSent);
      onOpenChange(false);
    } catch (err) {
      setError(errorText(err, "Não foi possível cadastrar o responsável."));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] max-w-[calc(100%-32px)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{replacing ? "Alterar responsável" : "Adicionar responsável"}</DialogTitle>
          <DialogDescription>
            {replacing
              ? "O novo responsável recebe um link por e-mail. O anterior continua no Workspace como gestor."
              : "O responsável recebe um link por e-mail para definir a própria senha."}
          </DialogDescription>
        </DialogHeader>
        {error && (
          <div role="alert" className="form-error">
            {error}
          </div>
        )}
        <form className="dialog-form" onSubmit={submit}>
          <div>
            <label htmlFor="owner-name" className="field-label">
              Nome
            </label>
            <Input
              id="owner-name"
              value={name}
              minLength={2}
              maxLength={100}
              required
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="owner-email" className="field-label">
              E-mail
            </label>
            <Input
              id="owner-email"
              type="email"
              maxLength={254}
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="responsavel@empresa.com"
            />
          </div>
          <Button type="submit" disabled={busy}>
            {busy && <LoaderCircle className="animate-spin" />}
            {replacing ? "Alterar responsável" : "Adicionar responsável"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
