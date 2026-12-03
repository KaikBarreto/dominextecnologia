// ============================================================================
// Aparência do DANFE da NF-e (modelo 55): `padrao` (títulos de seção em faixa
// preta) ou `clara` (sem as faixas). É só estética: nunca recusa uma emissão e
// nunca custa o logo. O motor fiscal só recebe o campo quando a escolha é `clara`.
//
// Nota JÁ emitida: o PDF gravado na emissão é imutável e a linha da nota não é
// regravada. A aparência fica no NOME do arquivo (`danfe.pdf` = padrão,
// `danfe.clara.pdf` = clara, lado a lado na mesma pasta). Ao abrir o PDF, se a
// aparência escolhida difere da do arquivo gravado, procura-se o arquivo irmão e,
// se não existe, o motor redesenha a partir do XML autorizado e o resultado é
// guardado ao lado. Qualquer falha devolve `null` e o chamador entrega o PDF que
// já existe: trocar a aparência nunca pode deixar o cliente sem o DANFE.
// ============================================================================

export type DanfeAppearance = 'padrao' | 'clara';

/** Valor persistido/recebido -> aparência. Qualquer coisa desconhecida é `padrao`. */
export const danfeAppearanceOf = (value: unknown): DanfeAppearance => value === 'clara' ? 'clara' : 'padrao';

/** Campo enviado ao motor: só existe quando a escolha é `clara`. */
export const danfeAppearanceField = (appearance: DanfeAppearance): { danfeAparencia?: 'clara' } =>
  appearance === 'clara' ? { danfeAparencia: 'clara' } : {};

export const danfeAppearanceOfPath = (path: string): DanfeAppearance => /\.clara\.pdf$/i.test(path) ? 'clara' : 'padrao';

/** Nome do arquivo do DANFE gravado na emissão para a aparência usada. */
export const danfeFileName = (appearance: DanfeAppearance): string => appearance === 'clara' ? 'danfe.clara.pdf' : 'danfe.pdf';

/** Path do arquivo irmão na aparência pedida; `null` se o path não é de um PDF. */
export function danfeVariantPath(path: string, appearance: DanfeAppearance): string | null {
  if (!/\.pdf$/i.test(path)) return null;
  const base = path.replace(/\.clara\.pdf$/i, '').replace(/\.pdf$/i, '');
  return appearance === 'clara' ? `${base}.clara.pdf` : `${base}.pdf`;
}

export const looksLikePdf = (bytes: Uint8Array | null | undefined): bytes is Uint8Array =>
  !!bytes && bytes.length >= 1000 && bytes.length <= 2_000_000 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;

export interface DanfeVariantDeps {
  /** Path do PDF gravado na emissão (`danfe_pdf_path`). */
  storedPath: string;
  /** Aparência escolhida hoje pelo emitente. */
  desired: DanfeAppearance;
  chave: string;
  loadCnpj: () => Promise<string>;
  tenantId: string;
  exists: (path: string) => Promise<boolean>;
  upload: (path: string, bytes: Uint8Array) => Promise<boolean>;
  loadXml: () => Promise<string | null>;
  loadLogo: () => Promise<string | null>;
  render: (body: Record<string, unknown>) => Promise<Uint8Array>;
}

/**
 * Devolve o path do arquivo na aparência escolhida QUANDO ela difere da do arquivo
 * gravado (criando-o se preciso). `null` = sirva o arquivo gravado.
 */
export async function ensureDanfeVariant(deps: DanfeVariantDeps): Promise<string | null> {
  try {
    if (deps.desired === danfeAppearanceOfPath(deps.storedPath)) return null;
    const variant = danfeVariantPath(deps.storedPath, deps.desired);
    if (!variant) return null;
    if (await deps.exists(variant)) return variant;

    const xml = (await deps.loadXml())?.trim() ?? '';
    const chave = deps.chave.replace(/\D/g, '');
    const cnpj = (await deps.loadCnpj()).replace(/\D/g, '');
    if (!xml.includes('<nfeProc') || chave.length !== 44 || cnpj.length !== 14) return null;
    const logoBase64 = await deps.loadLogo().catch(() => null);
    const pdf = await deps.render({
      tenantId: deps.tenantId,
      chave,
      emitenteCnpj: cnpj,
      xmlProcessado: xml,
      ...danfeAppearanceField(deps.desired),
      ...(logoBase64 ? { logoBase64 } : {}),
    });
    if (!looksLikePdf(pdf)) return null;
    // Sem conseguir guardar não há arquivo para assinar: segue com o gravado e o
    // próximo download tenta redesenhar de novo.
    return (await deps.upload(variant, pdf)) ? variant : null;
  } catch (error) {
    console.warn('[danfe-appearance] seguindo com o DANFE gravado:', error instanceof Error ? error.message.slice(0, 200) : typeof error);
    return null;
  }
}
