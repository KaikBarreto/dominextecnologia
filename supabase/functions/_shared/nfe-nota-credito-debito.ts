// Nota de crédito (finNFe 5) e nota de débito (finNFe 6) da NF-e.
//
// Fonte: NT 2025.002-RTC v1.61, campos B25, B25.1 e B25.2 e as regras B25-30 a
// B25.2-40, I08-140/144, VC01-20/30/40. "Crédito" e "débito" são sempre do ponto
// de vista de quem emite: a nota de crédito reduz o imposto devido pelo
// emitente, a de débito aumenta.
//
// Este arquivo é a régua ÚNICA. A edge `plugnotas-emit` usa para montar e
// recusar; a tela importa o mesmo arquivo (como já faz com
// `nfe-direct-capability.ts`) para oferecer só o que o emissor aceita. Módulo
// puro: sem Deno, sem Supabase, sem DOM.
//
// O motor fiscal (`motor-fiscal`, `app/nfe/xml.py`) repete as mesmas listas e
// valida o XML no XSD. Liberar um tipo novo exige mexer nos dois lados.

export const FINALIDADE_NOTA_CREDITO = 5;
export const FINALIDADE_NOTA_DEBITO = 6;

export type ReferenciaNotaOriginal = 'cabecalho' | 'item';

export interface TipoNotaCreditoDebito {
  /** Código de dois dígitos que vai em tpNFCredito ou tpNFDebito. */
  codigo: string;
  /** Nome oficial na NT. */
  nomeOficial: string;
  /**
   * ICMS, IPI, PIS e Cofins podem aparecer nesta nota? Regra B25-80
   * (rejeição 1001): só nas exceções. Onde é false, a nota leva só IBS/CBS.
   */
  permiteTributosAntigos: boolean;
  /** Onde a nota original é apontada (regras B25-30 e VC01-30/40). */
  referencia: ReferenciaNotaOriginal;
  /** Regras B25-50 e B25-60: a nota apontada é do próprio emitente e da mesma UF. */
  referenciaDoProprioEmitente: boolean;
  /** Regra I08-140 (rejeição 327): só CFOP de devolução, ou 1.949/2.949. */
  exigeCfopDeDevolucao: boolean;
}

/**
 * Tipos de nota de crédito que o emissor aceita hoje.
 *
 * Fora daqui, de propósito: 01 (multa e juros, emitida pelo comprador), 02 (só a
 * partir de 2029) e 05 (sucessão).
 */
export const TIPOS_NOTA_CREDITO: Readonly<Record<string, TipoNotaCreditoDebito>> = Object.freeze({
  '03': {
    codigo: '03',
    nomeOficial: 'Retorno por recusa total na entrega ou por não localização do destinatário',
    permiteTributosAntigos: true,
    referencia: 'cabecalho',
    referenciaDoProprioEmitente: true,
    exigeCfopDeDevolucao: true,
  },
  '04': {
    codigo: '04',
    nomeOficial: 'Redução de valores ou quantidades',
    permiteTributosAntigos: true,
    referencia: 'cabecalho',
    referenciaDoProprioEmitente: true,
    exigeCfopDeDevolucao: false,
  },
  '06': {
    codigo: '06',
    nomeOficial: 'Retorno por recusa parcial na entrega',
    permiteTributosAntigos: true,
    referencia: 'item',
    referenciaDoProprioEmitente: true,
    exigeCfopDeDevolucao: true,
  },
});

/**
 * Tipos de nota de débito que o emissor aceita hoje.
 *
 * Fora daqui: 03 e 08 (bloqueados pela SEFAZ, rejeição 1289), 01, 02, 05 e 06
 * (sem uso no depósito) e 07 (perda em estoque: exige o grupo de estorno de
 * crédito com data da perda a partir de 01/01/2027, regra UB118a-30).
 */
