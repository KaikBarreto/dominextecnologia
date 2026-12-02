-- Desempenho, lote 4: estoque, catalogo de venda do PDV e policies restantes.
--
-- Medido em producao antes desta migration:
--   * pdv_get_direct_sale_catalog_v2 (abre a venda do PDV): 2,1 s para 1.412
--     itens. O calculo de disponibilidade levava 56 ms; ~1,0 s era a conferencia
--     de sessao/perfil/assinatura/tela/modulo repetida a cada item, ~0,7 s a
--     lista de itens acessiveis e ~0,2 s a permissao do deposito por item.
--   * get_accessible_inventory_ids: 0,6 s, avaliando can_access_stock para cada
--     saldo de item.
--   * inventory_stock_levels / inventory_movements: can_access_stock por linha.
--
-- Nada muda em quem acessa o que nem no conteudo devolvido:
--   1. stock_access_unrestricted_v1 passa a ser a fonte unica de "acessa todos
--      os depositos" (super admin, admin ou gestor). can_access_stock chama essa
--      funcao no lugar das duas checagens que tinha; o resultado e o mesmo.
--   2. Policies de leitura de saldos, movimentacoes e depositos calculam essa
--      resposta uma vez por comando e so chamam can_access_stock por linha para
--      quem depende de regra por deposito.
--   3. get_accessible_inventory_ids avalia a permissao uma vez por deposito.
--   4. O catalogo confere a autorizacao da disponibilidade uma vez por deposito,
--      chamando a propria pdv_get_stock_availability_v2 (mesmos erros), e usa
--      para os demais itens o calculo interno que ela mesma executa.
--   5. 127 policies de leitura em tabelas pequenas recebem as mesmas
--      transformacoes exatas do lote 2 (20261202200000): chamada que nao
--      depende da linha vira subselect escalar. Tabelas de identidade
--      (profiles, user_roles, user_permissions, admin_permissions, companies,
--      company_settings) ficaram de fora de proposito.
--
-- Validacao em producao antes da aplicacao, para os 195 usuarios:
-- can_access_stock antiga x nova em todos os depositos; lista de itens
-- acessiveis antiga x nova; catalogo antigo x novo (JSON identico nos 24
-- usuarios que conseguem abri-lo e mesmo erro nos demais); policies de estoque
-- antigas x novas; e o que cada usuario enxerga nas tabelas do item 5, antes e
-- depois.
--
-- Rollback: no fim do arquivo.

BEGIN;

SET LOCAL search_path = public;

-- ---------------------------------------------------------------------------
-- 1 e 3. Depositos e itens acessiveis.
-- ---------------------------------------------------------------------------
-- 1. Quem acessa qualquer deposito, sem regra por deposito. Fonte unica: a
--    policy e can_access_stock usam a mesma funcao, entao nao divergem.
CREATE OR REPLACE FUNCTION public.stock_access_unrestricted_v1(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $fn$
  SELECT public.is_super_admin(_user_id) OR public.is_admin_or_gestor(_user_id);
$fn$;

CREATE OR REPLACE FUNCTION public.can_access_stock(_user_id uuid, _stock_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $fn$
  SELECT
    public.stock_access_unrestricted_v1(_user_id)
    OR NOT EXISTS (SELECT 1 FROM public.stock_access sa WHERE sa.stock_id = _stock_id)
    OR EXISTS (SELECT 1 FROM public.stock_access sa
                WHERE sa.stock_id = _stock_id AND sa.user_id = _user_id);
$fn$;

-- 2. Itens acessiveis: a permissao de cada deposito e avaliada uma vez por
--    deposito, nao uma vez por saldo de item.
CREATE OR REPLACE FUNCTION public.get_accessible_inventory_ids()
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $fn$
  WITH me AS MATERIALIZED (
    SELECT auth.uid() AS uid, public.get_user_company_id(auth.uid()) AS company_id
  ),
  accessible_stocks AS MATERIALIZED (
    SELECT s.id
      FROM public.stocks s
     WHERE s.customer_id IS NULL
       AND s.id IN (
         SELECT l.stock_id
           FROM public.inventory_stock_levels l
           JOIN public.inventory owner_item ON owner_item.id = l.inventory_id
          WHERE owner_item.company_id = (SELECT company_id FROM me)
       )
       AND public.can_access_stock((SELECT uid FROM me), s.id)
  )
  SELECT inv.id
    FROM public.inventory inv
   WHERE inv.company_id = (SELECT company_id FROM me)
     AND inv.customer_id IS NULL
     AND inv.archived_at IS NULL
     AND (
       EXISTS (
         SELECT 1 FROM public.inventory_stock_levels l
          WHERE l.inventory_id = inv.id
            AND l.is_present = true
            AND l.stock_id IN (SELECT id FROM accessible_stocks)
       )
       OR NOT EXISTS (
         SELECT 1 FROM public.inventory_stock_levels l WHERE l.inventory_id = inv.id
       )
     )
   ORDER BY inv.id;
$fn$;

REVOKE ALL ON FUNCTION public.stock_access_unrestricted_v1(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.stock_access_unrestricted_v1(uuid) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Policies de leitura do estoque.
-- ---------------------------------------------------------------------------
ALTER POLICY inventory_stock_levels_read_authorized_v3
  ON public.inventory_stock_levels
  USING ((( SELECT inventory_user_can_read_v3(auth.uid())) AND (company_id = ( SELECT get_user_company_id(auth.uid()))) AND (( SELECT stock_access_unrestricted_v1(( SELECT auth.uid()))) OR can_access_stock(( SELECT auth.uid()), stock_id))));

ALTER POLICY inventory_movements_read_authorized_v3
  ON public.inventory_movements
  USING ((( SELECT inventory_user_can_read_v3(auth.uid())) AND (company_id = ( SELECT get_user_company_id(auth.uid()))) AND (( SELECT stock_access_unrestricted_v1(( SELECT auth.uid()))) OR can_access_stock(( SELECT auth.uid()), stock_id))));

ALTER POLICY stocks_select_own_company
  ON public.stocks
  USING ((( SELECT is_super_admin(auth.uid())) OR ((company_id = ( SELECT get_user_company_id(auth.uid()))) AND (( SELECT stock_access_unrestricted_v1(( SELECT auth.uid()))) OR can_access_stock(( SELECT auth.uid()), id)))));

-- ---------------------------------------------------------------------------
-- 4. Catalogo da venda direta do PDV.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.pdv_get_direct_sale_catalog_v2()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE v_uid uuid:=auth.uid(); v_company uuid; v_can_use_banks boolean; v_other_cash boolean;
  v_stock_ids uuid[]; v_first_item uuid; v_stock uuid; v_materials jsonb;
BEGIN
  v_company:=public.pdv_direct_sale_rollout_company_v2();
  IF public.pdv_direct_sale_v2_enabled_internal(v_company) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'A nova venda direta ainda não está liberada para esta empresa.' USING ERRCODE='42501',DETAIL='code=pdv_direct_sale_rollout_disabled';
  END IF;
  v_can_use_banks:=public.is_admin_or_gestor(v_uid) OR public.is_super_admin(v_uid)
    OR public.pdv_has_explicit_action_permission_v2(v_uid,'fn:use_bank_accounts');
  v_other_cash:=public.pdv_can_operate_other_cash_v2(v_uid);

  -- Depositos de venda que o usuario acessa: avaliado uma vez, na mesma ordem
  -- em que aparecem em available_by_stock.
  SELECT COALESCE(array_agg(s.id ORDER BY s.sort_order,s.name,s.id),'{}'::uuid[]) INTO v_stock_ids
    FROM public.stocks s
   WHERE s.company_id=v_company AND s.customer_id IS NULL AND s.purpose='pdv' AND public.can_access_stock(v_uid,s.id);

  SELECT i.id INTO v_first_item
    FROM public.inventory i
   WHERE i.company_id=v_company AND i.customer_id IS NULL AND i.archived_at IS NULL AND i.is_sellable IS TRUE
     AND i.id IN(SELECT public.get_accessible_inventory_ids())
   LIMIT 1;

  -- pdv_get_stock_availability_v2 confere sessao, perfil, assinatura, tela,
  -- deposito e modulo antes de calcular. Nada disso depende do item, entao a
  -- conferencia roda uma vez por deposito (levantando os mesmos erros) e os
  -- demais itens usam direto o calculo interno que ela mesma chama.
  IF v_first_item IS NOT NULL THEN
    FOREACH v_stock IN ARRAY v_stock_ids LOOP
      PERFORM 1 FROM public.pdv_get_stock_availability_v2(v_first_item, v_stock);
    END LOOP;
  END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object('id',i.id,'name',i.name,'sku',i.sku,'barcode',i.barcode,'unit',i.unit,'group_id',i.group_id,'sale_price',i.sale_price,'image_url',i.image_url,'available_by_stock',(SELECT COALESCE(jsonb_agg(jsonb_build_object('stock_id',s.id,'available_quantity',a.available_quantity,'has_conflict',a.has_conflict) ORDER BY s.sort_order,s.name,s.id),'[]'::jsonb) FROM public.stocks s CROSS JOIN LATERAL public.pdv_pair_availability_internal_v1(v_company,i.id,s.id) a WHERE s.id = ANY(v_stock_ids))) ORDER BY i.name,i.id),'[]'::jsonb)
    INTO v_materials
    FROM public.inventory i
   WHERE i.company_id=v_company AND i.customer_id IS NULL AND i.archived_at IS NULL AND i.is_sellable IS TRUE
     AND i.id IN(SELECT public.get_accessible_inventory_ids());

  RETURN jsonb_build_object(
    'materials',v_materials,
    'customers',(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',c.id,'name',c.name) ORDER BY c.name,c.id),'[]'::jsonb) FROM public.customers c WHERE c.company_id=v_company AND c.is_deleted IS FALSE),
    'terminals',(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',t.id,'name',t.name,'stock_id',t.stock_id) ORDER BY t.sort_order,t.name,t.id),'[]'::jsonb) FROM public.pdv_terminals t WHERE t.company_id=v_company AND t.is_active IS TRUE AND t.stock_id IS NOT NULL AND public.can_access_stock(v_uid,t.stock_id)),
    'sessions',(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',cs.id,'terminal_id',cs.terminal_id,'cash_account_id',cs.cash_account_id,'opened_at',cs.opened_at) ORDER BY cs.opened_at,cs.id),'[]'::jsonb) FROM public.pdv_cash_sessions cs WHERE cs.company_id=v_company AND cs.status='aberta' AND cs.contract_version=2 AND (cs.opened_by=v_uid OR v_other_cash) AND EXISTS(SELECT 1 FROM public.pdv_terminals t WHERE t.id=cs.terminal_id AND t.company_id=v_company AND t.is_active IS TRUE AND t.stock_id IS NOT NULL AND public.can_access_stock(v_uid,t.stock_id))),
    'cash_account',(SELECT jsonb_build_object('id',a.id,'name',a.name) FROM public.company_settings s JOIN public.financial_accounts a ON a.id=s.pdv_cash_account_id AND a.company_id=s.company_id AND a.is_active IS TRUE WHERE s.company_id=v_company),
    'bank_accounts',CASE WHEN v_can_use_banks THEN(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',a.id,'name',a.name,'type',a.type,'color',a.color,'institution_code',a.institution_code,'institution_name',a.institution_name,'bank_name',a.bank_name) ORDER BY a.sort_order,a.name,a.id),'[]'::jsonb) FROM public.financial_accounts a WHERE a.company_id=v_company AND a.is_active IS TRUE AND a.type='banco') ELSE '[]'::jsonb END);
END $function$;

-- ---------------------------------------------------------------------------
-- 5. Policies de leitura restantes (geradas a partir de pg_policies).
-- ---------------------------------------------------------------------------
-- admin_bank_allocations | SELECT | PERMISSIVE | H1x1
ALTER POLICY "admin_bank_allocations_read"
  ON public.admin_bank_allocations
  USING (( SELECT can_read_admin_financial(auth.uid())));

-- admin_bank_transfers | SELECT | PERMISSIVE | H1x1
ALTER POLICY "admin_bank_transfers_read"
  ON public.admin_bank_transfers
  USING (( SELECT can_read_admin_financial(auth.uid())));

-- admin_cash_flow_plans | ALL | PERMISSIVE | H1x1
ALTER POLICY "admin_cash_flow_plans_access"
  ON public.admin_cash_flow_plans
  USING ((( SELECT is_super_admin(auth.uid())) OR ((EXISTS ( SELECT 1
   FROM admin_permissions
  WHERE ((admin_permissions.user_id = auth.uid()) AND (admin_permissions.permission = 'admin_financeiro'::text)))) AND (EXISTS ( SELECT 1
   FROM admin_permissions
  WHERE ((admin_permissions.user_id = auth.uid()) AND (admin_permissions.permission = 'admin_financeiro_totais'::text)))) AND (EXISTS ( SELECT 1
   FROM admin_permissions
  WHERE ((admin_permissions.user_id = auth.uid()) AND (admin_permissions.permission = 'admin_financeiro_lancamentos'::text)))))));

-- admin_cash_flow_plans | SELECT | PERMISSIVE | H1x1
ALTER POLICY "admin_cash_flow_plans_read"
  ON public.admin_cash_flow_plans
  USING ((( SELECT is_super_admin(auth.uid())) OR ((EXISTS ( SELECT 1
   FROM admin_permissions
  WHERE ((admin_permissions.user_id = auth.uid()) AND (admin_permissions.permission = 'admin_financeiro'::text)))) AND (EXISTS ( SELECT 1
   FROM admin_permissions
  WHERE ((admin_permissions.user_id = auth.uid()) AND (admin_permissions.permission = 'admin_financeiro_totais'::text)))))));

-- admin_crm_checklist_templates | ALL | PERMISSIVE | H1x2
ALTER POLICY "Admin CRM users manage checklist templates"
  ON public.admin_crm_checklist_templates
  USING ((( SELECT is_super_admin(( SELECT auth.uid() AS uid))) OR ( SELECT has_admin_permission(( SELECT auth.uid() AS uid), 'admin_crm'::text))));

-- admin_crm_labels | ALL | PERMISSIVE | H1x2
ALTER POLICY "Admin CRM users manage labels"
  ON public.admin_crm_labels
  USING ((( SELECT is_super_admin(( SELECT auth.uid() AS uid))) OR ( SELECT has_admin_permission(( SELECT auth.uid() AS uid), 'admin_crm'::text))));

-- admin_lead_assignees | SELECT | PERMISSIVE | H1x2
ALTER POLICY "Admin CRM users can view admin lead assignees"
  ON public.admin_lead_assignees
  USING ((( SELECT has_role(auth.uid(), 'super_admin'::app_role)) OR ( SELECT has_admin_permission(auth.uid(), 'admin_crm'::text))));

-- admin_lead_interactions | SELECT | PERMISSIVE | H1x1
ALTER POLICY "Admin CRM users can view admin_lead_interactions"
  ON public.admin_lead_interactions
  USING ((( SELECT has_role(auth.uid(), 'super_admin'::app_role) AS has_role) OR ( SELECT has_admin_permission(auth.uid(), 'admin_crm'::text))));

-- admin_leads | SELECT | PERMISSIVE | H1x1
ALTER POLICY "Admin CRM users can view admin_leads"
  ON public.admin_leads
  USING ((( SELECT has_role(auth.uid(), 'super_admin'::app_role) AS has_role) OR ( SELECT has_admin_permission(auth.uid(), 'admin_crm'::text))));

-- admin_leads | SELECT | PERMISSIVE | H1x1
ALTER POLICY "Salesperson reads own leads"
  ON public.admin_leads
  USING ((created_by = ( SELECT auth.uid())));

-- admin_notifications | SELECT | PERMISSIVE | H1x1
ALTER POLICY "User reads own targeted notifications"
  ON public.admin_notifications
  USING (((target_user_id = ( SELECT auth.uid())) OR ((target_user_id IS NULL) AND ( SELECT is_admin_user(auth.uid()) AS is_admin_user))));

-- admin_tasks | SELECT | PERMISSIVE | H1x1
ALTER POLICY "Admin CRM users can view admin_tasks"
  ON public.admin_tasks
  USING ((( SELECT has_role(auth.uid(), 'super_admin'::app_role) AS has_role) OR ( SELECT has_admin_permission(auth.uid(), 'admin_crm'::text))));

-- admin_tasks | SELECT | PERMISSIVE | H1x2
ALTER POLICY "Salesperson reads own tasks"
  ON public.admin_tasks
  USING (((assigned_to = ( SELECT auth.uid())) OR (created_by = ( SELECT auth.uid()))));

-- affiliate_commissions | ALL | PERMISSIVE | H1x1
ALTER POLICY "Admins manage affiliate_commissions"
  ON public.affiliate_commissions
  USING (( SELECT can_manage_affiliates()));

-- affiliate_payments | ALL | PERMISSIVE | H1x1
ALTER POLICY "Admins manage affiliate_payments"
  ON public.affiliate_payments
  USING (( SELECT can_manage_affiliates()));

-- affiliates | ALL | PERMISSIVE | H1x1
ALTER POLICY "Admins manage affiliates"
  ON public.affiliates
  USING (( SELECT can_manage_affiliates()));

-- bank_statement_entries | ALL | RESTRICTIVE | H2x1
ALTER POLICY "Subscription plan allows finance on bank_statement_entries"
  ON public.bank_statement_entries
  USING ((CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT company_plan_allows_product_area(( SELECT get_user_company_id(auth.uid())), 'finance'::text)) ELSE company_plan_allows_product_area(company_id, 'finance'::text) END));

-- bank_statement_entries | SELECT | PERMISSIVE | H2x1
ALTER POLICY "Users view entitled own company bank_statement_entries"
  ON public.bank_statement_entries
  USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR ((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND (CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT tenant_subscription_allows_access(( SELECT get_user_company_id(auth.uid())))) ELSE tenant_subscription_allows_access(company_id) END))));

-- bank_statement_imports | ALL | RESTRICTIVE | H2x1
ALTER POLICY "Subscription plan allows finance on bank_statement_imports"
  ON public.bank_statement_imports
  USING ((CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT company_plan_allows_product_area(( SELECT get_user_company_id(auth.uid())), 'finance'::text)) ELSE company_plan_allows_product_area(company_id, 'finance'::text) END));

-- bank_statement_imports | SELECT | PERMISSIVE | H2x1
ALTER POLICY "Users view entitled own company bank_statement_imports"
  ON public.bank_statement_imports
  USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR ((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND (CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT tenant_subscription_allows_access(( SELECT get_user_company_id(auth.uid())))) ELSE tenant_subscription_allows_access(company_id) END))));

