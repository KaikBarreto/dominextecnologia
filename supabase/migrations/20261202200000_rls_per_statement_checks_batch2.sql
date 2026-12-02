-- RLS: checagens do usuario uma vez por consulta, lote 2.
--
-- Continuacao de 20261202180000. A auditoria das consultas reais do app
-- (pg_stat_statements) mostrou o mesmo padrao fora do Financeiro: policies de
-- leitura chamando por linha funcoes que dependem so do usuario. Em estoque,
-- inventory_user_can_read_v3(auth.uid()) custava ~1,5 ms por linha.
--
-- Tres transformacoes, todas exatas (nenhuma muda quem ve o que):
--   H1  f(args sem coluna)        ->  (SELECT f(args))
--       O PostgreSQL calcula o subselect uma vez por comando (InitPlan).
--   H2  f(company_id, consts)     ->  CASE WHEN company_id = <empresa do usuario>
--                                          THEN (SELECT f(<empresa do usuario>, consts))
--                                          ELSE f(company_id, consts) END
--   H2b f(COALESCE(company_id, <empresa do usuario>), consts)
--                                 ->  mesmo CASE, tratando company_id nulo como
--                                     a empresa do usuario, igual ao COALESCE.
-- So entram funcoes STABLE/IMMUTABLE. So o USING das policies de leitura muda;
-- WITH CHECK e policies de escrita ficam como estavam.
--
-- Tambem neste arquivo:
--   * Lancamento com vinculo de caixa do PDV: quem pode operar o caixa de
--     outros usuarios (admin da empresa) deixa de pagar a avaliacao completa da
--     v4 por linha. Para esse usuario a v4 so depende da validade do contexto
--     de caixa da linha.
--   * Indice (company_id, transaction_date DESC, id DESC) para a paginacao por
--     cursor da lista de lancamentos.
--
-- Validacao em producao antes da aplicacao: predicado antigo x novo para os 195
-- usuarios (financeiro e estoque) e "foto" do que cada usuario enxerga em cada
-- tabela alterada, antes e depois.

BEGIN;

SET LOCAL search_path = public;

