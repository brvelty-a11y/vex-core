import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ShieldAlert, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Brand } from "@/components/vex/brand";
import { supabase } from "@/integrations/supabase/client";
export const Route = createFileRoute("/_authenticated/access-denied")({
  head: () => ({
    meta: [
      { title: "VEX — Acesso não autorizado" },
      { name: "description", content: "Consulte o administrador sobre o acesso à plataforma VEX." },
      { property: "og:title", content: "VEX — Acesso não autorizado" },
      { property: "og:description", content: "Acesso restrito aos ambientes autorizados." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Denied,
});
function Denied() {
  const navigate = useNavigate();
  const cache = useQueryClient();
  const [error, setError] = useState("");
  return (
    <main className="no-access-page">
      <Brand />
      <ShieldAlert className="mt-12 text-muted-foreground" size={38} />
      <h1>Acesso não autorizado</h1>
      <p>
        Sua conta não possui autorização para este ambiente, ou seu Workspace está suspenso. Entre
        em contato com o administrador.
      </p>
      {error && <p role="alert">{error}</p>}
      <Button
        variant="outline"
        onClick={async () => {
          const result = await supabase.auth.signOut();
          if (result.error) {
            setError("Não foi possível sair. Tente novamente.");
            return;
          }
          cache.clear();
          await navigate({ to: "/" });
        }}
      >
        <LogOut />
        Voltar para o login
      </Button>
    </main>
  );
}
