import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchFiscalDocuments } from '@/utils/fiscalExport/fetchDocuments';
import type { FiscalExportDocument, FiscalExportInput } from '@/utils/fiscalExport/types';

/**
 * Documentos do período em versão LEVE (sem XML nem dados da nota), só para o
 * resumo do modal de exportação contábil mostrar quantos entram no pacote.
 *
 * A chave leva apenas o que muda a consulta (empresa, emitente, período, tipos
 * e ambiente). Situação e operação são aplicadas na tela, sobre o resultado,
 * então marcar e desmarcar esses filtros não dispara nova ida ao banco.
 */
export function useFiscalExportPreview(input: FiscalExportInput | null, enabled: boolean) {
  const kinds = input ? [...input.kinds].sort().join(',') : '';
  return useQuery<FiscalExportDocument[]>({
    queryKey: [
      'fiscal-export-preview',
      input?.company_id ?? null,
      input?.fiscal_config_id ?? null,
      input?.start_date ?? null,
      input?.end_date ?? null,
      input?.time_zone ?? null,
      input?.environment ?? null,
      kinds,
    ],
    enabled: enabled && !!input && input.kinds.length > 0,
    queryFn: ({ signal }) => fetchFiscalDocuments(input as FiscalExportInput, signal, { light: true }),
    placeholderData: keepPreviousData,
    // Notas mudam de situação a qualquer momento: o resumo é sempre recontado ao abrir.
    staleTime: 0,
    gcTime: 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
}
