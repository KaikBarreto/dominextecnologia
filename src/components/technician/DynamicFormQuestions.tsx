import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Check, X, Pencil, AlertTriangle, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getErrorMessage } from '@/utils/errorMessages';
import { Checkbox } from '@/components/ui/checkbox';
import { SignaturePad } from '@/components/SignaturePad';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NumericInput } from '@/components/ui/numeric-input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { writeFormResponse } from '@/hooks/formResponseWrite';
import { OsPhotoField } from '@/components/technician/OsPhotoField';
import { OsVideoField } from '@/components/technician/OsVideoField';
import { useToast } from '@/hooks/use-toast';
import type { FormQuestion } from '@/types/database';
import { computeVisibleQuestionIds } from '@/components/contracts/visitQuestionVisibility';
import { frequencyLabel } from '@/components/contracts/questionFrequency';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import { keepsAnswerControlsVisible } from './dynamicFormQuestionUx';
import { useOsRemoteSignatures } from '@/hooks/useOsRemoteSignatures';
import {
  findRemoteSignatureRequest,
  isRemoteSignaturePending,
  isSignedRemotely,
} from '@/lib/remoteSignature';
import { RemoteSignatureLinkControl, SignatureOrigin } from './RemoteSignatureLinkControl';
import { useRemoteSignatureShare } from './remoteSignatureContext';

interface FormResponse {
  question_id: string;
  response_value: string | null;
  response_photo_url: string | null;
  response_video_url: string | null;
  /** Quando foi gravada; diferencia assinatura por link × no local. */
  responded_at?: string | null;
}

/** Pergunta aceita assinatura (tipo único ou entre os tipos de resposta). */
const acceptsSignature = (q: FormQuestion) =>
  q.question_type === 'signature' || (Array.isArray(q.answer_types) && q.answer_types.includes('signature'));

export interface FormValidationResult {
  isValid: boolean;
  missingQuestions: string[];
  /**
   * Total de perguntas VISÍVEIS obrigatórias deste checklist (denominador do
   * contador "X de Y" no cabeçalho — item 6). 0 quando não há obrigatórias.
   */
  requiredCount: number;
  /** Quantas dessas obrigatórias já foram respondidas (numerador do "X de Y"). */
  answeredRequiredCount: number;
  /**
   * Quantas das obrigatórias pendentes são AUTO-PREENCHÍVEIS como "Conforme"/"Sim"
   * (tipo conformidade/boolean — item 7). Texto/número/seleção NÃO entram aqui:
   * continuam exigindo resposta manual.
   */
  autoFillableCount: number;
  /**
   * Total de perguntas VISÍVEIS nesta visita (depois do filtro de frequência/1ª
   * OS), obrigatórias E opcionais. É o DENOMINADOR do contador "X de Y" exibido no
   * cabeçalho — o usuário espera ver o total de perguntas, não só as obrigatórias.
   * Em OS avulsa (sem visibility) = total de perguntas do template.
   */
  visibleCount: number;
  /** Quantas dessas visíveis (qualquer tipo) já têm resposta válida (NUMERADOR). */
  answeredCount: number;
}

/**
 * Contexto de agendamento do contrato pra filtrar perguntas por visita (Fase B,
 * fatia B3.1). Só vem quando a OS pertence a um CONTRATO. Ausente (undefined) =
 * OS avulsa → nenhum filtro, render idêntico ao comportamento histórico.
 */
export interface ContractVisibilityContext {
  /**
   * Datas REAIS de TODAS as visitas do contrato (as `scheduled_date` de todas as
   * OSs daquele `contract_id`). É o calendário do motor E a base do índice desta
   * visita — elimina a divergência de reconstruir o calendário (plano mensal,
   * remarcação, virada de mês). Vazio/ausente → helper mostra tudo.
   */
  visitDates?: (string | null | undefined)[] | null;
  /** scheduled_date desta OS (yyyy-mm-dd). */
  scheduledDate?: string | null;
  /**
   * IDs de perguntas EXCLUÍDAS da PRIMEIRA OS DESTE equipamento (flag
   * `contract_items.first_os_excluded_questions`, fatia F3). É a âncora por
   * equipamento (Opção A do CEO): incluída → 'due_now', excluída → 'contract_start',
   * sobrescrevendo o `start_kind` do template. Só afeta perguntas COM frequência.
   * Ausente = sem flag = comportamento atual. Como é POR EQUIPAMENTO, o pai
   * (TechnicianOS) monta um contexto específico por acordeão de equipamento.
   */
  excludedQuestionIds?: Set<string>;
}

/**
 * Pergunta auto-preenchível como "Conforme"/"Sim" (item 7). Só quando o tipo
 * EFETIVO é único e é conformidade ou boolean — esses têm padrão seguro. Tipos
 * compostos (answer_types com mais de um) ou livres (texto/número/seleção/foto/
 * assinatura/medição) NUNCA são auto-preenchidos. Devolve também o valor a gravar.
 */
function autoFillValueFor(q: FormQuestion): string | null {
  const answerTypes = q.answer_types;
  const effectiveTypes = answerTypes && answerTypes.length > 0 ? answerTypes : [q.question_type];
  if (effectiveTypes.length !== 1) return null;
  const type = effectiveTypes[0];
  if (type === 'conformidade') return 'Conforme';
  if (type === 'boolean') return 'true';
  return null;
}

interface DynamicFormQuestionsProps {
  serviceOrderId: string;
  templateId: string;
  equipmentId?: string;
  onValidationChange?: (result: FormValidationResult) => void;
  /** Informa ao fluxo da OS que ainda há respostas em gravação. */
  onSavingChange?: (saving: boolean) => void;
  /**
   * Bloqueia o preenchimento (OS pausada). Mantém a leitura das respostas já
   * dadas, mas desabilita toggles, inputs, uploads e edição. Liberar = retomar a OS.
   */
  readOnly?: boolean;
  /**
   * Quando setado (OS de CONTRATO), filtra as perguntas exibidas pelas que
   * "vencem" nesta visita conforme a frequência por pergunta. Perguntas sem
   * frequência e perguntas já respondidas nunca somem. Ausente = OS avulsa →
   * sem filtro. O helper `computeVisibleQuestionIds` garante o fallback
   * "mostra tudo" em qualquer incerteza.
   */
  visibility?: ContractVisibilityContext;
  /**
   * Registra (ou limpa, com null) uma função imperativa que auto-marca as
   * perguntas VISÍVEIS obrigatórias do tipo conformidade/boolean ainda em branco
   * como "Conforme"/"Sim", salvando-as (item 7). O pai (TechnicianOS) guarda
   * estas funções por checklist e dispara todas no atalho "marcar restantes e
   * finalizar". Só conformidade/boolean: texto/número/seleção NUNCA são tocados.
   */
  registerAutoFill?: (fn: (() => Promise<void>) | null) => void;
  /** Remove a superfície cinza de cada pergunta quando o checklist já está
   * dentro de um bloco próprio (como na execução da OS). */
  plainQuestionSurface?: boolean;
}

