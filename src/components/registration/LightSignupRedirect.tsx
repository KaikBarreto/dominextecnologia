import { useEffect, useState, type ReactNode } from 'react';

const GUARD_KEY = 'dnx_light_signup_hop';

/**
 * /cadastro dentro da SPA (link interno do site, PWA, SW antigo): troca para a
 * página leve estática (cadastro.html) com uma navegação REAL do navegador —
 * o Cloudflare Pages serve o arquivo estático, não o app.
 *
 * Proteção contra loop: se a página leve não existir no deploy (rollback) ou o
 * SW antigo devolver o shell de novo, a segunda passagem em menos de 15 s
 * renderiza o cadastro completo da SPA. Em dev o Vite serve a SPA em /cadastro
 * (a página leve fica em /cadastro.html), então mostra o cadastro completo.
 */
export function LightSignupRedirect({ fallback }: { fallback: ReactNode }) {
  const [showFallback, setShowFallback] = useState(() => {
    if (typeof window === 'undefined' || import.meta.env.DEV) return true;
    try {
      const last = Number(sessionStorage.getItem(GUARD_KEY) || 0);
      return Date.now() - last < 15000;
    } catch {
      return true;
    }
  });

  useEffect(() => {
    if (showFallback) {
      try { sessionStorage.removeItem(GUARD_KEY); } catch { /* ignora */ }
      return;
    }
    try {
      sessionStorage.setItem(GUARD_KEY, String(Date.now()));
      window.location.replace(window.location.pathname + window.location.search + window.location.hash);
    } catch {
      setShowFallback(true);
    }
  }, [showFallback]);

  return showFallback ? <>{fallback}</> : null;
}