-- ---------------------------------------------------------------------------
-- 1. Financeiro: lancamentos com vinculo de caixa do PDV.
--
--    can_read_financial_transaction_row_current_user_v4(empresa, NULL, 'pdv',
--    NULL) e TRUE exatamente quando o usuario passa nos gates de tenant, a
--    empresa tem o modulo PDV e ele e super admin ou tem
--    fn:operate_other_pdv_cash. Para esse usuario, a v4 de qualquer linha da
--    propria empresa devolve apenas context_valid do helper interno v5.
--    Usuario restrito ao proprio caixa continua na v4 linha a linha.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.finance_tx_cash_context_valid_current_user_v1(
  p_company_id uuid,
  p_transaction_id uuid,
  p_origin text,
  p_pdv_cash_session_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
DECLARE
  v_valid boolean;
BEGIN
  IF p_company_id IS DISTINCT FROM public.get_user_company_id(auth.uid()) THEN
    RETURN FALSE;
  END IF;

  SELECT context.context_valid
    INTO v_valid
    FROM public.pdv_resolve_financial_cash_context_internal_v5(
      p_company_id, p_transaction_id, p_origin, p_pdv_cash_session_id
    ) AS context;

  RETURN v_valid IS TRUE;
END
$fn$;

REVOKE ALL ON FUNCTION public.finance_tx_cash_context_valid_current_user_v1(uuid, uuid, text, uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.finance_tx_cash_context_valid_current_user_v1(uuid, uuid, text, uuid)
  TO authenticated, service_role;

COMMENT ON FUNCTION public.finance_tx_cash_context_valid_current_user_v1(uuid, uuid, text, uuid) IS
  'Usada so pela policy de leitura de financial_transactions: validade do contexto de caixa de um lancamento da empresa do usuario.';

ALTER POLICY "Scoped financial transaction reads v3"
  ON public.financial_transactions
  USING (
    (SELECT public.is_super_admin(auth.uid()))
    OR (
      company_id = (SELECT public.get_user_company_id(auth.uid()))
      AND (SELECT public.tenant_subscription_allows_access(
             (SELECT public.get_user_company_id(auth.uid()))))
      AND CASE
        WHEN public.finance_tx_is_general_row_current_user_v1(
               company_id, id, origin, pdv_cash_session_id)
          THEN (SELECT public.can_read_financial_transaction_row_current_user_v4(
                  (SELECT public.get_user_company_id(auth.uid())),
                  NULL::uuid, NULL::text, NULL::uuid))
        WHEN (SELECT public.can_read_financial_transaction_row_current_user_v4(
                (SELECT public.get_user_company_id(auth.uid())),
                NULL::uuid, 'pdv'::text, NULL::uuid))
          THEN public.finance_tx_cash_context_valid_current_user_v1(
                 company_id, id, origin, pdv_cash_session_id)
        ELSE public.can_read_financial_transaction_row_current_user_v4(
               company_id, id, origin, pdv_cash_session_id)
      END
    )
  );

-- ---------------------------------------------------------------------------
-- 2. Indice da paginacao por cursor. O cliente filtra company_id e ordena por
--    (transaction_date DESC, id DESC); cada pagina le so as proprias linhas.
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_financial_transactions_company_date_id
  ON public.financial_transactions (company_id, transaction_date DESC, id DESC);

-- ---------------------------------------------------------------------------
-- 3. Policies de leitura reescritas por H1/H2/H2b (geradas a partir de
--    pg_policies; a expressao antiga de cada uma esta no bloco de rollback).
-- ---------------------------------------------------------------------------
-- company_modules | SELECT | PERMISSIVE | H1x2
ALTER POLICY "Company admins can view all company modules"
  ON public.company_modules
  USING ((( SELECT is_super_admin(( SELECT auth.uid() AS uid))) OR ( SELECT has_admin_permission(( SELECT auth.uid() AS uid), 'admin_empresas'::text))));

-- company_modules | ALL | PERMISSIVE | H1x1
ALTER POLICY "Super admins can manage all company modules"
  ON public.company_modules
  USING (( SELECT is_super_admin(( SELECT auth.uid() AS uid))));

-- company_modules | SELECT | PERMISSIVE | H1x1
ALTER POLICY "Tenant users can view own company modules"
  ON public.company_modules
  USING ((company_id = ( SELECT get_user_company_id(( SELECT auth.uid() AS uid)))));

-- company_notification_rules | SELECT | PERMISSIVE | H1x1
ALTER POLICY "tenant users read notification rules"
  ON public.company_notification_rules
  USING ((company_id = ( SELECT get_user_company_id(( SELECT auth.uid() AS uid)))));

-- equipment | ALL | RESTRICTIVE | H1x1, H2bx1
ALTER POLICY "business_core_service_access"
  ON public.equipment
  USING ((( SELECT is_super_admin(auth.uid())) OR (CASE WHEN ((company_id IS NULL) OR (company_id = ( SELECT get_user_company_id(auth.uid())))) THEN ( SELECT company_has_module(( SELECT get_user_company_id(auth.uid())), 'service_operations'::text)) ELSE company_has_module(company_id, 'service_operations'::text) END)));

-- equipment_field_config | ALL | PERMISSIVE | H1x1
ALTER POLICY "System managers can manage equipment_field_config"
  ON public.equipment_field_config
  USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR (( SELECT can_manage_system(auth.uid())) AND (company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)))));

-- financial_categories | ALL | RESTRICTIVE | H2x1
ALTER POLICY "Subscription plan allows finance"
  ON public.financial_categories
  USING ((CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT company_plan_allows_product_area(( SELECT get_user_company_id(auth.uid())), 'finance'::text)) ELSE company_plan_allows_product_area(company_id, 'finance'::text) END));

-- form_questions | ALL | PERMISSIVE | H1x1
ALTER POLICY "Managers manage own company form_questions"
  ON public.form_questions
  USING ((((EXISTS ( SELECT 1
   FROM form_templates ft
  WHERE ((ft.id = form_questions.template_id) AND (ft.company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id))))) AND ( SELECT can_manage_system(auth.uid()))) OR ( SELECT is_super_admin(auth.uid()) AS is_super_admin)));

