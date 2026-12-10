import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useUserCompany } from '@/hooks/useUserCompany';
import { useFiscalConfigs, type FiscalConfigOption } from '@/hooks/useFiscalConfigs';
import {
  pickInitialEmitente,
  readEmitenteGrudento,
  writeEmitenteGrudento,
  type EmitenteScope,
} from '@/lib/fiscal/emitenteGrudento';
import type { FiscalConfigLabel } from '@/lib/fiscal/fiscalConfigLabel';

interface UseEmitenteChoiceOptions {
  scope: EmitenteScope;
  /** Emitente gravado no documento (rascunho/nota existente). Prevalece. */
  documentConfigId?: string | null;
  /** Documento já enviado: o emitente não muda mais. */
  locked?: boolean;
  /** Modal aberto: reavalia a escolha inicial a cada abertura. */
  open?: boolean;
}

export interface EmitenteChoice {
  fiscalConfigId: string | null;
  setFiscalConfigId: (id: string) => void;
  option: FiscalConfigOption | null;
  label: FiscalConfigLabel | null;
  options: FiscalConfigOption[];
  /** Mais de um CNPJ ativo: mostrar seletor, faixa e confirmação. */
  canChoose: boolean;
  isMulti: boolean;
  locked: boolean;
  isLoading: boolean;
  /**
   * Id para mandar às edges: null quando a empresa só tem a principal, para o
   * payload continuar idêntico ao de antes.
   */
  payloadId: string | null;
}

/**
 * Emitente escolhido num modal de nota (NFS-e, NF-e, NFC-e).
 * Prioridade inicial: documento > última escolha do usuário neste aparelho >
 * principal. Escolha manual em cada nota; nada automático.
 */
export function useEmitenteChoice({ scope, documentConfigId, locked = false, open = true }: UseEmitenteChoiceOptions): EmitenteChoice {
  const { user } = useAuth();
  const { companyId } = useUserCompany();
  const { configs, labelsById, canChooseEmitente, isMultiEmitente, isLoading } = useFiscalConfigs();
  const [fiscalConfigId, setState] = useState<string | null>(null);

  // Inicializa uma vez por abertura/documento. Refetch da lista não pode
  // desfazer a escolha que o operador acabou de fazer.
  const initKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (!open) {
      initKeyRef.current = null;
      return;
    }
    if (isLoading) return;
    const key = `${companyId ?? ''}:${documentConfigId ?? ''}`;
    const stillValid = !!fiscalConfigId && configs.some((c) => c.id === fiscalConfigId);
    if (initKeyRef.current === key && stillValid) return;
    initKeyRef.current = key;
    const sticky = readEmitenteGrudento(user?.id, companyId, scope);
    setState(pickInitialEmitente(configs, documentConfigId ?? null, sticky));
  }, [open, isLoading, configs, documentConfigId, user?.id, companyId, scope, fiscalConfigId]);

  const setFiscalConfigId = useCallback((id: string) => {
    if (locked) return;
    setState(id);
    writeEmitenteGrudento(user?.id, companyId, scope, id);
  }, [locked, user?.id, companyId, scope]);

  const option = useMemo(() => configs.find((c) => c.id === fiscalConfigId) ?? null, [configs, fiscalConfigId]);

  return {
    fiscalConfigId,
    setFiscalConfigId,
    option,
    label: fiscalConfigId ? labelsById[fiscalConfigId] ?? null : null,
    options: configs,
    canChoose: canChooseEmitente && !locked,
    isMulti: isMultiEmitente,
    locked,
    isLoading,
    payloadId: isMultiEmitente ? fiscalConfigId : null,
  };
}