-- company_nfce_settings | SELECT | PERMISSIVE | H1x1
ALTER POLICY "company reads own nfce settings"
  ON public.company_nfce_settings
  USING ((company_id = ( SELECT get_user_company_id(( SELECT auth.uid() AS uid)))));

-- company_nfe_settings | SELECT | PERMISSIVE | H1x1
ALTER POLICY "company reads own nfe settings"
  ON public.company_nfe_settings
  USING ((company_id = ( SELECT get_user_company_id(( SELECT auth.uid() AS uid)))));

-- company_subscription_price_sync | SELECT | PERMISSIVE | H1x2
ALTER POLICY "Admin reads subscription price sync"
  ON public.company_subscription_price_sync
  USING ((( SELECT has_role(auth.uid(), 'super_admin'::app_role)) OR ( SELECT has_admin_permission(auth.uid(), 'admin_empresas'::text))));

-- company_subscription_promotion_consumptions | SELECT | PERMISSIVE | H1x2
ALTER POLICY "Admin and own company read promotion consumptions"
  ON public.company_subscription_promotion_consumptions
  USING ((( SELECT has_role(auth.uid(), 'super_admin'::app_role)) OR ( SELECT has_admin_permission(auth.uid(), 'admin_empresas'::text))));

-- company_subscription_promotions | SELECT | PERMISSIVE | H1x2
ALTER POLICY "Admin and own company read subscription promotions"
  ON public.company_subscription_promotions
  USING ((( SELECT has_role(auth.uid(), 'super_admin'::app_role)) OR ( SELECT has_admin_permission(auth.uid(), 'admin_empresas'::text))));

-- compra_ordem_itens | SELECT | PERMISSIVE | H1x2
ALTER POLICY "compra_ordem_itens_select_own_company"
  ON public.compra_ordem_itens
  USING (((company_id = ( SELECT get_user_company_id(auth.uid()))) OR ( SELECT is_super_admin(auth.uid()))));

-- compra_ordens | SELECT | PERMISSIVE | H1x2
ALTER POLICY "compra_ordens_select_own_company"
  ON public.compra_ordens
  USING (((company_id = ( SELECT get_user_company_id(auth.uid()))) OR ( SELECT is_super_admin(auth.uid()))));

-- consent_records | SELECT | PERMISSIVE | H1x1
ALTER POLICY "Managers can view company consent records"
  ON public.consent_records
  USING (((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND ( SELECT can_manage_system(auth.uid()))));

-- consent_records | SELECT | PERMISSIVE | H1x1
ALTER POLICY "Users can view own consent records"
  ON public.consent_records
  USING ((user_id = ( SELECT auth.uid())));

-- cost_centers | ALL | RESTRICTIVE | H2x1
ALTER POLICY "Subscription plan allows finance"
  ON public.cost_centers
  USING ((CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT company_plan_allows_product_area(( SELECT get_user_company_id(auth.uid())), 'finance'::text)) ELSE company_plan_allows_product_area(company_id, 'finance'::text) END));

-- cost_resources | ALL | PERMISSIVE | H1x1
ALTER POLICY "System managers can manage cost_resources"
  ON public.cost_resources
  USING (((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND ( SELECT can_manage_system(auth.uid()))));

-- credit_card_bills | ALL | RESTRICTIVE | H2x1
ALTER POLICY "Subscription plan allows finance"
  ON public.credit_card_bills
  USING ((CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT company_plan_allows_product_area(( SELECT get_user_company_id(auth.uid())), 'finance'::text)) ELSE company_plan_allows_product_area(company_id, 'finance'::text) END));

-- crm_automation_executions | SELECT | PERMISSIVE | H1x1
ALTER POLICY "Users view own crm automation executions"
  ON public.crm_automation_executions
  USING ((company_id = ( SELECT get_user_company_id(auth.uid()))));

-- crm_automation_rules | ALL | PERMISSIVE | H1x4
ALTER POLICY "System managers manage crm automation rules"
  ON public.crm_automation_rules
  USING ((( SELECT is_super_admin(auth.uid())) OR (( SELECT can_manage_system(auth.uid())) AND (company_id = ( SELECT get_user_company_id(auth.uid()))) AND can_access_pipeline(pipeline_id, ( SELECT auth.uid())))));

