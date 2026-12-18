import { proposalAccessDev } from "./scripts/proposal-access-dev.mjs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";
import { APP_VERSION } from "./src/config/version";
import { buildAssetCacheGuard } from "./src/lib/pwaAssetCacheGuard";
import { matchCacheableStorageAsset } from "./src/lib/pwaStorageRoute";

// https://vitejs.dev/config/
// Páginas estáticas servidas fora da SPA: cada uma é um public/<pasta>/index.html
// que o Cloudflare Pages entrega antes do fallback da SPA. Precisam ficar FORA do
// precache e FORA do navigateFallback do service worker.
//
// Incidente 1ec91a97 (/trilha-domiflix): sem isso o SW devolve o shell do app e a
// rota cai no 404 da SPA. O defeito é invisível em curl e em aba anônima, que não
// têm service worker registrado — só quem já usou o sistema vê o erro.
//
// Página nova: acrescente a pasta aqui e só aqui.
const PAGINAS_ESTATICAS = ["trilha-domiflix", "guia-tecnico"];

// O PWA precisa instalar somente o shell necessário para abrir a aplicação.
// Chunks lazy de rotas são numerosos e alguns têm vários MiB (catálogos,
// editores, mapas e relatórios). Precachear `**/*.js` anulava o code-splitting:
// cada instalação/atualização baixava centenas de arquivos antes mesmo do
// usuário entrar. Os chunks visitados continuam disponíveis offline pelo cache
// runtime `dominex-build-assets` abaixo.
const CORE_PRECACHE_PATTERNS = [
  "assets/app-entry-*.js",
  "assets/vite-preload-helper-*.js",
  "assets/vendor-react-*.js",
  "assets/vendor-react-query-*.js",
  "assets/vendor-router-*.js",
  "assets/vendor-sonner-*.js",
  "assets/vendor-supabase-*.js",
  "assets/vendor-date-fns-*.js",
  // Módulos leves compartilhados entre o app e a página leve do /cadastro
  // (pixels, atribuição, idioma). O app-entry os importa estaticamente, então
  // entram no precache junto com ele (abrir o PWA offline não pode depender
  // de um chunk que nunca foi baixado).
  "assets/shared-public-*.js",
  // O CSS global da SPA se chama `index-*`. CSS de rotas lazy entra no cache
  // runtime somente quando a tela correspondente for aberta.
  "assets/index-*.css",
  "favicon.{ico,png}",
  "icons/icon-*.png",
  "offline.html",
];

// Módulos-folha (sem React/app) que a SPA e o cadastro leve importam. Ficam
// num chunk nomeado para o precache do PWA poder incluí-lo (ver acima).
const SHARED_PUBLIC_MODULES = [
  "/src/lib/metaPixel.ts",
  "/src/lib/gtag.ts",
  "/src/lib/acquisitionAttribution.ts",
  "/src/lib/acquisitionAttributionSchema.ts",
  "/src/lib/originKey.ts",
  "/src/lib/passwordStrength.ts",
  "/src/lib/phone-validation.ts",
  "/src/lib/i18n/locales.ts",
  "/src/lib/i18n/detectLocale.ts",
  "/src/lib/i18n/countries.ts",
  "/src/data/termsVersion.ts",
  "/src/components/landing/whatsappNumbers.ts",
];

