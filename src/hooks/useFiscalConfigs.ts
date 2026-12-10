import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useUserCompany } from '@/hooks/useUserCompany';
import { getErrorMessage } from '@/utils/errorMessages';
import {
  buildFiscalConfigLabels,
  type FiscalConfigIdentity,
  type FiscalConfigLabel,
} from '@/lib/fiscal/fiscalConfigLabel';

/**
 * Configurações fiscais (EMITENTES) da empresa — fronteira do Supabase.
 *
 * Cada linha de `company_fiscal_settings` é um CNPJ emitente. A PRINCIPAL
 * (`is_default`) usa a identidade do cadastro da empresa (`company_settings`),
 * injetada aqui para que toda tela mostre nome e CNPJ sem saber disso. As
 * ADICIONAIS têm CNPJ, razão social e endereço próprios.
 *
 * Plano: docs/planos/2026-12-10-multiplas-configuracoes-fiscais.md.
 *
 * A chave é SUFIXO de `['fiscal-settings', companyId]`: quem já invalida a
 * configuração fiscal derruba a lista também.
 */

export interface FiscalConfigOption extends FiscalConfigIdentity {
  is_default: boolean;
  ativo: boolean;
  telefone: string | null;
  email: string | null;
  cep: string | null;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  municipio_ibge: string | null;
  regime_tributario: string | null;
  inscricao_estadual: string | null;
  inscricao_municipal: string | null;
  fiscal_ambiente: 'homologacao' | 'producao';
  pode_emitir: boolean;
  has_certificate: boolean;
  certificate_expires_at: string | null;
}

export interface FiscalConfigSlots {
  included: number;
  extra: number;
  limit: number;
  extraPrice: number;
  active: number;
  total: number;
}

export interface FiscalConfigIdentityInput {
  apelido?: string | null;
  razao_social?: string | null;
  nome_fantasia?: string | null;
  telefone?: string | null;
  email?: string | null;
  cep?: string | null;
  logradouro?: string | null;
  numero?: string | null;
  complemento?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  uf?: string | null;
  municipio_ibge?: string | null;
  inscricao_estadual?: string | null;
  inscricao_municipal?: string | null;
}

export interface CreateFiscalConfigInput {
  cnpj: string;
  razao_social: string;
  apelido?: string | null;
  nome_fantasia?: string | null;
  regime_tributario?: string | null;
  inscricao_estadual?: string | null;
  inscricao_municipal?: string | null;
}

type DbResult<T> = { data: T | null; error: { message?: string; code?: string; hint?: string } | null };
type UntypedClient = {
  rpc: <T>(fn: string, args?: Record<string, unknown>) => PromiseLike<DbResult<T>>;
  from: (table: string) => {
    select: (columns: string) => {
      eq: (column: string, value: string) => {
        order: (column: string, opts: { ascending: boolean }) => {
          order: (column: string, opts: { ascending: boolean }) => PromiseLike<DbResult<Record<string, unknown>[]>>;
        };
        maybeSingle: () => PromiseLike<DbResult<Record<string, unknown>>>;
      };
    };
    update: (values: Record<string, unknown>) => {
      eq: (column: string, value: string) => {
        eq: (column: string, value: string) => PromiseLike<DbResult<null>>;
      };
    };
  };
};
/** Colunas/RPCs da M1 ainda fora dos tipos gerados. */
const db = supabase as unknown as UntypedClient;

const LIST_COLUMNS =
  'id, apelido, is_default, ativo, cnpj, razao_social, nome_fantasia, telefone, email, cep, logradouro, numero, complemento, bairro, cidade, uf, municipio_ibge, regime_tributario, inscricao_estadual, inscricao_municipal, fiscal_ambiente, pode_emitir, certificado_ref, certificate_expires_at, created_at';

const str = (value: unknown): string | null => {
  const s = typeof value === 'string' ? value.trim() : '';
  return s ? s : null;
};

export const fiscalConfigsKey = (companyId: string | null) => ['fiscal-settings', companyId, 'configs'] as const;
export const fiscalConfigSlotsKey = (companyId: string | null) => ['fiscal-settings', companyId, 'slots'] as const;

/** Mensagem do banco (já em PT-BR) quando houver; senão o fallback. */
function dbMessage(error: { message?: string } | null, fallback: string): string {
  const raw = error?.message?.trim();
  if (raw && /[áéíóúãõç]|configura|CNPJ|emitente|Limite|principal/i.test(raw)) return raw;
  return getErrorMessage(error, fallback);
}

/** É a recusa de limite de configurações (gatilho do banco)? */
export function isFiscalConfigLimitError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? '');
  return /Limite de configura..es fiscais atingido/i.test(message);
}