-- crm_automation_rules | SELECT | PERMISSIVE | H1x2
ALTER POLICY "Users view accessible crm automation rules"
  ON public.crm_automation_rules
  USING (((company_id = ( SELECT get_user_company_id(auth.uid()))) AND can_access_pipeline(pipeline_id, ( SELECT auth.uid()))));

-- crm_checklist_templates | ALL | PERMISSIVE | H1x3
ALTER POLICY "System managers manage own CRM checklist templates"
  ON public.crm_checklist_templates
  USING ((( SELECT is_super_admin(( SELECT auth.uid() AS uid))) OR (( SELECT can_manage_system(( SELECT auth.uid() AS uid))) AND (company_id = ( SELECT get_user_company_id(( SELECT auth.uid() AS uid)))))));

-- crm_checklist_templates | SELECT | PERMISSIVE | H1x2
ALTER POLICY "Tenant users view own CRM checklist templates"
  ON public.crm_checklist_templates
  USING (((company_id = ( SELECT get_user_company_id(( SELECT auth.uid() AS uid)))) OR ( SELECT is_super_admin(( SELECT auth.uid() AS uid)))));

-- crm_labels | ALL | PERMISSIVE | H1x3
ALTER POLICY "System managers manage own CRM labels"
  ON public.crm_labels
  USING ((( SELECT is_super_admin(( SELECT auth.uid() AS uid))) OR (( SELECT can_manage_system(( SELECT auth.uid() AS uid))) AND (company_id = ( SELECT get_user_company_id(( SELECT auth.uid() AS uid)))))));

-- crm_labels | SELECT | PERMISSIVE | H1x2
ALTER POLICY "Tenant users view own CRM labels"
  ON public.crm_labels
  USING (((company_id = ( SELECT get_user_company_id(( SELECT auth.uid() AS uid)))) OR ( SELECT is_super_admin(( SELECT auth.uid() AS uid)))));

-- crm_pipeline_access | ALL | PERMISSIVE | H1x1
ALTER POLICY "System managers manage crm_pipeline_access"
  ON public.crm_pipeline_access
  USING ((( SELECT is_super_admin(( SELECT auth.uid() AS uid)) AS is_super_admin) OR (( SELECT can_manage_system(( SELECT auth.uid() AS uid))) AND (crm_pipeline_company_id(pipeline_id) = ( SELECT get_user_company_id(( SELECT auth.uid() AS uid)) AS get_user_company_id)))));

-- crm_pipelines | ALL | PERMISSIVE | H1x1
ALTER POLICY "System managers can manage crm_pipelines"
  ON public.crm_pipelines
  USING ((( SELECT is_super_admin(( SELECT auth.uid() AS uid)) AS is_super_admin) OR (( SELECT can_manage_system(( SELECT auth.uid() AS uid))) AND (company_id = ( SELECT get_user_company_id(( SELECT auth.uid() AS uid)) AS get_user_company_id)))));

-- crm_stages | ALL | PERMISSIVE | H1x1
ALTER POLICY "System managers can manage crm_stages"
  ON public.crm_stages
  USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR (( SELECT can_manage_system(auth.uid())) AND (company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)))));

-- customer_email_route_recipients | SELECT | PERMISSIVE | H1x1
ALTER POLICY "users_view_customer_email_route_recipients_from_company"
  ON public.customer_email_route_recipients
  USING ((( SELECT is_super_admin(auth.uid())) OR (EXISTS ( SELECT 1
   FROM customer_email_routes r
  WHERE ((r.id = customer_email_route_recipients.route_id) AND (r.company_id = get_user_company_id(auth.uid())) AND tenant_subscription_allows_access(r.company_id) AND (is_admin_or_gestor(auth.uid()) OR user_has_permission(auth.uid(), 'fn:view_customer_financial'::text) OR user_has_permission(auth.uid(), 'fn:manage_finance'::text) OR user_has_permission(auth.uid(), 'fn:export_company_data'::text)))))));

-- customer_email_routes | SELECT | PERMISSIVE | H1x6, H2x1
ALTER POLICY "users_view_customer_email_routes_from_company"
  ON public.customer_email_routes
  USING ((( SELECT is_super_admin(auth.uid())) OR ((company_id = ( SELECT get_user_company_id(auth.uid()))) AND (CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT tenant_subscription_allows_access(( SELECT get_user_company_id(auth.uid())))) ELSE tenant_subscription_allows_access(company_id) END) AND (( SELECT is_admin_or_gestor(auth.uid())) OR ( SELECT user_has_permission(auth.uid(), 'fn:view_customer_financial'::text)) OR ( SELECT user_has_permission(auth.uid(), 'fn:manage_finance'::text)) OR ( SELECT user_has_permission(auth.uid(), 'fn:export_company_data'::text))))));

-- customer_label_assignments | ALL | PERMISSIVE | H1x2
ALTER POLICY "Tenant users manage own customer_label_assignments"
  ON public.customer_label_assignments
  USING (((company_id = ( SELECT get_user_company_id(( SELECT auth.uid() AS uid)))) OR ( SELECT is_super_admin(( SELECT auth.uid() AS uid)))));

-- customer_origins | ALL | PERMISSIVE | H1x1
ALTER POLICY "System managers can manage customer_origins"
  ON public.customer_origins
  USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR (( SELECT can_manage_system(auth.uid())) AND (company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)))));

-- customer_paid_expenses | SELECT | PERMISSIVE | H2x1
ALTER POLICY "customer_paid_expenses_select_entitled_tenant"
  ON public.customer_paid_expenses
  USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR ((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND (CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT tenant_subscription_allows_access(( SELECT get_user_company_id(auth.uid())))) ELSE tenant_subscription_allows_access(company_id) END))));

-- customer_whatsapp_route_recipients | SELECT | PERMISSIVE | H1x1
ALTER POLICY "Users can view whatsapp route recipients from their company"
  ON public.customer_whatsapp_route_recipients
  USING ((( SELECT is_super_admin(auth.uid())) OR (EXISTS ( SELECT 1
   FROM customer_whatsapp_routes r
  WHERE ((r.id = customer_whatsapp_route_recipients.route_id) AND (r.company_id = get_user_company_id(auth.uid())) AND tenant_subscription_allows_access(r.company_id) AND ((r.category <> 'billing'::text) OR is_admin_or_gestor(auth.uid()) OR user_has_permission(auth.uid(), 'fn:view_customer_financial'::text) OR user_has_permission(auth.uid(), 'fn:manage_finance'::text) OR user_has_permission(auth.uid(), 'fn:export_company_data'::text)))))));

-- customer_whatsapp_routes | SELECT | PERMISSIVE | H1x6, H2x1
ALTER POLICY "Users can view whatsapp routes from their company"
  ON public.customer_whatsapp_routes
  USING ((( SELECT is_super_admin(auth.uid())) OR ((company_id = ( SELECT get_user_company_id(auth.uid()))) AND (CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT tenant_subscription_allows_access(( SELECT get_user_company_id(auth.uid())))) ELSE tenant_subscription_allows_access(company_id) END) AND ((category <> 'billing'::text) OR ( SELECT is_admin_or_gestor(auth.uid())) OR ( SELECT user_has_permission(auth.uid(), 'fn:view_customer_financial'::text)) OR ( SELECT user_has_permission(auth.uid(), 'fn:manage_finance'::text)) OR ( SELECT user_has_permission(auth.uid(), 'fn:export_company_data'::text))))));

-- disc_assessments | ALL | PERMISSIVE | H1x1
ALTER POLICY "Managers can manage own company DISC"
  ON public.disc_assessments
  USING (((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND ( SELECT can_manage_system(auth.uid()))));

-- domiflix_intro_acknowledgements | SELECT | PERMISSIVE | H1x1
ALTER POLICY "Users read own DomiFlix intro acknowledgement"
  ON public.domiflix_intro_acknowledgements
  USING ((user_id = ( SELECT auth.uid())));

-- domiflix_user_onboarding | SELECT | PERMISSIVE | H1x1
ALTER POLICY "Users read own DomiFlix onboarding"
  ON public.domiflix_user_onboarding
  USING ((user_id = ( SELECT auth.uid())));

-- domiflix_user_preferences | ALL | PERMISSIVE | H1x1
ALTER POLICY "domiflix_prefs_user_all"
  ON public.domiflix_user_preferences
  USING ((( SELECT auth.uid()) = user_id));

-- domiflix_user_progress | ALL | PERMISSIVE | H1x1
ALTER POLICY "domiflix_progress_user_all"
  ON public.domiflix_user_progress
  USING ((( SELECT auth.uid()) = user_id));

-- domiflix_user_track_modules | SELECT | PERMISSIVE | H1x1
ALTER POLICY "Users read own DomiFlix track choices"
  ON public.domiflix_user_track_modules
  USING ((user_id = ( SELECT auth.uid())));

-- domiflix_watchlist | ALL | PERMISSIVE | H1x1
ALTER POLICY "domiflix_watchlist_user_all"
  ON public.domiflix_watchlist
  USING ((( SELECT auth.uid()) = user_id));

-- employee_contracts | ALL | PERMISSIVE | H1x1
ALTER POLICY "Managers can manage own company employee contracts"
  ON public.employee_contracts
  USING (((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND ( SELECT can_manage_system(auth.uid()))));

-- equipment_categories | ALL | PERMISSIVE | H1x1
ALTER POLICY "System managers can manage equipment_categories"
  ON public.equipment_categories
  USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR (( SELECT can_manage_system(auth.uid())) AND (company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)))));

-- equipment_label_assignments | ALL | PERMISSIVE | H1x2
ALTER POLICY "Tenant users manage own equipment_label_assignments"
  ON public.equipment_label_assignments
  USING (((company_id = ( SELECT get_user_company_id(( SELECT auth.uid() AS uid)))) OR ( SELECT is_super_admin(( SELECT auth.uid() AS uid)))));

-- financial_import_rows | ALL | RESTRICTIVE | H2x1
ALTER POLICY "Subscription plan allows finance on financial_import_rows"
  ON public.financial_import_rows
  USING ((CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT company_plan_allows_product_area(( SELECT get_user_company_id(auth.uid())), 'finance'::text)) ELSE company_plan_allows_product_area(company_id, 'finance'::text) END));

-- financial_import_rows | SELECT | PERMISSIVE | H2x1
ALTER POLICY "Users view entitled own company financial_import_rows"
  ON public.financial_import_rows
  USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR ((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND (CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT tenant_subscription_allows_access(( SELECT get_user_company_id(auth.uid())))) ELSE tenant_subscription_allows_access(company_id) END))));

-- financial_imports | ALL | RESTRICTIVE | H2x1
ALTER POLICY "Subscription plan allows finance on financial_imports"
  ON public.financial_imports
  USING ((CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT company_plan_allows_product_area(( SELECT get_user_company_id(auth.uid())), 'finance'::text)) ELSE company_plan_allows_product_area(company_id, 'finance'::text) END));

-- financial_imports | SELECT | PERMISSIVE | H2x1
ALTER POLICY "Users view entitled own company financial_imports"
  ON public.financial_imports
  USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR ((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND (CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT tenant_subscription_allows_access(( SELECT get_user_company_id(auth.uid())))) ELSE tenant_subscription_allows_access(company_id) END))));

-- fiscal_goods_carriers | SELECT | PERMISSIVE | H1x1
ALTER POLICY "company reads own fiscal_goods_carriers"
  ON public.fiscal_goods_carriers
  USING ((company_id = ( SELECT get_user_company_id(( SELECT auth.uid() AS uid)))));