-- form_templates | ALL | PERMISSIVE | H1x1
ALTER POLICY "Managers manage own company form_templates"
  ON public.form_templates
  USING ((((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND ( SELECT can_manage_system(auth.uid()))) OR ( SELECT is_super_admin(auth.uid()) AS is_super_admin)));

-- inventory | SELECT | PERMISSIVE | H1x3
ALTER POLICY "inventory_read_authorized_v3"
  ON public.inventory
  USING ((( SELECT inventory_user_can_read_v3(auth.uid())) AND ((company_id = ( SELECT get_user_company_id(auth.uid()))) OR ( SELECT is_super_admin(auth.uid())))));

-- inventory_movements | SELECT | PERMISSIVE | H1x3
ALTER POLICY "inventory_movements_read_authorized_v3"
  ON public.inventory_movements
  USING ((( SELECT inventory_user_can_read_v3(auth.uid())) AND (company_id = ( SELECT get_user_company_id(auth.uid()))) AND can_access_stock(( SELECT auth.uid()), stock_id)));

-- inventory_stock_levels | SELECT | PERMISSIVE | H1x3
ALTER POLICY "inventory_stock_levels_read_authorized_v3"
  ON public.inventory_stock_levels
  USING ((( SELECT inventory_user_can_read_v3(auth.uid())) AND (company_id = ( SELECT get_user_company_id(auth.uid()))) AND can_access_stock(( SELECT auth.uid()), stock_id)));

-- os_statuses | ALL | PERMISSIVE | H1x1
ALTER POLICY "System managers can manage os_statuses"
  ON public.os_statuses
  USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR (( SELECT can_manage_system(auth.uid())) AND (company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)))));

-- os_statuses | ALL | RESTRICTIVE | H1x1, H2bx1
ALTER POLICY "business_core_service_access"
  ON public.os_statuses
  USING ((( SELECT is_super_admin(auth.uid())) OR (CASE WHEN ((company_id IS NULL) OR (company_id = ( SELECT get_user_company_id(auth.uid())))) THEN ( SELECT company_has_module(( SELECT get_user_company_id(auth.uid())), 'service_operations'::text)) ELSE company_has_module(company_id, 'service_operations'::text) END)));

-- quotes | ALL | RESTRICTIVE | H2x1
ALTER POLICY "Subscription plan allows quotes"
  ON public.quotes
  USING ((CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT company_plan_allows_product_area(( SELECT get_user_company_id(auth.uid())), 'quotes'::text)) ELSE company_plan_allows_product_area(company_id, 'quotes'::text) END));

-- quotes | ALL | RESTRICTIVE | H1x1, H2bx1
ALTER POLICY "business_core_service_access"
  ON public.quotes
  USING ((( SELECT is_super_admin(auth.uid())) OR (CASE WHEN ((company_id IS NULL) OR (company_id = ( SELECT get_user_company_id(auth.uid())))) THEN ( SELECT company_has_module(( SELECT get_user_company_id(auth.uid())), 'service_operations'::text)) ELSE company_has_module(company_id, 'service_operations'::text) END)));

-- service_order_budget_items | ALL | PERMISSIVE | H1x5, H2x1
ALTER POLICY "service_order_budget_items_manage_entitled_tenant"
  ON public.service_order_budget_items
  USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR ((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND (CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT tenant_subscription_allows_access(( SELECT get_user_company_id(auth.uid())))) ELSE tenant_subscription_allows_access(company_id) END) AND (EXISTS ( SELECT 1
   FROM service_orders so
  WHERE ((so.id = service_order_budget_items.service_order_id) AND (so.company_id = service_order_budget_items.company_id)))) AND (( SELECT can_edit_os(auth.uid())) OR ( SELECT is_admin_or_gestor(auth.uid())) OR ( SELECT has_full_permissions(auth.uid())) OR ( SELECT user_has_permission(auth.uid(), 'fn:edit_os'::text)) OR ( SELECT user_has_permission(auth.uid(), 'fn:create_os'::text))))));