export function DynamicFormQuestions({ serviceOrderId, templateId, equipmentId, onValidationChange, onSavingChange, readOnly = false, visibility, registerAutoFill, plainQuestionSurface = false }: DynamicFormQuestionsProps) {
  const { toast } = useToast();
  const { locale } = useAppLocaleContext();
  const t = MESSAGES[locale].app.os.dynamicForm;
  // Assinatura por link: só na tela do técnico logado (provider presente).
  const remoteShare = useRemoteSignatureShare();
  const remoteSignatures = useOsRemoteSignatures(serviceOrderId, { enabled: !!remoteShare });
  const remoteSignatureData = remoteShare ? remoteSignatures.data : undefined;
  const remoteRequestFor = useCallback(
    (questionId: string) =>
      findRemoteSignatureRequest(remoteSignatureData, {
        target: 'form_question',
        questionId,
        equipmentId: equipmentId ?? null,
      }),
    [remoteSignatureData, equipmentId],
  );
  const [questions, setQuestions] = useState<FormQuestion[]>([]);
  const [responses, setResponses] = useState<Record<string, FormResponse>>({});
  const [loading, setLoading] = useState(true);
  const [savingQuestions, setSavingQuestions] = useState<Set<string>>(() => new Set());
  const responsesRef = useRef<Record<string, FormResponse>>({});
  const persistedResponsesRef = useRef<Record<string, FormResponse>>({});
  const saveQueuesRef = useRef<Map<string, Promise<void>>>(new Map());
  const saveVersionsRef = useRef<Map<string, number>>(new Map());
  const pendingSaveCountsRef = useRef<Map<string, number>>(new Map());
  const totalPendingSavesRef = useRef(0);
  // Campos de texto atualizam `responses` durante a digitação; espelha sempre o
  // render mais recente para o save disparado no blur usar esse valor.
  responsesRef.current = responses;
  const [editingQuestion, setEditingQuestion] = useState<string | null>(null);
  // Pergunta que está sendo preenchida AGORA pela primeira vez (campo focado e
  // ainda sem resposta quando o técnico tocou nele). Ver `openFieldEdit`.
  const [fillingQuestion, setFillingQuestion] = useState<string | null>(null);

  // Refs dos campos de TEXTO/NÚMERO por pergunta. Ao entrar em edição (lápis), o
  // técnico já quer digitar — damos foco automático no campo correspondente sem
  // exigir um segundo toque. Guardamos por id porque há N perguntas na tela.
  const textInputRefs = useRef<Record<string, HTMLTextAreaElement | HTMLInputElement | null>>({});
  const setTextInputRef = useCallback(
    (id: string) => (el: HTMLTextAreaElement | HTMLInputElement | null) => {
      textInputRefs.current[id] = el;
    },
    [],
  );

  // Foca o campo quando ELE entra em edição. Roda quando `editingQuestion` muda;
  // o rAF garante que o input já foi montado (troca read-only → editável) antes
  // do .focus(). Só age no campo que acabou de abrir — não rouba foco de outros.
  // Se o campo JÁ está focado (o próprio onFocus dele é que abriu a edição), não
  // mexe: refocar jogaria o cursor pro fim do texto quando o técnico tocou no meio.
  useEffect(() => {
    if (!editingQuestion) return;
    const raf = requestAnimationFrame(() => {
      const el = textInputRefs.current[editingQuestion];
      if (el && el !== document.activeElement) {
        el.focus();
        // Cursor no fim do texto já existente (em vez de selecionar tudo).
        const len = el.value?.length ?? 0;
        try { el.setSelectionRange(len, len); } catch { /* input number não suporta */ }
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [editingQuestion]);

  // Mantém a callback do pai sempre fresca SEM colocá-la nas deps do effect.
  // O pai (TechnicianOS) passa um arrow inline recriado a cada render; se ele
  // entrasse nas deps, o effect rodaria → setState no pai → novo render →
  // nova função → effect de novo = loop infinito ("Maximum update depth").
  const onValidationChangeRef = useRef(onValidationChange);
  useEffect(() => {
    onValidationChangeRef.current = onValidationChange;
  });

  const onSavingChangeRef = useRef(onSavingChange);
  useEffect(() => {
    onSavingChangeRef.current = onSavingChange;
  });

  useEffect(() => () => {
    if (totalPendingSavesRef.current > 0) onSavingChangeRef.current?.(false);
  }, []);

  // Última validação emitida, pra não notificar o pai com resultado idêntico
  // (corta re-renders desnecessários e qualquer eco de loop).
  const lastValidationRef = useRef<string | null>(null);

  // Perguntas que JÁ APARECERAM nesta sessão (FIX 4). Uma pergunta visível não
  // pode sumir no meio do preenchimento — caso clássico: o técnico LIMPA a
  // resposta de uma pergunta que não vence nesta visita; sem isto, ela some na
  // hora (some do `answeredQuestionIds` e deixa de cair no motor). Acumulamos os
  // ids num ref que NUNCA remove; unimos ao conjunto visível abaixo.
  const everShownRef = useRef<Set<string>>(new Set());

  // Snapshot fresco pra a função de auto-preenchimento (item 7). Registramos UMA
  // função estável no pai; ela lê daqui no momento do clique (não fecha sobre
  // valores velhos). `saveFn` aponta sempre pro saveResponse atual.
  const autoFillDataRef = useRef<{
    questions: FormQuestion[];
    responses: Record<string, FormResponse>;
    saveFn: (q: string, v: string | null, p?: string | null) => Promise<void>;
  }>({ questions: [], responses: {}, saveFn: async () => {} });
  // Callback de registro do pai mantida fresca (mesmo motivo do onValidationChange).
  const registerAutoFillRef = useRef(registerAutoFill);
  useEffect(() => {
    registerAutoFillRef.current = registerAutoFill;
  });

  // Perguntas VISÍVEIS nesta visita (Fase B, fatia B3.1). Só filtra quando a OS
  // é de CONTRATO (prop `visibility` presente). OS avulsa = lista intacta. O
  // helper já garante "mostra tudo" em qualquer incerteza; perguntas sem
  // frequência e já respondidas nunca somem. Filtra TANTO o render QUANTO a
  // validação de obrigatórias (pergunta escondida não pode travar a conclusão).
  const visibleQuestions = useMemo(() => {
    if (!visibility) return questions;
    const answeredQuestionIds = new Set(
      Object.values(responses)
        .filter((r) => r.response_value?.trim() || r.response_photo_url || r.response_video_url)
        .map((r) => r.question_id),
    );
    const visibleIds = computeVisibleQuestionIds({
      visitDates: visibility.visitDates,
      scheduledDate: visibility.scheduledDate,
      questions,
      answeredQuestionIds,
      excludedQuestionIds: visibility.excludedQuestionIds,
    });
    // Une as que já apareceram nesta sessão (nunca remove durante o uso).
    for (const id of everShownRef.current) visibleIds.add(id);
    const result = questions.filter((q) => visibleIds.has(q.id));
    // Registra as visíveis agora pra não sumirem em renders seguintes.
    for (const q of result) everShownRef.current.add(q.id);
    return result;
  }, [visibility, questions, responses]);

  // Troca de OS/equipamento/template = nova sessão de preenchimento → zera o
  // acumulador (senão perguntas de outra visita vazariam pra esta).
  useEffect(() => {
    everShownRef.current = new Set();
  }, [serviceOrderId, templateId, equipmentId]);

  // Validation effect — depende SÓ de dados (questions/responses), não da callback.
  useEffect(() => {
    const cb = onValidationChangeRef.current;
    if (!cb || visibleQuestions.length === 0) {
      // Sem perguntas visíveis (ex.: nenhuma vence nesta visita) → nada pendente.
      if (cb && questions.length > 0) {
        const result: FormValidationResult = {
          isValid: true,
          missingQuestions: [],
          requiredCount: 0,
          answeredRequiredCount: 0,
          autoFillableCount: 0,
          visibleCount: 0,
          answeredCount: 0,
        };
        const signature = JSON.stringify(result);
        if (signature !== lastValidationRef.current) {
          lastValidationRef.current = signature;
          cb(result);
        }
      }
      return;
    }

    const requiredQuestions = visibleQuestions.filter(q => q.is_required);
    const missingQuestions: string[] = [];
    let autoFillableCount = 0;

    requiredQuestions.forEach(q => {
      const response = responses[q.id];
      const hasValue = response?.response_value?.trim() || response?.response_photo_url || response?.response_video_url;
      // Link de assinatura enviado e ainda válido: o técnico pode finalizar; a
      // assinatura entra depois como resposta desta pergunta.
      const awaitingRemoteSignature = acceptsSignature(q) && isRemoteSignaturePending(remoteRequestFor(q.id));
      if (!hasValue && !awaitingRemoteSignature) {
        missingQuestions.push(q.question);
        // Pendência auto-preenchível: pergunta de tipo único conformidade/boolean
        // (essas têm padrão seguro "Conforme"/"Sim"). Tipos compostos/livres não.
        if (autoFillValueFor(q) !== null) autoFillableCount++;
      }
    });

    // Contador EXIBIDO no cabeçalho (X de Y) = total de perguntas VISÍVEIS nesta
    // visita (obrigatórias + opcionais) e quantas delas já têm resposta válida.
    // Independente do gate de finalizar (que segue só nas obrigatórias).
    const answeredCount = visibleQuestions.reduce((n, q) => {
      const response = responses[q.id];
      const hasValue = response?.response_value?.trim() || response?.response_photo_url || response?.response_video_url;
      return hasValue ? n + 1 : n;
    }, 0);

    const result: FormValidationResult = {
      isValid: missingQuestions.length === 0,
      missingQuestions,
      requiredCount: requiredQuestions.length,
      answeredRequiredCount: requiredQuestions.length - missingQuestions.length,
      autoFillableCount,
      visibleCount: visibleQuestions.length,
      answeredCount,
    };

    // Só emite se mudou de fato.
    const signature = JSON.stringify(result);
    if (signature === lastValidationRef.current) return;
    lastValidationRef.current = signature;

    cb(result);
  }, [visibleQuestions, questions, responses, remoteRequestFor]);

  useEffect(() => {
    fetchQuestions();
    fetchResponses();
  }, [templateId, serviceOrderId, equipmentId]);

  const fetchQuestions = async () => {
    try {
      const { data, error } = await supabase
        .from('form_questions')
        .select('*')
        .eq('template_id', templateId)
        .order('position', { ascending: true });

      if (error) throw error;
      setQuestions((data as FormQuestion[]) || []);
    } catch (error: unknown) {
      console.error('Error fetching questions:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchResponses = async () => {
    try {
      // First get question IDs for THIS template to avoid cross-equipment contamination
      const { data: templateQuestions } = await supabase
        .from('form_questions')
        .select('id')
        .eq('template_id', templateId);
      
      const questionIds = (templateQuestions || []).map(q => q.id);
      if (questionIds.length === 0) {
        responsesRef.current = {};
        persistedResponsesRef.current = {};
        setResponses({});
        return;
      }

      let query = supabase
        .from('form_responses')
        .select('*')
        .eq('service_order_id', serviceOrderId)
        .in('question_id', questionIds);

      // Filter by equipment_id to isolate responses per equipment
      if (equipmentId) {
        query = query.eq('equipment_id', equipmentId);
      }

      const { data, error } = await query;

      if (error) throw error;

      const responsesMap: Record<string, FormResponse> = {};
      (data || []).forEach((r) => {
        responsesMap[r.question_id] = {
          question_id: r.question_id,
          response_value: r.response_value,
          response_photo_url: r.response_photo_url,
          response_video_url: r.response_video_url ?? null,
          responded_at: r.responded_at ?? null,
        };
      });
      responsesRef.current = responsesMap;
      persistedResponsesRef.current = responsesMap;
      setResponses(responsesMap);
    } catch (error: unknown) {
      console.error('Error fetching responses:', error);
    }
  };

  // Assinatura feita pelo link chega no banco sem passar por esta tela: traz só
  // as respostas dessas perguntas (merge), sem tocar no que está sendo digitado.
  const signedRemotelyIds = useMemo(
    () =>
      questions
        .filter((q) => acceptsSignature(q) && remoteRequestFor(q.id)?.status === 'signed')
        .map((q) => q.id)
        .sort()
        .join(','),
    [questions, remoteRequestFor],
  );
  useEffect(() => {
    if (!signedRemotelyIds) return;
    const missing = signedRemotelyIds
      .split(',')
      .filter((id) => !responsesRef.current[id]?.response_value?.trim());
    if (missing.length === 0) return;
    let cancelled = false;
    (async () => {
      let query = supabase
        .from('form_responses')
        .select('question_id, response_value, response_photo_url, response_video_url, responded_at')
        .eq('service_order_id', serviceOrderId)
        .in('question_id', missing);
      query = equipmentId ? query.eq('equipment_id', equipmentId) : query.is('equipment_id', null);
      const { data, error } = await query;
      if (cancelled || error || !data?.length) return;
      const merged = { ...responsesRef.current };
      const persisted = { ...persistedResponsesRef.current };
      for (const r of data) {
        if (!r.response_value?.trim() || merged[r.question_id]?.response_value?.trim()) continue;
        const next: FormResponse = {
          question_id: r.question_id,
          response_value: r.response_value,
          response_photo_url: r.response_photo_url,
          response_video_url: r.response_video_url ?? null,
          responded_at: r.responded_at ?? null,
        };
        merged[r.question_id] = next;
        persisted[r.question_id] = next;
      }
      responsesRef.current = merged;
      persistedResponsesRef.current = persisted;
      setResponses(merged);
    })();
    return () => { cancelled = true; };
  }, [signedRemotelyIds, serviceOrderId, equipmentId]);

  const saveResponse = (
    questionId: string,
    value: string | null,
    photoUrl?: string | null,
    videoUrl?: string | null,
  ) => {
    const previousResponse = responsesRef.current[questionId];
    const nextResponse: FormResponse = {
      question_id: questionId,
      response_value: value,
      response_photo_url: photoUrl !== undefined ? photoUrl : previousResponse?.response_photo_url || null,
      response_video_url: videoUrl !== undefined ? videoUrl : previousResponse?.response_video_url || null,
      responded_at: new Date().toISOString(),
    };

    // Estado otimista: a validação reconhece a assinatura assim que o traço
    // fecha. A fila abaixo mantém a ordem dos snapshots no banco.
    responsesRef.current = { ...responsesRef.current, [questionId]: nextResponse };
    setResponses(responsesRef.current);

    const version = (saveVersionsRef.current.get(questionId) ?? 0) + 1;
    saveVersionsRef.current.set(questionId, version);
    const questionPending = (pendingSaveCountsRef.current.get(questionId) ?? 0) + 1;
    pendingSaveCountsRef.current.set(questionId, questionPending);
    totalPendingSavesRef.current += 1;
    if (questionPending === 1) {
      setSavingQuestions((current) => new Set(current).add(questionId));
    }
    if (totalPendingSavesRef.current === 1) onSavingChangeRef.current?.(true);

    const persist = async () => {
      // Carimbo de auditoria (item 8): toda escrita do técnico grava QUANDO e
      // QUEM respondeu, alinhado com o PMOC (useOsActivityChecklist). Vale no
      // INSERT e no UPDATE. Falha ao obter usuário (link público anônimo) → null.
      const respondedAt = new Date().toISOString();
      const { data: userData } = await supabase.auth.getUser();
      const respondedBy = userData?.user?.id ?? null;

      // Uma linha por (OS, pergunta, equipamento). A regra de procurar, atualizar
      // ou inserir mora em `writeFormResponse`, que nunca insere quando a busca
      // falha (era isso que duplicava a resposta).
      await writeFormResponse(
        { serviceOrderId, questionId, equipmentId: equipmentId || null },
        {
          response_value: value,
          response_photo_url: nextResponse.response_photo_url,
          response_video_url: nextResponse.response_video_url,
          responded_at: respondedAt,
          responded_by: respondedBy,
        },
      );
      persistedResponsesRef.current = {
        ...persistedResponsesRef.current,
        [questionId]: nextResponse,
      };
    };

    const previousSave = saveQueuesRef.current.get(questionId) ?? Promise.resolve();
    const queuedSave = previousSave.catch(() => undefined).then(persist);
    saveQueuesRef.current.set(questionId, queuedSave);

    return queuedSave
      .catch((error: unknown) => {
        // Só o snapshot mais novo pode alterar a UI. Se ele falhou, volta para o
        // último valor comprovadamente persistido e mantém a pergunta pendente.
        if (saveVersionsRef.current.get(questionId) === version) {
          const persisted = persistedResponsesRef.current[questionId];
          const nextMap = { ...responsesRef.current };
          if (persisted) nextMap[questionId] = persisted;
          else delete nextMap[questionId];
          responsesRef.current = nextMap;
          setResponses(nextMap);
        }
        toast({
          variant: 'destructive',
          title: t.toastSaveError,
          description: getErrorMessage(error),
        });
      })
      .finally(() => {
        const remaining = Math.max(0, (pendingSaveCountsRef.current.get(questionId) ?? 1) - 1);
        if (remaining === 0) {
          pendingSaveCountsRef.current.delete(questionId);
          setSavingQuestions((current) => {
            const next = new Set(current);
            next.delete(questionId);
            return next;
          });
        } else {
          pendingSaveCountsRef.current.set(questionId, remaining);
        }
        totalPendingSavesRef.current = Math.max(0, totalPendingSavesRef.current - 1);
        if (totalPendingSavesRef.current === 0) onSavingChangeRef.current?.(false);
        if (saveQueuesRef.current.get(questionId) === queuedSave) {
          saveQueuesRef.current.delete(questionId);
        }
      });
  };

  // ── Campo focado = campo em edição ────────────────────────────────────────
  // O save do texto/número é OTIMISTA: o `onChange` já grava em `responses`. Sem
  // isto, a PRIMEIRA letra fazia `hasAnswer` virar true e, como a pergunta tinha
  // sido renderizada fora do modo de edição, `showReadOnly` trocava o input por
  // texto read-only NO MEIO da digitação — no iOS isso fecha o teclado, a tela
  // "desce" e o técnico precisa tocar no lápis pra continuar (bug KGIE, 21/10).
  // Marcar a pergunta como "em edição" no foco mantém o input montado enquanto
  // o dedo está nele; ao sair, salva e volta pro modo respondido (badge+lápis).
  const openFieldEdit = (questionId: string) => {
    const r = responses[questionId];
    const hadAnswer = !!(r?.response_value?.trim() || r?.response_photo_url || r?.response_video_url);
    // Pergunta ainda VAZIA quando o dedo encostou = preenchimento novo. Só nesse
    // caso a pergunta multi-tipo segura os outros blocos (Foto/vídeo) no lugar
    // enquanto ele digita. Edição pelo lápis (já tinha resposta) segue igual.
    if (!hadAnswer) setFillingQuestion(questionId);
    setEditingQuestion((cur) => (cur === questionId ? cur : questionId));
  };

  const closeFieldEdit = (questionId: string) => {
    void saveResponse(questionId, responses[questionId]?.response_value || null);
    // Só fecha se ainda for ESTA pergunta: o blur pode chegar depois de o técnico
    // já ter aberto outra (toque no lápis vizinho) — não derrubar a edição dela.
    setEditingQuestion((cur) => (cur === questionId ? null : cur));
    setFillingQuestion((cur) => (cur === questionId ? null : cur));
  };

  // Mantém o snapshot fresco a cada render (perguntas VISÍVEIS, respostas atuais
  // e o saveResponse mais novo). A função registrada no pai lê daqui no clique.
  autoFillDataRef.current = { questions: visibleQuestions, responses, saveFn: saveResponse };

  // Registra a função de auto-preenchimento UMA vez (estável). Ao desmontar,
  // limpa o registro (null) pra o pai não chamar um checklist morto. Sem deps =
  // sem hook em loop; lê tudo do ref no momento da chamada.
  useEffect(() => {
    const reg = registerAutoFillRef.current;
    if (!reg) return;
    const fn = async () => {
      const { questions: qs, responses: resp, saveFn } = autoFillDataRef.current;
      for (const q of qs) {
        if (!q.is_required) continue;
        const already = resp[q.id]?.response_value?.trim() || resp[q.id]?.response_photo_url || resp[q.id]?.response_video_url;
        if (already) continue;
        const fill = autoFillValueFor(q);
        if (fill === null) continue; // texto/número/seleção/composto: não toca.
        await saveFn(q.id, fill);
      }
    };
    reg(fn);
    return () => {
      const r = registerAutoFillRef.current;
      if (r) r(null);
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-20 bg-muted rounded-lg" />
        ))}
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <p className="text-sm text-muted-foreground text-center py-4">
        {t.emptyNoQuestions}
      </p>
    );
  }

  // OS de contrato em que nenhuma pergunta vence nesta visita (todas têm
  // frequência e nenhuma caiu aqui, e nenhuma respondida). Mensagem amigável.
  if (visibleQuestions.length === 0) {
    return (
      <p className="text-sm text-muted-foreground text-center py-4">
        {t.emptyNoVisit}
      </p>
    );
  }

  const renderSingleTypeInput = (question: FormQuestion, type: string) => {
    const response = responses[question.id];
    const value = response?.response_value || '';
    // OS pausada (readOnly) desabilita tudo junto com o estado de salvando.
    const isSaving = savingQuestions.has(question.id) || readOnly;

    switch (type) {
      case 'boolean':
        return (
          <div className="grid grid-cols-2 gap-1.5">
            {[
              {
                value: 'true',
                label: t.answerYes,
                Icon: Check,
                activeClass: 'bg-emerald-600 border-emerald-600 text-white [&_svg]:!text-white',
                idleClass: '[&_svg]:text-emerald-600 hover:bg-emerald-600 hover:border-emerald-600 hover:text-white hover:[&_svg]:!text-white focus-visible:bg-emerald-600 focus-visible:border-emerald-600 focus-visible:text-white focus-visible:[&_svg]:!text-white',
              },
              {
                value: 'false',
                label: t.answerNo,
                Icon: X,
                activeClass: 'bg-red-600 border-red-600 text-white [&_svg]:!text-white',
                idleClass: '[&_svg]:text-red-600 hover:bg-red-600 hover:border-red-600 hover:text-white hover:[&_svg]:!text-white focus-visible:bg-red-600 focus-visible:border-red-600 focus-visible:text-white focus-visible:[&_svg]:!text-white',
              },
            ].map((option) => {
              const active = value === option.value;
              const OptionIcon = option.Icon;
              return (
                <button
                  key={option.value}
                  type="button"
                  disabled={isSaving}
                  onClick={() => saveResponse(question.id, active ? null : option.value)}
                  className={cn(
                    'flex min-w-0 items-center justify-center gap-1 rounded-md border bg-card px-2 py-2 text-xs font-semibold transition-colors',
                    'disabled:cursor-not-allowed disabled:opacity-60',
                    active
                      ? option.activeClass
                      : cn('border-border text-muted-foreground', option.idleClass),
                  )}
                >
                  <OptionIcon className="h-3.5 w-3.5 shrink-0" />
                  <span className="whitespace-nowrap">{option.label}</span>
                </button>
              );
            })}
          </div>
        );

      case 'conformidade': {
        // 3 estados fixos. Régua visual: idle = neutro com ÍCONE colorido
        // (Conforme verde, Não Conforme vermelho, N/A laranja avermelhado);
        // hover (não selecionado) === estado ativo: MESMAS classes saturadas +
        // branco, só que prefixadas com `hover:`. Strings LITERAIS (não geradas
        // em runtime) pra o Tailwind JIT enxergar e compilar o CSS. N/A usa
        // orange-600 (o mesmo do "Finalizar Parcial"), não mais slate.
        const conformOptions: {
          value: string;
          label: string;
          activeClass: string;
          idleIcon: string;
          hover: string;
          Icon: typeof Check;
        }[] = [
          {
            value: 'Conforme',
            label: t.answerConforme,
            activeClass: 'bg-emerald-600 border-emerald-600 text-white [&_svg]:!text-white',
            idleIcon: '[&_svg]:text-emerald-600',
            hover: 'hover:bg-emerald-600 hover:border-emerald-600 hover:text-white hover:[&_svg]:!text-white focus-visible:bg-emerald-600 focus-visible:border-emerald-600 focus-visible:text-white focus-visible:[&_svg]:!text-white',
            Icon: Check,
          },
          {
            value: 'Não Conforme',
            label: t.answerNaoConforme,
            activeClass: 'bg-red-600 border-red-600 text-white [&_svg]:!text-white',
            idleIcon: '[&_svg]:text-red-600',
            hover: 'hover:bg-red-600 hover:border-red-600 hover:text-white hover:[&_svg]:!text-white focus-visible:bg-red-600 focus-visible:border-red-600 focus-visible:text-white focus-visible:[&_svg]:!text-white',
            Icon: X,
          },
          {
            value: 'N/A',
            label: t.answerNa,
            activeClass: 'bg-orange-600 border-orange-600 text-white [&_svg]:!text-white',
            idleIcon: '[&_svg]:text-orange-600',
            hover: 'hover:bg-orange-600 hover:border-orange-600 hover:text-white hover:[&_svg]:!text-white focus-visible:bg-orange-600 focus-visible:border-orange-600 focus-visible:text-white focus-visible:[&_svg]:!text-white',
            Icon: Minus,
          },
        ];
        return (
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-[1.3fr_1.3fr_auto]">
            {conformOptions.map((opt) => {
              const active = value === opt.value;
              const OptIcon = opt.Icon;
              const isNa = opt.value === 'N/A';
              return (
                <button
                  key={opt.value}
                  type="button"
                  disabled={isSaving}
                  onClick={() => saveResponse(question.id, active ? null : opt.value)}
                  className={cn(
                    'flex min-w-0 items-center justify-center gap-1 rounded-md border px-2 py-2 text-xs font-semibold transition-colors',
                    isNa ? 'col-span-2 sm:col-span-1 sm:px-3' : '',
                    'disabled:opacity-60 disabled:cursor-not-allowed',
                    active
                      ? opt.activeClass
                      : cn('bg-card text-muted-foreground border-border', opt.idleIcon, opt.hover),
                  )}
                >
                  <OptIcon className="h-3.5 w-3.5 shrink-0" />
                  <span className="whitespace-nowrap">{opt.label}</span>
                </button>
              );
            })}
          </div>
        );
      }

      case 'text':
        return (
          // disabled só em OS pausada (readOnly), NÃO durante o save. O save é
          // otimista (responses já foi atualizado no onChange), então travar o
          // campo enquanto a escrita está em voo só impedia o técnico de digitar
          // ao reabrir a edição — era metade do bug do lápis. ref = foco automático.
          <Textarea
            ref={setTextInputRef(question.id)}
            placeholder={t.placeholderText}
            value={value}
            onChange={(e) => setResponses((prev) => ({
              ...prev,
              [question.id]: { ...prev[question.id], question_id: question.id, response_value: e.target.value, response_photo_url: prev[question.id]?.response_photo_url || null, response_video_url: prev[question.id]?.response_video_url || null },
            }))}
            onFocus={() => openFieldEdit(question.id)}
            onBlur={() => closeFieldEdit(question.id)}
            rows={2}
            disabled={readOnly}
          />
        );

      case 'number':
        return (
          <NumericInput
            ref={setTextInputRef(question.id)}
            decimal
            placeholder={t.placeholderNumber}
            value={value}
            onValueChange={(v) => setResponses((prev) => ({
              ...prev,
              [question.id]: { ...prev[question.id], question_id: question.id, response_value: v, response_photo_url: prev[question.id]?.response_photo_url || null, response_video_url: prev[question.id]?.response_video_url || null },
            }))}
            onFocus={() => openFieldEdit(question.id)}
            onBlur={() => closeFieldEdit(question.id)}
            disabled={readOnly}
          />
        );

      // Onda D v1.9.x — campo sanitário PMOC.
      // Valor numérico com unidade exibida no sufixo e validação visual quando
      // sai da faixa esperada. Não bloqueia salvamento (intencional: técnico
      // precisa registrar valor anômalo pra documentar a anomalia).
      case 'pmoc_measurement': {
        const unit = question.unit ?? null;
        const min = question.expected_min ?? null;
        const max = question.expected_max ?? null;
        const numericValue = value.trim() === '' ? NaN : parseFloat(value);
        const isOutOfRange =
          !isNaN(numericValue) &&
          ((min != null && numericValue < min) ||
            (max != null && numericValue > max));

        return (
          <div className="space-y-1.5">
            <div className="relative">
              <Input
                type="number"
                step="0.01"
                inputMode="decimal"
                placeholder={t.placeholderMeasure}
                value={value}
                onChange={(e) =>
                  setResponses((prev) => ({
                    ...prev,
                    [question.id]: {
                      ...prev[question.id],
                      question_id: question.id,
                      response_value: e.target.value,
                      response_photo_url: prev[question.id]?.response_photo_url || null,
                      response_video_url: prev[question.id]?.response_video_url || null,
                    },
                  }))
                }
                onFocus={() => openFieldEdit(question.id)}
                onBlur={() => closeFieldEdit(question.id)}
                disabled={isSaving}
                className={cn(
                  unit ? 'pr-16' : '',
                  isOutOfRange && 'border-warning focus-visible:ring-warning',
                )}
              />
              {unit && (
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm font-medium">
                  {unit}
                </span>
              )}
            </div>
            {(min != null || max != null) && (
              <p className="text-xs text-muted-foreground">
                {t.rangeLabel
                  .replace('{min}', String(min ?? '—'))
                  .replace('{max}', `${max ?? '—'}${unit ? ` ${unit}` : ''}`)
                }
              </p>
            )}
            {isOutOfRange && (
              <p className="text-xs text-warning flex items-center gap-1">
                <AlertTriangle className="h-3 w-3 shrink-0" />
                {t.outOfRangeWarning}
              </p>
            )}
          </div>
        );
      }

      case 'select': {
        const options = (question.options as string[]) || [];
        const selectedValues = value ? value.split('|||').filter(Boolean) : [];
        
        const toggleOption = (opt: string) => {
          let next: string[];
          if (selectedValues.includes(opt)) {
            next = selectedValues.filter(v => v !== opt);
          } else {
            next = [...selectedValues, opt];
          }
          const newValue = next.join('|||');
          setResponses((prev) => ({
            ...prev,
            [question.id]: { ...prev[question.id], question_id: question.id, response_value: newValue, response_photo_url: prev[question.id]?.response_photo_url || null, response_video_url: prev[question.id]?.response_video_url || null },
          }));
          saveResponse(question.id, newValue);
        };

        return (
          <div className="space-y-1.5">
            {options.map((opt, idx) => (
              <label key={idx} className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm cursor-pointer hover:bg-muted/50 transition-colors">
                <Checkbox
                  checked={selectedValues.includes(opt)}
                  onCheckedChange={() => toggleOption(opt)}
                  disabled={isSaving}
                  className="border-foreground data-[state=checked]:bg-foreground data-[state=checked]:text-background"
                />
                {opt}
              </label>
            ))}
            {selectedValues.length > 0 && (
              <p className="text-xs text-muted-foreground">
                {(selectedValues.length > 1 ? t.selectedCountPlural : t.selectedCount).replace('{n}', String(selectedValues.length))}
              </p>
            )}
          </div>
        );
      }

      case 'photo': {
        const cameraOnly = !!question.require_camera;
        const allowMultiple = question.allow_multiple_photos !== false;

        // Toda a máquina de foto (câmera/galeria, HEIC, salvar no aparelho,
        // carrossel, viewer, remover) vive em OsPhotoField. Aqui só ligamos o
        // CSV de URLs ao response_photo_url desta pergunta/equipamento.
        return (
          <OsPhotoField
            serviceOrderId={serviceOrderId}
            pathPrefix={`form-${question.id}`}
            value={response?.response_photo_url}
            onChange={(csv) =>
              saveResponse(question.id, responses[question.id]?.response_value || null, csv)
            }
            readOnly={readOnly}
            cameraOnly={cameraOnly}
            allowMultiple={allowMultiple}
          />
        );
      }

      case 'video': {
        // Um único clipe curto (até 30s, ~720p leve). Toda a máquina de vídeo
        // (gravar/parar/regravar, upload, remover) vive em OsVideoField. Aqui só
        // ligamos a URL única ao response_video_url desta pergunta/equipamento.
        // require_camera_video=true → galeria oculta, só gravação na hora.
        const allowGallery = question.require_camera_video !== true;
        return (
          <OsVideoField
            serviceOrderId={serviceOrderId}
            pathPrefix={`form-${question.id}`}
            value={response?.response_video_url}
            onChange={(url) =>
              saveResponse(question.id, responses[question.id]?.response_value || null, undefined, url)
            }
            readOnly={readOnly}
            allowGallery={allowGallery}
          />
        );
      }

      case 'signature': {
        // Assinatura sempre centralizada (título + pad), desktop e mobile. O
        // título da pergunta vem centralizado aqui; o pad ocupa a largura do
        // wrapper e o botão Limpar/legenda ficam centrados.
        const remoteRequest = remoteShare ? remoteRequestFor(question.id) : null;
        const signedRemotely = !!value && isSignedRemotely(remoteRequest, response?.responded_at);
        return (
          <div className="flex flex-col items-center text-center w-full">
            <p className="text-sm font-medium text-foreground break-words mb-2">{question.question}</p>
            <div className="w-full max-w-md mx-auto [&_button]:mx-auto">
              <SignaturePad
                value={value || null}
                onChange={(dataUrl) => saveResponse(question.id, dataUrl)}
                label={question.description || undefined}
                disabled={readOnly}
              />
            </div>
            {value && remoteShare && (
              <SignatureOrigin remoteRequest={signedRemotely ? remoteRequest : null} />
            )}
            {!value && remoteShare && !readOnly && (
              <RemoteSignatureLinkControl
                className="mt-3"
                serviceOrderId={serviceOrderId}
                field={{ target: 'form_question', questionId: question.id, equipmentId: equipmentId ?? null }}
                request={remoteRequest}
                share={remoteShare}
              />
            )}
          </div>
        );
      }

      default:
        return <p className="text-sm text-muted-foreground">{t.unsupported}</p>;
    }
  };

  const renderQuestionInput = (question: FormQuestion) => {
    const answerTypes = question.answer_types;
    const effectiveTypes = answerTypes && answerTypes.length > 0 ? answerTypes : [question.question_type];
    const answerMode = question.answer_mode || 'exclusive';

    // Single type - just render it
    if (effectiveTypes.length === 1) {
      return renderSingleTypeInput(question, effectiveTypes[0]);
    }

    // Helper: map type key to i18n label
    const typeLabel = (type: string) =>
      type === 'boolean' ? t.typeBoolean
      : type === 'conformidade' ? t.typeConformidade
      : type === 'text' ? t.typeText
      : type === 'number' ? t.typeNumber
      : type === 'photo' ? t.typePhoto
      : type === 'select' ? t.typeSelect
      : type === 'signature' ? t.typeSignature
      : type === 'pmoc_measurement' ? t.typeMeasure
      : type;

    // Combined mode - always show all types
    if (answerMode === 'combined') {
      return (
        <div className="space-y-3">
          {effectiveTypes.map((type) => (
            <div key={type} className="space-y-1">
              <Badge variant="outline" className="text-xs">
                {typeLabel(type)}
              </Badge>
              {renderSingleTypeInput(question, type)}
            </div>
          ))}
        </div>
      );
    }

    // Exclusive mode - hide others when one is answered
    const response = responses[question.id];
    const hasTextValue = response?.response_value?.trim();
    const hasPhotoValue = response?.response_photo_url;

    let answeredType: string | null = null;
    if (hasPhotoValue) {
      answeredType = 'photo';
    } else if (hasTextValue) {
      if (hasTextValue === 'true' || hasTextValue === 'false') {
        answeredType = effectiveTypes.includes('boolean') ? 'boolean' : null;
      }
      if (!answeredType) {
        for (const t of effectiveTypes) {
          if (t !== 'photo' && t !== 'signature') {
            answeredType = t;
            break;
          }
        }
      }
    }

    // Enquanto a pergunta está sendo preenchida pela primeira vez (campo focado,
    // ainda sem resposta no toque), NÃO colapsa os outros tipos: a primeira letra
    // digitada no sub-campo "Texto" faria os blocos Foto e vídeo sumirem embaixo
    // do dedo do técnico, com o layout saltando no meio da digitação. O colapso
    // volta a valer assim que ele sai do campo — e a edição pelo lápis (pergunta
    // que já tinha resposta) continua colapsando na hora, como sempre foi.
    const collapseOthers = !!answeredType && fillingQuestion !== question.id;

    return (
      <div className="space-y-3">
        {effectiveTypes.map((type) => {
          if (collapseOthers && answeredType !== type) return null;
          return (
            <div key={type} className="space-y-1">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-xs">
                  {typeLabel(type)}
                </Badge>
                {collapseOthers && answeredType === type && (
                  <Badge variant="default" className="text-xs gap-1">
                    <Check className="h-3 w-3" /> {t.badgeAnswered}
                  </Badge>
                )}
              </div>
              {renderSingleTypeInput(question, type)}
            </div>
          );
        })}
        {collapseOthers && !readOnly && (
          <Button
            variant="ghost"
            size="sm"
            className="text-xs text-muted-foreground"
            onClick={() => saveResponse(question.id, null, null)}
          >
            {t.btnClearAnswer}
          </Button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {visibleQuestions.map((question, index) => {
        const response = responses[question.id];
        const hasAnswer = !!(response?.response_value?.trim() || response?.response_photo_url || response?.response_video_url);
        const isEditing = editingQuestion === question.id;
        const keepsControlsVisible = keepsAnswerControlsVisible(question as FormQuestion & { answer_types?: string[] | null });
        const showReadOnly = hasAnswer && !isEditing && !keepsControlsVisible;
        const canOpenCollapsedEditor = showReadOnly && !readOnly;
        
        return (
          <div
            key={question.id}
            className={cn(
              'space-y-2',
              plainQuestionSurface ? 'py-3' : 'rounded-lg bg-muted/30 p-3',
            )}
          >
            {/* Cabeçalho como <div> (NÃO <label>): um <label> nativo envolvendo os
                botões reencaminha o toque como clique sintético pro controle
                associado. No mobile, esse clique-fantasma chega DEPOIS do
                re-render que troca lápis↔check e cai no botão errado — fechando a
                edição que o técnico acabou de abrir. Reabrir "tocando no nome"
                agora é intencional (onClick abaixo), não efeito colateral. */}
            <div
              className={cn(
                'flex items-start gap-2',
                canOpenCollapsedEditor && 'cursor-pointer',
              )}
              onClick={
                canOpenCollapsedEditor
                  ? () => setEditingQuestion(question.id)
                  : undefined
              }
            >
              <span className="font-bold text-muted-foreground">{index + 1}.</span>
              <span className="flex-1 text-sm font-medium leading-snug">
                {question.question}
                {question.is_required && <span className="text-destructive ml-1">*</span>}
              </span>
              {canOpenCollapsedEditor && (
                <button
                  type="button"
                  className="p-1 rounded hover:bg-muted transition-colors shrink-0"
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditingQuestion(question.id);
                  }}
                  title={t.btnEditAnswer}
                >
                  <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
                </button>
              )}
              {isEditing && (
                <button
                  type="button"
                  className="p-1 rounded hover:bg-muted transition-colors shrink-0"
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditingQuestion(null);
                  }}
                  title={t.btnCloseEdit}
                >
                  <Check className="h-3.5 w-3.5 text-foreground" />
                </button>
              )}
            </div>
            {/* Selo discreto de frequência (item 9) — SÓ em OS de contrato
                (visibility presente). Em OS avulsa não há frequência → não mostra.
                Mesmo estilo do PMOC (outline, 10px). */}
            {visibility && (
              <div className="ml-5">
                <Badge variant="outline" className="text-[10px]">
                  {frequencyLabel(question)}
                </Badge>
              </div>
            )}
            {/* Orientação "como fazer" (item 5): guidance tem prioridade visual de
                instrução; description segue como texto auxiliar quando ambos existem. */}
            {question.guidance && (
              <p className="text-xs text-muted-foreground ml-5">{question.guidance}</p>
            )}
            {question.description && (
              <p className="text-xs text-muted-foreground ml-5">{question.description}</p>
            )}
            <div className="ml-5">
              {showReadOnly ? (
                <div className="text-sm py-1">
                  {response.response_value === 'true' ? (
                    <Badge variant="success" className="gap-1"><Check className="h-3 w-3" /> {t.answerYes}</Badge>
                  ) : response.response_value === 'false' ? (
                    <Badge variant="destructive" className="gap-1"><X className="h-3 w-3" /> {t.answerNo}</Badge>
                  ) : response.response_value === 'Conforme' ? (
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-0.5 text-xs font-semibold text-white"><Check className="h-3 w-3" /> {t.answerConforme}</span>
                  ) : response.response_value === 'Não Conforme' ? (
                    <span className="inline-flex items-center gap-1 rounded-md bg-red-600 px-2 py-0.5 text-xs font-semibold text-white"><X className="h-3 w-3" /> {t.answerNaoConforme}</span>
                  ) : response.response_value === 'N/A' ? (
                    <span className="inline-flex items-center gap-1 rounded-md bg-slate-500 px-2 py-0.5 text-xs font-semibold text-white"><Minus className="h-3 w-3" /> {t.answerNa}</span>
                  ) : response.response_value?.includes('|||') ? (
                    <div className="flex flex-wrap gap-1">
                      {response.response_value.split('|||').map((v, i) => (
                        <Badge key={i} variant="secondary" className="text-xs">{v}</Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-foreground">{response.response_value}</p>
                  )}
                </div>
              ) : (
                renderQuestionInput(question)
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
