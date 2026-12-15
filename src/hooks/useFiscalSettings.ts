import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useUserCompany } from '@/hooks/useUserCompany';
import { getErrorMessage } from '@/utils/errorMessages';

/**
 * Fronteira do Supabase para a configuração fiscal (NFS-e) da própria empresa.
 * own-row em `company_fiscal_settings` (RLS por company_id) — padrão
 * maybeSingle + upsert otimista, igual a useUserPreferences/useCompanySettings.
 *
 * Campos EDITÁVEIS pelo tenant: regime_tributario, inscricao_municipal,
 * inscricao_estadual, codigo_servico_default, item_lc116, iss_aliquota,
 * municipio_ibge, fiscal_ambiente (homologacao|producao), reg_ap_trib_sn,
 * serie_dps e ultimo_numero_dps.
 *
 * Campos READ-ONLY vindos do backend (preenchidos pelas edges de onboarding):
 * certificado_ref, certificate_expires_at e pode_emitir. Nunca gravamos esses
 * pelo client — só as edges os escrevem.
 */

export type FiscalAmbiente = 'homologacao' | 'producao';
export const SIMPLES_NACIONAL_EMISSOR_NACIONAL_DESDE = '2026-11-01';

/** Obrigatoriedade federal de emissão nacional para ME/EPP do Simples. */
export function emissaoNacionalObrigatoriaSimples(
  regimeTributario: unknown,
  dataCompetencia: unknown,
): boolean {
  const competencia = typeof dataCompetencia === 'string' ? dataCompetencia.trim() : '';
  return regimeTributario === 'simples_nacional'
    && /^\d{4}-\d{2}-\d{2}$/.test(competencia)
    && competencia >= SIMPLES_NACIONAL_EMISSOR_NACIONAL_DESDE;
}

export function dataFiscalBrasil(now: number): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(now));
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

/**
 * Regime de apuração dos tributos no Simples Nacional (layout nacional da NFS-e).
 * '1' = tributos federais e municipal (ISS) recolhidos pelo Simples Nacional
 * '2' = tributos federais pelo Simples Nacional e ISS recolhido por fora
 * '3' = tributos federais e municipal recolhidos por fora do Simples Nacional
 * Só é exigido quando a empresa é optante do Simples Nacional.
 */
export type RegApTribSN = '1' | '2' | '3';

/** Normaliza qualquer valor para o enum '1' | '2' | '3' (default '1'). */
export function normalizeRegApTribSN(value: unknown): RegApTribSN {
  return value === '2' || value === '3' ? value : '1';
}

/**
 * CRITÉRIO ÚNICO de "empresa pronta pra emitir NFS-e".
 *
 * Em produção, `pode_emitir` confirma a cobertura do município e é obrigatório.
 * Em homologação, a produção restrita pode não espelhar a parametrização real;
 * o envio da DPS de teste é a validação definitiva e não tem efeito fiscal.
 * Nos dois ambientes, o certificado A1 próprio precisa estar válido.
 * Qualquer tela que pergunte "já dá pra emitir?" tem que usar isto.
 */
export function isFiscalReadyToEmit(
  s: Pick<
    FiscalSettings,
    | 'fiscal_ambiente'
    | 'pode_emitir'
    | 'certificado_ref'
    | 'certificate_expires_at'
    | 'regime_tributario'
  >,
  now = Date.now(),
  dataCompetencia = dataFiscalBrasil(now),
): boolean {
  const coverageReady = s.fiscal_ambiente === 'homologacao'
    || s.pode_emitir
    || emissaoNacionalObrigatoriaSimples(s.regime_tributario, dataCompetencia);
  if (!coverageReady || !s.certificado_ref || !s.certificate_expires_at) return false;
  const expiresAt = new Date(s.certificate_expires_at).getTime();
  return Number.isFinite(expiresAt) && expiresAt > now;
}

