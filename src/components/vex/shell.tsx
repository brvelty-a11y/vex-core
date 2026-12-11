import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Building2, LayoutGrid, LogOut, Menu, ShieldCheck, X, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { Brand } from "./brand";
import { toast } from "sonner";
export function AppShell({
  children,
  master = false,
  name,
  email,
  workspaceName,
}: {
  children: ReactNode;
  master?: boolean;
  name: string;
  email: string;
  workspaceName?: string;
}) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const cache = useQueryClient();
  async function logout() {
    const { error } = await supabase.auth.signOut();
    if (error) {
      toast.error("Não foi possível encerrar a sessão.");
      return;
    }
    cache.clear();
    await navigate({ to: "/" });
  }
  return (
    <div className="app-layout">
      <aside className={`app-sidebar ${open ? "sidebar-open" : ""}`}>
        <div className="sidebar-brand">
          <Brand />
          <Button
            variant="ghost"
            size="icon"
            className="mobile-close"
            aria-label="Fechar menu"
            onClick={() => setOpen(false)}
          >
            <X />
          </Button>
        </div>
        <div className="environment-label">
          {master ? <ShieldCheck /> : <Building2 />}
          <span>{master ? "Ambiente Master" : workspaceName}</span>
        </div>
        <div className="nav-caption">{master ? "PLATAFORMA" : "WORKSPACE"}</div>
        {master ? (
          <Button asChild variant="ghost" className="sidebar-nav">
            <Link to="/master" onClick={() => setOpen(false)}>
              <Building2 />
              Workspaces
              <ChevronRight className="ml-auto" />
            </Link>
          </Button>
        ) : (
          <Button asChild variant="ghost" className="sidebar-nav">
            <Link to="/workspace" onClick={() => setOpen(false)}>
              <LayoutGrid />
              Visão geral
              <ChevronRight className="ml-auto" />
            </Link>
          </Button>
        )}
        <div className="sidebar-bottom">
          <div className="security-note">
            <ShieldCheck />
            <span>Ambiente seguro</span>
            <i />
          </div>
          <div className="sidebar-user">
            <span className="avatar">{(name || email || "U").slice(0, 1).toUpperCase()}</span>
            <div>
              <strong>{name || "Usuário"}</strong>
              <small>{master ? "Administrador Master" : email}</small>
            </div>
            <Button
              variant="ghost"
              size="icon"
              title="Encerrar sessão"
              aria-label="Encerrar sessão"
              onClick={logout}
            >
              <LogOut />
            </Button>
          </div>
        </div>
      </aside>
      {open && <div className="sidebar-backdrop" onClick={() => setOpen(false)} />}
      <div className="app-main">
        <header className="app-header">
          <Button
            variant="ghost"
            size="icon"
            className="mobile-menu"
            aria-label="Abrir menu"
            onClick={() => setOpen(true)}
          >
            <Menu />
          </Button>
          <span>{master ? "Plataforma" : workspaceName}</span>
          <ChevronRight size={14} />
          <strong>{master ? "Workspaces" : "Visão geral"}</strong>
          <span className="header-environment">
            <ShieldCheck size={14} />
            {master ? "Master" : "Workspace"}
          </span>
        </header>
        <main className="dashboard-content">{children}</main>
        <footer className="app-footer">
          <span>© 2026 VEX. Todos os direitos reservados.</span>
          <span>Etapa 1 · Fundação</span>
        </footer>
      </div>
    </div>
  );
}