-- fiscal_goods_scenarios | SELECT | PERMISSIVE | H1x1
ALTER POLICY "company reads own fiscal_goods_scenarios"
  ON public.fiscal_goods_scenarios
  USING ((company_id = ( SELECT get_user_company_id(( SELECT auth.uid() AS uid)))));

-- fiscal_inventory_movements | SELECT | PERMISSIVE | H1x1
ALTER POLICY "company reads accessible fiscal inventory movements"
  ON public.fiscal_inventory_movements
  USING (((company_id = ( SELECT get_user_company_id(( SELECT auth.uid() AS uid)))) AND can_access_stock(( SELECT auth.uid() AS uid), stock_id)));

-- fiscal_inventory_opening_balances | SELECT | PERMISSIVE | H1x1
ALTER POLICY "company reads accessible fiscal inventory opening balances"
  ON public.fiscal_inventory_opening_balances
  USING (((company_id = ( SELECT get_user_company_id(( SELECT auth.uid() AS uid)))) AND can_access_stock(( SELECT auth.uid() AS uid), stock_id)));

-- leads | ALL | RESTRICTIVE | H1x1
ALTER POLICY "Leads visiveis apenas ao responsavel"
  ON public.leads
  USING ((( SELECT user_has_permission(( SELECT auth.uid() AS uid), 'fn:manage_crm'::text)) OR (assigned_to = ( SELECT auth.uid() AS uid)) OR (created_by = ( SELECT auth.uid() AS uid)) OR is_lead_assignee(id, ( SELECT auth.uid() AS uid)) OR ((assigned_to IS NULL) AND (created_by IS NULL))));

-- nfce_events | SELECT | PERMISSIVE | H1x1
ALTER POLICY "company reads own nfce events"
  ON public.nfce_events
  USING (((company_id = ( SELECT get_user_company_id(( SELECT auth.uid() AS uid)))) AND (EXISTS ( SELECT 1
   FROM nfce_documents d
  WHERE ((d.id = nfce_events.document_id) AND (d.company_id = nfce_events.company_id))))));

-- nfe_events | SELECT | PERMISSIVE | H1x1
ALTER POLICY "company reads own nfe events"
  ON public.nfe_events
  USING (((company_id = ( SELECT get_user_company_id(( SELECT auth.uid() AS uid)))) AND (EXISTS ( SELECT 1
   FROM nfe_documents d
  WHERE ((d.id = nfe_events.document_id) AND (d.company_id = nfe_events.company_id))))));

-- nfe_series | SELECT | PERMISSIVE | H1x1
ALTER POLICY "company reads own nfe_series"
  ON public.nfe_series
  USING ((company_id = ( SELECT get_user_company_id(( SELECT auth.uid() AS uid)))));

-- nfse_auto_jobs | SELECT | PERMISSIVE | H2x1
ALTER POLICY "Users view entitled own company nfse auto jobs"
  ON public.nfse_auto_jobs
  USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR ((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND (CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT tenant_subscription_allows_access(( SELECT get_user_company_id(auth.uid())))) ELSE tenant_subscription_allows_access(company_id) END))));

-- org_charts | ALL | PERMISSIVE | H1x1
ALTER POLICY "Managers can manage own company org charts"
  ON public.org_charts
  USING (((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND ( SELECT can_manage_system(auth.uid()))));

-- os_config | ALL | PERMISSIVE | H1x1
ALTER POLICY "System managers can manage os_config"
  ON public.os_config
  USING (( SELECT can_manage_system(auth.uid())));

-- os_required_fields | ALL | PERMISSIVE | H1x1
ALTER POLICY "System managers can manage os_required_fields"
  ON public.os_required_fields
  USING (( SELECT can_manage_system(auth.uid())));

-- os_sla_config | ALL | PERMISSIVE | H1x1
ALTER POLICY "System managers can manage os_sla_config"
  ON public.os_sla_config
  USING (( SELECT can_manage_system(auth.uid())));

-- party_field_config | ALL | PERMISSIVE | H1x3
ALTER POLICY "System managers manage own party field config"
  ON public.party_field_config
  USING ((( SELECT is_super_admin(( SELECT auth.uid() AS uid))) OR (( SELECT can_manage_system(( SELECT auth.uid() AS uid))) AND (company_id = ( SELECT get_user_company_id(( SELECT auth.uid() AS uid)))))));

-- party_field_config | SELECT | PERMISSIVE | H1x2
ALTER POLICY "Tenant users view own party field config"
  ON public.party_field_config
  USING (((company_id = ( SELECT get_user_company_id(( SELECT auth.uid() AS uid)))) OR ( SELECT is_super_admin(( SELECT auth.uid() AS uid)))));

-- party_labels | ALL | PERMISSIVE | H1x3
ALTER POLICY "System managers manage own party labels"
  ON public.party_labels
  USING ((( SELECT is_super_admin(( SELECT auth.uid() AS uid))) OR (( SELECT can_manage_system(( SELECT auth.uid() AS uid))) AND (company_id = ( SELECT get_user_company_id(( SELECT auth.uid() AS uid)))))));

-- party_labels | SELECT | PERMISSIVE | H1x2
ALTER POLICY "Tenant users view own party labels"
  ON public.party_labels
  USING (((company_id = ( SELECT get_user_company_id(( SELECT auth.uid() AS uid)))) OR ( SELECT is_super_admin(( SELECT auth.uid() AS uid)))));

-- pdv_cash_movements | SELECT | PERMISSIVE | H1x1
ALTER POLICY "pdv_cash_movements_select_operator_v2"
  ON public.pdv_cash_movements
  USING (((company_id = ( SELECT get_user_company_id(auth.uid()))) AND pdv_current_actor_can_access_session_v3(session_id)));

-- pdv_cash_sessions | SELECT | PERMISSIVE | H1x3
ALTER POLICY "pdv_cash_sessions_select_operator_v2"
  ON public.pdv_cash_sessions
  USING (((company_id = ( SELECT get_user_company_id(auth.uid()))) AND ((opened_by = ( SELECT auth.uid())) OR ( SELECT pdv_current_actor_can_operate_other_cash_v3()))));

-- pdv_order_attachments | SELECT | PERMISSIVE | H1x1
ALTER POLICY "pdv_order_attachments_select_cash_v3"
  ON public.pdv_order_attachments
  USING (((company_id = ( SELECT get_user_company_id(auth.uid()))) AND pdv_current_actor_can_access_order_v3(order_id)));

-- pdv_order_drafts | SELECT | PERMISSIVE | H2x2
ALTER POLICY "Users read own active entitled pdv drafts"
  ON public.pdv_order_drafts
  USING (((deleted_at IS NULL) AND (company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND (created_by = ( SELECT auth.uid() AS uid)) AND (CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT tenant_subscription_allows_access(( SELECT get_user_company_id(auth.uid())))) ELSE tenant_subscription_allows_access(company_id) END) AND (CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT company_has_module(( SELECT get_user_company_id(auth.uid())), 'pdv'::text)) ELSE company_has_module(company_id, 'pdv'::text) END)));

-- pdv_order_items | SELECT | PERMISSIVE | H1x1
ALTER POLICY "pdv_order_items_select_operator_v2"
  ON public.pdv_order_items
  USING (((company_id = ( SELECT get_user_company_id(auth.uid()))) AND pdv_current_actor_can_access_order_v3(order_id)));

-- pdv_order_payments | SELECT | PERMISSIVE | H1x1
ALTER POLICY "pdv_order_payments_select_operator_v2"
  ON public.pdv_order_payments
  USING (((company_id = ( SELECT get_user_company_id(auth.uid()))) AND pdv_current_actor_can_access_order_v3(order_id)));

-- portal_calls | SELECT | PERMISSIVE | H1x1, H2x1
ALTER POLICY "Portal calls visible to entitled own company"
  ON public.portal_calls
  USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR ((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND (CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT tenant_subscription_allows_access(( SELECT get_user_company_id(auth.uid())))) ELSE tenant_subscription_allows_access(company_id) END) AND ( SELECT user_has_permission(auth.uid(), 'screen:service_orders'::text)))));

-- processes | ALL | PERMISSIVE | H1x1
ALTER POLICY "Managers can manage own company processes"
  ON public.processes
  USING (((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND ( SELECT can_manage_system(auth.uid()))));

-- proposal_templates | ALL | PERMISSIVE | H1x1
ALTER POLICY "System managers can manage proposal_templates"
  ON public.proposal_templates
  USING (( SELECT can_manage_system(auth.uid())));

-- push_subscriptions | SELECT | PERMISSIVE | H1x1
ALTER POLICY "users read own push devices"
  ON public.push_subscriptions
  USING (((user_id = ( SELECT auth.uid() AS uid)) AND (company_id = ( SELECT get_user_company_id(( SELECT auth.uid() AS uid))))));

-- quote_form_drafts | SELECT | PERMISSIVE | H2x1
ALTER POLICY "Read own unexpired quote form draft"
  ON public.quote_form_drafts
  USING (((user_id = ( SELECT auth.uid() AS uid)) AND (company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND (expires_at > now()) AND (CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT tenant_subscription_allows_access(( SELECT get_user_company_id(auth.uid())))) ELSE tenant_subscription_allows_access(company_id) END) AND (EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.user_id = auth.uid()) AND (p.company_id = quote_form_drafts.company_id) AND (p.is_active IS TRUE))))));

-- quote_number_reservations | SELECT | PERMISSIVE | H2x2
ALTER POLICY "Read own quote number reservations"
  ON public.quote_number_reservations
  USING (((user_id = ( SELECT auth.uid() AS uid)) AND (company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND (expires_at > now()) AND (CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT tenant_subscription_allows_access(( SELECT get_user_company_id(auth.uid())))) ELSE tenant_subscription_allows_access(company_id) END) AND (CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT company_plan_allows_product_area(( SELECT get_user_company_id(auth.uid())), 'quotes'::text)) ELSE company_plan_allows_product_area(company_id, 'quotes'::text) END) AND (EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.user_id = auth.uid()) AND (p.company_id = quote_number_reservations.company_id) AND (p.is_active IS TRUE))))));

-- reconciliation_matches | ALL | RESTRICTIVE | H2x1
ALTER POLICY "Subscription plan allows finance on reconciliation_matches"
  ON public.reconciliation_matches
  USING ((CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT company_plan_allows_product_area(( SELECT get_user_company_id(auth.uid())), 'finance'::text)) ELSE company_plan_allows_product_area(company_id, 'finance'::text) END));

-- reconciliation_matches | SELECT | PERMISSIVE | H2x1
ALTER POLICY "Users view entitled own company reconciliation_matches"
  ON public.reconciliation_matches
  USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR ((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND (CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT tenant_subscription_allows_access(( SELECT get_user_company_id(auth.uid())))) ELSE tenant_subscription_allows_access(company_id) END))));

-- salespeople | SELECT | PERMISSIVE | H1x1
ALTER POLICY "Salesperson reads own row"
  ON public.salespeople
  USING ((user_id = ( SELECT auth.uid())));

-- salesperson_advances | SELECT | PERMISSIVE | H1x1
ALTER POLICY "Salesperson reads own advances"
  ON public.salesperson_advances
  USING ((salesperson_id = ( SELECT current_salesperson_id())));

-- salesperson_daily_activity | SELECT | PERMISSIVE | H1x2
ALTER POLICY "Admin master and goal-wide admins read all activity"
  ON public.salesperson_daily_activity
  USING ((( SELECT is_super_admin(( SELECT auth.uid() AS uid))) OR ( SELECT has_admin_permission(( SELECT auth.uid() AS uid), 'admin_vendedores_ver_todos'::text))));

