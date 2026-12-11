import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowRight,
  ArrowLeft,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ShieldCheck,
  Building2,
  Users,
  LoaderCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Brand } from "@/components/vex/brand";
import { supabase } from "@/integrations/supabase/client";
import { getAccess, requestPasswordLink } from "./auth.functions";
import { accessDestination } from "./access";
export function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [recover, setRecover] = useState(false);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const checkAccess = useServerFn(getAccess);
  const requestLink = useServerFn(requestPasswordLink);
  useEffect(() => {
    let active = true;
    async function restore() {
      const { data } = await supabase.auth.getUser();
      if (!active || !data.user) return;
      if (window.location.hash.includes("type=recovery")) {
        await navigate({ to: "/reset-password" });
        return;
      }
      try {
        const access = await checkAccess();
        if (active) await navigate({ to: accessDestination(access) });
      } catch {
        if (active) setError("Não foi possível verificar seu acesso. Tente novamente.");
      }
    }
    void restore();
    return () => {
      active = false;
    };
  }, [checkAccess, navigate]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (recover) {
        try {
          await requestLink({ data: { email } });
        } catch {
          throw new Error("Não foi possível enviar o e-mail. Tente novamente em alguns instantes.");
        }
        setSent(true);
      } else {
        const result = await supabase.auth.signInWithPassword({ email, password });
        if (result.error)
          throw new Error("E-mail ou senha incorretos. Verifique seus dados e tente novamente.");
        const access = await checkAccess();
        await navigate({ to: accessDestination(access) });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível entrar. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="login-page">
      <section className="login-left">
        <header className="login-top">
          <Brand />
          <small>Gestão de equipes</small>
        </header>
        <div className="login-form-wrap">
          <div className="login-eyebrow">
            <i />
            SEU ESPAÇO DE TRABALHO
          </div>
          <h1>{recover ? "Recupere seu acesso" : "Bem-vindo ao VEX"}</h1>
          <p className="login-subtitle">
            {recover
              ? "Informe seu e-mail para receber um link de recuperação."
              : "Acesse sua conta e conecte-se ao seu Workspace."}
          </p>
          {sent ? (
            <div className="form-success" role="status">
              Se este e-mail tiver acesso ao VEX, você receberá um link para definir sua senha.
              Verifique também a caixa de spam.
            </div>
          ) : (
            <form onSubmit={submit}>
              {error && (
                <div role="alert" className="form-error">
                  {error}
                </div>
              )}
              <div className="auth-field">
                <label htmlFor="email" className="field-label">
                  E-mail
                </label>
                <div className="input-wrap">
                  <Mail className="input-icon" />
                  <Input
                    className="auth-input"
                    id="email"
                    type="email"
                    placeholder="seu@email.com"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={busy}
                  />
                </div>
              </div>
              {!recover && (
                <div className="auth-field">
                  <div className="password-heading">
                    <label htmlFor="password" className="field-label">
                      Senha
                    </label>
                    <Button
                      type="button"
                      variant="link"
                      className="forgot-button"
                      onClick={() => {
                        setRecover(true);
                        setError("");
                      }}
                    >
                      Esqueceu a senha?
                    </Button>
                  </div>
                  <div className="input-wrap">
                    <LockKeyhole className="input-icon" />
                    <Input
                      className="auth-input pr-12"
                      id="password"
                      type={visible ? "text" : "password"}
                      placeholder="Digite sua senha"
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={busy}
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      type="button"
                      className="password-toggle"
                      aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
                      onClick={() => setVisible(!visible)}
                    >
                      {visible ? <EyeOff /> : <Eye />}
                    </Button>
                  </div>
                </div>
              )}
              <Button className="auth-submit" type="submit" disabled={busy}>
                <span>
                  {busy
                    ? "Aguarde…"
                    : recover
                      ? "Enviar link de recuperação"
                      : "Entrar na plataforma"}
                </span>
                {busy ? <LoaderCircle className="animate-spin" /> : <ArrowRight />}
              </Button>
            </form>
          )}
          {recover ? (
            <Button
              variant="link"
              className="mt-6 w-full text-xs"
              onClick={() => {
                setRecover(false);
                setSent(false);
                setError("");
              }}
            >
              <ArrowLeft />
              Voltar para o login
            </Button>
          ) : (
            <>
              <div className="auth-divider">ACESSO RESTRITO</div>
              <div className="auth-restricted">
                <ShieldCheck />
                <span>
                  Sua conta é disponibilizada pelo administrador
                  <br />
                  da plataforma ou do seu Workspace.
                </span>
              </div>
            </>
          )}
        </div>
        <footer className="login-footer">
          <span>© 2026 VEX. Todos os direitos reservados.</span>
          <span>
            <ShieldCheck size={12} />
            Conexão segura
          </span>
        </footer>
      </section>
      <aside className="login-art" aria-label="Identidade VEX">
        <div className="art-top">
          <span className="art-kicker">
            <i />
            PESSOAS. TEMPO. OPERAÇÃO.
          </span>
          <span>01 / VEX</span>
        </div>
        <div className="art-visual">
          <div className="art-grid" />
          <div className="art-frame" />
          <div className="brand-monument">
            <svg viewBox="0 0 280 280" role="img" aria-label="Símbolo VEX">
              <defs>
                <linearGradient id="vexFront" x1="0" y1="0" x2="1" y2="1">
                  <stop stopColor="var(--primary-foreground)" />
                  <stop offset="1" stopColor="var(--brand-copy)" />
                </linearGradient>
              </defs>
              <path d="M34 58h58l62 133 61-133h49L164 258h-49Z" fill="var(--brand-deep)" />
              <path d="M17 39h58l62 133 61-133h49L147 239H98Z" fill="url(#vexFront)" />
              <path d="m17 39 17 19 81 200-17-19Z" fill="var(--brand-light)" />
              <path d="m98 239 17 19h49l-17-19Z" fill="var(--brand-light)" />
              <path d="m198 39 17 19h49l-17-19Z" fill="var(--brand-copy)" />
            </svg>
          </div>
          <span className="art-label art-label-one">
            <Users />
            Equipes
          </span>
          <span className="art-label art-label-two">
            <Building2 />
            Workspaces
          </span>
        </div>
        <div className="art-bottom">
          <h2>
            Pessoas conectadas.
            <br />
            Operações alinhadas.
          </h2>
          <p>Um novo ritmo para a gestão da sua equipe.</p>
        </div>
        <div className="art-footer">
          <span>Seu próximo capítulo começa aqui.</span>
          <span className="art-footer-mark">vex.</span>
        </div>
      </aside>
    </div>
  );
}
