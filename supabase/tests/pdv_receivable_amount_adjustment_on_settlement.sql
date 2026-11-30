-- Correcao atomica do valor de conta manual durante o recebimento.
-- Executar apos `supabase db reset`.

BEGIN;

DO $contract$
DECLARE
  v_function text;
  v_definition text;
BEGIN
  v_function := 'public.pdv_party_settle_receivable_adjusted_v1(uuid,uuid,numeric,numeric,numeric,text,uuid,uuid,date,text,text)';
  IF has_function_privilege('anon', v_function, 'EXECUTE')
     OR NOT has_function_privilege('authenticated', v_function, 'EXECUTE')
     OR NOT has_function_privilege('service_role', v_function, 'EXECUTE')
  THEN
    RAISE EXCEPTION 'ACL da correcao e baixa de recebivel esta incorreta';
  END IF;
  IF NOT EXISTS (
    SELECT 1
      FROM pg_proc function
     WHERE function.oid = v_function::regprocedure
       AND function.prosecdef
       AND 'search_path=pg_catalog, public' = ANY(function.proconfig)
  ) THEN
    RAISE EXCEPTION 'RPC de correcao sem SECURITY DEFINER/search_path fixo';
  END IF;

  IF has_function_privilege(
       'authenticated',
       'public.pdv_receivable_amount_adjustable_v1(uuid,uuid)',
       'EXECUTE'
     )
     OR has_function_privilege(
       'service_role',
       'public.pdv_receivable_amount_adjustable_v1(uuid,uuid)',
       'EXECUTE'
     )
  THEN
    RAISE EXCEPTION 'helper de elegibilidade foi exposto';
  END IF;

  SELECT pg_get_functiondef(
    'public.pdv_guard_receivable_financial_v2()'::regprocedure
  ) INTO v_definition;
  IF position('pdv_operation_requests' in v_definition) = 0
     OR position('receivable.adjust-and-settle.v1' in v_definition) = 0
     OR position('request.status = ''pending''' in v_definition) = 0
  THEN
    RAISE EXCEPTION 'guard de imutabilidade confia apenas no GUC';
  END IF;

  SELECT pg_get_functiondef(
    'public.pdv_party_account_statement_v3(text,uuid,text,integer,integer)'::regprocedure
  ) INTO v_definition;
  IF position('received_amount' in v_definition) = 0
     OR position('can_adjust_amount' in v_definition) = 0
  THEN
    RAISE EXCEPTION 'extrato nao publicou total recebido/elegibilidade';
  END IF;
END
$contract$;

DO $behavior$
DECLARE
  v_company_a uuid := 'c5300000-0000-4000-8000-000000000001';
  v_company_b uuid := 'c5300000-0000-4000-8000-000000000002';
  v_user_a uuid := 'c5300000-0000-4000-8000-000000000011';
  v_user_b uuid := 'c5300000-0000-4000-8000-000000000012';
  v_customer_a uuid := 'c5300000-0000-4000-8000-000000000021';
  v_customer_b uuid := 'c5300000-0000-4000-8000-000000000022';
  v_bank_a uuid := 'c5300000-0000-4000-8000-000000000031';
  v_order_a uuid := 'c5300000-0000-4000-8000-000000000041';
  v_simple uuid := 'c5300000-0000-4000-8000-000000000051';
  v_partial uuid := 'c5300000-0000-4000-8000-000000000052';
  v_below uuid := 'c5300000-0000-4000-8000-000000000053';
  v_linked uuid := 'c5300000-0000-4000-8000-000000000054';
  v_changed uuid := 'c5300000-0000-4000-8000-000000000055';
  v_other uuid := 'c5300000-0000-4000-8000-000000000056';
  v_result jsonb;
  v_replay jsonb;
  v_blocked boolean;
  v_state text;
  v_detail text;
  v_count integer;