-- salesperson_daily_activity | SELECT | PERMISSIVE | H1x1
ALTER POLICY "Salesperson reads own activity"
  ON public.salesperson_daily_activity
  USING ((salesperson_id = ( SELECT current_salesperson_id())));

-- salesperson_payments | SELECT | PERMISSIVE | H1x1
ALTER POLICY "Salesperson reads own payments"
  ON public.salesperson_payments
  USING ((salesperson_id = ( SELECT current_salesperson_id())));

-- salesperson_sales | SELECT | PERMISSIVE | H1x1
ALTER POLICY "Salesperson reads own sales"
  ON public.salesperson_sales
  USING ((salesperson_id = ( SELECT current_salesperson_id())));

-- service_order_number_reservations | SELECT | PERMISSIVE | H2x1
ALTER POLICY "Read own service order number reservations"
  ON public.service_order_number_reservations
  USING (((user_id = ( SELECT auth.uid() AS uid)) AND (company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND (CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT tenant_subscription_allows_access(( SELECT get_user_company_id(auth.uid())))) ELSE tenant_subscription_allows_access(company_id) END) AND (EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.user_id = auth.uid()) AND (p.company_id = service_order_number_reservations.company_id) AND (p.is_active IS TRUE))))));

-- service_order_pmoc_document_links | SELECT | PERMISSIVE | H1x2, H2x1
ALTER POLICY "tenant_select_service_order_pmoc_document_links"
  ON public.service_order_pmoc_document_links
  USING ((((company_id = ( SELECT get_user_company_id(( SELECT auth.uid() AS uid)))) AND (CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT tenant_subscription_allows_access(( SELECT get_user_company_id(auth.uid())))) ELSE tenant_subscription_allows_access(company_id) END)) OR ( SELECT has_role(( SELECT auth.uid() AS uid), 'super_admin'::app_role))));

-- service_order_pmoc_documents | SELECT | PERMISSIVE | H1x2, H2x1
ALTER POLICY "tenant_select_service_order_pmoc_documents"
  ON public.service_order_pmoc_documents
  USING ((((company_id = ( SELECT get_user_company_id(( SELECT auth.uid() AS uid)))) AND (CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT tenant_subscription_allows_access(( SELECT get_user_company_id(auth.uid())))) ELSE tenant_subscription_allows_access(company_id) END)) OR ( SELECT has_role(( SELECT auth.uid() AS uid), 'super_admin'::app_role))));

-- subscription_change_requests | SELECT | PERMISSIVE | H1x2
ALTER POLICY "Admin and own company view subscription changes"
  ON public.subscription_change_requests
  USING ((( SELECT is_admin_user(( SELECT auth.uid() AS uid))) OR (company_id = ( SELECT get_user_company_id(( SELECT auth.uid() AS uid))))));

-- subscription_core_price_history | SELECT | PERMISSIVE | H1x1
ALTER POLICY "Master reads core price history"
  ON public.subscription_core_price_history
  USING (((( SELECT is_super_admin(auth.uid())) IS TRUE) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.user_id = auth.uid()) AND profiles.is_active)))));

-- supplier_label_assignments | ALL | PERMISSIVE | H1x2
ALTER POLICY "Tenant users manage own supplier_label_assignments"
  ON public.supplier_label_assignments
  USING (((company_id = ( SELECT get_user_company_id(( SELECT auth.uid() AS uid)))) OR ( SELECT is_super_admin(( SELECT auth.uid() AS uid)))));

-- task_types | ALL | PERMISSIVE | H1x1
ALTER POLICY "System managers can manage task_types"
  ON public.task_types
  USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR (( SELECT can_manage_system(auth.uid())) AND (company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)))));

-- task_types | ALL | RESTRICTIVE | H1x1, H2bx1
ALTER POLICY "business_core_service_access"
  ON public.task_types
  USING ((( SELECT is_super_admin(auth.uid())) OR (CASE WHEN ((company_id IS NULL) OR (company_id = ( SELECT get_user_company_id(auth.uid())))) THEN ( SELECT company_has_module(( SELECT get_user_company_id(auth.uid())), 'service_operations'::text)) ELSE company_has_module(company_id, 'service_operations'::text) END)));

-- tenant_charges | ALL | RESTRICTIVE | H2x1
ALTER POLICY "Cobranças exige módulo contratado"
  ON public.tenant_charges
  USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR (CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT company_has_module(( SELECT get_user_company_id(auth.uid())), 'cobrancas'::text)) ELSE company_has_module(company_id, 'cobrancas'::text) END)));

-- tenant_charges | ALL | RESTRICTIVE | H2x1
ALTER POLICY "Subscription plan allows finance"
  ON public.tenant_charges
  USING ((CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT company_plan_allows_product_area(( SELECT get_user_company_id(auth.uid())), 'finance'::text)) ELSE company_plan_allows_product_area(company_id, 'finance'::text) END));

-- tenant_payment_accounts | ALL | RESTRICTIVE | H2x1
ALTER POLICY "Cobranças exige módulo contratado"
  ON public.tenant_payment_accounts
  USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR (CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT company_has_module(( SELECT get_user_company_id(auth.uid())), 'cobrancas'::text)) ELSE company_has_module(company_id, 'cobrancas'::text) END)));

-- tenant_payment_accounts | ALL | RESTRICTIVE | H2x1
ALTER POLICY "Subscription plan allows finance"
  ON public.tenant_payment_accounts
  USING ((CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT company_plan_allows_product_area(( SELECT get_user_company_id(auth.uid())), 'finance'::text)) ELSE company_plan_allows_product_area(company_id, 'finance'::text) END));

-- tenant_subscriptions | ALL | RESTRICTIVE | H2x1
ALTER POLICY "Cobranças exige módulo contratado"
  ON public.tenant_subscriptions
  USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR (CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT company_has_module(( SELECT get_user_company_id(auth.uid())), 'cobrancas'::text)) ELSE company_has_module(company_id, 'cobrancas'::text) END)));

-- tenant_subscriptions | ALL | RESTRICTIVE | H2x1
ALTER POLICY "Subscription plan allows finance"
  ON public.tenant_subscriptions
  USING ((CASE WHEN (company_id = ( SELECT get_user_company_id(auth.uid()))) THEN ( SELECT company_plan_allows_product_area(( SELECT get_user_company_id(auth.uid())), 'finance'::text)) ELSE company_plan_allows_product_area(company_id, 'finance'::text) END));

