import { NoRowsAffectedError } from '@/lib/supabaseMutation';
const DEFAULT_MESSAGE = 'Ocorreu um erro inesperado. Tente novamente.';

type ErrorLike = {
  code?: string;
  details?: string;
  hint?: string;
  message?: string;
};

const RUNTIME_INTERNAL_MESSAGE = 'O sistema encontrou uma inconsistência temporária. Atualize a página e tente novamente.';

function extractErrorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  if (!error || typeof error !== 'object') return '';

  const typedError = error as ErrorLike;
  return [typedError.message, typedError.details, typedError.hint, typedError.code]
    .filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
    .join(' | ');
}

/** Erros do JavaScript são diagnóstico interno, nunca copy de produto. */
export function isInternalRuntimeError(error: unknown): boolean {
  const raw = extractErrorText(error).toLowerCase();
  if (!raw) return false;

  if (
    raw.includes('failed to fetch')
    || raw.includes('networkerror')
    || raw.includes('network request failed')
  ) return false;

  return (
    error instanceof TypeError
    || raw.includes('cannot read properties of undefined')
    || raw.includes('cannot read properties of null')
    || raw.includes('cannot set properties of undefined')
    || raw.includes('cannot set properties of null')
    || raw.includes('is not a function')
    || raw.includes('failed to fetch dynamically imported module')
    || raw.includes('error loading dynamically imported module')
  );
}

export function isResetRuntimeError(error: unknown): boolean {
  const raw = extractErrorText(error).toLowerCase();
  return isInternalRuntimeError(error) && (
    raw.includes("reading 'reset'")
    || raw.includes('reading "reset"')
    || raw.includes("setting 'reset'")
    || raw.includes('setting "reset"')
    || raw.includes('reset is not a function')
  );
}

export interface SanitizedErrorDiagnostic {
  name: string;
  message: string;
  stack?: string;
}

/** Mantém informação útil no console sem serializar payloads ou respostas. */
export function getSanitizedErrorDiagnostic(error: unknown): SanitizedErrorDiagnostic {
  const runtimeError = error instanceof Error ? error : null;
  const clean = (value: string, limit: number) => value
    .replace(/([?&](?:token|access_token|apikey|key|signature)=)[^&\s]+/gi, '$1[removido]')
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, '[token removido]')
    .slice(0, limit);

  return {
    name: clean(runtimeError?.name || typeof error, 80),
    message: clean(extractErrorText(error) || 'Erro sem mensagem', 500),
    ...(runtimeError?.stack
      ? { stack: clean(runtimeError.stack.split('\n').slice(0, 8).join('\n'), 2_000) }
      : {}),
  };
}

/**
 * Códigos internos do motor de agenda nunca devem chegar à interface. Eles são
 * úteis para o backend e para os testes, mas o usuário precisa saber o que
 * aconteceu e como corrigir — sem `schedule_*` ou SQLSTATE no toast.
 *
 * Este mapa é consultado antes do mapa genérico de SQLSTATE porque vários
 * erros usam 42501/22023, mas possuem orientação mais útil que “sem permissão”
 * ou “valor inválido”.
 */