export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [
    proposalAccessDev(),
    react(),
    mode === "development" && componentTagger(),
    VitePWA({
      // autoUpdate + skipWaiting + clientsClaim: o SW novo assume controle
      // imediato no próximo load. Sem isso, o cliente fica preso ao bundle
      // JS antigo e tem que "limpar cache" pra ver release novo (incidente
      // do 1.8.10 — Glacial Cold reportou 10min de cache).
      registerType: "autoUpdate",
      injectRegister: false,
      manifest: false,
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        // Mantém o Workbox responsável por cache/update e acrescenta somente
        // os eventos de Web Push. O script importado participa da verificação
        // de atualização do service worker sem migrar toda a PWA para um SW
        // customizado (reduz risco nos fluxos offline já estabilizados).
        importScripts: ["/sw-origin-guard.js", "/push-sw.js"],
        maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
        globPatterns: CORE_PRECACHE_PATTERNS,
        // Páginas estáticas servidas fora da SPA (public/<pasta>/index.html) não
        // podem entrar no precache nem ser interceptadas pelo navigateFallback —
        // senão o SW devolve o shell do app e a rota cai no 404 da SPA. As duas
        // listas saem de PAGINAS_ESTATICAS (topo do arquivo): estavam escritas à
        // mão e separadas, e é exatamente assim que a próxima página nasce
        // quebrada, lembrando de uma lista e esquecendo a outra.
        globIgnores: [
          // `/index.html` redireciona para `/` no host de produção. Precachear
          // a URL redirecionada faz o Safari rejeitar a navegação controlada
          // pelo SW. O shell canônico `/` entra abaixo como entrada explícita.
          "**/index.html",
          ...PAGINAS_ESTATICAS.map((pasta) => `**/${pasta}/**`),
          // Reconhecimento facial e opcional. Nem a biblioteca pesada nem os
          // pesos do modelo podem atrasar a instalacao/atualizacao do PWA ou
          // virar pre-requisito para registrar o ponto pelo fluxo convencional.
          "**/face-api.esm-*.js",
          "**/models/face-api/**",
        ],
        additionalManifestEntries: [
          { url: "/", revision: `dominex-${APP_VERSION}` },
        ],
        navigateFallback: "/",
        navigateFallbackDenylist: [
          // Página leve do cadastro (cadastro.html, fora da SPA): o SW nunca
          // pode responder com o shell do app nem com versão antiga dela.
          // O Workbox compara com caminho + query string: anúncio chega com
          // ?utm_..., então a query precisa casar aqui também.
          /^\/(?:(?:en|es|fr)\/)?cadastro(?:\.html)?\/?(?:\?.*)?$/,
          /^\/proposta\/?$/,
          /^\/api\/proposal-access$/,
          /^\/~oauth/,
          ...PAGINAS_ESTATICAS.map((pasta) => new RegExp(`^/${pasta}`)),
        ],
        runtimeCaching: [
          // Assets gerados pelo Vite têm hash no nome: CacheFirst é seguro e
          // evita baixar novamente os chunks das rotas já visitadas. O regex
          // começa em `/assets/`, portanto o Workbox só o aplica same-origin.
          {
            urlPattern: /\/assets\/.*\.(?:js|css|woff2?|otf|png|jpe?g|webp|svg)$/i,
            handler: "CacheFirst",
            options: {
              cacheName: "dominex-build-assets",
              expiration: {
                maxEntries: 300,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
              // O host devolve o index.html (200) para chunk que já saiu do ar.
              // Sem este guarda, o HTML ficava salvo como se fosse o chunk.
              plugins: [buildAssetCacheGuard],
            },
          },
          // Arquivos públicos não têm hash. StaleWhileRevalidate acelera o uso
          // recorrente sem prender logos, ícones ou imagens em versão antiga.
          {
            urlPattern: /\/(?:images|icons|fonts)\/.*\.(?:woff2?|otf|png|jpe?g|webp|svg|ico)$/i,
            handler: "StaleWhileRevalidate",
            options: {
              cacheName: "dominex-public-assets",
              expiration: {
                maxEntries: 200,
                maxAgeSeconds: 60 * 60 * 24 * 7,
              },
            },
          },
          // Supabase storage (assets publicos: logos, fotos) — pode cachear.
          // Vídeo/áudio ficam fora do SW: ver src/lib/pwaStorageRoute.ts.
          {
            urlPattern: matchCacheableStorageAsset,
            handler: "CacheFirst",
            options: {
              cacheName: "supabase-storage",
              expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 7 },
            },
          },
          // NUNCA cachear REST/auth/realtime/functions: respostas dependem de
          // JWT/RLS e ficar com OS de outra empresa em cache quebra share-links.
          {
            urlPattern: /^https:\/\/.*\.supabase\.co\/(rest|auth|realtime|functions)\/.*/i,
            handler: "NetworkOnly",
          },
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "google-fonts-stylesheets",
              expiration: { maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "google-fonts-webfonts",
              expiration: { maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
        ],
      },
    }),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      // Duas páginas: a SPA (index.html) e o cadastro leve (cadastro.html,
      // servido em /cadastro pelo Cloudflare Pages). O cadastro NÃO importa o
      // app; só formulário, pixels e float do WhatsApp. Ver src/signup/main.ts.
      input: {
        index: path.resolve(__dirname, "index.html"),
        cadastro: path.resolve(__dirname, "cadastro.html"),
      },
      output: {
        // Nome estável (com hash de conteúdo) para o entry da SPA. Isso
        // permite precachear o shell sem incluir todo chunk chamado `index`.
        entryFileNames: (chunk) =>
          chunk.name === "cadastro" ? "assets/cadastro-[hash].js" : "assets/app-entry-[hash].js",
        // ESTRATÉGIA DE CHUNKING — minimalista de propósito.
        //
        // O ganho real da landing vem do code-splitting POR ROTA (React.lazy em
        // App.tsx): o entry deixou de ser um monolito de 8MB e as libs pesadas
        // (recharts, leaflet, jspdf/xlsx, tiptap, ogl) passam a viver nos chunks
        // LAZY das telas internas que as usam — nunca tocam a landing.
        //
        // LIÇÃO MEDIDA (não reverter sem medir): forçar essas libs em
        // manualChunks PRÓPRIOS é CONTRAPRODUCENTE. O rollup hoista um símbolo
        // compartilhado pro entry e passa a IMPORTAR ESTATICAMENTE o vendor
        // inteiro — então a landing pré-carregava recharts/jspdf à toa, e o
        // último vendor da lista sempre virava âncora do entry. Deixar o rollup
        // distribuir essas libs nos chunks lazy mantém o entry da landing limpo.
        // (Também evita o TDZ que aparece ao fatiar react/radix/supabase.)
        //
        // Override 1: fixar o helper `__vitePreload` num chunk leaf próprio.
        // Sem isso o rollup o ancora dentro de um vendor pesado e o entry arrasta
        // esse vendor só pelo helper. É folha, sem ciclo → TDZ-safe.
        //
        // Override 2 (perf da landing): supabase-js e @tanstack/react-query são
        // importados ESTATICAMENTE pelo AuthProvider (eager no App.tsx), então já
        // estão no caminho crítico — não há como "não baixá-los" sem refatorar o
        // tronco de auth. Mas extraí-los para um vendor próprio quebra o entry de
        // ~1MB em entry (<500KB) + vendor cacheável, e o browser baixa os dois em
        // paralelo. NÃO inclui react/react-dom/radix aqui (fatiar esses dá TDZ,
        // lição medida acima). Estes dois vendors são folhas sem ciclo com o app.
        manualChunks(id) {
          // Dados documentais são folhas sem dependências. Separá-los mantém a
          // tela pequena e cada arquivo dentro do limite de cache offline.
          if (id.endsWith('/src/data/equipmentCatalogAssets.json')) return 'catalog-assets';
          if (id.endsWith('/src/data/daikinCatalog.json')) return 'catalog-daikin';
          if (id.endsWith('/src/data/additionalCatalog.json')) return 'catalog-multibrand';
          if (id.includes("vite/preload-helper")) return "vite-preload-helper";
          // Folhas sem dependência de app usadas pelo app E pelo cadastro leve.
          if (SHARED_PUBLIC_MODULES.some((suffix) => id.endsWith(suffix))) return "shared-public";
          if (id.includes("node_modules/@supabase/")) return "vendor-supabase";
          if (id.includes("node_modules/@tanstack/react-query")) return "vendor-react-query";
          // react-router-dom, sonner (toast) e date-fns também são folhas estáticas
          // do entry (App.tsx as importa eager). Extraí-las enxuga o entry da
          // landing abaixo de 500KB. NÃO mexer em react/react-dom (TDZ, ver acima).
          if (id.includes("node_modules/react-router")) return "vendor-router";
          if (id.includes("node_modules/sonner")) return "vendor-sonner";
          if (id.includes("node_modules/date-fns")) return "vendor-date-fns";
          // react + react-dom + scheduler + jsx-runtime JUNTOS num único vendor.
          // O TDZ medido anteriormente vinha de SEPARAR react de quem o consome
          // (radix) — manter react/react-dom no MESMO chunk não tem ciclo interno
          // e é o padrão seguro. Tira ~130KB de react-dom do entry da landing.
          if (
            /node_modules\/(react|react-dom|scheduler)\//.test(id) ||
            id.includes("node_modules/react/jsx-runtime") ||
            id.includes("node_modules/react/jsx-dev-runtime")
          ) {
            return "vendor-react";
          }
          return undefined;
        },
      },
    },
  },
}));
