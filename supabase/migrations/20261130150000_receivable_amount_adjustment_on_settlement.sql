BEGIN;

-- Somente contas manuais simples podem ter o valor corrigido durante a baixa.
-- O helper fica interno para que UI e writer compartilhem exatamente a mesma regra.
CREATE OR REPLACE FUNCTION public.pdv_receivable_amount_adjustable_v1(
  p_company_id uuid,
  p_receivable_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
  SELECT COALESCE(EXISTS (
    SELECT 1
      FROM public.financial_transactions transaction
     WHERE transaction.id = p_receivable_id
       AND transaction.company_id = p_company_id
       AND transaction.transaction_type::text = 'entrada'
       AND transaction.customer_id IS NOT NULL
       AND transaction.cancelled_at IS NULL
       AND COALESCE(transaction.is_paid, false) = false
       AND transaction.origin = 'geral'
       AND transaction.parent_transaction_id IS NULL
       AND transaction.installment_group_id IS NULL
       AND transaction.payment_group_id IS NULL
       AND transaction.bill_id IS NULL
       AND transaction.tenant_charge_id IS NULL
       AND transaction.asaas_payment_id IS NULL
       AND transaction.contract_id IS NULL
       AND transaction.service_order_id IS NULL
       AND transaction.employee_id IS NULL
       AND transaction.payroll_kind IS NULL
       AND transaction.transfer_pair_id IS NULL
       AND transaction.credit_card_bill_date IS NULL
       AND transaction.pdv_financial_role IS NULL
       AND NOT EXISTS (
         SELECT 1
           FROM public.financial_accounts account
          WHERE account.id = transaction.account_id
            AND account.type = 'cartao'
       )
       AND NOT EXISTS (
         SELECT 1
           FROM public.credit_card_bills bill
          WHERE bill.payment_transaction_id = transaction.id
       )
       AND NOT EXISTS (
         SELECT 1
           FROM public.employee_movements movement
          WHERE movement.financial_transaction_id = transaction.id
       )
       AND NOT EXISTS (
         SELECT 1
           FROM public.reconciliation_matches match
          WHERE match.financial_transaction_id = transaction.id
       )
       AND NOT EXISTS (
         SELECT 1
           FROM public.tenant_charges charge
          WHERE charge.company_id = transaction.company_id
            AND charge.source_type = 'receivable'
            AND charge.source_id = transaction.id
       )
       AND NOT EXISTS (
         SELECT 1
           FROM public.pdv_order_payments payment
          WHERE payment.company_id = transaction.company_id
            AND payment.receivable_transaction_id = transaction.id
       )
       AND NOT EXISTS (
         SELECT 1
           FROM public.financial_transaction_attachments attachment
          WHERE attachment.transaction_id = transaction.id
       )
       AND NOT EXISTS (
         SELECT 1
           FROM public.financial_transactions child
          WHERE child.parent_transaction_id = transaction.id
       )
  ), false)
$fn$;

REVOKE ALL ON FUNCTION public.pdv_receivable_amount_adjustable_v1(uuid,uuid)
  FROM PUBLIC,anon,authenticated,service_role;

-- A imutabilidade das baixas continua sendo o padrao. A unica excecao e o
-- UPDATE produzido por esta RPC, amarrado a uma linha interna pendente e ao
-- payload que coincide integralmente com a linha bloqueada. O GUC sozinho nao
-- autoriza a alteracao; clientes nao conseguem criar nem ler o request interno.
CREATE OR REPLACE FUNCTION public.pdv_guard_receivable_financial_v2()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
DECLARE
  v_id uuid := CASE WHEN TG_OP = 'DELETE' THEN OLD.id ELSE NEW.id END;
  v_adjustment_request jsonb := COALESCE(
    current_setting('app.pdv_receivable_amount_adjustment_request', true),
    '{}'
  )::jsonb;
BEGIN
  IF TG_OP = 'DELETE' AND (
    NOT EXISTS (SELECT 1 FROM public.companies company WHERE company.id = OLD.company_id)
    OR COALESCE(current_setting('app.pdv_purge_company', true), '') = OLD.company_id::text
  ) THEN
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE'
     AND COALESCE(current_setting('app.pdv_purge_company', true), '') = OLD.company_id::text
  THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE'
     AND COALESCE(current_setting('app.pdv_receivable_recalc', true), '') = OLD.id::text
     AND (
       to_jsonb(NEW) - ARRAY['amount_received', 'is_paid', 'paid_date', 'updated_at']
     ) = (
       to_jsonb(OLD) - ARRAY['amount_received', 'is_paid', 'paid_date', 'updated_at']
     )
  THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE'
     AND v_adjustment_request <> '{}'::jsonb
     AND (
       to_jsonb(NEW) - ARRAY['amount', 'updated_at']
     ) = (
       to_jsonb(OLD) - ARRAY['amount', 'updated_at']
     )
     AND NEW.amount > 0
     AND NEW.amount = round(NEW.amount, 2)
     AND v_adjustment_request->>'request_id' IS NOT NULL
     AND v_adjustment_request->>'company_id' = OLD.company_id::text
     AND v_adjustment_request->>'receivable_id' = OLD.id::text
     AND (v_adjustment_request->>'expected_amount')::numeric = round(OLD.amount, 2)
     AND (v_adjustment_request->>'occurrence_amount')::numeric = NEW.amount
     AND EXISTS (
       SELECT 1
         FROM public.pdv_operation_requests request
        WHERE request.id::text = v_adjustment_request->>'request_id'
          AND request.company_id = OLD.company_id
          AND request.operation_type = 'receivable.adjust-and-settle.v1'
          AND request.status = 'pending'
     )
  THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1
      FROM public.pdv_receivable_settlement_allocations allocation
     WHERE allocation.receivable_transaction_id = v_id
        OR allocation.settlement_transaction_id = v_id
  ) OR EXISTS (
    SELECT 1
      FROM public.pdv_party_credit_entries entry
     WHERE entry.target_financial_transaction_id = v_id
  ) THEN
    RAISE EXCEPTION 'Este lancamento participa de uma baixa e nao pode ser alterado ou excluido. Registre um estorno.'
      USING ERRCODE = '55000', DETAIL = 'code=pdv_party_account_financial_immutable';
  END IF;

  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END