export const TIPOS_NOTA_DEBITO: Readonly<Record<string, TipoNotaCreditoDebito>> = Object.freeze({
  '04': {
    codigo: '04',
    nomeOficial: 'Multa e juros',
    permiteTributosAntigos: false,
    referencia: 'item',
    referenciaDoProprioEmitente: false,
    exigeCfopDeDevolucao: false,
  },
  '09': {
    codigo: '09',
    nomeOficial: 'Retorno por recusa parcial na entrega (emitida pelo destinatário)',
    permiteTributosAntigos: true,
    referencia: 'item',
    referenciaDoProprioEmitente: false,
    exigeCfopDeDevolucao: true,
  },
});

/**
 * CFOPs marcados como devolução na tabela do Portal da NF-e (indDevol=1) que o
 * sistema já usa. Na ENTRADA valem também 1.949 e 2.949, aceitos pela exceção 1
 * da regra I08-140 (NT 2026.009); na SAÍDA não há essa exceção.
 */
const CFOPS_ENTRADA_DE_RETORNO = new Set([
  '1201', '1202', '1410', '1411', '1949',
  '2201', '2202', '2410', '2411', '2949',
]);
const CFOPS_SAIDA_DE_RETORNO = new Set([
  '5201', '5202', '5410', '5411',
  '6201', '6202', '6410', '6411',
]);

/** O CFOP serve para nota de retorno (regra I08-140) no sentido informado? */
export function isCfopAceitoNoRetorno(cfop: unknown, sentido: 'entrada' | 'saida' = 'entrada'): boolean {
  const codigo = String(cfop ?? '').replace(/\D/g, '');
  return (sentido === 'saida' ? CFOPS_SAIDA_DE_RETORNO : CFOPS_ENTRADA_DE_RETORNO).has(codigo);
}

function doisDigitos(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  const texto = String(raw).trim();
  if (!/^[0-9]{1,2}$/.test(texto)) return null;
  return texto.padStart(2, '0');
}

function soDigitos(raw: unknown): string {
  return String(raw ?? '').replace(/\D/g, '');
}

export interface NotaCreditoDebitoResolvida {
  finalidade: 5 | 6;
  ehCredito: boolean;
  tipo: TipoNotaCreditoDebito;
  /** A nota sai sem ICMS, IPI, PIS e Cofins (só IBS/CBS). */
  somenteIbsCbs: boolean;
}

/** O mínimo da nota que este módulo lê. Colunas de `invoices`. */
export interface NotaCreditoDebitoInvoice {
  finalidade?: number | string | null;
  invoice_type?: string | null;
  tp_nf_credito?: string | null;
  tp_nf_debito?: string | null;
  somente_ibs_cbs?: boolean | null;
  ref_nfe_key?: string | null;
}

export function isNotaCreditoOuDebito(invoice: NotaCreditoDebitoInvoice | null | undefined): boolean {
  const finalidade = Number(invoice?.finalidade);
  return finalidade === FINALIDADE_NOTA_CREDITO || finalidade === FINALIDADE_NOTA_DEBITO;
}

/**
 * Lê finalidade e tipo da nota. Devolve null para qualquer nota que não seja de
 * crédito ou de débito, e também quando o tipo falta ou não é suportado: quem
 * decide recusar é `validarNotaCreditoDebito`.
 */
export function resolverNotaCreditoDebito(
  invoice: NotaCreditoDebitoInvoice | null | undefined,
): NotaCreditoDebitoResolvida | null {
  const finalidade = Number(invoice?.finalidade);
  if (finalidade === FINALIDADE_NOTA_CREDITO) {
    const tipo = TIPOS_NOTA_CREDITO[doisDigitos(invoice?.tp_nf_credito) ?? ''];
    if (!tipo) return null;
    return {
      finalidade: 5,
      ehCredito: true,
      tipo,
      somenteIbsCbs: !tipo.permiteTributosAntigos || invoice?.somente_ibs_cbs === true,
    };
  }
  if (finalidade === FINALIDADE_NOTA_DEBITO) {
    const tipo = TIPOS_NOTA_DEBITO[doisDigitos(invoice?.tp_nf_debito) ?? ''];
    if (!tipo) return null;
    return {
      finalidade: 6,
      ehCredito: false,
      tipo,
      somenteIbsCbs: !tipo.permiteTributosAntigos || invoice?.somente_ibs_cbs === true,
    };
  }
  return null;
}