-- service_order_budget_items | SELECT | PERMISSIVE | H2x1
ALTER POLICY "service_order_budget_items_select_entitled_tenant"
  ON public.service_order_budget_items
  USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR ((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND (CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT tenant_subscription_allows_access(( SELECT get_user_company_id(auth.uid())))) ELSE tenant_subscription_allows_access(company_id) END) AND (EXISTS ( SELECT 1
   FROM service_orders so
  WHERE ((so.id = service_order_budget_items.service_order_id) AND (so.company_id = service_order_budget_items.company_id)))))));

-- service_order_equipment_service_types | SELECT | PERMISSIVE | H1x2
ALTER POLICY "Users view own service order equipment services"
  ON public.service_order_equipment_service_types
  USING ((( SELECT is_super_admin(( SELECT auth.uid() AS uid))) OR (company_id = ( SELECT get_user_company_id(( SELECT auth.uid() AS uid))))));

-- service_order_service_types | ALL | PERMISSIVE | H1x5, H2x1
ALTER POLICY "service_order_service_types_manage_entitled_tenant"
  ON public.service_order_service_types
  USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR ((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND (CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT tenant_subscription_allows_access(( SELECT get_user_company_id(auth.uid())))) ELSE tenant_subscription_allows_access(company_id) END) AND (EXISTS ( SELECT 1
   FROM service_orders so
  WHERE ((so.id = service_order_service_types.service_order_id) AND (so.company_id = service_order_service_types.company_id)))) AND (( SELECT can_edit_os(auth.uid())) OR ( SELECT is_admin_or_gestor(auth.uid())) OR ( SELECT has_full_permissions(auth.uid())) OR ( SELECT user_has_permission(auth.uid(), 'fn:edit_os'::text)) OR ( SELECT user_has_permission(auth.uid(), 'fn:create_os'::text))))));

-- service_order_service_types | SELECT | PERMISSIVE | H2x1
ALTER POLICY "service_order_service_types_select_entitled_tenant"
  ON public.service_order_service_types
  USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR ((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND (CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT tenant_subscription_allows_access(( SELECT get_user_company_id(auth.uid())))) ELSE tenant_subscription_allows_access(company_id) END) AND (EXISTS ( SELECT 1
   FROM service_orders so
  WHERE ((so.id = service_order_service_types.service_order_id) AND (so.company_id = service_order_service_types.company_id)))))));

-- service_orders | ALL | RESTRICTIVE | H1x2
ALTER POLICY "Tarefas visiveis a quem e responsavel"
  ON public.service_orders
  USING (((entry_type IS DISTINCT FROM 'tarefa'::text) OR (technician_id = ( SELECT auth.uid() AS uid)) OR (created_by = ( SELECT auth.uid() AS uid)) OR ( SELECT user_has_permission(( SELECT auth.uid() AS uid), 'fn:manage_tasks'::text)) OR (show_in_schedule AND ( SELECT user_has_permission(( SELECT auth.uid() AS uid), 'fn:view_all_schedule'::text))) OR is_service_order_assignee(id, ( SELECT auth.uid() AS uid)) OR ((team_id IS NOT NULL) AND is_service_order_team_member(team_id, ( SELECT auth.uid() AS uid))) OR ((technician_id IS NULL) AND (created_by IS NULL) AND (NOT service_order_has_any_assignee(id)))));

-- service_orders | ALL | PERMISSIVE | H2x1
ALTER POLICY "Users manage entitled own company service_orders"
  ON public.service_orders
  USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR ((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND (CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT tenant_subscription_allows_access(( SELECT get_user_company_id(auth.uid())))) ELSE tenant_subscription_allows_access(company_id) END))));

-- service_orders | ALL | RESTRICTIVE | H1x1, H2bx1
ALTER POLICY "business_core_service_access"
  ON public.service_orders
  USING ((( SELECT is_super_admin(auth.uid())) OR (CASE WHEN ((company_id IS NULL) OR (company_id = ( SELECT get_user_company_id(auth.uid())))) THEN ( SELECT company_has_module(( SELECT get_user_company_id(auth.uid())), 'service_operations'::text)) ELSE company_has_module(company_id, 'service_operations'::text) END)));