export interface FiscalSettings {
  /** Linha da configuração (emitente). null = empresa ainda sem configuração. */
  id: string | null;
  /** Configuração principal (identidade do cadastro da empresa). */
  is_default: boolean;
  // Editáveis
  regime_tributario: string | null;
  inscricao_municipal: string | null;
  inscricao_estadual: string | null;
  codigo_servico_default: string | null;
  codigo_nbs_default: string | null;
  item_lc116: string | null;
  iss_aliquota: number | null;
  municipio_ibge: string | null;
  fiscal_ambiente: FiscalAmbiente;
  reg_ap_trib_sn: RegApTribSN;
  /**
   * Percentual (%) de tributos do Simples Nacional — default salvo pela empresa,
   * usado para pré-preencher o campo homônimo em toda nota nova (ainda editável
   * por nota). Coluna `percentual_trib_sn numeric(7,4)` em `company_fiscal_settings`.
   */
  percentual_trib_sn: number | null;
  ibscbs_regime_regular_inicio: string | null;
  ibscbs_regime_regular_renuncia: string | null;
  ibscbs_regime_regular_resposta: string | null;
  ibscbs_regime_regular_respondido_em: string | null;
  cativ_sn: string | null;
  simples_cbs_percentual: number | null;
  simples_ibs_percentual: number | null;
  nfse_ibscbs_ativo: boolean;
  nfse_ibscbs_cindop: string | null;
  nfse_ibscbs_cst: string | null;
  nfse_ibscbs_cclasstrib: string | null;
  nfse_ibscbs_indfinal: '0' | '1';
  nfse_ibscbs_inddest: '0' | '1';
  /** Série da DPS enviada pela integração própria/API (faixa nacional 1–49.999). */
  serie_dps: string | null;
  /** Último sequencial reservado para uma DPS; a próxima reserva usa este valor + 1. */
  ultimo_numero_dps: number;
  // Read-only (backend)
  /** Ponteiro opaco para o A1 cifrado sob custódia própria. */
  certificado_ref: string | null;
  certificate_expires_at: string | null;
  pode_emitir: boolean;
}

/** Subconjunto que o tenant pode gravar pela tela. */
export type FiscalSettingsEditable = Pick<
  FiscalSettings,
  | 'regime_tributario'
  | 'inscricao_municipal'
  | 'inscricao_estadual'
  | 'codigo_servico_default'
  | 'codigo_nbs_default'
  | 'item_lc116'
  | 'iss_aliquota'
  | 'municipio_ibge'
  | 'fiscal_ambiente'
  | 'reg_ap_trib_sn'
  | 'percentual_trib_sn'
  | 'ibscbs_regime_regular_inicio'
  | 'ibscbs_regime_regular_renuncia'
  | 'ibscbs_regime_regular_resposta'
  | 'ibscbs_regime_regular_respondido_em'
  | 'cativ_sn'
  | 'simples_cbs_percentual'
  | 'simples_ibs_percentual'
  | 'nfse_ibscbs_ativo'
  | 'nfse_ibscbs_cindop'
  | 'nfse_ibscbs_cst'
  | 'nfse_ibscbs_cclasstrib'
  | 'nfse_ibscbs_indfinal'
  | 'nfse_ibscbs_inddest'
  | 'serie_dps'
  | 'ultimo_numero_dps'
>;

export interface DpsNumberingSettings {
  serieDps: string;
  ultimoNumeroDps: number;
}

const MAX_DPS_SERIES = 49_999;
const MAX_DPS_NUMBER = 999_999_999_999_999;

/** Validação compartilhada da numeração usada pelo emissor próprio/API. */
export function validateDpsNumbering(
  values: DpsNumberingSettings,
  currentLastNumber = 0,
): string | null {
  const series = Number(values.serieDps);
  if (!/^\d+$/.test(values.serieDps) || !Number.isInteger(series) || series < 1 || series > MAX_DPS_SERIES) {
    return 'Informe uma série da DPS entre 1 e 49.999 para emissão via API.';
  }
  if (!Number.isSafeInteger(values.ultimoNumeroDps) || values.ultimoNumeroDps < 0 || values.ultimoNumeroDps > MAX_DPS_NUMBER) {
    return 'Informe a última DPS utilizada entre 0 e 999.999.999.999.999.';
  }
  if (values.ultimoNumeroDps < currentLastNumber) {
    return `A numeração só pode avançar. A última DPS reservada é a nº ${currentLastNumber}.`;
  }
  return null;
}

const EMPTY: FiscalSettings = {
  id: null,
  is_default: true,
  regime_tributario: null,
  inscricao_municipal: null,
  inscricao_estadual: null,
  codigo_servico_default: null,
  codigo_nbs_default: null,
  item_lc116: null,
  iss_aliquota: null,
  municipio_ibge: null,
  fiscal_ambiente: 'producao',
  reg_ap_trib_sn: '1',
  percentual_trib_sn: null,
  ibscbs_regime_regular_inicio: null,
  ibscbs_regime_regular_renuncia: null,
  ibscbs_regime_regular_resposta: null,
  ibscbs_regime_regular_respondido_em: null,
  cativ_sn: null,
  simples_cbs_percentual: null,
  simples_ibs_percentual: null,
  nfse_ibscbs_ativo: false,
  nfse_ibscbs_cindop: null,
  nfse_ibscbs_cst: null,
  nfse_ibscbs_cclasstrib: null,
  nfse_ibscbs_indfinal: '0',
  nfse_ibscbs_inddest: '0',
  serie_dps: null,
  ultimo_numero_dps: 0,
  certificado_ref: null,
  certificate_expires_at: null,
  pode_emitir: false,
};