-- time_records | ALL | PERMISSIVE | H1x1
ALTER POLICY "Admin can manage time_records"
  ON public.time_records
  USING (((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND ( SELECT can_manage_system(auth.uid()))));

-- time_records | SELECT | PERMISSIVE | H1x1
ALTER POLICY "Users can view own time_records"
  ON public.time_records
  USING ((user_id = ( SELECT auth.uid())));

-- time_schedules | ALL | PERMISSIVE | H1x1
ALTER POLICY "Admin can manage schedules"
  ON public.time_schedules
  USING (((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND ( SELECT can_manage_system(auth.uid()))));

-- time_schedules | SELECT | PERMISSIVE | H1x1
ALTER POLICY "Users can view own schedule"
  ON public.time_schedules
  USING ((user_id = ( SELECT auth.uid())));

-- time_settings | ALL | PERMISSIVE | H1x1
ALTER POLICY "Admin can manage time_settings"
  ON public.time_settings
  USING (((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND ( SELECT can_manage_system(auth.uid()))));

-- time_sheets | ALL | PERMISSIVE | H1x1
ALTER POLICY "Admin can manage time_sheets"
  ON public.time_sheets
  USING (((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND ( SELECT can_manage_system(auth.uid()))));

-- time_sheets | SELECT | PERMISSIVE | H1x1
ALTER POLICY "Admin can view company time_sheets"
  ON public.time_sheets
  USING (((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND ( SELECT can_manage_system(auth.uid()))));

-- time_sheets | ALL | PERMISSIVE | H1x1
ALTER POLICY "Users can manage own time_sheets"
  ON public.time_sheets
  USING ((user_id = ( SELECT auth.uid())));

-- time_sheets | SELECT | PERMISSIVE | H1x1
ALTER POLICY "Users can view own time_sheets"
  ON public.time_sheets
  USING ((user_id = ( SELECT auth.uid())));

-- user_notification_preferences | SELECT | PERMISSIVE | H1x1
ALTER POLICY "users read own notification preferences"
  ON public.user_notification_preferences
  USING (((user_id = ( SELECT auth.uid() AS uid)) AND (company_id = ( SELECT get_user_company_id(( SELECT auth.uid() AS uid))))));

-- whatsapp_connections | SELECT | PERMISSIVE | H1x1
ALTER POLICY "Users can view whatsapp connections from their company"
  ON public.whatsapp_connections
  USING ((company_id = ( SELECT get_user_company_id(auth.uid()))));

-- whatsapp_opt_outs | SELECT | PERMISSIVE | H1x2
ALTER POLICY "Users can view whatsapp opt-outs from their company"
  ON public.whatsapp_opt_outs
  USING ((( SELECT is_super_admin(auth.uid())) OR (company_id = ( SELECT get_user_company_id(auth.uid())))));

-- whatsapp_template_bindings | SELECT | PERMISSIVE | H1x1
ALTER POLICY "Users can view whatsapp templates from their company"
  ON public.whatsapp_template_bindings
  USING ((company_id = ( SELECT get_user_company_id(auth.uid()))));

COMMIT;

-- ---------------------------------------------------------------------------
-- ROLLBACK (rodar manualmente se precisar voltar ao comportamento anterior):
--
-- BEGIN;
-- SET LOCAL search_path = public;
-- CREATE OR REPLACE FUNCTION public.can_access_stock(_user_id uuid, _stock_id uuid)
--  RETURNS boolean
--  LANGUAGE sql
--  STABLE SECURITY DEFINER
--  SET search_path TO 'public'
-- AS $function$
--   SELECT
--     public.is_super_admin(_user_id)
--     OR public.is_admin_or_gestor(_user_id)
--     OR NOT EXISTS (SELECT 1 FROM public.stock_access sa WHERE sa.stock_id = _stock_id)
--     OR EXISTS (SELECT 1 FROM public.stock_access sa
--                 WHERE sa.stock_id = _stock_id AND sa.user_id = _user_id);
-- $function$;
-- CREATE OR REPLACE FUNCTION public.get_accessible_inventory_ids()
--  RETURNS SETOF uuid
--  LANGUAGE sql
--  STABLE SECURITY DEFINER
--  SET search_path TO 'public'
-- AS $function$
--   SELECT inv.id
--     FROM public.inventory inv
--    WHERE inv.company_id = public.get_user_company_id(auth.uid())
--      AND inv.customer_id IS NULL
--      AND inv.archived_at IS NULL
--      AND (
--        EXISTS (
--          SELECT 1 FROM public.inventory_stock_levels l
--           JOIN public.stocks s ON s.id = l.stock_id AND s.customer_id IS NULL
--          WHERE l.inventory_id = inv.id
--            AND l.is_present = true
--            AND public.can_access_stock(auth.uid(), l.stock_id)
--        )
--        OR NOT EXISTS (
--          SELECT 1 FROM public.inventory_stock_levels l WHERE l.inventory_id = inv.id
--        )
--      )
--    ORDER BY inv.id;
-- $function$;
-- CREATE OR REPLACE FUNCTION public.pdv_get_direct_sale_catalog_v2()
--  RETURNS jsonb
--  LANGUAGE plpgsql
--  STABLE SECURITY DEFINER
--  SET search_path TO 'pg_catalog', 'public'
-- AS $function$
-- DECLARE v_uid uuid:=auth.uid(); v_company uuid; v_can_use_banks boolean; v_other_cash boolean;
-- BEGIN
--   v_company:=public.pdv_direct_sale_rollout_company_v2();
--   IF public.pdv_direct_sale_v2_enabled_internal(v_company) IS DISTINCT FROM true THEN
--     RAISE EXCEPTION 'A nova venda direta ainda não está liberada para esta empresa.' USING ERRCODE='42501',DETAIL='code=pdv_direct_sale_rollout_disabled';
--   END IF;
--   v_can_use_banks:=public.is_admin_or_gestor(v_uid) OR public.is_super_admin(v_uid)
--     OR public.pdv_has_explicit_action_permission_v2(v_uid,'fn:use_bank_accounts');
--   v_other_cash:=public.pdv_can_operate_other_cash_v2(v_uid);
--   RETURN jsonb_build_object(
--     'materials',(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',i.id,'name',i.name,'sku',i.sku,'barcode',i.barcode,'unit',i.unit,'group_id',i.group_id,'sale_price',i.sale_price,'image_url',i.image_url,'available_by_stock',(SELECT COALESCE(jsonb_agg(jsonb_build_object('stock_id',s.id,'available_quantity',a.available_quantity,'has_conflict',a.has_conflict) ORDER BY s.sort_order,s.name,s.id),'[]'::jsonb) FROM public.stocks s CROSS JOIN LATERAL public.pdv_get_stock_availability_v2(i.id,s.id) a WHERE s.company_id=v_company AND s.customer_id IS NULL AND s.purpose='pdv' AND public.can_access_stock(v_uid,s.id))) ORDER BY i.name,i.id),'[]'::jsonb) FROM public.inventory i WHERE i.company_id=v_company AND i.customer_id IS NULL AND i.archived_at IS NULL AND i.is_sellable IS TRUE AND i.id IN(SELECT public.get_accessible_inventory_ids())),
--     'customers',(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',c.id,'name',c.name) ORDER BY c.name,c.id),'[]'::jsonb) FROM public.customers c WHERE c.company_id=v_company AND c.is_deleted IS FALSE),
--     'terminals',(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',t.id,'name',t.name,'stock_id',t.stock_id) ORDER BY t.sort_order,t.name,t.id),'[]'::jsonb) FROM public.pdv_terminals t WHERE t.company_id=v_company AND t.is_active IS TRUE AND t.stock_id IS NOT NULL AND public.can_access_stock(v_uid,t.stock_id)),
--     'sessions',(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',cs.id,'terminal_id',cs.terminal_id,'cash_account_id',cs.cash_account_id,'opened_at',cs.opened_at) ORDER BY cs.opened_at,cs.id),'[]'::jsonb) FROM public.pdv_cash_sessions cs WHERE cs.company_id=v_company AND cs.status='aberta' AND cs.contract_version=2 AND (cs.opened_by=v_uid OR v_other_cash) AND EXISTS(SELECT 1 FROM public.pdv_terminals t WHERE t.id=cs.terminal_id AND t.company_id=v_company AND t.is_active IS TRUE AND t.stock_id IS NOT NULL AND public.can_access_stock(v_uid,t.stock_id))),
--     'cash_account',(SELECT jsonb_build_object('id',a.id,'name',a.name) FROM public.company_settings s JOIN public.financial_accounts a ON a.id=s.pdv_cash_account_id AND a.company_id=s.company_id AND a.is_active IS TRUE WHERE s.company_id=v_company),
--     'bank_accounts',CASE WHEN v_can_use_banks THEN(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',a.id,'name',a.name,'type',a.type,'color',a.color,'institution_code',a.institution_code,'institution_name',a.institution_name,'bank_name',a.bank_name) ORDER BY a.sort_order,a.name,a.id),'[]'::jsonb) FROM public.financial_accounts a WHERE a.company_id=v_company AND a.is_active IS TRUE AND a.type='banco') ELSE '[]'::jsonb END);
-- END $function$;
-- ALTER POLICY inventory_stock_levels_read_authorized_v3 ON public.inventory_stock_levels
--   USING ((( SELECT inventory_user_can_read_v3(auth.uid())) AND (company_id = ( SELECT get_user_company_id(auth.uid()))) AND can_access_stock(( SELECT auth.uid()), stock_id)));
-- ALTER POLICY inventory_movements_read_authorized_v3 ON public.inventory_movements
--   USING ((( SELECT inventory_user_can_read_v3(auth.uid())) AND (company_id = ( SELECT get_user_company_id(auth.uid()))) AND can_access_stock(( SELECT auth.uid()), stock_id)));
-- ALTER POLICY stocks_select_own_company ON public.stocks
--   USING ((( SELECT is_super_admin(auth.uid())) OR ((company_id = ( SELECT get_user_company_id(auth.uid()))) AND can_access_stock(auth.uid(), id))));
-- DROP FUNCTION IF EXISTS public.stock_access_unrestricted_v1(uuid);
-- ALTER POLICY "admin_bank_allocations_read" ON public.admin_bank_allocations
--   USING (can_read_admin_financial(auth.uid()));
-- ALTER POLICY "admin_bank_transfers_read" ON public.admin_bank_transfers
--   USING (can_read_admin_financial(auth.uid()));
-- ALTER POLICY "admin_cash_flow_plans_access" ON public.admin_cash_flow_plans
--   USING ((is_super_admin(auth.uid()) OR ((EXISTS ( SELECT 1
--    FROM admin_permissions
--   WHERE ((admin_permissions.user_id = auth.uid()) AND (admin_permissions.permission = 'admin_financeiro'::text)))) AND (EXISTS ( SELECT 1
--    FROM admin_permissions
--   WHERE ((admin_permissions.user_id = auth.uid()) AND (admin_permissions.permission = 'admin_financeiro_totais'::text)))) AND (EXISTS ( SELECT 1
--    FROM admin_permissions
--   WHERE ((admin_permissions.user_id = auth.uid()) AND (admin_permissions.permission = 'admin_financeiro_lancamentos'::text)))))));
-- ALTER POLICY "admin_cash_flow_plans_read" ON public.admin_cash_flow_plans
--   USING ((is_super_admin(auth.uid()) OR ((EXISTS ( SELECT 1
--    FROM admin_permissions
--   WHERE ((admin_permissions.user_id = auth.uid()) AND (admin_permissions.permission = 'admin_financeiro'::text)))) AND (EXISTS ( SELECT 1
--    FROM admin_permissions
--   WHERE ((admin_permissions.user_id = auth.uid()) AND (admin_permissions.permission = 'admin_financeiro_totais'::text)))))));
-- ALTER POLICY "Admin CRM users manage checklist templates" ON public.admin_crm_checklist_templates
--   USING ((is_super_admin(( SELECT auth.uid() AS uid)) OR has_admin_permission(( SELECT auth.uid() AS uid), 'admin_crm'::text)));
-- ALTER POLICY "Admin CRM users manage labels" ON public.admin_crm_labels
--   USING ((is_super_admin(( SELECT auth.uid() AS uid)) OR has_admin_permission(( SELECT auth.uid() AS uid), 'admin_crm'::text)));
-- ALTER POLICY "Admin CRM users can view admin lead assignees" ON public.admin_lead_assignees
--   USING ((has_role(auth.uid(), 'super_admin'::app_role) OR has_admin_permission(auth.uid(), 'admin_crm'::text)));
-- ALTER POLICY "Admin CRM users can view admin_lead_interactions" ON public.admin_lead_interactions
--   USING ((( SELECT has_role(auth.uid(), 'super_admin'::app_role) AS has_role) OR has_admin_permission(auth.uid(), 'admin_crm'::text)));
-- ALTER POLICY "Admin CRM users can view admin_leads" ON public.admin_leads
--   USING ((( SELECT has_role(auth.uid(), 'super_admin'::app_role) AS has_role) OR has_admin_permission(auth.uid(), 'admin_crm'::text)));
-- ALTER POLICY "Salesperson reads own leads" ON public.admin_leads
--   USING ((created_by = auth.uid()));
-- ALTER POLICY "User reads own targeted notifications" ON public.admin_notifications
--   USING (((target_user_id = auth.uid()) OR ((target_user_id IS NULL) AND ( SELECT is_admin_user(auth.uid()) AS is_admin_user))));
-- ALTER POLICY "Admin CRM users can view admin_tasks" ON public.admin_tasks
--   USING ((( SELECT has_role(auth.uid(), 'super_admin'::app_role) AS has_role) OR has_admin_permission(auth.uid(), 'admin_crm'::text)));
-- ALTER POLICY "Salesperson reads own tasks" ON public.admin_tasks
--   USING (((assigned_to = auth.uid()) OR (created_by = auth.uid())));
-- ALTER POLICY "Admins manage affiliate_commissions" ON public.affiliate_commissions
--   USING (can_manage_affiliates());
-- ALTER POLICY "Admins manage affiliate_payments" ON public.affiliate_payments
--   USING (can_manage_affiliates());
-- ALTER POLICY "Admins manage affiliates" ON public.affiliates
--   USING (can_manage_affiliates());
-- ALTER POLICY "Subscription plan allows finance on bank_statement_entries" ON public.bank_statement_entries
--   USING (company_plan_allows_product_area(company_id, 'finance'::text));
-- ALTER POLICY "Users view entitled own company bank_statement_entries" ON public.bank_statement_entries
--   USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR ((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND tenant_subscription_allows_access(company_id))));
-- ALTER POLICY "Subscription plan allows finance on bank_statement_imports" ON public.bank_statement_imports
--   USING (company_plan_allows_product_area(company_id, 'finance'::text));
-- ALTER POLICY "Users view entitled own company bank_statement_imports" ON public.bank_statement_imports
--   USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR ((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND tenant_subscription_allows_access(company_id))));
-- ALTER POLICY "company reads own nfce settings" ON public.company_nfce_settings
--   USING ((company_id = get_user_company_id(( SELECT auth.uid() AS uid))));
-- ALTER POLICY "company reads own nfe settings" ON public.company_nfe_settings
--   USING ((company_id = get_user_company_id(( SELECT auth.uid() AS uid))));
-- ALTER POLICY "Admin reads subscription price sync" ON public.company_subscription_price_sync
--   USING ((has_role(auth.uid(), 'super_admin'::app_role) OR has_admin_permission(auth.uid(), 'admin_empresas'::text)));
-- ALTER POLICY "Admin and own company read promotion consumptions" ON public.company_subscription_promotion_consumptions
--   USING ((has_role(auth.uid(), 'super_admin'::app_role) OR has_admin_permission(auth.uid(), 'admin_empresas'::text)));
-- ALTER POLICY "Admin and own company read subscription promotions" ON public.company_subscription_promotions
--   USING ((has_role(auth.uid(), 'super_admin'::app_role) OR has_admin_permission(auth.uid(), 'admin_empresas'::text)));
-- ALTER POLICY "compra_ordem_itens_select_own_company" ON public.compra_ordem_itens
--   USING (((company_id = get_user_company_id(auth.uid())) OR is_super_admin(auth.uid())));
-- ALTER POLICY "compra_ordens_select_own_company" ON public.compra_ordens
--   USING (((company_id = get_user_company_id(auth.uid())) OR is_super_admin(auth.uid())));
-- ALTER POLICY "Managers can view company consent records" ON public.consent_records
--   USING (((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND can_manage_system(auth.uid())));
-- ALTER POLICY "Users can view own consent records" ON public.consent_records
--   USING ((user_id = auth.uid()));
-- ALTER POLICY "Subscription plan allows finance" ON public.cost_centers
--   USING (company_plan_allows_product_area(company_id, 'finance'::text));
-- ALTER POLICY "System managers can manage cost_resources" ON public.cost_resources
--   USING (((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND can_manage_system(auth.uid())));
-- ALTER POLICY "Subscription plan allows finance" ON public.credit_card_bills
--   USING (company_plan_allows_product_area(company_id, 'finance'::text));
-- ALTER POLICY "Users view own crm automation executions" ON public.crm_automation_executions
--   USING ((company_id = get_user_company_id(auth.uid())));
-- ALTER POLICY "System managers manage crm automation rules" ON public.crm_automation_rules
--   USING ((is_super_admin(auth.uid()) OR (can_manage_system(auth.uid()) AND (company_id = get_user_company_id(auth.uid())) AND can_access_pipeline(pipeline_id, auth.uid()))));
-- ALTER POLICY "Users view accessible crm automation rules" ON public.crm_automation_rules
--   USING (((company_id = get_user_company_id(auth.uid())) AND can_access_pipeline(pipeline_id, auth.uid())));
-- ALTER POLICY "System managers manage own CRM checklist templates" ON public.crm_checklist_templates
--   USING ((is_super_admin(( SELECT auth.uid() AS uid)) OR (can_manage_system(( SELECT auth.uid() AS uid)) AND (company_id = get_user_company_id(( SELECT auth.uid() AS uid))))));
-- ALTER POLICY "Tenant users view own CRM checklist templates" ON public.crm_checklist_templates
--   USING (((company_id = get_user_company_id(( SELECT auth.uid() AS uid))) OR is_super_admin(( SELECT auth.uid() AS uid))));
-- ALTER POLICY "System managers manage own CRM labels" ON public.crm_labels
--   USING ((is_super_admin(( SELECT auth.uid() AS uid)) OR (can_manage_system(( SELECT auth.uid() AS uid)) AND (company_id = get_user_company_id(( SELECT auth.uid() AS uid))))));
-- ALTER POLICY "Tenant users view own CRM labels" ON public.crm_labels
--   USING (((company_id = get_user_company_id(( SELECT auth.uid() AS uid))) OR is_super_admin(( SELECT auth.uid() AS uid))));
-- ALTER POLICY "System managers manage crm_pipeline_access" ON public.crm_pipeline_access
--   USING ((( SELECT is_super_admin(( SELECT auth.uid() AS uid)) AS is_super_admin) OR (can_manage_system(( SELECT auth.uid() AS uid)) AND (crm_pipeline_company_id(pipeline_id) = ( SELECT get_user_company_id(( SELECT auth.uid() AS uid)) AS get_user_company_id)))));
-- ALTER POLICY "System managers can manage crm_pipelines" ON public.crm_pipelines
--   USING ((( SELECT is_super_admin(( SELECT auth.uid() AS uid)) AS is_super_admin) OR (can_manage_system(( SELECT auth.uid() AS uid)) AND (company_id = ( SELECT get_user_company_id(( SELECT auth.uid() AS uid)) AS get_user_company_id)))));
-- ALTER POLICY "System managers can manage crm_stages" ON public.crm_stages
--   USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR (can_manage_system(auth.uid()) AND (company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)))));
-- ALTER POLICY "users_view_customer_email_route_recipients_from_company" ON public.customer_email_route_recipients
--   USING ((is_super_admin(auth.uid()) OR (EXISTS ( SELECT 1
--    FROM customer_email_routes r
--   WHERE ((r.id = customer_email_route_recipients.route_id) AND (r.company_id = get_user_company_id(auth.uid())) AND tenant_subscription_allows_access(r.company_id) AND (is_admin_or_gestor(auth.uid()) OR user_has_permission(auth.uid(), 'fn:view_customer_financial'::text) OR user_has_permission(auth.uid(), 'fn:manage_finance'::text) OR user_has_permission(auth.uid(), 'fn:export_company_data'::text)))))));
-- ALTER POLICY "users_view_customer_email_routes_from_company" ON public.customer_email_routes
--   USING ((is_super_admin(auth.uid()) OR ((company_id = get_user_company_id(auth.uid())) AND tenant_subscription_allows_access(company_id) AND (is_admin_or_gestor(auth.uid()) OR user_has_permission(auth.uid(), 'fn:view_customer_financial'::text) OR user_has_permission(auth.uid(), 'fn:manage_finance'::text) OR user_has_permission(auth.uid(), 'fn:export_company_data'::text)))));
-- ALTER POLICY "Tenant users manage own customer_label_assignments" ON public.customer_label_assignments
--   USING (((company_id = get_user_company_id(( SELECT auth.uid() AS uid))) OR is_super_admin(( SELECT auth.uid() AS uid))));
-- ALTER POLICY "System managers can manage customer_origins" ON public.customer_origins
--   USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR (can_manage_system(auth.uid()) AND (company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)))));
-- ALTER POLICY "customer_paid_expenses_select_entitled_tenant" ON public.customer_paid_expenses
--   USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR ((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND tenant_subscription_allows_access(company_id))));
-- ALTER POLICY "Users can view whatsapp route recipients from their company" ON public.customer_whatsapp_route_recipients
--   USING ((is_super_admin(auth.uid()) OR (EXISTS ( SELECT 1
--    FROM customer_whatsapp_routes r
--   WHERE ((r.id = customer_whatsapp_route_recipients.route_id) AND (r.company_id = get_user_company_id(auth.uid())) AND tenant_subscription_allows_access(r.company_id) AND ((r.category <> 'billing'::text) OR is_admin_or_gestor(auth.uid()) OR user_has_permission(auth.uid(), 'fn:view_customer_financial'::text) OR user_has_permission(auth.uid(), 'fn:manage_finance'::text) OR user_has_permission(auth.uid(), 'fn:export_company_data'::text)))))));
-- ALTER POLICY "Users can view whatsapp routes from their company" ON public.customer_whatsapp_routes
--   USING ((is_super_admin(auth.uid()) OR ((company_id = get_user_company_id(auth.uid())) AND tenant_subscription_allows_access(company_id) AND ((category <> 'billing'::text) OR is_admin_or_gestor(auth.uid()) OR user_has_permission(auth.uid(), 'fn:view_customer_financial'::text) OR user_has_permission(auth.uid(), 'fn:manage_finance'::text) OR user_has_permission(auth.uid(), 'fn:export_company_data'::text)))));
-- ALTER POLICY "Managers can manage own company DISC" ON public.disc_assessments
--   USING (((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND can_manage_system(auth.uid())));
-- ALTER POLICY "Users read own DomiFlix intro acknowledgement" ON public.domiflix_intro_acknowledgements
--   USING ((user_id = auth.uid()));
-- ALTER POLICY "Users read own DomiFlix onboarding" ON public.domiflix_user_onboarding
--   USING ((user_id = auth.uid()));
-- ALTER POLICY "domiflix_prefs_user_all" ON public.domiflix_user_preferences
--   USING ((auth.uid() = user_id));
-- ALTER POLICY "domiflix_progress_user_all" ON public.domiflix_user_progress
--   USING ((auth.uid() = user_id));
-- ALTER POLICY "Users read own DomiFlix track choices" ON public.domiflix_user_track_modules
--   USING ((user_id = auth.uid()));
-- ALTER POLICY "domiflix_watchlist_user_all" ON public.domiflix_watchlist
--   USING ((auth.uid() = user_id));
-- ALTER POLICY "Managers can manage own company employee contracts" ON public.employee_contracts
--   USING (((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND can_manage_system(auth.uid())));
-- ALTER POLICY "System managers can manage equipment_categories" ON public.equipment_categories
--   USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR (can_manage_system(auth.uid()) AND (company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)))));
-- ALTER POLICY "Tenant users manage own equipment_label_assignments" ON public.equipment_label_assignments
--   USING (((company_id = get_user_company_id(( SELECT auth.uid() AS uid))) OR is_super_admin(( SELECT auth.uid() AS uid))));
-- ALTER POLICY "Subscription plan allows finance on financial_import_rows" ON public.financial_import_rows
--   USING (company_plan_allows_product_area(company_id, 'finance'::text));
-- ALTER POLICY "Users view entitled own company financial_import_rows" ON public.financial_import_rows
--   USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR ((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND tenant_subscription_allows_access(company_id))));
-- ALTER POLICY "Subscription plan allows finance on financial_imports" ON public.financial_imports
--   USING (company_plan_allows_product_area(company_id, 'finance'::text));
-- ALTER POLICY "Users view entitled own company financial_imports" ON public.financial_imports
--   USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR ((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND tenant_subscription_allows_access(company_id))));
-- ALTER POLICY "company reads own fiscal_goods_carriers" ON public.fiscal_goods_carriers
--   USING ((company_id = get_user_company_id(( SELECT auth.uid() AS uid))));
-- ALTER POLICY "company reads own fiscal_goods_scenarios" ON public.fiscal_goods_scenarios
--   USING ((company_id = get_user_company_id(( SELECT auth.uid() AS uid))));
-- ALTER POLICY "company reads accessible fiscal inventory movements" ON public.fiscal_inventory_movements
--   USING (((company_id = get_user_company_id(( SELECT auth.uid() AS uid))) AND can_access_stock(( SELECT auth.uid() AS uid), stock_id)));
-- ALTER POLICY "company reads accessible fiscal inventory opening balances" ON public.fiscal_inventory_opening_balances
--   USING (((company_id = get_user_company_id(( SELECT auth.uid() AS uid))) AND can_access_stock(( SELECT auth.uid() AS uid), stock_id)));
-- ALTER POLICY "Leads visiveis apenas ao responsavel" ON public.leads
--   USING ((user_has_permission(( SELECT auth.uid() AS uid), 'fn:manage_crm'::text) OR (assigned_to = ( SELECT auth.uid() AS uid)) OR (created_by = ( SELECT auth.uid() AS uid)) OR is_lead_assignee(id, ( SELECT auth.uid() AS uid)) OR ((assigned_to IS NULL) AND (created_by IS NULL))));
-- ALTER POLICY "company reads own nfce events" ON public.nfce_events
--   USING (((company_id = get_user_company_id(( SELECT auth.uid() AS uid))) AND (EXISTS ( SELECT 1
--    FROM nfce_documents d
--   WHERE ((d.id = nfce_events.document_id) AND (d.company_id = nfce_events.company_id))))));
-- ALTER POLICY "company reads own nfe events" ON public.nfe_events
--   USING (((company_id = get_user_company_id(( SELECT auth.uid() AS uid))) AND (EXISTS ( SELECT 1
--    FROM nfe_documents d
--   WHERE ((d.id = nfe_events.document_id) AND (d.company_id = nfe_events.company_id))))));
-- ALTER POLICY "company reads own nfe_series" ON public.nfe_series
--   USING ((company_id = get_user_company_id(( SELECT auth.uid() AS uid))));
-- ALTER POLICY "Users view entitled own company nfse auto jobs" ON public.nfse_auto_jobs
--   USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR ((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND tenant_subscription_allows_access(company_id))));
-- ALTER POLICY "Managers can manage own company org charts" ON public.org_charts
--   USING (((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND can_manage_system(auth.uid())));
-- ALTER POLICY "System managers can manage os_config" ON public.os_config
--   USING (can_manage_system(auth.uid()));
-- ALTER POLICY "System managers can manage os_required_fields" ON public.os_required_fields
--   USING (can_manage_system(auth.uid()));
-- ALTER POLICY "System managers can manage os_sla_config" ON public.os_sla_config
--   USING (can_manage_system(auth.uid()));
-- ALTER POLICY "System managers manage own party field config" ON public.party_field_config
--   USING ((is_super_admin(( SELECT auth.uid() AS uid)) OR (can_manage_system(( SELECT auth.uid() AS uid)) AND (company_id = get_user_company_id(( SELECT auth.uid() AS uid))))));
-- ALTER POLICY "Tenant users view own party field config" ON public.party_field_config
--   USING (((company_id = get_user_company_id(( SELECT auth.uid() AS uid))) OR is_super_admin(( SELECT auth.uid() AS uid))));
-- ALTER POLICY "System managers manage own party labels" ON public.party_labels
--   USING ((is_super_admin(( SELECT auth.uid() AS uid)) OR (can_manage_system(( SELECT auth.uid() AS uid)) AND (company_id = get_user_company_id(( SELECT auth.uid() AS uid))))));
-- ALTER POLICY "Tenant users view own party labels" ON public.party_labels
--   USING (((company_id = get_user_company_id(( SELECT auth.uid() AS uid))) OR is_super_admin(( SELECT auth.uid() AS uid))));
-- ALTER POLICY "pdv_cash_movements_select_operator_v2" ON public.pdv_cash_movements
--   USING (((company_id = get_user_company_id(auth.uid())) AND pdv_current_actor_can_access_session_v3(session_id)));
-- ALTER POLICY "pdv_cash_sessions_select_operator_v2" ON public.pdv_cash_sessions
--   USING (((company_id = get_user_company_id(auth.uid())) AND ((opened_by = auth.uid()) OR pdv_current_actor_can_operate_other_cash_v3())));
-- ALTER POLICY "pdv_order_attachments_select_cash_v3" ON public.pdv_order_attachments
--   USING (((company_id = get_user_company_id(auth.uid())) AND pdv_current_actor_can_access_order_v3(order_id)));
-- ALTER POLICY "Users read own active entitled pdv drafts" ON public.pdv_order_drafts
--   USING (((deleted_at IS NULL) AND (company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND (created_by = ( SELECT auth.uid() AS uid)) AND tenant_subscription_allows_access(company_id) AND company_has_module(company_id, 'pdv'::text)));
-- ALTER POLICY "pdv_order_items_select_operator_v2" ON public.pdv_order_items
--   USING (((company_id = get_user_company_id(auth.uid())) AND pdv_current_actor_can_access_order_v3(order_id)));
-- ALTER POLICY "pdv_order_payments_select_operator_v2" ON public.pdv_order_payments
--   USING (((company_id = get_user_company_id(auth.uid())) AND pdv_current_actor_can_access_order_v3(order_id)));
-- ALTER POLICY "Portal calls visible to entitled own company" ON public.portal_calls
--   USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR ((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND tenant_subscription_allows_access(company_id) AND user_has_permission(auth.uid(), 'screen:service_orders'::text))));
-- ALTER POLICY "Managers can manage own company processes" ON public.processes
--   USING (((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND can_manage_system(auth.uid())));
-- ALTER POLICY "System managers can manage proposal_templates" ON public.proposal_templates
--   USING (can_manage_system(auth.uid()));
-- ALTER POLICY "users read own push devices" ON public.push_subscriptions
--   USING (((user_id = ( SELECT auth.uid() AS uid)) AND (company_id = get_user_company_id(( SELECT auth.uid() AS uid)))));
-- ALTER POLICY "Read own unexpired quote form draft" ON public.quote_form_drafts
--   USING (((user_id = ( SELECT auth.uid() AS uid)) AND (company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND (expires_at > now()) AND tenant_subscription_allows_access(company_id) AND (EXISTS ( SELECT 1
--    FROM profiles p
--   WHERE ((p.user_id = auth.uid()) AND (p.company_id = quote_form_drafts.company_id) AND (p.is_active IS TRUE))))));
-- ALTER POLICY "Read own quote number reservations" ON public.quote_number_reservations
--   USING (((user_id = ( SELECT auth.uid() AS uid)) AND (company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND (expires_at > now()) AND tenant_subscription_allows_access(company_id) AND company_plan_allows_product_area(company_id, 'quotes'::text) AND (EXISTS ( SELECT 1
--    FROM profiles p
--   WHERE ((p.user_id = auth.uid()) AND (p.company_id = quote_number_reservations.company_id) AND (p.is_active IS TRUE))))));
-- ALTER POLICY "Subscription plan allows finance on reconciliation_matches" ON public.reconciliation_matches
--   USING (company_plan_allows_product_area(company_id, 'finance'::text));
-- ALTER POLICY "Users view entitled own company reconciliation_matches" ON public.reconciliation_matches
--   USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR ((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND tenant_subscription_allows_access(company_id))));
-- ALTER POLICY "Salesperson reads own row" ON public.salespeople
--   USING ((user_id = auth.uid()));
-- ALTER POLICY "Salesperson reads own advances" ON public.salesperson_advances
--   USING ((salesperson_id = current_salesperson_id()));
-- ALTER POLICY "Admin master and goal-wide admins read all activity" ON public.salesperson_daily_activity
--   USING ((is_super_admin(( SELECT auth.uid() AS uid)) OR has_admin_permission(( SELECT auth.uid() AS uid), 'admin_vendedores_ver_todos'::text)));
-- ALTER POLICY "Salesperson reads own activity" ON public.salesperson_daily_activity
--   USING ((salesperson_id = current_salesperson_id()));
-- ALTER POLICY "Salesperson reads own payments" ON public.salesperson_payments
--   USING ((salesperson_id = current_salesperson_id()));
-- ALTER POLICY "Salesperson reads own sales" ON public.salesperson_sales
--   USING ((salesperson_id = current_salesperson_id()));
-- ALTER POLICY "Read own service order number reservations" ON public.service_order_number_reservations
--   USING (((user_id = ( SELECT auth.uid() AS uid)) AND (company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND tenant_subscription_allows_access(company_id) AND (EXISTS ( SELECT 1
--    FROM profiles p
--   WHERE ((p.user_id = auth.uid()) AND (p.company_id = service_order_number_reservations.company_id) AND (p.is_active IS TRUE))))));
-- ALTER POLICY "tenant_select_service_order_pmoc_document_links" ON public.service_order_pmoc_document_links
--   USING ((((company_id = get_user_company_id(( SELECT auth.uid() AS uid))) AND tenant_subscription_allows_access(company_id)) OR has_role(( SELECT auth.uid() AS uid), 'super_admin'::app_role)));
-- ALTER POLICY "tenant_select_service_order_pmoc_documents" ON public.service_order_pmoc_documents
--   USING ((((company_id = get_user_company_id(( SELECT auth.uid() AS uid))) AND tenant_subscription_allows_access(company_id)) OR has_role(( SELECT auth.uid() AS uid), 'super_admin'::app_role)));
-- ALTER POLICY "Admin and own company view subscription changes" ON public.subscription_change_requests
--   USING ((is_admin_user(( SELECT auth.uid() AS uid)) OR (company_id = get_user_company_id(( SELECT auth.uid() AS uid)))));
-- ALTER POLICY "Master reads core price history" ON public.subscription_core_price_history
--   USING (((is_super_admin(auth.uid()) IS TRUE) AND (EXISTS ( SELECT 1
--    FROM profiles
--   WHERE ((profiles.user_id = auth.uid()) AND profiles.is_active)))));
-- ALTER POLICY "Tenant users manage own supplier_label_assignments" ON public.supplier_label_assignments
--   USING (((company_id = get_user_company_id(( SELECT auth.uid() AS uid))) OR is_super_admin(( SELECT auth.uid() AS uid))));
-- ALTER POLICY "System managers can manage task_types" ON public.task_types
--   USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR (can_manage_system(auth.uid()) AND (company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)))));
-- ALTER POLICY "business_core_service_access" ON public.task_types
--   USING ((is_super_admin(auth.uid()) OR company_has_module(COALESCE(company_id, get_user_company_id(auth.uid())), 'service_operations'::text)));
-- ALTER POLICY "Cobranças exige módulo contratado" ON public.tenant_charges
--   USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR company_has_module(company_id, 'cobrancas'::text)));
-- ALTER POLICY "Subscription plan allows finance" ON public.tenant_charges
--   USING (company_plan_allows_product_area(company_id, 'finance'::text));
-- ALTER POLICY "Cobranças exige módulo contratado" ON public.tenant_payment_accounts
--   USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR company_has_module(company_id, 'cobrancas'::text)));
-- ALTER POLICY "Subscription plan allows finance" ON public.tenant_payment_accounts
--   USING (company_plan_allows_product_area(company_id, 'finance'::text));
-- ALTER POLICY "Cobranças exige módulo contratado" ON public.tenant_subscriptions
--   USING ((( SELECT is_super_admin(auth.uid()) AS is_super_admin) OR company_has_module(company_id, 'cobrancas'::text)));
-- ALTER POLICY "Subscription plan allows finance" ON public.tenant_subscriptions
--   USING (company_plan_allows_product_area(company_id, 'finance'::text));
-- ALTER POLICY "Admin can manage time_records" ON public.time_records
--   USING (((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND can_manage_system(auth.uid())));
-- ALTER POLICY "Users can view own time_records" ON public.time_records
--   USING ((user_id = auth.uid()));
-- ALTER POLICY "Admin can manage schedules" ON public.time_schedules
--   USING (((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND can_manage_system(auth.uid())));
-- ALTER POLICY "Users can view own schedule" ON public.time_schedules
--   USING ((user_id = auth.uid()));
-- ALTER POLICY "Admin can manage time_settings" ON public.time_settings
--   USING (((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND can_manage_system(auth.uid())));
-- ALTER POLICY "Admin can manage time_sheets" ON public.time_sheets
--   USING (((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND can_manage_system(auth.uid())));
-- ALTER POLICY "Admin can view company time_sheets" ON public.time_sheets
--   USING (((company_id = ( SELECT get_user_company_id(auth.uid()) AS get_user_company_id)) AND can_manage_system(auth.uid())));
-- ALTER POLICY "Users can manage own time_sheets" ON public.time_sheets
--   USING ((user_id = auth.uid()));
-- ALTER POLICY "Users can view own time_sheets" ON public.time_sheets
--   USING ((user_id = auth.uid()));
-- ALTER POLICY "users read own notification preferences" ON public.user_notification_preferences
--   USING (((user_id = ( SELECT auth.uid() AS uid)) AND (company_id = get_user_company_id(( SELECT auth.uid() AS uid)))));
-- ALTER POLICY "Users can view whatsapp connections from their company" ON public.whatsapp_connections
--   USING ((company_id = get_user_company_id(auth.uid())));
-- ALTER POLICY "Users can view whatsapp opt-outs from their company" ON public.whatsapp_opt_outs
--   USING ((is_super_admin(auth.uid()) OR (company_id = get_user_company_id(auth.uid()))));
-- ALTER POLICY "Users can view whatsapp templates from their company" ON public.whatsapp_template_bindings
--   USING ((company_id = get_user_company_id(auth.uid())));
-- COMMIT;
-- ---------------------------------------------------------------------------