const SCHEDULE_ERROR_MESSAGES: Record<string, string> = {
  public_api_schedule_conflict: 'Já existe outro atendimento nesse horário. Escolha outro horário ou responsável.',
  schedule_conflict: 'Já existe outro atendimento nesse horário. Escolha outro horário ou responsável.',
  schedule_auth_required: 'Sua sessão expirou. Entre novamente para continuar.',
  schedule_tenant_not_entitled: 'O acesso da empresa não está ativo para esta operação. Verifique a assinatura ou fale com o suporte.',
  schedule_create_permission_denied: 'Você não tem permissão para criar ordens de serviço.',
  schedule_edit_permission_denied: 'Você não tem permissão para alterar o agendamento desta ordem de serviço.',
  schedule_override_permission_denied: 'A empresa não permite agendamentos conflitantes. Ative essa opção em Configurações > Usabilidade para autorizar a sobreposição.',
  schedule_override_justification_required: 'Informe uma justificativa com pelo menos 10 caracteres para autorizar o conflito.',
  schedule_customer_not_found: 'O cliente selecionado não está mais disponível. Atualize a seleção e tente novamente.',
  schedule_equipment_not_found: 'Um dos equipamentos desta OS não está mais disponível. Atualize a seleção e tente novamente.',
  schedule_form_template_not_found: 'Um dos checklists selecionados não está mais disponível. Atualize a seleção e tente novamente.',
  schedule_service_type_not_found: 'Um dos tipos de serviço selecionados não está mais disponível. Atualize a seleção e tente novamente.',
  schedule_lead_not_found: 'A oportunidade vinculada não está mais disponível. Atualize a página e tente novamente.',
  schedule_resource_not_in_tenant: 'Um dos responsáveis desta OS não está mais ativo na empresa. Atualize a atribuição e tente novamente.',
  schedule_team_without_active_members: 'A equipe selecionada não possui integrantes ativos. Escolha outra equipe ou adicione um integrante.',
  schedule_service_order_not_found: 'Esta ordem de serviço não está mais disponível. Atualize a página e tente novamente.',
  schedule_service_order_status_not_bookable: 'Esta ordem de serviço não pode ser agendada no status atual.',
  schedule_company_timezone_invalid: 'O fuso horário da empresa está inválido. Ajuste-o nas configurações antes de agendar.',
  schedule_invalid_duration: 'A duração do atendimento deve ficar entre 15 minutos e 24 horas.',
  schedule_invalid_request: 'Os dados do agendamento estão incompletos ou inválidos. Revise responsável, data, horário e duração.',
  schedule_invalid_plan: 'Uma das jornadas possui data, horário ou duração inválidos. Revise o período informado.',
  schedule_invalid_order_payload: 'Alguns dados obrigatórios da ordem de serviço estão incompletos ou inválidos. Revise o formulário.',
  schedule_invalid_equipment_items: 'Não foi possível validar os equipamentos e checklists desta OS. Atualize a seleção e tente novamente.',
};

/**
 * Códigos de domínio financeiros emitidos em `details`/`hint` pelo banco.
 * Eles precisam vencer o SQLSTATE genérico (por exemplo, 23514), porque o
 * código sozinho só diz que uma regra foi violada e não orienta o operador.
 */
const FINANCIAL_ERROR_MESSAGES: Record<string, string> = {
  // A trava só barra o que tira dinheiro do cofre enquanto há caixa do PDV
  // aberto contando com ele. Vale para pagar, transferir ou lançar saída, então
  // a mensagem não pode falar só em "registrar o pagamento".
  pdv_treasury_custody_reserved:
    'Esse dinheiro está separado para o caixa do PDV que está aberto. Use outra conta ou feche o caixa antes de continuar.',
  pdv_custody_financial_immutable:
    'Este lançamento foi criado pelo caixa do PDV e não pode ser editado nem excluído aqui. Para desfazer, cancele a venda ou registre o estorno no próprio PDV.',
};

/**
 * Travas de arquivamento do estoque. O banco usa o mesmo SQLSTATE 23514 para
 * todas elas, então o código de domínio precisa orientar a ação antes do
 * fallback genérico de constraint.
 */
const INVENTORY_ERROR_MESSAGES: Record<string, string> = {
  inventory_archive_has_balance:
    'Este material possui saldo em estoque. Reabra a exclusão, confira o aviso e confirme “Excluir mesmo assim” para continuar.',
  inventory_archive_has_reservation:
    'Este material possui uma reserva ativa. Conclua ou cancele a reserva antes de excluir o material.',
  inventory_archive_has_preorder:
    'Este material está em uma pré-venda ou orçamento ativo. Conclua ou cancele esse processo antes de excluir o material.',
  inventory_archive_has_purchase:
    'Este material possui uma compra com recebimento pendente. Conclua ou cancele a compra antes de excluir o material.',
};

/**
 * Regras internas do escopo da OS. A mensagem do banco é útil para proteger a
 * integridade, mas não deve expor SQLSTATE nem pedir que o operador entenda as
 * junctions de serviço/equipamento.
 */
const SERVICE_ORDER_SCOPE_ERROR_MESSAGES: Record<string, string> = {
  'serviço do equipamento não pertence a esta ordem de serviço':
    'Os serviços desta OS foram atualizados em outro fluxo. Reabra a OS para carregar os dados atuais e tente novamente.',
};