const SELECT_COLS =
  'id, is_default, regime_tributario, inscricao_municipal, inscricao_estadual, codigo_servico_default, codigo_nbs_default, item_lc116, iss_aliquota, municipio_ibge, fiscal_ambiente, reg_ap_trib_sn, percentual_trib_sn, ibscbs_regime_regular_inicio, ibscbs_regime_regular_renuncia, ibscbs_regime_regular_resposta, ibscbs_regime_regular_respondido_em, cativ_sn, simples_cbs_percentual, simples_ibs_percentual, nfse_ibscbs_ativo, nfse_ibscbs_cindop, nfse_ibscbs_cst, nfse_ibscbs_cclasstrib, nfse_ibscbs_indfinal, nfse_ibscbs_inddest, serie_dps, ultimo_numero_dps, certificado_ref, certificate_expires_at, pode_emitir';

/**
 * Configuração fiscal de UM emitente.
 *
 * Sem `fiscalConfigId` = a PRINCIPAL da empresa (caminho histórico; mesma chave
 * de cache de sempre). Com id = aquela linha, sempre escopada pela empresa. A
 * chave por id é SUFIXO da principal, então invalidar
 * `['fiscal-settings', companyId]` derruba todas.
 *
 * Toda escrita filtra por `id`: com mais de um CNPJ, filtrar só por empresa
 * gravaria em todos (WRITE-ALL).
 */