export function useFiscalConfigs() {
  const { companyId } = useUserCompany();
  const queryClient = useQueryClient();

  const listQuery = useQuery({
    queryKey: fiscalConfigsKey(companyId),
    enabled: !!companyId,
    staleTime: 60_000,
    queryFn: async (): Promise<FiscalConfigOption[]> => {
      const [configs, company] = await Promise.all([
        db.from('company_fiscal_settings')
          .select(LIST_COLUMNS)
          .eq('company_id', companyId!)
          .order('is_default', { ascending: false })
          .order('created_at', { ascending: true }),
        supabase
          .from('company_settings')
          .select('name, document, zip_code, address, address_number, complement, neighborhood, city, state')
          .eq('company_id', companyId!)
          .maybeSingle(),
      ]);
      if (configs.error) throw new Error(dbMessage(configs.error, 'Não foi possível carregar as configurações fiscais.'));
      const companyRow = (company.data ?? {}) as Record<string, unknown>;

      return (configs.data ?? []).map((row) => {
        const isDefault = row.is_default === true;
        // Principal: identidade canônica do cadastro da empresa.
        const identity = isDefault
          ? {
            cnpj: str(companyRow.document),
            razao_social: str(companyRow.name),
            nome_fantasia: null,
            cep: str(companyRow.zip_code),
            logradouro: str(companyRow.address),
            numero: str(companyRow.address_number),
            complemento: str(companyRow.complement),
            bairro: str(companyRow.neighborhood),
            cidade: str(companyRow.city),
            uf: str(companyRow.state),
          }
          : {
            cnpj: str(row.cnpj),
            razao_social: str(row.razao_social),
            nome_fantasia: str(row.nome_fantasia),
            cep: str(row.cep),
            logradouro: str(row.logradouro),
            numero: str(row.numero),
            complemento: str(row.complemento),
            bairro: str(row.bairro),
            cidade: str(row.cidade),
            uf: str(row.uf),
          };
        return {
          id: String(row.id),
          apelido: str(row.apelido),
          is_default: isDefault,
          ativo: row.ativo !== false,
          telefone: str(row.telefone),
          email: str(row.email),
          municipio_ibge: str(row.municipio_ibge),
          regime_tributario: str(row.regime_tributario),
          inscricao_estadual: str(row.inscricao_estadual),
          inscricao_municipal: str(row.inscricao_municipal),
          fiscal_ambiente: row.fiscal_ambiente === 'homologacao' ? 'homologacao' : 'producao',
          pode_emitir: row.pode_emitir === true,
          has_certificate: !!str(row.certificado_ref),
          certificate_expires_at: str(row.certificate_expires_at),
          ...identity,
        } satisfies FiscalConfigOption;
      });
    },
  });

  const slotsQuery = useQuery({
    queryKey: fiscalConfigSlotsKey(companyId),
    enabled: !!companyId,
    staleTime: 60_000,
    queryFn: async (): Promise<FiscalConfigSlots> => {
      const { data, error } = await db.rpc<Record<string, unknown>>('fiscal_config_slots');
      if (error) throw new Error(dbMessage(error, 'Não foi possível consultar os espaços de configuração fiscal.'));
      const row = data ?? {};
      return {
        included: Number(row.included ?? 2),
        extra: Number(row.extra ?? 0),
        limit: Number(row.limit ?? 2),
        extraPrice: Number(row.extra_price ?? 100),
        active: Number(row.active ?? 0),
        total: Number(row.total ?? 0),
      };
    },
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['fiscal-settings', companyId] });

  const createMutation = useMutation({
    mutationFn: async (input: CreateFiscalConfigInput) => {
      const { data, error } = await db.rpc<string>('fiscal_config_create', {
        p_cnpj: input.cnpj.replace(/\D/g, ''),
        p_razao_social: input.razao_social.trim(),
        p_apelido: input.apelido?.trim() || null,
        p_nome_fantasia: input.nome_fantasia?.trim() || null,
        p_regime_tributario: input.regime_tributario || null,
        p_inscricao_estadual: input.inscricao_estadual?.trim() || null,
        p_inscricao_municipal: input.inscricao_municipal?.trim() || null,
      });
      if (error) throw new Error(dbMessage(error, 'Não foi possível adicionar a configuração fiscal.'));
      return String(data);
    },
    onSettled: invalidate,
  });

  const setActiveMutation = useMutation({
    mutationFn: async ({ id, ativo }: { id: string; ativo: boolean }) => {
      const { error } = await db.rpc('fiscal_config_set_active', { p_fiscal_config_id: id, p_ativo: ativo });
      if (error) throw new Error(dbMessage(error, 'Não foi possível alterar a configuração fiscal.'));
    },
    onSettled: invalidate,
  });

  const updateIdentityMutation = useMutation({
    mutationFn: async ({ id, values }: { id: string; values: FiscalConfigIdentityInput }) => {
      if (!companyId) throw new Error('Empresa não identificada.');
      const payload: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(values)) {
        if (value === undefined) continue;
        const trimmed = typeof value === 'string' ? value.trim() : value;
        payload[key] = trimmed === '' ? null : trimmed;
      }
      if (typeof payload.uf === 'string') payload.uf = payload.uf.toUpperCase();
      if (typeof payload.cep === 'string') payload.cep = payload.cep.replace(/\D/g, '') || null;
      // Sempre por id (+ empresa): filtrar só por empresa gravaria em todos os CNPJs.
      const { error } = await db.from('company_fiscal_settings').update(payload).eq('id', id).eq('company_id', companyId);
      if (error) throw new Error(dbMessage(error, 'Não foi possível salvar os dados do emitente.'));
    },
    onSettled: invalidate,
  });

  const updateCnpjMutation = useMutation({
    mutationFn: async ({ id, cnpj }: { id: string; cnpj: string }) => {
      const { error } = await db.rpc('fiscal_config_update_cnpj', { p_fiscal_config_id: id, p_cnpj: cnpj.replace(/\D/g, '') });
      if (error) throw new Error(dbMessage(error, 'Não foi possível alterar o CNPJ.'));
    },
    onSettled: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db.rpc('fiscal_config_delete', { p_fiscal_config_id: id });
      if (error) throw new Error(dbMessage(error, 'Não foi possível excluir a configuração fiscal.'));
    },
    onSettled: invalidate,
  });

  const configs = useMemo(() => listQuery.data ?? [], [listQuery.data]);
  const activeConfigs = useMemo(() => configs.filter((c) => c.ativo), [configs]);
  const labelsById: Record<string, FiscalConfigLabel> = useMemo(() => buildFiscalConfigLabels(configs), [configs]);
  const defaultConfig = configs.find((c) => c.is_default) ?? null;

  return {
    configs,
    activeConfigs,
    defaultConfig,
    labelsById,
    /** true só a partir do 2º CNPJ — gate de TODA marca de emitente na UI. */
    isMultiEmitente: configs.length > 1,
    /** 2+ ativos: só aí o seletor "Emitir por" aparece nos modais. */
    canChooseEmitente: activeConfigs.length > 1,
    isLoading: listQuery.isLoading,
    isError: listQuery.isError,
    slots: slotsQuery.data ?? null,
    slotsLoading: slotsQuery.isLoading,
    createConfig: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    setActive: setActiveMutation.mutateAsync,
    updateIdentity: updateIdentityMutation.mutateAsync,
    isUpdatingIdentity: updateIdentityMutation.isPending,
    updateCnpj: updateCnpjMutation.mutateAsync,
    deleteConfig: deleteMutation.mutateAsync,
    refetch: () => Promise.all([listQuery.refetch(), slotsQuery.refetch()]),
  };
}

