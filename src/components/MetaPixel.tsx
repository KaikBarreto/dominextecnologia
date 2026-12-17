import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { isMetaPixelRoute, loadMetaPixel, trackMetaPageView } from '@/lib/metaPixel';

/**
 * Pixel da Meta do site público. Renderiza nada: carrega o fbevents.js na
 * primeira rota pública elegível e dispara PageView a cada troca de rota
 * pública. Vive só nos layouts públicos (App.tsx); o app logado não monta.
 * Ver o porquê em src/lib/metaPixel.ts.
 */
export function MetaPixel() {
  const location = useLocation();
  // StrictMode (dev) roda o efeito duas vezes; a chave da entrada do histórico
  // garante um PageView por navegação.
  const lastTrackedKey = useRef<string | null>(null);

  useEffect(() => {
    if (!isMetaPixelRoute(location.pathname)) return;
    if (lastTrackedKey.current === location.key) return;
    lastTrackedKey.current = location.key;
    loadMetaPixel();
    trackMetaPageView();
  }, [location.key, location.pathname]);

  return null;
}