BEGIN
  INSERT INTO auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token
  ) VALUES
    (
      '00000000-0000-0000-0000-000000000000', v_user_a,
      'authenticated', 'authenticated', 'ajuste-recebivel-a@example.invalid', '', now(),
      '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
      now(), now(), '', '', '', ''
    ),
    (
      '00000000-0000-0000-0000-000000000000', v_user_b,
      'authenticated', 'authenticated', 'ajuste-recebivel-b@example.invalid', '', now(),
      '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
      now(), now(), '', '', '', ''
    );

  INSERT INTO public.companies (id, name, subscription_status) VALUES
    (v_company_a, 'Empresa Ajuste Recebivel A', 'active'),
    (v_company_b, 'Empresa Ajuste Recebivel B', 'active');
  UPDATE public.profiles
     SET company_id = v_company_a, is_active = true
   WHERE user_id = v_user_a;
  UPDATE public.profiles
     SET company_id = v_company_b, is_active = true
   WHERE user_id = v_user_b;
  INSERT INTO public.user_roles (user_id, role) VALUES
    (v_user_a, 'comercial'),
    (v_user_b, 'comercial');
  INSERT INTO public.user_permissions (user_id, permissions, is_active) VALUES
    (
      v_user_a,
      '["screen:customers","screen:pdv","fn:view_customer_financial","fn:receive_pdv_receivable","fn:use_bank_accounts"]'::jsonb,
      true
    ),
    (
      v_user_b,
      '["screen:customers","screen:pdv","fn:view_customer_financial","fn:receive_pdv_receivable","fn:use_bank_accounts"]'::jsonb,
      true
    );
  INSERT INTO public.company_modules (company_id, module_code) VALUES
    (v_company_a, 'pdv'),
    (v_company_b, 'pdv');
  UPDATE public.app_feature_flags
     SET company_allowlist = array_append(company_allowlist, v_company_a)
   WHERE key = 'pdv_party_accounts_v2'
     AND NOT v_company_a = ANY(company_allowlist);

  INSERT INTO public.customers (id, company_id, name, credit_limit, is_deleted) VALUES
    (v_customer_a, v_company_a, 'Cliente Ajuste A', 1000, false),
    (v_customer_b, v_company_b, 'Cliente Ajuste B', 1000, false);
  INSERT INTO public.financial_accounts (
    id, company_id, name, type, initial_balance, is_active
  ) VALUES (
    v_bank_a, v_company_a, 'Banco Ajuste A', 'banco', 0, true
  );
  INSERT INTO public.pdv_orders (
    id, company_id, number, customer_id, status, subtotal, total, client_request_id
  ) VALUES (
    v_order_a, v_company_a, 5300001, v_customer_a, 'pago', 80, 80,
    'adjust-receivable-linked-order-0001'
  );
  INSERT INTO public.financial_transactions (
    id, company_id, transaction_type, description, amount, transaction_date,
    due_date, is_paid, amount_received, customer_id, origin, created_by
  ) VALUES
    (v_simple, v_company_a, 'entrada', 'Conta simples', 100,
     public.company_today(v_company_a), public.company_today(v_company_a), false,
     0, v_customer_a, 'geral', v_user_a),
    (v_partial, v_company_a, 'entrada', 'Conta parcial', 100,
     public.company_today(v_company_a), public.company_today(v_company_a), false,
     0, v_customer_a, 'geral', v_user_a),
    (v_below, v_company_a, 'entrada', 'Conta abaixo do recebido', 100,
     public.company_today(v_company_a), public.company_today(v_company_a), false,
     0, v_customer_a, 'geral', v_user_a),
    (v_linked, v_company_a, 'entrada', 'Conta vinculada', 80,
     public.company_today(v_company_a), public.company_today(v_company_a), false,
     0, v_customer_a, 'pdv', v_user_a),
    (v_changed, v_company_a, 'entrada', 'Conta concorrente', 100,
     public.company_today(v_company_a), public.company_today(v_company_a), false,
     0, v_customer_a, 'geral', v_user_a),
    (v_other, v_company_b, 'entrada', 'Conta de outro tenant', 90,
     public.company_today(v_company_b), public.company_today(v_company_b), false,
     0, v_customer_b, 'geral', v_user_b);
  INSERT INTO public.pdv_order_payments (
    company_id, order_id, method, amount, financial_transaction_id,
    contract_version, coverage_kind, coverage_status, settlement_status,
    receivable_transaction_id, authorized_at, created_by
  ) VALUES (
    v_company_a, v_order_a, 'fiado', 80, NULL, 2, 'receivable',
    'authorized', 'open', v_linked, now(), v_user_a
  );

  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', v_user_a, 'role', 'authenticated')::text,
    true
  );

  v_result := public.pdv_party_settle_receivable_adjusted_v1(
    v_customer_a, v_simple, 100, 120, 120, 'pix', v_bank_a, NULL,
    public.company_today(v_company_a), 'Cliente pagou valor maior',
    'adjust-receivable-simple-0001'
  );
  IF (v_result->>'previous_amount')::numeric <> 100
     OR (v_result->>'occurrence_amount')::numeric <> 120
     OR (v_result->>'adjusted')::boolean IS DISTINCT FROM true
     OR NOT EXISTS (
       SELECT 1
         FROM public.financial_transactions transaction
        WHERE transaction.id = v_simple
          AND transaction.amount = 120
          AND transaction.amount_received = 120
          AND transaction.is_paid
     )
  THEN
    RAISE EXCEPTION 'aumento e baixa atomica falharam: %', v_result;
  END IF;

  v_replay := public.pdv_party_settle_receivable_adjusted_v1(
    v_customer_a, v_simple, 100.00, 120.00, 120.00, ' PIX ', v_bank_a, NULL,
    public.company_today(v_company_a), '  Cliente pagou valor maior  ',
    'adjust-receivable-simple-0001'
  );
  IF v_replay IS DISTINCT FROM v_result THEN
    RAISE EXCEPTION 'replay idempotente nao devolveu o mesmo resultado';
  END IF;
  SELECT count(*) INTO v_count
    FROM public.pdv_receivable_settlement_allocations allocation
   WHERE allocation.receivable_transaction_id = v_simple
     AND allocation.amount > 0;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'replay duplicou a alocacao: %', v_count;
  END IF;

  PERFORM public.pdv_party_settle_receivables_v2(
    v_customer_a,
    jsonb_build_array(jsonb_build_object('receivable_id', v_partial, 'amount', 30)),
    'pix', v_bank_a, NULL, public.company_today(v_company_a),
    'Recebimento parcial anterior', 'adjust-receivable-partial-base-0001'
  );
  v_result := public.pdv_party_settle_receivable_adjusted_v1(
    v_customer_a, v_partial, 100, 150, 120, 'pix', v_bank_a, NULL,
    public.company_today(v_company_a), 'Complemento apos correcao',
    'adjust-receivable-partial-final-0001'
  );
  IF NOT EXISTS (
    SELECT 1
      FROM public.financial_transactions transaction
     WHERE transaction.id = v_partial
       AND transaction.amount = 150
       AND transaction.amount_received = 150
       AND transaction.is_paid
  ) THEN
    RAISE EXCEPTION 'correcao nao preservou os 30 ja recebidos';
  END IF;

  PERFORM public.pdv_party_settle_receivables_v2(
    v_customer_a,
    jsonb_build_array(jsonb_build_object('receivable_id', v_below, 'amount', 40)),
    'pix', v_bank_a, NULL, public.company_today(v_company_a),
    'Parcial para validar piso', 'adjust-receivable-below-base-0001'
  );
  v_state := NULL;
  v_detail := NULL;
  BEGIN
    PERFORM public.pdv_party_settle_receivable_adjusted_v1(
      v_customer_a, v_below, 100, 30, 1, 'pix', v_bank_a, NULL,
      public.company_today(v_company_a), 'Total abaixo do recebido',
      'adjust-receivable-below-final-0001'
    );
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_state = RETURNED_SQLSTATE, v_detail = PG_EXCEPTION_DETAIL;
  END;
  IF v_state IS DISTINCT FROM '23514'
     OR v_detail IS DISTINCT FROM 'code=pdv_receivable_adjustment_below_received'
  THEN
    RAISE EXCEPTION 'total abaixo do recebido nao foi bloqueado: %/%', v_state, v_detail;
  END IF;

  v_state := NULL;
  v_detail := NULL;
  BEGIN
    PERFORM public.pdv_party_settle_receivable_adjusted_v1(
      v_customer_a, v_linked, 80, 90, 90, 'pix', v_bank_a, NULL,
      public.company_today(v_company_a), 'Conta vinculada',
      'adjust-receivable-linked-0001'
    );
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_state = RETURNED_SQLSTATE, v_detail = PG_EXCEPTION_DETAIL;
  END;
  IF v_state IS DISTINCT FROM '42501'
     OR v_detail IS DISTINCT FROM 'code=pdv_receivable_adjustment_not_allowed'
  THEN
    RAISE EXCEPTION 'conta vinculada aceitou correcao: %/%', v_state, v_detail;
  END IF;

  v_blocked := false;
  BEGIN
    PERFORM public.pdv_party_settle_receivable_adjusted_v1(
      v_customer_b, v_other, 90, 100, 100, 'pix', v_bank_a, NULL,
      public.company_today(v_company_a), 'Outro tenant',
      'adjust-receivable-cross-tenant-0001'
    );
  EXCEPTION WHEN no_data_found THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'correcao aceitou cliente/recebivel de outro tenant';
  END IF;

  UPDATE public.financial_transactions SET amount = 110 WHERE id = v_changed;
  v_state := NULL;
  v_detail := NULL;
  BEGIN
    PERFORM public.pdv_party_settle_receivable_adjusted_v1(
      v_customer_a, v_changed, 100, 120, 120, 'pix', v_bank_a, NULL,
      public.company_today(v_company_a), 'Valor concorrente',
      'adjust-receivable-optimistic-0001'
    );
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_state = RETURNED_SQLSTATE, v_detail = PG_EXCEPTION_DETAIL;
  END;
  IF v_state IS DISTINCT FROM '40001'
     OR v_detail IS DISTINCT FROM 'code=pdv_receivable_amount_changed'
  THEN
    RAISE EXCEPTION 'optimistic guard nao detectou valor alterado: %/%', v_state, v_detail;
  END IF;

  -- Um cliente PostgreSQL consegue definir GUC customizado. Sem uma linha
  -- interna pendente e tipada, isso jamais pode liberar o UPDATE imutavel.
  PERFORM set_config(
    'app.pdv_receivable_amount_adjustment_request',
    jsonb_build_object(
      'request_id', 'c5300000-0000-4000-8000-00000000ffff'::uuid,
      'company_id', v_company_a,
      'receivable_id', v_below,
      'expected_amount', 100,
      'occurrence_amount', 110
    )::text,
    true
  );
  v_blocked := false;
  BEGIN
    UPDATE public.financial_transactions SET amount = 110 WHERE id = v_below;
  EXCEPTION WHEN SQLSTATE '55000' THEN
    v_blocked := true;
  END;
  PERFORM set_config('app.pdv_receivable_amount_adjustment_request', '{}', true);
  IF NOT v_blocked OR (SELECT amount FROM public.financial_transactions WHERE id = v_below) <> 100 THEN
    RAISE EXCEPTION 'GUC forjado contornou a imutabilidade financeira';
  END IF;
END
$behavior$;

ROLLBACK;