-- service_types | ALL | PERMISSIVE | H1x1
ALTER POLICY "System managers can manage service_types"
  ON public.service_types
  USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR (( SELECT can_manage_system(auth.uid())) AND (company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)))));

-- service_types | ALL | RESTRICTIVE | H1x1, H2bx1
ALTER POLICY "business_core_service_access"
  ON public.service_types
  USING ((( SELECT is_super_admin(auth.uid())) OR (CASE WHEN ((company_id IS NULL) OR (company_id = ( SELECT get_user_company_id(auth.uid())))) THEN ( SELECT company_has_module(( SELECT get_user_company_id(auth.uid())), 'service_operations'::text)) ELSE company_has_module(company_id, 'service_operations'::text) END)));

-- technician_locations | SELECT | PERMISSIVE | H1x1
ALTER POLICY "tl_select_tenant_scoped"
  ON public.technician_locations
  USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR ((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND (( SELECT has_role(auth.uid(), 'admin'::app_role) AS has_role) OR ( SELECT has_role(auth.uid(), 'gestor'::app_role) AS has_role) OR (( SELECT auth.uid()) = user_id)))));

-- tenant_payment_webhook_events | ALL | RESTRICTIVE | H2x1
ALTER POLICY "Cobranças exige módulo contratado"
  ON public.tenant_payment_webhook_events
  USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR (CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT company_has_module(( SELECT get_user_company_id(auth.uid())), 'cobrancas'::text)) ELSE company_has_module(company_id, 'cobrancas'::text) END)));

-- usage_events | SELECT | PERMISSIVE | H1x1
ALTER POLICY "Admin users can view usage events"
  ON public.usage_events
  USING (( SELECT is_admin_user(( SELECT auth.uid() AS uid))));

-- user_notifications | SELECT | PERMISSIVE | H1x1
ALTER POLICY "users select own tenant notifications"
  ON public.user_notifications
  USING (((user_id = ( SELECT auth.uid() AS uid)) AND ((company_id IS NULL) OR (company_id = ( SELECT get_user_company_id(( SELECT auth.uid() AS uid)))))));

-- whatsapp_send_jobs | SELECT | PERMISSIVE | H1x1
ALTER POLICY "Users can view whatsapp jobs from their company"
  ON public.whatsapp_send_jobs
  USING ((company_id = ( SELECT get_user_company_id(auth.uid()))));

COMMIT;

