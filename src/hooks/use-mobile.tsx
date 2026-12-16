import * as React from "react";

const MOBILE_BREAKPOINT = 1024;
const COMPACT_BREAKPOINT = 1024;

/**
 * Breakpoint sob medida. A tela que precisa de um limiar DIFERENTE do shell
 * (1024) chama este — ex.: o editor de Processos libera edição em tablet a
 * partir de 768, porque num iPad a pessoa quer editar, não só olhar.
 */
export function useMediaBreakpoint(breakpoint: number) {
  // Initial state é síncrono baseado em window — evita o ciclo
  // undefined → false → true que remontava Dialog/Drawer em árvores
  // diferentes (causa do "modal preto" no mobile). SSR-safe via typeof check.
  const [matches, setMatches] = React.useState<boolean>(() =>
    typeof window !== "undefined" && window.innerWidth < breakpoint
  );

  React.useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    const onChange = () => setMatches(window.innerWidth < breakpoint);

    // Safari/iOS anterior ao 14 expõe somente a API legada de MediaQueryList.
    // Sem este fallback, o efeito lança e derruba a árvore da página no mobile.
    if (typeof mql.addEventListener === "function") {
      mql.addEventListener("change", onChange);
    } else {
      mql.addListener(onChange);
    }

    setMatches(window.innerWidth < breakpoint);
    return () => {
      if (typeof mql.removeEventListener === "function") {
        mql.removeEventListener("change", onChange);
      } else {
        mql.removeListener(onChange);
      }
    };
  }, [breakpoint]);

  return matches;
}

export function useIsMobile() {
  return useMediaBreakpoint(MOBILE_BREAKPOINT);
}

export function useIsCompact() {
  return useMediaBreakpoint(COMPACT_BREAKPOINT);
}