$fn$;

REVOKE ALL ON FUNCTION public.pdv_guard_receivable_financial_v2()
  FROM PUBLIC,anon,authenticated;

-- O extrato informa o total já recebido e a elegibilidade; não entrega metadata
-- da transação ao cliente.
DO $patch$
DECLARE
  v_source text;
BEGIN
  SELECT pg_get_functiondef(
    'public.pdv_party_account_statement_v3(text,uuid,text,integer,integer)'::regprocedure
  ) INTO v_source;

  IF position($old$      'requires_cash_session',CASE WHEN page.source_type='obligation' THEN EXISTS(
$old$ IN v_source) = 0 THEN
    RAISE EXCEPTION 'Contrato de pdv_party_account_statement_v3 mudou; revisão necessária';
  END IF;

  v_source := replace(v_source,
    $old$      'requires_cash_session',CASE WHEN page.source_type='obligation' THEN EXISTS(
$old$,
    $new$      'received_amount',CASE WHEN page.source_type='obligation'
        THEN public.pdv_receivable_received_total_v2(page.id) ELSE 0 END,
      'can_adjust_amount',page.source_type='obligation'
        AND public.pdv_receivable_amount_adjustable_v1(v_context.company_id,page.id),
      'requires_cash_session',CASE WHEN page.source_type='obligation' THEN EXISTS(
$new$
  );

  EXECUTE v_source;
END
$patch$;

-- Corrige o total da conta e registra a baixa na mesma transação. O optimistic
-- guard evita sobrescrever uma edição concorrente e o claim externo mantém o
-- replay estável mesmo quando o total original já mudou.
CREATE OR REPLACE FUNCTION public.pdv_party_settle_receivable_adjusted_v1(
  p_customer_id uuid,
  p_receivable_id uuid,
  p_expected_amount numeric,
  p_occurrence_amount numeric,
  p_amount numeric,
  p_method text,
  p_account_id uuid,
  p_session_id uuid,
  p_received_on date,
  p_notes text,
  p_idempotency_key text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
DECLARE
  v_context record;
  v_claim record;
  v_receivable public.financial_transactions%ROWTYPE;
  v_expected numeric(14,2);
  v_occurrence numeric(14,2);
  v_amount numeric(14,2);
  v_received numeric(14,2);
  v_result jsonb;
  v_financial_id uuid;
BEGIN
  SELECT * INTO v_context FROM public.pdv_party_account_context_v2(FALSE);
  PERFORM public.pdv_assert_party_v2(v_context.company_id,'customer',p_customer_id);

  IF NOT public.pdv_can_manage_receivables_v2(v_context.user_id, false) THEN
    RAISE EXCEPTION 'Você não tem permissão para baixar contas a receber.'
      USING ERRCODE = '42501', DETAIL = 'code=pdv_receivable_settlement_forbidden';
  END IF;

  IF p_expected_amount IS NULL OR p_occurrence_amount IS NULL OR p_amount IS NULL
     OR p_expected_amount <> round(p_expected_amount, 2)
     OR p_occurrence_amount <> round(p_occurrence_amount, 2)
     OR p_amount <> round(p_amount, 2)
  THEN
    RAISE EXCEPTION 'Informe valores válidos, com no máximo duas casas decimais.'
      USING ERRCODE = '22023', DETAIL = 'code=pdv_receivable_adjustment_amount_invalid';
  END IF;

  v_expected := round(p_expected_amount, 2);
  v_occurrence := round(p_occurrence_amount, 2);
  v_amount := round(p_amount, 2);
  IF v_expected <= 0 OR v_occurrence <= 0 OR v_amount <= 0 THEN
    RAISE EXCEPTION 'Os valores da conta e do recebimento devem ser maiores que zero.'
      USING ERRCODE = '22023', DETAIL = 'code=pdv_receivable_adjustment_amount_invalid';
  END IF;

  SELECT * INTO v_claim
    FROM public.pdv_claim_operation_request(
      v_context.company_id,
      'receivable.adjust-and-settle.v1',
      p_idempotency_key,
      jsonb_build_object(
        'customer_id', p_customer_id,
        'receivable_id', p_receivable_id,
        'expected_amount', v_expected,
        'occurrence_amount', v_occurrence,
        'amount', v_amount,
        'method', lower(btrim(COALESCE(p_method, ''))),
        'account_id', p_account_id,
        'session_id', p_session_id,
        'received_on', COALESCE(p_received_on, public.company_today(v_context.company_id)),
        'notes', NULLIF(btrim(COALESCE(p_notes, '')), '')
      )
    );
  IF v_claim.is_replay THEN
    IF v_claim.request_status = 'completed' THEN
      RETURN v_claim.stored_result;
    END IF;
    RAISE EXCEPTION 'Esta correção ainda está em processamento ou requer revisão.'
      USING ERRCODE = '55000', DETAIL = 'code=pdv_receivable_adjustment_in_progress';
  END IF;

  SELECT transaction.* INTO v_receivable
    FROM public.financial_transactions transaction
   WHERE transaction.id = p_receivable_id
     AND transaction.company_id = v_context.company_id
     AND transaction.customer_id = p_customer_id
     AND transaction.transaction_type::text = 'entrada'
     AND transaction.parent_transaction_id IS NULL
     AND transaction.cancelled_at IS NULL
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'A conta não pertence a este cliente.'
      USING ERRCODE = 'P0002', DETAIL = 'code=pdv_party_account_receivable_mismatch';
  END IF;

  IF round(v_receivable.amount, 2) IS DISTINCT FROM v_expected THEN
    RAISE EXCEPTION 'O valor desta conta foi alterado. Reabra o recebimento para continuar.'
      USING ERRCODE = '40001', DETAIL = 'code=pdv_receivable_amount_changed';
  END IF;

  IF public.pdv_receivable_amount_adjustable_v1(v_context.company_id, p_receivable_id)
     IS DISTINCT FROM true
  THEN
    RAISE EXCEPTION 'Esta conta vinculada não permite corrigir o valor durante o recebimento.'
      USING ERRCODE = '42501', DETAIL = 'code=pdv_receivable_adjustment_not_allowed';
  END IF;

  v_received := public.pdv_receivable_received_total_v2(p_receivable_id);
  IF v_occurrence < v_received THEN
    RAISE EXCEPTION 'O novo valor da conta não pode ser menor que o total já recebido.'
      USING ERRCODE = '23514', DETAIL = 'code=pdv_receivable_adjustment_below_received';
  END IF;
  IF v_amount > round(v_occurrence - v_received, 2) THEN
    RAISE EXCEPTION 'O valor recebido ultrapassa o saldo corrigido desta conta.'
      USING ERRCODE = '23514', DETAIL = 'code=pdv_receivable_allocation_exceeds_balance';
  END IF;

  PERFORM set_config(
    'app.pdv_receivable_amount_adjustment_request',
    jsonb_build_object(
      'request_id', v_claim.request_id,
      'company_id', v_context.company_id,
      'receivable_id', p_receivable_id,
      'expected_amount', v_expected,
      'occurrence_amount', v_occurrence
    )::text,
    true
  );
  UPDATE public.financial_transactions
     SET amount = v_occurrence,
         updated_at = now()
   WHERE id = p_receivable_id;
  PERFORM set_config('app.pdv_receivable_amount_adjustment_request', '{}', true);

  v_result := public.pdv_settle_receivables_v2(
    jsonb_build_array(jsonb_build_object(
      'receivable_id', p_receivable_id,
      'amount', v_amount
    )),
    p_method,
    p_account_id,
    p_session_id,
    p_received_on,
    p_notes,
    'adjusted:' || v_claim.request_id::text
  );

  v_financial_id := (v_result->>'financial_transaction_id')::uuid;
  v_result := v_result || jsonb_build_object(
    'previous_amount', v_expected,
    'occurrence_amount', v_occurrence,
    'adjusted', v_occurrence IS DISTINCT FROM v_expected
  );
  PERFORM public.pdv_complete_operation_request(
    v_claim.request_id,
    'financial_transaction',
    v_financial_id,
    v_result
  );
  RETURN v_result;
END
$fn$;

REVOKE ALL ON FUNCTION public.pdv_party_settle_receivable_adjusted_v1(
  uuid,uuid,numeric,numeric,numeric,text,uuid,uuid,date,text,text
) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.pdv_party_settle_receivable_adjusted_v1(
  uuid,uuid,numeric,numeric,numeric,text,uuid,uuid,date,text,text
) TO authenticated,service_role;

COMMENT ON FUNCTION public.pdv_party_settle_receivable_adjusted_v1(
  uuid,uuid,numeric,numeric,numeric,text,uuid,uuid,date,text,text
) IS 'Corrige atomicamente o total de uma conta manual simples e registra seu recebimento idempotente.';

COMMIT;
