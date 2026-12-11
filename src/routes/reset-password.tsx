import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Brand } from "@/components/vex/brand";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { completeFirstAccess } from "@/features/auth/auth.functions";
export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "VEX — Nova senha" },
      { name: "description", content: "Recupere seu acesso e defina uma nova senha no VEX." },
      { property: "og:title", content: "VEX — Nova senha" },
      { property: "og:description", content: "Recuperação segura de acesso ao VEX." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Reset,
});
function Reset() {
  const [recovery, setRecovery] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [saved, setSaved] = useState(false);
  const finishAccess = useServerFn(completeFirstAccess);
  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const recoveryLink = hash.get("type") === "recovery";
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
    });
    if (recoveryLink) {
      void supabase.auth.getUser().then(({ data: user }) => setRecovery(Boolean(user.user)));
    }
    return () => data.subscription.unsubscribe();
  }, []);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!recovery) {
      setError("Solicite um novo link de recuperação na tela de login.");
      return;
    }
    if (password !== confirm) {
      setError("As senhas não coincidem.");
      return;
    }
    setBusy(true);
    if (!saved) {
      const result = await supabase.auth.updateUser({ password });
      if (result.error) {
        setError(
          "Não foi possível alterar a senha. Use uma senha mais forte ou solicite um novo link.",
        );
        setBusy(false);
        return;
      }
      setSaved(true);
    }
    try {
      await finishAccess();
    } catch {
      setError("Sua senha foi salva, mas não foi possível concluir o acesso. Tente novamente.");
      setBusy(false);
      return;
    }
    await supabase.auth.signOut();
    setDone(true);
    setBusy(false);
  }
  return (
    <main className="no-access-page">
      <Brand />
      <div className="w-full max-w-sm text-left">
        <h1>Defina sua nova senha</h1>
        {done ? (
          <div className="form-success" role="status">
            Senha definida com sucesso. Volte ao login para entrar.
          </div>
        ) : !recovery ? (
          <p>
            Use o link enviado ao seu e-mail para redefinir a senha. Se ele expirou, solicite outro
            na tela de login.
          </p>
        ) : (
          <form className="dialog-form" onSubmit={submit}>
            {error && (
              <div role="alert" className="form-error">
                {error}
              </div>
            )}
            <div>
              <label htmlFor="new-password" className="field-label">
                Nova senha
              </label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="confirm-password" className="field-label">
                Confirmar nova senha
              </label>
              <Input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </div>
            <Button disabled={busy} type="submit">
              {busy ? "Salvando…" : "Salvar nova senha"}
            </Button>
          </form>
        )}
        <Button asChild variant="link" className="mt-6 w-full">
          <Link to="/">Voltar para o login</Link>
        </Button>
      </div>
    </main>
  );
}
