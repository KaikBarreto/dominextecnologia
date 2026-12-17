import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type PropsWithChildren } from "react";
import { Link, useLocation } from "react-router-dom";
import { LockKeyhole, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { canAccessProposals, clearProposalReturnTo, rememberProposalReturnTo } from "@/lib/proposalAccess";

type AccessState = "checking" | "login" | "denied" | "allowed" | "unavailable";
const RECHECK_MS = 15_000;
const LOGIN_TIMEOUT_MS = 15_000;

const fieldLabel: CSSProperties = { display: "block", fontSize: 14, fontWeight: 600, marginBottom: 6 };
const fieldInput: CSSProperties = {
  width: "100%", padding: "12px 14px", marginBottom: 16, fontSize: 16, lineHeight: 1.4,
  borderRadius: 8, border: "1px solid #c3cdc7", background: "#ffffff", color: "#202725",
};

/** Signs in right here with email and password. Every grant is checked on the server, without a shared cookie. */
export function ProposalAccessGate({ children }: PropsWithChildren) {
  const location = useLocation();
  const [state, setState] = useState<AccessState>("checking");
  // Aba escondida: cobre o simulador SEM desmontá-lo (preserva escolhas e animações).
  const [concealed, setConcealed] = useState(false);
  const stateRef = useRef<AccessState>("checking");
  const contentRef = useRef<HTMLDivElement>(null);
  // `inert` ainda não está nos tipos do React 18: aplicado direto no elemento.
  useEffect(() => { contentRef.current?.toggleAttribute("inert", concealed); }, [concealed]);
  const [retry, setRetry] = useState(0);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const generation = useRef(0);
  const identity = useRef<string | null>(null);
  const returnTo = location.pathname + location.search + location.hash;
  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const address = email.trim();
    if (!address || !password) { setLoginError("Informe seu e-mail e sua senha."); return; }
    setLoginError(null);
    setSubmitting(true);
    try {
      const result = await Promise.race([
        supabase.auth.signInWithPassword({ email: address, password }),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error("login-timeout")), LOGIN_TIMEOUT_MS)),
      ]);
      if (result.error || !result.data.session) {
        const invalid = /invalid login credentials/i.test(result.error?.message ?? "");
        setLoginError(invalid ? "E-mail ou senha incorretos." : "Não foi possível entrar. Tente novamente.");
        return;
      }
      setPassword("");
      rememberProposalReturnTo(returnTo);
    } catch {
      setLoginError("Não foi possível entrar. Confira sua conexão e tente novamente.");
    } finally {
      setSubmitting(false);
    }
  }
  useEffect(() => {
    let disposed = false;
    let pending = false;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let deferred: ReturnType<typeof setTimeout> | undefined;
    const publish = (next: AccessState) => {
      if (disposed) return;
      stateRef.current = next;
      setState(next);
      if (next === "allowed") setConcealed(false);
    };
    // Rechecagem do MESMO usuário já liberado não troca a tela: o simulador
    // continua montado e só sai se o servidor negar, deslogar ou cair.
    const recheckInPlace = () => stateRef.current === "allowed";
    const invalidate = () => { ++generation.current; pending = false; clearTimeout(timeout); };
    async function check() {
      if (disposed || pending || document.visibilityState === "hidden") return;
      if (!navigator.onLine) { invalidate(); publish("unavailable"); return; }
      pending = true;
      const current = ++generation.current;
      const fresh = () => !disposed && current === generation.current;
      timeout = setTimeout(() => {
        if (fresh()) { invalidate(); publish("unavailable"); }
      }, 10_000);
      try {
        const { data, error } = await supabase.auth.getSession();
        if (!fresh()) return;
        if (error) throw error;
        if (!data.session) { identity.current = null; publish("login"); return; }
        if (identity.current !== data.session.user.id) publish("checking");
        identity.current = data.session.user.id;
        const allowed = await canAccessProposals();
        if (fresh()) {
          publish(allowed ? "allowed" : "denied");
          if (allowed) clearProposalReturnTo();
        }
      } catch { if (fresh()) publish("unavailable"); }
      finally { if (fresh()) { pending = false; clearTimeout(timeout); } }
    }
    // Keep the Auth callback synchronous: GoTrue holds its lock while notifying listeners.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (disposed) return;
      if (!session) { invalidate(); identity.current = null; publish("login"); return; }
      if (identity.current !== session.user.id) {
        invalidate(); publish("checking");
      }
      clearTimeout(deferred);
      deferred = setTimeout(() => void check(), 0);
    });
    const resume = () => {
      invalidate();
      if (!recheckInPlace()) publish("checking");
      void check();
    };
    const visibility = () => {
      // Hide confidential content before a suspended tab can become visible again.
      invalidate();
      if (recheckInPlace()) setConcealed(true);
      else publish("checking");
      if (document.visibilityState === "visible") void check();
    };
    const offline = () => { invalidate(); publish("unavailable"); };
    void check();
    const interval = setInterval(() => void check(), RECHECK_MS);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("focus", resume);
    window.addEventListener("online", resume);
    window.addEventListener("offline", offline);
    window.addEventListener("pageshow", resume);
    return () => {
      disposed = true; invalidate(); clearTimeout(deferred); clearInterval(interval);
      subscription.unsubscribe();
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("focus", resume);
      window.removeEventListener("online", resume);
      window.removeEventListener("offline", offline);
      window.removeEventListener("pageshow", resume);
    };
  }, [retry]);
  if (state === "allowed") {
    // A estrutura em volta do simulador é SEMPRE a mesma: trocar o elemento pai
    // recriaria a proposta inteira (perde escolhas e reinicia as animações).
    return <>
      <div ref={contentRef} style={{ display: "contents", visibility: concealed ? "hidden" : undefined }} aria-hidden={concealed || undefined}>{children}</div>
      {concealed && <div role="status" style={{ position: "fixed", inset: 0, zIndex: 2147483647, display: "grid", placeItems: "center", background: "#f4f5f3", color: "#202725" }}>
        <p className="flex items-center gap-3"><Loader2 className="h-5 w-5 animate-spin" />Verificando acesso…</p>
      </div>}
    </>;
  }
  return <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24, background: "#f4f5f3", color: "#202725" }}>
    <section style={{ width: "min(100%, 420px)" }}>
      <img src="/images/proposal-access-logo.png" alt="Dominex" width={184} height={36} style={{ display: "block", width: 184, maxWidth: "100%", height: "auto", marginBottom: 36 }} />
      {state === "checking" ? <p role="status" className="flex items-center gap-3"><Loader2 className="h-5 w-5 animate-spin" />Verificando acesso…</p> : <>
        <LockKeyhole size={28} color="#2c4d4b" aria-hidden />
        <h1 style={{ fontSize: 30, lineHeight: 1.15, fontWeight: 650, letterSpacing: "-.035em", margin: "18px 0 12px" }}>{state === "denied" ? "Acesso não autorizado" : "Acesso à proposta"}</h1>
        <p role={state === "login" ? undefined : "alert"} style={{ fontSize: 16, lineHeight: 1.5, color: "#505c56", marginBottom: 28 }}>{state === "unavailable" ? "Não foi possível confirmar seu acesso. Confira sua conexão e tente novamente." : state === "denied" ? "Sua conta não tem acesso ao simulador. Solicite a permissão de propostas ao administrador." : "Entre com sua conta administrativa da Dominex para abrir o simulador de propostas."}</p>
        {state === "login" ? <form onSubmit={handleLogin} noValidate>
          <label htmlFor="proposal-access-email" style={fieldLabel}>E-mail</label>
          <input id="proposal-access-email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} inputMode="email" required value={email} onChange={event => setEmail(event.target.value)} disabled={submitting} style={fieldInput} />
          <label htmlFor="proposal-access-password" style={fieldLabel}>Senha</label>
          <input id="proposal-access-password" type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} disabled={submitting} style={fieldInput} />
          {loginError && <p role="alert" style={{ fontSize: 14, lineHeight: 1.45, color: "#b3261e", margin: "0 0 16px" }}>{loginError}</p>}
          <button type="submit" disabled={submitting} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#2c4d4b] px-4 py-3 text-base font-semibold text-white hover:bg-[#1e3835] disabled:opacity-70">
            {submitting && <Loader2 className="h-5 w-5 animate-spin" aria-hidden />}
            {submitting ? "Entrando…" : "Entrar"}
          </button>
          <Link to="/login" onClick={() => rememberProposalReturnTo(returnTo)} className="mt-4 block text-center text-sm underline underline-offset-4">Esqueci minha senha</Link>
        </form> : <button type="button" onClick={() => { setState("checking"); setRetry(value => value + 1); }} className="w-full rounded-lg bg-[#2c4d4b] px-4 py-3 text-base font-semibold text-white">Verificar novamente</button>}
        {state === "denied" && <Link to="/admin" className="mt-4 block text-center text-sm underline underline-offset-4">Voltar ao painel</Link>}
      </>}
    </section>
  </main>;
}
