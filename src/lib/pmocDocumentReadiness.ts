import type { PmocTemplateContext } from '@/utils/pmocDocumentTemplates';

export type PmocReadinessDocumentType =
  | 'dossie_pmoc'
  | 'termo_rt'
  | 'certificado'
  | 'planilha';

export type PmocReadinessField =
  | 'company_cnpj'
  | 'customer'
  | 'responsible_technician'
  | 'rt_name'
  | 'rt_modality'
  | 'rt_cft'
  | 'customer_document'
  | 'customer_address';

export interface PmocDocumentReadinessInput {
  documentType: PmocReadinessDocumentType;
  templateContext?: Partial<PmocTemplateContext>;
  customerId?: string | null;
  responsibleTechnicianId?: string | null;
}

export interface PmocDocumentReadiness {
  blockers: PmocReadinessField[];
  warnings: PmocReadinessField[];
  canGenerate: boolean;
}

function isBlank(value: string | null | undefined): boolean {
  return !value?.trim();
}

/**
 * Espelha as precondições das edge functions de geração PMOC.
 *
 * O frontend explica a pendência antes do clique; a edge function continua
 * sendo a autoridade final. Campos que têm fallback no PDF ou só deixam o
 * documento menos completo entram como aviso e nunca desabilitam a geração.
 */
export function getPmocDocumentReadiness({
  documentType,
  templateContext,
  customerId,
  responsibleTechnicianId,
}: PmocDocumentReadinessInput): PmocDocumentReadiness {
  const blockers: PmocReadinessField[] = [];
  const warnings: PmocReadinessField[] = [];

  if (isBlank(templateContext?.empresa_cnpj)) blockers.push('company_cnpj');
  if (!customerId) blockers.push('customer');
  if (!responsibleTechnicianId) blockers.push('responsible_technician');

  if (responsibleTechnicianId && isBlank(templateContext?.rt_nome)) {
    (documentType === 'planilha' ? warnings : blockers).push('rt_name');
  }
  if (responsibleTechnicianId && isBlank(templateContext?.rt_modalidade)) {
    (documentType === 'planilha' ? warnings : blockers).push('rt_modality');
  }
  if (responsibleTechnicianId && isBlank(templateContext?.rt_cft_crea)) warnings.push('rt_cft');

  if (customerId && isBlank(templateContext?.customer_document)) warnings.push('customer_document');
  if (customerId && isBlank(templateContext?.customer_address)) warnings.push('customer_address');

  return {
    blockers,
    warnings,
    canGenerate: blockers.length === 0,
  };
}
