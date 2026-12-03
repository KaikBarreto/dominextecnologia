import { assert, assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import {
  danfeAppearanceField, danfeAppearanceOf, danfeAppearanceOfPath, danfeFileName, danfeVariantPath, ensureDanfeVariant,
  type DanfeVariantDeps,
} from './danfe-appearance.ts';

const pdf = new Uint8Array(1500); pdf.set([0x25, 0x50, 0x44, 0x46]);
const stored = 'c/55/d/artifacts/h/danfe.pdf';
const chave = '1'.repeat(44);

Deno.test('valor desconhecido vira padrão e só clara viaja ao motor', () => {
  assertEquals(danfeAppearanceOf('clara'), 'clara');
  for (const v of ['padrao', 'CLARA', '', null, undefined, 1, {}]) assertEquals(danfeAppearanceOf(v), 'padrao');
  assertEquals(danfeAppearanceField('clara'), { danfeAparencia: 'clara' });
  assertEquals(danfeAppearanceField('padrao'), {});
});

Deno.test('a aparência fica no nome do arquivo', () => {
  assertEquals(danfeFileName('padrao'), 'danfe.pdf');
  assertEquals(danfeFileName('clara'), 'danfe.clara.pdf');
  assertEquals(danfeAppearanceOfPath(stored), 'padrao');
  assertEquals(danfeAppearanceOfPath('a/danfe.clara.pdf'), 'clara');
  assertEquals(danfeVariantPath(stored, 'clara'), 'c/55/d/artifacts/h/danfe.clara.pdf');
  assertEquals(danfeVariantPath('a/danfe.clara.pdf', 'padrao'), 'a/danfe.pdf');
  assertEquals(danfeVariantPath('a/processado.xml', 'clara'), null);
});

function deps(over: Partial<DanfeVariantDeps> = {}) {
  const calls = { render: [] as Record<string, unknown>[], uploads: [] as string[] };
  const d: DanfeVariantDeps = {
    storedPath: stored, desired: 'clara', chave, loadCnpj: async () => '12.345.678/0001-95', tenantId: 'tenant',
    exists: async () => false,
    upload: async (path) => { calls.uploads.push(path); return true; },
    loadXml: async () => '<nfeProc>' + 'x'.repeat(200) + '</nfeProc>',
    loadLogo: async () => 'bG9nbw==',
    render: async (body) => { calls.render.push(body); return pdf; },
    ...over,
  };
  return { d, calls };
}

Deno.test('mesma aparência do arquivo gravado não chama o motor', async () => {
  const { d, calls } = deps({ desired: 'padrao' });
  assertEquals(await ensureDanfeVariant(d), null);
  assertEquals(calls.render.length, 0);
});

Deno.test('arquivo irmão existente é reaproveitado sem redesenhar', async () => {
  const { d, calls } = deps({ exists: async () => true });
  assertEquals(await ensureDanfeVariant(d), 'c/55/d/artifacts/h/danfe.clara.pdf');
  assertEquals(calls.render.length, 0);
});

Deno.test('redesenha a partir do XML autorizado e guarda ao lado', async () => {
  const { d, calls } = deps();
  assertEquals(await ensureDanfeVariant(d), 'c/55/d/artifacts/h/danfe.clara.pdf');
  assertEquals(calls.uploads, ['c/55/d/artifacts/h/danfe.clara.pdf']);
  const body = calls.render[0];
  assertEquals(body.emitenteCnpj, '12345678000195');
  assertEquals(body.danfeAparencia, 'clara');
  assertEquals(body.logoBase64, 'bG9nbw==');
  assertEquals(body.chave, chave);
  assert(!('destinatarioCnpj' in body));
});

Deno.test('voltar para padrão não envia danfeAparencia', async () => {
  const { d, calls } = deps({ storedPath: 'c/55/d/artifacts/h/danfe.clara.pdf', desired: 'padrao' });
  assertEquals(await ensureDanfeVariant(d), 'c/55/d/artifacts/h/danfe.pdf');
  assert(!('danfeAparencia' in calls.render[0]));
});

Deno.test('qualquer falha devolve null (serve o arquivo gravado)', async () => {
  assertEquals(await ensureDanfeVariant(deps({ render: async () => { throw new Error('motor fora'); } }).d), null);
  assertEquals(await ensureDanfeVariant(deps({ render: async () => new Uint8Array(10) }).d), null);
  assertEquals(await ensureDanfeVariant(deps({ upload: async () => false }).d), null);
  assertEquals(await ensureDanfeVariant(deps({ loadXml: async () => null }).d), null);
  assertEquals(await ensureDanfeVariant(deps({ loadXml: async () => '<NFe/>' }).d), null);
  assertEquals(await ensureDanfeVariant(deps({ chave: '123' }).d), null);
  assertEquals(await ensureDanfeVariant(deps({ loadCnpj: async () => '123' }).d), null);
  const { d, calls } = deps({ loadLogo: async () => { throw new Error('sem logo'); } });
  assertEquals(await ensureDanfeVariant(d), 'c/55/d/artifacts/h/danfe.clara.pdf');
  assert(!('logoBase64' in calls.render[0]));
});
