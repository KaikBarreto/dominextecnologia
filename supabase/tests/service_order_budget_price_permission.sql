-- Orçamento da OS: preço é invisível e imutável sem a permissão comercial.
BEGIN;

DO $fixture$
DECLARE
  c1 uuid := 'd5120000-0000-4000-8000-000000000101';
  c2 uuid := 'd5120000-0000-4000-8000-000000000102';
  u1 uuid := 'd5120000-0000-4000-8000-000000000103';
  customer1 uuid := 'd5120000-0000-4000-8000-000000000104';
  customer2 uuid := 'd5120000-0000-4000-8000-000000000105';
  os1 uuid := 'd5120000-0000-4000-8000-000000000106';
  os2 uuid := 'd5120000-0000-4000-8000-000000000107';
  st1 uuid := 'd5120000-0000-4000-8000-000000000108';
  st2 uuid := 'd5120000-0000-4000-8000-000000000109';
BEGIN
  INSERT INTO public.companies(id, name, subscription_status)
  VALUES
    (c1, 'Empresa fictícia A', 'active'),
    (c2, 'Empresa fictícia B', 'active');

  INSERT INTO auth.users(
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token
  ) VALUES (
    '00000000-0000-0000-0000-000000000000', u1, 'authenticated', 'authenticated',
    'os-budget-permission@example.invalid', '', now(), '{}', '{}', now(), now(), '', '', '', ''
  );

  INSERT INTO public.profiles(user_id, company_id) VALUES (u1, c1)
  ON CONFLICT (user_id) DO UPDATE SET company_id = EXCLUDED.company_id;
  INSERT INTO public.user_roles(user_id, role) VALUES (u1, 'tecnico');
  INSERT INTO public.user_permissions(user_id, permissions, is_active)
  VALUES (u1, '[]', true);

  INSERT INTO public.customers(id, company_id, name)
  VALUES (customer1, c1, 'Cliente fictício A'), (customer2, c2, 'Cliente fictício B');
  INSERT INTO public.service_types(id, company_id, name, default_price, is_active)
  VALUES (st1, c1, 'Serviço fictício A', 100, true),
         (st2, c2, 'Serviço fictício B', 200, true);
  INSERT INTO public.service_orders(
    id, company_id, customer_id, technician_id, status, order_number, total_value
  ) VALUES
    (os1, c1, customer1, u1, 'agendada', 51201, 100),
    (os2, c2, customer2, NULL, 'agendada', 51202, 200);
  INSERT INTO public.service_order_budget_items(
    service_order_id, company_id, position, item_type, description, quantity,
    unit_price, total_price, service_type_id, unit_total_cost, pricing_mode
  ) VALUES
    (os1, c1, 0, 'servico', 'Serviço fictício A', 1, 100, 100, st1, 20, 'registered'),
    (os2, c2, 0, 'servico', 'Serviço fictício B', 1, 200, 200, st2, 40, 'registered');
END;
$fixture$;

SET LOCAL ROLE authenticated;
SELECT set_config(
  'request.jwt.claims',
  jsonb_build_object(
    'sub', 'd5120000-0000-4000-8000-000000000103',
    'role', 'authenticated'
  )::text,
  true
);

DO $without_permission$
DECLARE
  own_os uuid := 'd5120000-0000-4000-8000-000000000106';
  own_service uuid := 'd5120000-0000-4000-8000-000000000108';
  items jsonb := jsonb_build_array(jsonb_build_object(
    'item_type', 'servico', 'description', 'Serviço fictício A',
    'quantity', 1, 'unit_price', 100, 'service_type_id', own_service
  ));
BEGIN
  IF (SELECT count(*) FROM public.service_order_budget_items) <> 0 THEN
    RAISE EXCEPTION 'Orçamento ficou visível sem permissão de preço.';
  END IF;

  BEGIN
    PERFORM public.get_os_field_budget(own_os);
    RAISE EXCEPTION 'RPC de leitura liberou orçamento sem permissão.';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    PERFORM public.sync_service_order_budget(own_os, items, '{}'::jsonb);
    RAISE EXCEPTION 'RPC de sincronização alterou orçamento sem permissão.';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    PERFORM public.save_os_field_budget(own_os, 0, gen_random_uuid(), items, false);
    RAISE EXCEPTION 'RPC de campo alterou orçamento sem permissão.';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END;
$without_permission$;

RESET ROLE;
UPDATE public.user_permissions
   SET permissions = '["fn:os_edit_prices"]'::jsonb
 WHERE user_id = 'd5120000-0000-4000-8000-000000000103';

SET LOCAL ROLE authenticated;
SELECT set_config(
  'request.jwt.claims',
  jsonb_build_object(
    'sub', 'd5120000-0000-4000-8000-000000000103',
    'role', 'authenticated'
  )::text,
  true
);

DO $with_permission$
DECLARE
  own_os uuid := 'd5120000-0000-4000-8000-000000000106';
  other_os uuid := 'd5120000-0000-4000-8000-000000000107';
  own_service uuid := 'd5120000-0000-4000-8000-000000000108';
  items jsonb := jsonb_build_array(jsonb_build_object(
    'item_type', 'servico', 'description', 'Serviço fictício A',
    'quantity', 1, 'unit_price', 100, 'service_type_id', own_service
  ));
  budget jsonb;
BEGIN
  IF (SELECT count(*) FROM public.service_order_budget_items) <> 1 THEN
    RAISE EXCEPTION 'RLS não isolou o orçamento por empresa.';
  END IF;

  budget := public.get_os_field_budget(own_os);
  PERFORM public.sync_service_order_budget(own_os, items, '{}'::jsonb);
  budget := public.get_os_field_budget(own_os);
  budget := public.save_os_field_budget(
    own_os,
    (budget->>'revision')::bigint,
    gen_random_uuid(),
    budget->'items',
    false
  );
  IF jsonb_array_length(budget->'items') <> 1 THEN
    RAISE EXCEPTION 'Orçamento autorizado não foi salvo.';
  END IF;

  BEGIN
    PERFORM public.get_os_field_budget(other_os);
    RAISE EXCEPTION 'RPC de leitura cruzou empresa.';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END;
$with_permission$;

RESET ROLE;
ROLLBACK;
