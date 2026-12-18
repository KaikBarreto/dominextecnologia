// ─────────────────────────────────────────────────────────────────────────────
// COPY-SIGNUP-LOCALES — roda DEPOIS do `vite build`.
//
// A página leve do cadastro (cadastro.html, entrada própria do Vite) é servida
// em /cadastro pelo Cloudflare Pages (arquivo estático vence o fallback da SPA).
// O site tem /en, /es e /fr: aqui geramos dist/<idioma>/cadastro.html com a
// mesma página (o JS detecta o idioma pelo caminho), só trocando `lang` e
// canonical. Assets usam caminho absoluto (/assets/...), então a cópia funciona.
// ─────────────────────────────────────────────────────────────────────────────
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DIST = resolve(__dirname, '..', 'dist');
const SRC = join(DIST, 'cadastro.html');

if (!existsSync(SRC)) {
  console.error('[copy-signup-locales] dist/cadastro.html não existe. Rode `vite build` antes.');
  process.exit(1);
}

const html = readFileSync(SRC, 'utf8');
const LANGS = { en: 'en', es: 'es', fr: 'fr' };
for (const [prefix, lang] of Object.entries(LANGS)) {
  const out = join(DIST, prefix, 'cadastro.html');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(
    out,
    html
      .replace('<html lang="pt-BR">', `<html lang="${lang}">`)
      .replace('href="https://www.dominex.app/cadastro"', `href="https://www.dominex.app/${prefix}/cadastro"`),
  );
}
console.log('[copy-signup-locales] cadastro.html copiado para /en, /es e /fr.');