-- ---------------------------------------------------------------------------
-- ROLLBACK (rodar manualmente se precisar voltar ao comportamento anterior):
--
-- BEGIN;
-- SET LOCAL search_path = public;
-- ALTER POLICY "Scoped financial transaction reads v3" ON public.financial_transactions
--   USING ((SELECT public.is_super_admin(auth.uid()))
--     OR (company_id = (SELECT public.get_user_company_id(auth.uid()))
--       AND (SELECT public.tenant_subscription_allows_access((SELECT public.get_user_company_id(auth.uid()))))
--       AND CASE
--         WHEN public.finance_tx_is_general_row_current_user_v1(company_id, id, origin, pdv_cash_session_id)
--           THEN (SELECT public.can_read_financial_transaction_row_current_user_v4(
--                   (SELECT public.get_user_company_id(auth.uid())), NULL::uuid, NULL::text, NULL::uuid))
--         ELSE public.can_read_financial_transaction_row_current_user_v4(company_id, id, origin, pdv_cash_session_id)
--       END));
-- DROP FUNCTION IF EXISTS public.finance_tx_cash_context_valid_current_user_v1(uuid, uuid, text, uuid);
-- DROP INDEX IF EXISTS public.idx_financial_transactions_company_date_id;
-- ALTER POLICY "Company admins can view all company modules" ON public.company_modules
--   USING ((is_super_admin(( SELECT auth.uid() AS uid)) OR has_admin_permission(( SELECT auth.uid() AS uid), 'admin_empresas'::text)));
-- ALTER POLICY "Super admins can manage all company modules" ON public.company_modules
--   USING (is_super_admin(( SELECT auth.uid() AS uid)));
-- ALTER POLICY "Tenant users can view own company modules" ON public.company_modules
--   USING ((company_id = get_user_company_id(( SELECT auth.uid() AS uid))));
-- ALTER POLICY "tenant users read notification rules" ON public.company_notification_rules
--   USING ((company_id = get_user_company_id(( SELECT auth.uid() AS uid))));
-- ALTER POLICY "business_core_service_access" ON public.equipment
--   USING ((is_super_admin(auth.uid()) OR company_has_module(COALESCE(company_id, get_user_company_id(auth.uid())), 'service_operations'::text)));
-- ALTER POLICY "System managers can manage equipment_field_config" ON public.equipment_field_config
--   USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR (can_manage_system(auth.uid()) AND (company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)))));
-- ALTER POLICY "Subscription plan allows finance" ON public.financial_categories
--   USING (company_plan_allows_product_area(company_id, 'finance'::text));
-- ALTER POLICY "Managers manage own company form_questions" ON public.form_questions
--   USING ((((EXISTS ( SELECT 1
--    FROM form_templates ft
--   WHERE ((ft.id = form_questions.template_id) AND (ft.company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id))))) AND can_manage_system(auth.uid())) OR ( SELECT is_super_admin(auth.uid()) AS is_super_admin)));
-- ALTER POLICY "Managers manage own company form_templates" ON public.form_templates
--   USING ((((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND can_manage_system(auth.uid())) OR ( SELECT is_super_admin(auth.uid()) AS is_super_admin)));
-- ALTER POLICY "inventory_read_authorized_v3" ON public.inventory
--   USING ((inventory_user_can_read_v3(auth.uid()) AND ((company_id = get_user_company_id(auth.uid())) OR is_super_admin(auth.uid()))));
-- ALTER POLICY "inventory_movements_read_authorized_v3" ON public.inventory_movements
--   USING ((inventory_user_can_read_v3(auth.uid()) AND (company_id = get_user_company_id(auth.uid())) AND can_access_stock(auth.uid(), stock_id)));
-- ALTER POLICY "inventory_stock_levels_read_authorized_v3" ON public.inventory_stock_levels
--   USING ((inventory_user_can_read_v3(auth.uid()) AND (company_id = get_user_company_id(auth.uid())) AND can_access_stock(auth.uid(), stock_id)));
-- ALTER POLICY "System managers can manage os_statuses" ON public.os_statuses
--   USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR (can_manage_system(auth.uid()) AND (company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)))));
-- ALTER POLICY "business_core_service_access" ON public.os_statuses
--   USING ((is_super_admin(auth.uid()) OR company_has_module(COALESCE(company_id, get_user_company_id(auth.uid())), 'service_operations'::text)));
-- ALTER POLICY "Subscription plan allows quotes" ON public.quotes
--   USING (company_plan_allows_product_area(company_id, 'quotes'::text));
-- ALTER POLICY "business_core_service_access" ON public.quotes
--   USING ((is_super_admin(auth.uid()) OR company_has_module(COALESCE(company_id, get_user_company_id(auth.uid())), 'service_operations'::text)));
-- ALTER POLICY "service_order_budget_items_manage_entitled_tenant" ON public.service_order_budget_items
--   USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR ((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND tenant_subscription_allows_access(company_id) AND (EXISTS ( SELECT 1
--    FROM service_orders so
--   WHERE ((so.id = service_order_budget_items.service_order_id) AND (so.company_id = service_order_budget_items.company_id)))) AND (can_edit_os(auth.uid()) OR is_admin_or_gestor(auth.uid()) OR has_full_permissions(auth.uid()) OR user_has_permission(auth.uid(), 'fn:edit_os'::text) OR user_has_permission(auth.uid(), 'fn:create_os'::text)))));
-- ALTER POLICY "service_order_budget_items_select_entitled_tenant" ON public.service_order_budget_items
--   USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR ((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND tenant_subscription_allows_access(company_id) AND (EXISTS ( SELECT 1
--    FROM service_orders so
--   WHERE ((so.id = service_order_budget_items.service_order_id) AND (so.company_id = service_order_budget_items.company_id)))))));
-- ALTER POLICY "Users view own service order equipment services" ON public.service_order_equipment_service_types
--   USING ((is_super_admin(( SELECT auth.uid() AS uid)) OR (company_id = get_user_company_id(( SELECT auth.uid() AS uid)))));
-- ALTER POLICY "service_order_service_types_manage_entitled_tenant" ON public.service_order_service_types
--   USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR ((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND tenant_subscription_allows_access(company_id) AND (EXISTS ( SELECT 1
--    FROM service_orders so
--   WHERE ((so.id = service_order_service_types.service_order_id) AND (so.company_id = service_order_service_types.company_id)))) AND (can_edit_os(auth.uid()) OR is_admin_or_gestor(auth.uid()) OR has_full_permissions(auth.uid()) OR user_has_permission(auth.uid(), 'fn:edit_os'::text) OR user_has_permission(auth.uid(), 'fn:create_os'::text)))));
-- ALTER POLICY "service_order_service_types_select_entitled_tenant" ON public.service_order_service_types
--   USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR ((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND tenant_subscription_allows_access(company_id) AND (EXISTS ( SELECT 1
--    FROM service_orders so
--   WHERE ((so.id = service_order_service_types.service_order_id) AND (so.company_id = service_order_service_types.company_id)))))));
-- ALTER POLICY "Tarefas visiveis a quem e responsavel" ON public.service_orders
--   USING (((entry_type IS DISTINCT FROM 'tarefa'::text) OR (technician_id = ( SELECT auth.uid() AS uid)) OR (created_by = ( SELECT auth.uid() AS uid)) OR user_has_permission(( SELECT auth.uid() AS uid), 'fn:manage_tasks'::text) OR (show_in_schedule AND user_has_permission(( SELECT auth.uid() AS uid), 'fn:view_all_schedule'::text)) OR is_service_order_assignee(id, ( SELECT auth.uid() AS uid)) OR ((team_id IS NOT NULL) AND is_service_order_team_member(team_id, ( SELECT auth.uid() AS uid))) OR ((technician_id IS NULL) AND (created_by IS NULL) AND (NOT service_order_has_any_assignee(id)))));
-- ALTER POLICY "Users manage entitled own company service_orders" ON public.service_orders
--   USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR ((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND tenant_subscription_allows_access(company_id))));
-- ALTER POLICY "business_core_service_access" ON public.service_orders
--   USING ((is_super_admin(auth.uid()) OR company_has_module(COALESCE(company_id, get_user_company_id(auth.uid())), 'service_operations'::text)));
-- ALTER POLICY "System managers can manage service_types" ON public.service_types
--   USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR (can_manage_system(auth.uid()) AND (company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)))));
-- ALTER POLICY "business_core_service_access" ON public.service_types
--   USING ((is_super_admin(auth.uid()) OR company_has_module(COALESCE(company_id, get_user_company_id(auth.uid())), 'service_operations'::text)));
-- ALTER POLICY "tl_select_tenant_scoped" ON public.technician_locations
--   USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR ((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND (( SELECT has_role(auth.uid(), 'admin'::app_role) AS has_role) OR ( SELECT has_role(auth.uid(), 'gestor'::app_role) AS has_role) OR (auth.uid() = user_id)))));
-- ALTER POLICY "Cobranças exige módulo contratado" ON public.tenant_payment_webhook_events
--   USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR company_has_module(company_id, 'cobrancas'::text)));
-- ALTER POLICY "Admin users can view usage events" ON public.usage_events
--   USING (is_admin_user(( SELECT auth.uid() AS uid)));
-- ALTER POLICY "users select own tenant notifications" ON public.user_notifications
--   USING (((user_id = ( SELECT auth.uid() AS uid)) AND ((company_id IS NULL) OR (company_id = get_user_company_id(( SELECT auth.uid() AS uid))))));
-- ALTER POLICY "Users can view whatsapp jobs from their company" ON public.whatsapp_send_jobs
--   USING ((company_id = get_user_company_id(auth.uid())));
-- COMMIT;
-- ---------------------------------------------------------------------------
