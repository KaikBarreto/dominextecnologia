-- Restringe o orçamento da OS a usuários com permissão comercial explícita.
-- A interface esconde a área, e estas guardas impedem acesso direto via REST/RPC.
BEGIN;
SET LOCAL lock_timeout = '10s';

ALTER POLICY "service_order_budget_items_select_entitled_tenant"
  ON public.service_order_budget_items
  USING (
    (SELECT public.is_super_admin(auth.uid()))
    OR (
      (SELECT public.can_price_os(auth.uid()))
      AND company_id = (SELECT public.get_user_company_id(auth.uid()))
      AND public.tenant_subscription_allows_access(company_id)
      AND EXISTS (
        SELECT 1
          FROM public.service_orders so
         WHERE so.id = service_order_budget_items.service_order_id
           AND so.company_id = service_order_budget_items.company_id
      )
    )
  );

ALTER POLICY "service_order_budget_items_manage_entitled_tenant"
  ON public.service_order_budget_items
  USING (
    (SELECT public.is_super_admin(auth.uid()))
    OR (
      (SELECT public.can_price_os(auth.uid()))
      AND company_id = (SELECT public.get_user_company_id(auth.uid()))
      AND public.tenant_subscription_allows_access(company_id)
      AND EXISTS (
        SELECT 1
          FROM public.service_orders so
         WHERE so.id = service_order_budget_items.service_order_id
           AND so.company_id = service_order_budget_items.company_id
      )
      AND (
        public.can_edit_os(auth.uid())
        OR public.is_admin_or_gestor(auth.uid())
        OR public.has_full_permissions(auth.uid())
        OR public.user_has_permission(auth.uid(), 'fn:edit_os')
        OR public.user_has_permission(auth.uid(), 'fn:create_os')
      )
    )
  )
  WITH CHECK (
    (SELECT public.is_super_admin(auth.uid()))
    OR (
      (SELECT public.can_price_os(auth.uid()))
      AND company_id = (SELECT public.get_user_company_id(auth.uid()))
      AND public.tenant_subscription_allows_access(company_id)
      AND EXISTS (
        SELECT 1
          FROM public.service_orders so
         WHERE so.id = service_order_budget_items.service_order_id
           AND so.company_id = service_order_budget_items.company_id
      )
      AND (
        service_type_id IS NULL
        OR EXISTS (
          SELECT 1
            FROM public.service_types st
           WHERE st.id = service_order_budget_items.service_type_id
             AND st.company_id = service_order_budget_items.company_id
        )
      )
      AND (
        inventory_id IS NULL
        OR EXISTS (
          SELECT 1
            FROM public.inventory i
           WHERE i.id = service_order_budget_items.inventory_id
             AND i.company_id = service_order_budget_items.company_id
        )
      )
      AND (
        source_quote_item_id IS NULL
        OR EXISTS (
          SELECT 1
            FROM public.quote_items qi
            JOIN public.quotes q ON q.id = qi.quote_id
           WHERE qi.id = service_order_budget_items.source_quote_item_id
             AND q.company_id = service_order_budget_items.company_id
        )
      )
      AND (
        public.can_edit_os(auth.uid())
        OR public.is_admin_or_gestor(auth.uid())
        OR public.has_full_permissions(auth.uid())
        OR public.user_has_permission(auth.uid(), 'fn:edit_os')
        OR public.user_has_permission(auth.uid(), 'fn:create_os')
      )
    )
  );

-- Preserva as implementações já validadas e coloca uma porta única de autorização
-- antes de qualquer leitura, bloqueio ou escrita. As funções internas ficam sem
-- EXECUTE para clientes, inclusive service_role.
DO $$
BEGIN
  IF to_regprocedure('public._get_os_field_budget_price_authorized(uuid)') IS NULL THEN
    ALTER FUNCTION public.get_os_field_budget(uuid)
      RENAME TO _get_os_field_budget_price_authorized;
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public._get_os_field_budget_price_authorized(uuid)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_os_field_budget(p_os_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.can_price_os(auth.uid()) THEN
    RAISE EXCEPTION 'Você não tem permissão para visualizar preços.' USING ERRCODE = '42501';
  END IF;
  RETURN public._get_os_field_budget_price_authorized(p_os_id);
END;
$$;
REVOKE ALL ON FUNCTION public.get_os_field_budget(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_os_field_budget(uuid) TO authenticated;

DO $$
BEGIN
  IF to_regprocedure('public._sync_service_order_budget_price_authorized(uuid,jsonb,jsonb)') IS NULL THEN
    ALTER FUNCTION public.sync_service_order_budget(uuid, jsonb, jsonb)
      RENAME TO _sync_service_order_budget_price_authorized;
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public._sync_service_order_budget_price_authorized(uuid, jsonb, jsonb)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.sync_service_order_budget(
  p_service_order_id uuid,
  p_items jsonb,
  p_pricing jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() <> 'service_role'
     AND (auth.uid() IS NULL OR NOT public.can_price_os(auth.uid())) THEN
    RAISE EXCEPTION 'Você não tem permissão para alterar preços.' USING ERRCODE = '42501';
  END IF;
  RETURN public._sync_service_order_budget_price_authorized(
    p_service_order_id,
    p_items,
    p_pricing
  );
END;
$$;
REVOKE ALL ON FUNCTION public.sync_service_order_budget(uuid, jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sync_service_order_budget(uuid, jsonb, jsonb)
  TO authenticated, service_role;

DO $$
BEGIN
  IF to_regprocedure('public._save_os_field_budget_price_authorized(uuid,bigint,uuid,jsonb,boolean)') IS NULL THEN
    ALTER FUNCTION public.save_os_field_budget(uuid, bigint, uuid, jsonb, boolean)
      RENAME TO _save_os_field_budget_price_authorized;
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public._save_os_field_budget_price_authorized(uuid, bigint, uuid, jsonb, boolean)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.save_os_field_budget(
  p_os_id uuid,
  p_revision bigint,
  p_request_id uuid,
  p_items jsonb,
  p_show_values boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.can_price_os(auth.uid()) THEN
    RAISE EXCEPTION 'Você não tem permissão para alterar preços.' USING ERRCODE = '42501';
  END IF;
  RETURN public._save_os_field_budget_price_authorized(
    p_os_id,
    p_revision,
    p_request_id,
    p_items,
    p_show_values
  );
END;
$$;
REVOKE ALL ON FUNCTION public.save_os_field_budget(uuid, bigint, uuid, jsonb, boolean)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_os_field_budget(uuid, bigint, uuid, jsonb, boolean)
  TO authenticated;

COMMENT ON FUNCTION public.get_os_field_budget(uuid) IS
  'Retorna o orçamento de uma OS somente a usuários com permissão fn:os_edit_prices.';
COMMENT ON FUNCTION public.sync_service_order_budget(uuid, jsonb, jsonb) IS
  'Sincroniza o orçamento de uma OS somente a usuários autorizados a alterar preços.';
COMMENT ON FUNCTION public.save_os_field_budget(uuid, bigint, uuid, jsonb, boolean) IS
  'Salva o orçamento de campo somente a usuários autorizados a alterar preços.';

COMMIT;