export interface NotaCreditoDebitoItem {
  material_name?: string | null;
  cfop?: string | null;
  ref_nfe_key?: string | null;
  ref_item_number?: number | string | null;
}

export interface NotaCreditoDebitoEmitente {
  /** CNPJ do emitente (com ou sem máscara). */
  cnpj?: string | null;
  /** Sigla da UF do emitente (ex.: "SP"). */
  uf?: string | null;
}

/** Código IBGE da UF, o mesmo que abre a chave de acesso. */
const CODIGO_IBGE_DA_UF: Readonly<Record<string, string>> = Object.freeze({
  RO: '11', AC: '12', AM: '13', RR: '14', PA: '15', AP: '16', TO: '17',
  MA: '21', PI: '22', CE: '23', RN: '24', PB: '25', PE: '26', AL: '27',
  SE: '28', BA: '29', MG: '31', ES: '32', RJ: '33', SP: '35', PR: '41',
  SC: '42', RS: '43', MS: '50', MT: '51', GO: '52', DF: '53',
});

/**
 * A nota de crédito é uma nota de ENTRADA que desfaz ou reduz uma VENDA do
 * próprio emitente. Por isso a classificação de IBS/CBS dela é a da venda (par
 * de saída da configuração), não a de compra.
 */
export function notaCreditoEspelhaVenda(invoice: NotaCreditoDebitoInvoice | null | undefined): boolean {
  return Number(invoice?.finalidade) === FINALIDADE_NOTA_CREDITO;
}

/**
 * Tudo o que impede a nota de crédito ou de débito de sair, em português, dizendo
 * o que fazer. Lista vazia = pode emitir. Para qualquer outra finalidade devolve
 * lista vazia, exceto quando um tipo foi gravado numa nota que não é de crédito
 * nem de débito (rejeições 1139 e 1163).
 */