/**
 * Mapeamento por código SQLSTATE / código PostgREST.
 *
 * Match por código é mais confiável que substring porque:
 * 1) Não depende de localização da mensagem do Postgres.
 * 2) Não quebra quando o texto da mensagem muda entre versões.
 * 3) Pega categorias inteiras de uma vez (todo 23502, todo 42P10, etc.).
 *
 * Aplicado ANTES do substring match — substring permanece como fallback
 * para mensagens específicas (ex: FK constraint específica) que precisam
 * de texto direcionado.
 */
const SQLSTATE_MESSAGES: Record<string, string> = {
  // ── Constraint violations (class 23) ──
  '23502': 'Algum campo obrigatório não foi preenchido.',
  '23503': 'Não é possível concluir porque há referências relacionadas. Remova-as primeiro.',
  '23505': 'Já existe um registro com esses dados.',
  '23514': 'Algum valor está fora do permitido (verifique limites e restrições).',

  // ── Data exception (class 22) ──
  '22P02': 'Algum valor está em formato inválido.',
  '22001': 'Algum texto é muito longo para o campo.',
  '22003': 'Algum número está fora do intervalo permitido.',

  // ── Syntax error or access rule (class 42) ──
  '42P01': 'Não foi possível acessar este recurso. Atualize a página e tente novamente.',
  '42P10': 'Não foi possível salvar agora. Entre em contato com o suporte se persistir.',
  '42804': 'Não foi possível processar os dados agora. Atualize a página e tente novamente.',
  '42703': 'Não foi possível processar a operação. Atualize a página e tente novamente.',
  '42501': 'Você não tem permissão para realizar esta ação.',

  // ── Operator intervention / connection (classes 57, 08) ──
  '57014': 'Operação demorou demais e foi cancelada. Tente novamente.',
  '08000': 'Sem conexão com o servidor. Verifique sua internet e tente novamente.',
  '08006': 'Sem conexão com o servidor. Verifique sua internet e tente novamente.',

  // ── PostgREST-specific ──
  PGRST116: 'Registro não encontrado.',
  PGRST200: 'Não foi possível encontrar o relacionamento solicitado.',
  PGRST301: 'Sessão expirou. Faça login novamente.',
};