export interface ContractFiscalConfigResult {
  requiresPayment: boolean;
  checkoutUrl: string | null;
  amountDue: number | null;
  message: string;
}

/** Contrata configurações fiscais adicionais (R$ 100/mês cada, preço do banco). */
export function useContractFiscalConfigs() {
  const { companyId } = useUserCompany();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (targetExtra: number): Promise<ContractFiscalConfigResult> => {
      if (!companyId) throw new Error('Empresa não identificada.');
      const { data, error } = await supabase.functions.invoke('change-fiscal-configs', {
        body: { company_id: companyId, target_extra_fiscal_configs: targetExtra },
      });
      if (error) {
        const resp = (error as { context?: Response }).context;
        let message = 'Não foi possível contratar a configuração fiscal adicional.';
        try {
          const body = resp ? await resp.json() : null;
          if (body?.message) message = String(body.message);
        } catch { /* corpo ilegível: mantém a mensagem padrão */ }
        throw new Error(message);
      }
      const body = (data ?? {}) as Record<string, unknown>;
      return {
        requiresPayment: body.requires_payment === true,
        checkoutUrl: typeof body.checkout_url === 'string' ? body.checkout_url : null,
        amountDue: typeof body.amount_due === 'number' ? body.amount_due : null,
        message: String(body.message ?? ''),
      };
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['fiscal-settings', companyId] });
      queryClient.invalidateQueries({ queryKey: ['company-modules', companyId] });
      queryClient.invalidateQueries({ queryKey: ['company-modules-info', companyId] });
    },
  });
}