export function useFiscalSettings(fiscalConfigId?: string | null) {
  const { companyId } = useUserCompany();
  const queryClient = useQueryClient();
  const byId = !!fiscalConfigId;
  const queryKey = byId
    ? ['fiscal-settings', companyId, 'by-id', fiscalConfigId]
    : ['fiscal-settings', companyId];

  const query = useQuery({
    queryKey,
    enabled: !!companyId,
    queryFn: async (): Promise<FiscalSettings> => {
      // Colunas da M1 (id/is_default) ainda fora dos tipos gerados.
      const base = supabase
        .from('company_fiscal_settings')
        .select(SELECT_COLS as 'regime_tributario')
        .eq('company_id', companyId!);
      const { data, error } = byId
        ? await base.eq('id', fiscalConfigId!).maybeSingle()
        : await base
          .order('is_default' as 'regime_tributario', { ascending: false })
          .order('created_at', { ascending: true })
          .limit(1)
          .maybeSingle();
      if (error) throw error;
      if (!data) return EMPTY;
      // Normaliza a linha em um record genérico para aplicar defaults e enums
      // defensivos sem espalhar casts campo a campo pela configuração fiscal.
      const row = data as unknown as Record<string, unknown>;
      return {
        ...EMPTY,
        ...row,
        id: typeof row.id === 'string' ? row.id : null,
        is_default: row.is_default !== false,
        certificado_ref: (row.certificado_ref as string | null | undefined) ?? null,
        // `fiscal_ambiente` no banco é text livre — normaliza pro union.
        fiscal_ambiente: row.fiscal_ambiente === 'producao' ? 'producao' : 'homologacao',
        // `reg_ap_trib_sn` tem CHECK ('1'|'2'|'3') no banco, mas normalizamos aqui
        // também para blindar linhas antigas/nulas.
        reg_ap_trib_sn: normalizeRegApTribSN(row.reg_ap_trib_sn),
        // Mantém `null` quando a empresa ainda não definiu o percentual.
        percentual_trib_sn: (row.percentual_trib_sn as number | null | undefined) ?? null,
        serie_dps: (row.serie_dps as string | null | undefined) ?? null,
        ultimo_numero_dps: Number(row.ultimo_numero_dps ?? 0),
      } as FiscalSettings;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (values: Partial<FiscalSettingsEditable>) => {
      if (!companyId) throw new Error('Empresa não identificada.');
      // Normaliza o regime de apuração do Simples (CHECK '1'|'2'|'3' no banco).
      const normalized: Partial<FiscalSettingsEditable> = { ...values };
      if ('reg_ap_trib_sn' in normalized) {
        normalized.reg_ap_trib_sn = normalizeRegApTribSN(normalized.reg_ap_trib_sn);
      }
      const currentId = query.data?.id ?? null;
      if (currentId) {
        // Linha conhecida: UPDATE por id (+ empresa), nunca só por empresa.
        const { error } = await supabase
          .from('company_fiscal_settings')
          .update(normalized as never)
          .eq('id', currentId)
          .eq('company_id', companyId);
        if (error) throw new Error(getErrorMessage(error, 'Não foi possível salvar as configurações fiscais.'));
        return;
      }
      if (byId) throw new Error('Configuração fiscal não encontrada. Recarregue a página.');
      // Primeira configuração da empresa: o banco a marca como principal.
      const { error } = await supabase
        .from('company_fiscal_settings')
        .insert({ company_id: companyId, ...normalized } as never);
      if (error) throw new Error(getErrorMessage(error, 'Não foi possível salvar as configurações fiscais.'));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fiscal-settings', companyId] });
      queryClient.invalidateQueries({ queryKey: ['fiscal-configs', companyId] });
    },
  });

  const saveDpsNumberingMutation = useMutation({
    mutationFn: async (values: DpsNumberingSettings) => {
      if (!companyId) throw new Error('Empresa não identificada.');

      const currentLastNumber = query.data?.ultimo_numero_dps ?? 0;
      const validationError = validateDpsNumbering(values, currentLastNumber);
      if (validationError) throw new Error(validationError);

      const payload = {
        serie_dps: String(Number(values.serieDps)),
        ultimo_numero_dps: values.ultimoNumeroDps,
      };

      // O filtro no próprio UPDATE evita regressão se uma emissão reservar um
      // número entre o carregamento da tela e o clique em salvar.
      const currentId = query.data?.id ?? null;
      if (currentId) {
        const { data, error } = await supabase
          .from('company_fiscal_settings')
          .update(payload)
          .eq('id', currentId)
          .eq('company_id', companyId)
          .lte('ultimo_numero_dps', values.ultimoNumeroDps)
          .select('serie_dps, ultimo_numero_dps')
          .maybeSingle();
        if (error) {
          throw new Error(getErrorMessage(error, 'Não foi possível salvar a numeração da DPS.'));
        }
        if (data) return data;
        throw new Error('A numeração avançou durante a edição. Recarregue e tente novamente.');
      }
      if (byId) throw new Error('Configuração fiscal não encontrada. Recarregue a página.');

      const { data, error } = await supabase
        .from('company_fiscal_settings')
        .update(payload)
        .eq('company_id', companyId)
        .lte('ultimo_numero_dps', values.ultimoNumeroDps)
        .select('serie_dps, ultimo_numero_dps')
        .maybeSingle();
      if (error) {
        throw new Error(getErrorMessage(error, 'Não foi possível salvar a numeração da DPS.'));
      }
      if (data) return data;

      // A linha pode não existir na primeira configuração. Emissão não consegue
      // reservar sequencial sem ela, então o INSERT continua seguro nesse caso.
      const { data: existing, error: readError } = await supabase
        .from('company_fiscal_settings')
        .select('ultimo_numero_dps')
        .eq('company_id', companyId)
        .maybeSingle();
      if (readError) {
        throw new Error(getErrorMessage(readError, 'Não foi possível conferir a numeração atual da DPS.'));
      }
      if (existing) {
        throw new Error(
          `A numeração avançou para ${existing.ultimo_numero_dps} durante a edição. Recarregue e tente novamente.`,
        );
      }

      const { data: inserted, error: insertError } = await supabase
        .from('company_fiscal_settings')
        .insert({ company_id: companyId, ...payload })
        .select('serie_dps, ultimo_numero_dps')
        .single();
      if (insertError) {
        throw new Error(getErrorMessage(insertError, 'Não foi possível salvar a numeração da DPS.'));
      }
      return inserted;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
    },
  });

  const settings = query.data ?? EMPTY;

  return {
    settings,
    /** Id da configuração carregada (null antes da primeira configuração). */
    configId: settings.id,
    /** Empresa realmente apta a emitir (município + A1 próprio válido). */
    readyToEmit: isFiscalReadyToEmit(settings),
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
    save: saveMutation.mutateAsync,
    saveDpsNumbering: saveDpsNumberingMutation.mutateAsync,
    isSaving: saveMutation.isPending || saveDpsNumberingMutation.isPending,
    /** Invalida a query para refletir mudanças feitas pelas edges de onboarding. */
    invalidate: () => queryClient.invalidateQueries({ queryKey }),
  };
}