const DATABASE_ERROR_MAP: Array<{ test: (message: string) => boolean; text: string }> = [
  // ── FK: Service Types ──
  {
    test: (m) => m.includes('violates foreign key constraint') && m.includes('quote_items_service_type_id_fkey'),
    text: 'Este tipo de serviço não pode ser excluído porque já está sendo usado em itens de orçamento.',
  },
  {
    test: (m) => m.includes('violates foreign key constraint') && m.includes('service_orders_service_type_id_fkey'),
    text: 'Este tipo de serviço não pode ser excluído porque já está vinculado a ordens de serviço.',
  },
  {
    test: (m) => m.includes('violates foreign key constraint') && m.includes('contracts_service_type_id_fkey'),
    text: 'Este tipo de serviço não pode ser excluído porque já está vinculado a contratos.',
  },
  {
    test: (m) => m.includes('violates foreign key constraint') && m.includes('form_template_service_types'),
    text: 'Este tipo de serviço não pode ser excluído porque está vinculado a checklists.',
  },

  // ── FK: Technician / OS insert ──
  {
    test: (m) => m.includes('violates foreign key constraint') && m.includes('service_orders_technician_id_fkey'),
    text: 'O técnico selecionado é inválido ou foi removido. Selecione um técnico válido ou deixe o campo em branco.',
  },
  {
    test: (m) => m.includes('violates foreign key constraint') && m.includes('service_orders_customer_id_fkey'),
    text: 'O cliente selecionado é inválido ou foi removido. Selecione um cliente válido ou deixe o campo em branco quando permitido.',
  },
  {
    test: (m) => m.includes('violates foreign key constraint') && m.includes('service_orders_team_id_fkey') && !m.includes('update or delete'),
    text: 'A equipe selecionada é inválida ou foi removida. Selecione uma equipe válida ou deixe o campo em branco.',
  },
  {
    test: (m) => m.includes('violates foreign key constraint') && m.includes('service_orders_equipment_id_fkey'),
    text: 'O equipamento selecionado é inválido ou foi removido.',
  },

  // ── FK: Customers (delete blocked) ──
  {
    test: (m) => m.includes('violates foreign key constraint') && m.includes('_customer_id_fkey'),
    text: 'Este cliente não pode ser excluído porque possui registros vinculados (OS, contratos, equipamentos ou orçamentos). Remova os vínculos primeiro.',
  },

  // ── FK: Equipment (delete blocked) ──
  {
    test: (m) => m.includes('violates foreign key constraint') && m.includes('_equipment_id_fkey'),
    text: 'Este equipamento não pode ser excluído porque está vinculado a ordens de serviço, contratos ou planos PMOC.',
  },

  // ── FK: Employees (delete blocked) ──
  {
    test: (m) => m.includes('violates foreign key constraint') && m.includes('_employee_id_fkey'),
    text: 'Este funcionário não pode ser excluído porque possui registros de ponto ou movimentações vinculadas.',
  },

  // ── FK: Contracts (delete blocked) ──
  {
    test: (m) => m.includes('violates foreign key constraint') && m.includes('financial_transactions_contract_id_fkey'),
    text: 'Este contrato não pode ser excluído porque possui transações financeiras vinculadas.',
  },

  // ── FK: Form Templates / Checklists ──
  {
    test: (m) => m.includes('violates foreign key constraint') && m.includes('service_orders_form_template_id_fkey'),
    text: 'Este checklist não pode ser excluído porque está vinculado a ordens de serviço.',
  },
  {
    test: (m) => m.includes('violates foreign key constraint') && m.includes('contract_items_form_template_id_fkey'),
    text: 'Este checklist não pode ser excluído porque está vinculado a itens de contrato.',
  },
  {
    test: (m) => m.includes('violates foreign key constraint') && m.includes('contracts_form_template_id_fkey'),
    text: 'Este checklist não pode ser excluído porque está vinculado a contratos.',
  },
  {
    test: (m) => m.includes('violates foreign key constraint') && m.includes('_template_id_fkey'),
    text: 'Este checklist não pode ser excluído porque está vinculado a ordens de serviço ou contratos.',
  },

  // ── FK: Inventory ──
  {
    test: (m) => m.includes('violates foreign key constraint') && m.includes('inventory_movements_inventory_id_fkey'),
    text: 'Este item de estoque não pode ser excluído porque possui movimentações registradas.',
  },
  {
    // Regra específica ANTES da genérica de `_inventory_id_fkey`: a contagem de
    // inventário bloqueia a exclusão por uma FK própria, e a mensagem genérica
    // mandava o usuário procurar em orçamento/serviço, onde ele não ia achar nada.
    test: (m) => m.includes('violates foreign key constraint') && m.includes('inventory_count_items_inventory_id_fkey'),
    text: 'Este item de estoque não pode ser excluído porque está incluído em uma contagem de inventário. Finalize ou exclua a contagem antes.',
  },
  {
    test: (m) => m.includes('violates foreign key constraint') && m.includes('_inventory_id_fkey'),
    text: 'Este item de estoque não pode ser excluído porque está vinculado a materiais de serviço ou itens de orçamento.',
  },

  // ── FK: Teams (delete blocked) ──
  {
    test: (m) => m.includes('violates foreign key constraint') && m.includes('_team_id_fkey') && (m.includes('update or delete') || m.includes('on table "teams"')),
    text: 'Esta equipe não pode ser excluída porque está vinculada a ordens de serviço ou contratos.',
  },
  {
    test: (m) => m.includes('violates foreign key constraint') && m.includes('_team_id_fkey'),
    text: 'A equipe selecionada é inválida ou foi removida. Selecione uma equipe válida ou deixe o campo em branco.',
  },

  // ── FK: CRM Stages ──
  {
    test: (m) => m.includes('violates foreign key constraint') && m.includes('leads_stage_id_fkey'),
    text: 'Este estágio não pode ser excluído porque possui leads vinculados. Mova os leads para outro estágio antes.',
  },

  // ── FK: CRM Pipelines (Onda D — multi-funil) ──
  {
    test: (m) => m.includes('violates foreign key constraint') && m.includes('crm_stages_pipeline_id_fkey'),
    text: 'Este funil não pode ser excluído porque possui etapas vinculadas. Mova ou exclua as etapas antes.',
  },
  {
    test: (m) => m.includes('violates foreign key constraint') && m.includes('leads_pipeline_id_fkey'),
    text: 'Este funil não pode ser excluído porque possui oportunidades vinculadas. Mova as oportunidades para outro funil antes.',
  },

  // ── FK: Financial Categories ──
  {
    test: (m) => m.includes('violates foreign key constraint') && m.includes('financial_transactions_category'),
    text: 'Esta categoria não pode ser excluída porque está sendo usada em transações financeiras.',
  },

  // ── Hierarquia de categoria financeira (gatilho
  //    trg_financial_categories_valida_parent, migration 20260919260000).
  //    O gatilho fala PT-BR mas sem acento, porque a mensagem viaja por SQL;
  //    aqui ela vira a copy acentuada que o cliente lê. Casado por trecho
  //    estável da frase — o gatilho usa SQLSTATE P0001, que não tem mensagem
  //    genérica de SQLSTATE pra atropelar estas.
  {
    test: (m) => m.includes('subcategoria dela mesma'),
    text: 'Uma categoria não pode ser subcategoria dela mesma.',
  },
  {
    test: (m) => m.includes('ja e uma subcategoria'),
    text: 'Essa categoria já é uma subcategoria. A hierarquia tem no máximo dois níveis: não existe subcategoria dentro de subcategoria.',
  },
  {
    test: (m) => m.includes('nao pode virar subcategoria de outra'),
    text: 'Esta categoria tem subcategorias e por isso não pode virar subcategoria de outra. Solte as subcategorias dela primeiro.',
  },
  {
    test: (m) => m.includes('pertence a outra empresa'),
    text: 'A categoria principal escolhida não é da sua empresa. Recarregue a tela e escolha de novo.',
  },
  {
    test: (m) => m.includes('precisa ser do mesmo tipo do pai'),
    text: 'A subcategoria precisa ser do mesmo tipo da categoria principal (entrada ou saída).',
  },
  {
    test: (m) => m.includes('subcategoria(s) de outro tipo'),
    text: 'Esta categoria tem subcategorias de outro tipo. Mude o tipo das subcategorias antes de mudar o tipo da categoria principal.',
  },
  {
    test: (m) => m.includes('categoria pai selecionada nao existe'),
    text: 'A categoria principal escolhida não existe mais. Recarregue a tela e escolha de novo.',
  },

  // ── FK: Equipment Categories ──
  {
    test: (m) => m.includes('violates foreign key constraint') && m.includes('equipment_category_id_fkey'),
    text: 'Esta categoria não pode ser excluída porque possui equipamentos vinculados.',
  },

  // ── FK: Cost Resources ──
  {
    test: (m) => m.includes('violates foreign key constraint') && m.includes('cost_resource_items_resource_id_fkey'),
    text: 'Este recurso não pode ser excluído porque possui itens de custo vinculados.',
  },
  {
    test: (m) => m.includes('violates foreign key constraint') && m.includes('service_cost_resources'),
    text: 'Este recurso não pode ser excluído porque está vinculado a custos de serviço.',
  },

  // ── FK: Generic catch-all ──
  {
    test: (m) => m.includes('violates foreign key constraint'),
    text: 'Este registro não pode ser excluído porque possui dados vinculados. Remova os vínculos antes de excluir.',
  },

  // ── Generated columns ──
  {
    test: (m) => m.includes('cannot insert a non-default value into column') && m.includes('final_price'),
    text: 'Não foi possível salvar o orçamento porque um valor calculado foi enviado incorretamente. Tente novamente.',
  },
  {
    test: (m) => m.includes('cannot insert a non-default value into column') && m.includes('displacement_cost'),
    text: 'Não foi possível salvar o orçamento porque um valor de deslocamento calculado foi enviado incorretamente. Tente novamente.',
  },

  // ── Not null violations ──
  {
    test: (m) => m.includes('not-null constraint') || m.includes('null value in column'),
    text: 'Um campo obrigatório não foi preenchido. Verifique os campos e tente novamente.',
  },

  // ── Duplicate ──
  {
    test: (m) => m.includes('duplicate key value'),
    text: 'Já existe um registro com esses dados.',
  },

  // ── RLS ──
  {
    test: (m) => m.includes('row-level security'),
    text: 'Você não tem permissão para realizar esta ação.',
  },

  // ── Network / connectivity errors ──
  {
    test: (m) => m.includes('failed to fetch') || m.includes('networkerror') || m.includes('network request failed'),
    text: 'Sem conexão com a internet. Verifique sua rede e tente novamente.',
  },
  {
    test: (m) => m.includes('timeout') || m.includes('econnrefused') || m.includes('econnreset'),
    text: 'O servidor demorou para responder. Tente novamente em alguns instantes.',
  },
  {
    test: (m) => m.includes('jwt expired') || m.includes('invalid jwt'),
    text: 'Sua sessão expirou. Faça login novamente.',
  },
];