export function validarNotaCreditoDebito(
  invoice: NotaCreditoDebitoInvoice | null | undefined,
  items: readonly NotaCreditoDebitoItem[] | null | undefined,
  emitente: NotaCreditoDebitoEmitente = {},
): string[] {
  const finalidade = Number(invoice?.finalidade);
  const tipoCredito = doisDigitos(invoice?.tp_nf_credito);
  const tipoDebito = doisDigitos(invoice?.tp_nf_debito);

  if (finalidade !== FINALIDADE_NOTA_CREDITO && finalidade !== FINALIDADE_NOTA_DEBITO) {
    if (tipoCredito || tipoDebito) {
      return [
        'Esta nota tem tipo de nota de crédito ou de débito gravado, mas a finalidade dela é outra. ' +
        'Refaça a nota a partir da nota original, em "Gerar nota de crédito".',
      ];
    }
    return [];
  }

  const ehCredito = finalidade === FINALIDADE_NOTA_CREDITO;
  const nome = ehCredito ? 'nota de crédito' : 'nota de débito';
  const errors: string[] = [];

  if (ehCredito ? !!tipoDebito : !!tipoCredito) {
    errors.push(`Esta ${nome} está com o tipo da outra finalidade gravado. Refaça a nota a partir da nota original.`);
  }
  const codigo = ehCredito ? tipoCredito : tipoDebito;
  if (!codigo) {
    errors.push(`Falta o motivo da ${nome}. Refaça a nota a partir da nota original e escolha o motivo.`);
    return errors;
  }
  const tipo = (ehCredito ? TIPOS_NOTA_CREDITO : TIPOS_NOTA_DEBITO)[codigo];
  if (!tipo) {
    errors.push(`O sistema ainda não emite ${nome} do tipo ${codigo}.`);
    return errors;
  }

  // Regras B25-110 (1161) e B25-120 (1162).
  const tipoDaNota = String(invoice?.invoice_type ?? '');
  if (ehCredito && tipoDaNota !== 'entrada') {
    errors.push('Nota de crédito precisa ser uma nota de entrada. Refaça a nota a partir da nota original.');
  }
  if (!ehCredito && tipoDaNota !== 'saida') {
    errors.push('Nota de débito precisa ser uma nota de saída. Refaça a nota a partir da nota original.');
  }

  const lista = items ?? [];
  const chaveCabecalho = soDigitos(invoice?.ref_nfe_key);

  if (tipo.referencia === 'cabecalho') {
    // Regras B25-30/B25-40 (254/255): uma única nota, no cabeçalho.
    if (chaveCabecalho.length !== 44) {
      errors.push(
        `A ${nome} precisa apontar a nota original (chave de acesso de 44 dígitos). ` +
        'Crie a nota pelo botão "Gerar nota de crédito" da nota original, que já traz a chave.',
      );
    } else {
      // Regra B25-100 (1003): modelo 55. Tipo 03 aceita também NFC-e (65).
      const modelo = chaveCabecalho.slice(20, 22);
      const modelosAceitos = codigo === '03' && ehCredito ? ['55', '65'] : ['55'];
      if (!modelosAceitos.includes(modelo)) {
        errors.push(`A ${nome} só pode apontar para uma NF-e (modelo 55). A chave informada é de outro tipo de documento.`);
      }
      if (tipo.referenciaDoProprioEmitente) {
        const cnpj = soDigitos(emitente.cnpj);
        // Regra B25-50 (269).
        if (cnpj.length === 14 && chaveCabecalho.slice(6, 20) !== cnpj) {
          errors.push(
            `A ${nome} só pode apontar para uma nota emitida pela própria empresa. ` +
            'A chave informada é de uma nota de outro CNPJ.',
          );
        }
        // Regra B25-60 (678).
        const uf = CODIGO_IBGE_DA_UF[String(emitente.uf ?? '').trim().toUpperCase()];
        if (uf && chaveCabecalho.slice(0, 2) !== uf) {
          errors.push(`A ${nome} só pode apontar para uma nota emitida no mesmo estado da empresa.`);
        }
      }
    }
    // Regra VC01-40 (1042): sem referência por item neste tipo. Só vale para a
    // nota de crédito; a tela nunca grava a referência por item nela.
    if (ehCredito && lista.some((item) => Number(item?.ref_item_number) > 0 || soDigitos(item?.ref_nfe_key).length > 0)) {
      errors.push(
        'Esta nota de crédito aponta a nota original uma vez só, no cabeçalho. ' +
        'Há item com nota de origem própria: refaça a nota a partir da nota original.',
      );
    }
  } else {
    // Regra VC01-30 (1038): a nota original é apontada em cada item.
    const semOrigem: string[] = [];
    lista.forEach((item, index) => {
      const chave = soDigitos(item?.ref_nfe_key).length === 44 ? soDigitos(item?.ref_nfe_key) : chaveCabecalho;
      const numero = Number(item?.ref_item_number);
      if (chave.length !== 44 || !Number.isInteger(numero) || numero <= 0) {
        semOrigem.push(`item ${index + 1} (${String(item?.material_name ?? '').trim() || 'sem descrição'})`);
      }
    });
    if (semOrigem.length > 0) {
      errors.push(
        `A ${nome} precisa apontar, em cada item, a nota original e o número do item nela. ` +
        `Falta em: ${semOrigem.join(', ')}.`,
      );
    }
  }

  if (lista.length === 0) {
    errors.push(`A ${nome} precisa de pelo menos um item.`);
  }

  // Regra I08-140 (327).
  if (tipo.exigeCfopDeDevolucao) {
    const sentido = ehCredito ? 'entrada' : 'saida';
    const foraDaLista = lista
      .map((item, index) => ({ index, cfop: soDigitos(item?.cfop) }))
      .filter(({ cfop }) => cfop.length === 4 && !isCfopAceitoNoRetorno(cfop, sentido));
    if (foraDaLista.length > 0) {
      errors.push(
        (ehCredito
          ? 'Nota de crédito de carga recusada só aceita CFOP de devolução (1.201, 1.202, 2.201, 2.202) ou 1.949/2.949. '
          : 'Nota de débito de carga recusada só aceita CFOP de devolução (5.201, 5.202, 6.201, 6.202). ') +
        `Corrija o CFOP em: ${foraDaLista.map(({ index, cfop }) => `item ${index + 1} (${cfop})`).join(', ')}.`,
      );
    }
  }

  return errors;
}

