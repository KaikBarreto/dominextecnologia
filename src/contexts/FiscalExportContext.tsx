// Estado GLOBAL da exportação contábil (base: ExportProgressContext da EcoSistema).
//
// Vive acima das rotas para sobreviver à navegação: quem dispara o pacote em
// Notas Fiscais pode fechar o modal e seguir trabalhando; a barra de progresso
// continua visível até o download começar.
//
// O pipeline pesado (ZIP, planilha, PDF) só é carregado quando alguém exporta,
// então este provider não acrescenta peso nem consultas às demais telas.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import {
  FiscalExportCancelledError,
  type FiscalExportCompany,
  type FiscalExportInput,
  type FiscalExportStats,
} from '@/utils/fiscalExport/types';

export type FiscalExportState =
  | { status: 'idle' }
  | { status: 'running'; progress_percent: number; message: string; abortController: AbortController }
  | { status: 'done'; filename: string; sizeBytes: number; stats: FiscalExportStats }
  | { status: 'error'; errorMessage: string; cancelled: boolean };

export interface FiscalExportMeta {
  company: FiscalExportCompany;
  emitterLabels: Record<string, string>;
  multiEmitter: boolean;
}

interface FiscalExportContextValue {
  state: FiscalExportState;
  startExport: (input: FiscalExportInput, meta: FiscalExportMeta) => Promise<void>;
  cancel: () => void;
  dismiss: () => void;
}

const FiscalExportContext = createContext<FiscalExportContextValue | null>(null);

const DONE_AUTO_DISMISS_MS = 12_000;
const CANCEL_AUTO_DISMISS_MS = 4_000;

export function FiscalExportProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth();
  const { locale } = useAppLocaleContext();
  const t = MESSAGES[locale].app.fiscalExport.progress;
  const [state, setState] = useState<FiscalExportState>({ status: 'idle' });

  // O pipeline dura minutos: refs evitam closure velha de estado e de textos.
  const stateRef = useRef(state);
  stateRef.current = state;
  const textRef = useRef(t);
  textRef.current = t;

  // Troca de conta com pacote em andamento: os documentos são de outra empresa.
  const userId = user?.id ?? null;
  useEffect(() => {
    return () => {
      const current = stateRef.current;
      if (current.status === 'running') current.abortController.abort();
      setState({ status: 'idle' });
    };
  }, [userId]);

  // Aviso nativo do navegador ao fechar ou recarregar a aba durante o pacote.
  // A trava é desligada ANTES de disparar o download: o clique no arquivo gerado
  // não pode, em navegador nenhum, virar um "deseja sair desta página?".
  const unloadGuard = useRef(false);
  useEffect(() => {
    if (state.status !== 'running') return;
    unloadGuard.current = true;
    const handler = (event: BeforeUnloadEvent) => {
      if (!unloadGuard.current) return;
      event.preventDefault();
      event.returnValue = '';
      return '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [state.status]);

  const cancel = useCallback(() => {
    const current = stateRef.current;
    if (current.status !== 'running') return;
    current.abortController.abort();
    setState({ status: 'error', errorMessage: textRef.current.cancelled, cancelled: true });
  }, []);

  const dismiss = useCallback(() => setState({ status: 'idle' }), []);

  const startExport = useCallback(
    async (input: FiscalExportInput, meta: FiscalExportMeta) => {
      const text = textRef.current;
      const companyId = profile?.user_id === user?.id ? profile?.company_id ?? null : null;
      // O pacote só roda para a empresa da sessão atual, nunca para um id recebido de fora.
      if (!user || !companyId || companyId !== input.company_id) {
        toast.error(text.noCompany);
        return;
      }
      if (stateRef.current.status === 'running') {
        toast.error(text.alreadyRunning, { description: text.alreadyRunningHint });
        return;
      }

      const abortController = new AbortController();
      setState({ status: 'running', progress_percent: 0, message: text.starting, abortController });

      try {
        const { runFiscalExport, triggerBlobDownload } = await import('@/utils/fiscalExport/runFiscalExport');
        if (abortController.signal.aborted) throw new FiscalExportCancelledError();
        const result = await runFiscalExport(input, {
          userId: user.id,
          userFallbackName: profile?.full_name || user.email || 'Usuário',
          company: meta.company,
          emitterLabels: meta.emitterLabels,
          multiEmitter: meta.multiEmitter,
          signal: abortController.signal,
          onProgress: ({ progress_percent, message }) =>
            setState((previous) =>
              previous.status === 'running' && previous.abortController === abortController
                ? { ...previous, progress_percent, message }
                : previous,
            ),
        });
        if (abortController.signal.aborted) throw new FiscalExportCancelledError();

        unloadGuard.current = false;
        triggerBlobDownload(result.blob, result.filename);
        const done: FiscalExportState = {
          status: 'done',
          filename: result.filename,
          sizeBytes: result.sizeBytes,
          stats: result.stats,
        };
        setState(done);
        toast.success(textRef.current.toastDone, {
          description: textRef.current.toastDoneHint.replace('{count}', String(result.stats.total_documents)),
        });
        setTimeout(() => setState((previous) => (previous === done ? { status: 'idle' } : previous)), DONE_AUTO_DISMISS_MS);
      } catch (error) {
        if (error instanceof FiscalExportCancelledError || abortController.signal.aborted) {
          const cancelled: FiscalExportState = { status: 'error', errorMessage: textRef.current.cancelled, cancelled: true };
          setState((previous) =>
            previous.status === 'running' && previous.abortController !== abortController ? previous : cancelled,
          );
          setTimeout(
            () => setState((previous) => (previous.status === 'error' && previous.cancelled ? { status: 'idle' } : previous)),
            CANCEL_AUTO_DISMISS_MS,
          );
          return;
        }
        // Só mensagens escritas para o usuário chegam à tela; o resto vira texto genérico.
        const friendly =
          error instanceof Error && /^(Não foi possível|Nenhum documento)/.test(error.message)
            ? error.message
            : textRef.current.genericError;
        console.error('[FiscalExport] pipeline falhou:', error);
        setState({ status: 'error', errorMessage: friendly, cancelled: false });
        toast.error(textRef.current.toastError, { description: friendly });
      }
    },
    [profile, user],
  );

  const value = useMemo<FiscalExportContextValue>(
    () => ({ state, startExport, cancel, dismiss }),
    [state, startExport, cancel, dismiss],
  );

  return <FiscalExportContext.Provider value={value}>{children}</FiscalExportContext.Provider>;
}

export function useFiscalExport(): FiscalExportContextValue {
  const context = useContext(FiscalExportContext);
  if (!context) throw new Error('useFiscalExport precisa estar dentro de FiscalExportProvider');
  return context;
}