/**
 * Erro do `supabase.functions.invoke` em resposta NÃO-2xx.
 *
 * Gotcha do supabase-js: em resposta não-2xx, o corpo real da Response ({error})
 * fica em `error.context` (um objeto Response), NÃO em `error.message` (que é
 * genérico: "Edge Function returned a non-2xx status code") nem em `data`.
 *
 * Este helper tenta ler o corpo real e devolve `body.error` quando existir.
 * Retorna `null` se não houver context legível — quem chama cai no fallback.
 */
export async function getInvokeErrorMessage(error: unknown): Promise<string | null> {
  if (!error || typeof error !== 'object') return null;
  const context = (error as { context?: unknown }).context;
  // `context` é um Response quando a edge respondeu com status de erro.
  if (context && typeof (context as Response).clone === 'function') {
    try {
      const body = await (context as Response).clone().json();
      const real = body?.error;
      if (typeof real === 'string' && real.trim().length > 0) return real;
    } catch {
      // corpo não-JSON ou já consumido — ignora
    }
  }
  return null;
}

/**
 * Constraints em que o SQLSTATE genérico não orienta a ação correta. Inclui
 * unicidade (qual campo repetiu) e referências (qual entidade ainda bloqueia a
 * exclusão). Casadas pelo nome da constraint ANTES do mapa de SQLSTATE — senão
 * `23505`/`23503` resolveriam primeiro e a mensagem específica se perderia.
 */