const TRIBUTOS_ANTIGOS = ['icms', 'ipi', 'pis', 'cofins'] as const;

/**
 * Aplica as regras da nota de crédito ou de débito num payload de emissão já
 * montado: grava o tipo, tira ICMS/IPI/PIS/Cofins quando a nota leva só IBS/CBS
 * (zerando os totais correspondentes) e posiciona a referência à nota original.
 *
 * Altera o payload recebido. Devolve os erros que impedem a emissão; com erro, o
 * payload não deve ser enviado.
 */
export function aplicarNotaCreditoDebitoNoPayload(
  payload: Record<string, any>,
  regra: NotaCreditoDebitoResolvida,
): string[] {
  const errors: string[] = [];
  delete payload.tipoNotaCredito;
  delete payload.tipoNotaDebito;
  payload.finalidade = regra.finalidade;
  if (regra.ehCredito) payload.tipoNotaCredito = regra.tipo.codigo;
  else payload.tipoNotaDebito = regra.tipo.codigo;

  const itens: any[] = Array.isArray(payload.itens) ? payload.itens : [];

  if (regra.tipo.referencia === 'cabecalho') {
    for (const item of itens) delete item.dfeReferenciado;
  } else {
    // Regra VC01-20 (1010): cabeçalho e item não convivem.
    delete payload.notaReferenciada;
  }

  if (regra.somenteIbsCbs) {
    const semIbsCbs: number[] = [];
    const comIpi: number[] = [];
    itens.forEach((item, index) => {
      const tributos = item?.tributos ?? {};
      if (!tributos.ibscbs) semIbsCbs.push(index + 1);
      // O IPI destacado entra no valor da nota; tirar o grupo deixaria o total errado.
      if (Number(tributos.ipi?.valor) > 0) comIpi.push(index + 1);
      for (const nome of TRIBUTOS_ANTIGOS) delete tributos[nome];
      // vTotTrib (Lei 12.741) soma tributos que esta nota não carrega.
      delete tributos.valorAproximadoTributos;
      // cBenef pertence ao ICMS, que saiu.
      delete item.codigoBeneficioFiscal;
    });
    if (semIbsCbs.length > 0) {
      errors.push(
        'Esta nota leva só IBS e CBS, mas a empresa não destaca IBS/CBS ' +
        `(${semIbsCbs.length === 1 ? 'item' : 'itens'} ${semIbsCbs.join(', ')}). ` +
        (regra.tipo.permiteTributosAntigos
          ? 'Desmarque "só IBS e CBS" na nota ou ative o IBS/CBS na Configuração Fiscal.'
          : 'Ative o IBS/CBS na Configuração Fiscal antes de emitir.'),
      );
    }
    if (comIpi.length > 0) {
      errors.push(
        `Nota só com IBS e CBS não pode ter IPI destacado (${comIpi.length === 1 ? 'item' : 'itens'} ${comIpi.join(', ')}).`,
      );
    }
    const total = payload.total;
    if (total && typeof total === 'object') {
      total.baseCalculoIcms = 0;
      total.valorIcms = 0;
      total.valorPis = 0;
      total.valorCofins = 0;
      total.valorIpi = 0;
      total.valorAproximadoTributos = 0;
    }
  }

  return errors;
}