const CONSTRAINT_MESSAGES: Array<{ constraint: string; text: string }> = [
  {
    // Precisa vir antes do SQLSTATE 23503 genérico. O prefixo da constraint
    // varia conforme a tabela dona da referência (contrato, OS, PMOC...), mas
    // todas preservam este sufixo estável.
    constraint: '_equipment_id_fkey',
    text: 'Este equipamento não pode ser excluído porque está vinculado a ordens de serviço, contratos ou planos PMOC.',
  },
  {
    constraint: 'financial_categories_company_id_name_key',
    text: 'Já existe uma categoria com esse nome. Escolha outro nome.',
  },
  {
    constraint: 'uniq_inventory_company_barcode',
    text: 'Já existe um material cadastrado com este código de barras.',
  },
];

export function getErrorMessage(error: unknown, fallback = DEFAULT_MESSAGE) {
  // Operação que não afetou linha (RLS barrou em silêncio): a mensagem já é
  // PT-BR e orienta o usuário, então passa inteira.
  if (error instanceof NoRowsAffectedError) return error.message;

  // 0) Constraint nomeada: mais específica que o SQLSTATE, então vem antes.
  if (error && typeof error === 'object') {
    const e = error as ErrorLike;
    const haystack = [e.message, e.details, e.hint]
      .filter((v): v is string => typeof v === 'string')
      .join(' | ');
    const named = CONSTRAINT_MESSAGES.find((c) => haystack.includes(c.constraint));
    if (named) return named.text;
  }

  // 1) Código de domínio da agenda: precisa vencer o SQLSTATE genérico para
  // explicar a ação correta sem expor nomes internos em inglês.
  if (error) {
    const scheduleHaystack = error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : typeof error === 'object'
          ? [
              (error as ErrorLike).message,
              (error as ErrorLike).details,
              (error as ErrorLike).hint,
              (error as ErrorLike).code,
            ].filter((value): value is string => typeof value === 'string').join(' | ')
          : '';
    const normalized = scheduleHaystack.toLowerCase();
    const scheduleCode = Object.keys(SCHEDULE_ERROR_MESSAGES)
      .find((code) => normalized.includes(code));
    if (scheduleCode) return SCHEDULE_ERROR_MESSAGES[scheduleCode];
  }

  // 2) Código de domínio financeiro: precisa vencer o SQLSTATE genérico.
  if (error) {
    const financialHaystack = error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : typeof error === 'object'
          ? [
              (error as ErrorLike).message,
              (error as ErrorLike).details,
              (error as ErrorLike).hint,
              (error as ErrorLike).code,
            ].filter((value): value is string => typeof value === 'string').join(' | ')
          : '';
    const normalized = financialHaystack.toLowerCase();
    const financialCode = Object.keys(FINANCIAL_ERROR_MESSAGES)
      .find((code) => normalized.includes(code));
    if (financialCode) return FINANCIAL_ERROR_MESSAGES[financialCode];
  }

  // 3) Trava operacional do estoque: precisa vencer o SQLSTATE 23514.
  if (error) {
    const inventoryHaystack = error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : typeof error === 'object'
          ? [
              (error as ErrorLike).message,
              (error as ErrorLike).details,
              (error as ErrorLike).hint,
              (error as ErrorLike).code,
            ].filter((value): value is string => typeof value === 'string').join(' | ')
          : '';
    const normalized = inventoryHaystack.toLowerCase();
    const inventoryCode = Object.keys(INVENTORY_ERROR_MESSAGES)
      .find((code) => normalized.includes(code));
    if (inventoryCode) return INVENTORY_ERROR_MESSAGES[inventoryCode];
  }

  // 4) Regra de domínio do escopo da OS: precisa ser resolvida antes do código
  // P0001 e nunca pode expor detalhes da estrutura interna ao usuário.
  if (error) {
    const scopeHaystack = error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : typeof error === 'object'
          ? [
              (error as ErrorLike).message,
              (error as ErrorLike).details,
              (error as ErrorLike).hint,
              (error as ErrorLike).code,
            ].filter((value): value is string => typeof value === 'string').join(' | ')
          : '';
    const normalized = scopeHaystack.toLowerCase();
    const scopeCode = Object.keys(SERVICE_ORDER_SCOPE_ERROR_MESSAGES)
      .find((code) => normalized.includes(code));
    if (scopeCode) return SERVICE_ORDER_SCOPE_ERROR_MESSAGES[scopeCode];
  }

  // 5) Requisitos de saída do CRM: a mensagem já é uma orientação em PT-BR,
  // mas hint e SQLSTATE são diagnóstico interno e não podem aparecer no toast.
  if (error && typeof error === 'object') {
    const crmError = error as ErrorLike;
    if (crmError.hint?.toLowerCase().includes('stage_requirements_pending')) {
      return crmError.message?.trim() || 'Conclua os requisitos desta etapa antes de mover a oportunidade.';
    }
  }

  // 6) SQLSTATE / PostgREST code — mais confiável que substring genérica.
  //    Erros do Supabase tipicamente vêm como { code, message, details, hint }.
  if (error && typeof error === 'object') {
    const code = (error as ErrorLike).code;
    if (typeof code === 'string' && code in SQLSTATE_MESSAGES) {
      return SQLSTATE_MESSAGES[code];
    }
  }

  // 6) Extrai texto cru pra substring match (cobertura legada).
  const raw = extractErrorText(error);

  if (isInternalRuntimeError(error)) return RUNTIME_INTERNAL_MESSAGE;

  const message = raw.toLowerCase();
  const mapped = DATABASE_ERROR_MAP.find((item) => item.test(message));
  if (mapped) return mapped.text;

  // 7) Se a mensagem crua parece técnica (inglês de banco), prefere fallback PT-BR.
  //    Heurística simples: contém termos sentinela de erro técnico não mapeado.
  if (raw && looksTechnicalEnglish(raw)) {
    return fallback;
  }

  return raw || fallback;
}

/**
 * Detecta texto cru claramente técnico em inglês que não passou por nenhum
 * mapeamento. Quando bate, devolvemos o fallback PT-BR genérico em vez de
 * vazar inglês pro cliente final.
 *
 * Lista deliberadamente curta — só termos que são sinal claro de erro de
 * banco/HTTP cru, não palavras comuns que podem aparecer em mensagem PT-BR.
 */
function looksTechnicalEnglish(raw: string): boolean {
  const m = raw.toLowerCase();
  return (
    m.includes('syntax error') ||
    m.includes('relation') && m.includes('does not exist') ||
    m.includes('column') && m.includes('does not exist') ||
    m.includes('permission denied') ||
    m.includes('violates') ||
    m.includes('invalid input syntax') ||
    m.includes('is of type') && (m.includes('expression is of type') || m.includes('rewrite or cast')) ||
    m.includes('constraint') && (m.includes('failed') || m.includes('violation')) ||
    /^pgrst\d+/i.test(raw) ||
    /^\d{2}[a-z0-9]{3}\s/i.test(raw) // ex: "42P10 ..."
  );
}
