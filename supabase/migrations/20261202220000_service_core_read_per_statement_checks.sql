-- RLS: protecao de origem das tabelas de servico sem repetir checagens do usuario.
--
-- A policy restritiva business_core_dependency_read_v1 (36 tabelas) chamava
-- service_core_can_read_row_v1 para cada linha. A funcao faz duas coisas:
--   a) confere o usuario: sessao, perfil ativo, super admin, assinatura e modulo
--      da empresa dele;
--   b) confere a linha: a empresa dela, resolvida pelos vinculos com o registro
--      pai (service_core_row_company_internal_v1), e o modulo que a tabela exige.
-- Medido em producao, (a) respondia por ~85% do tempo: 286 ms para 1.332 ordens
-- de servico, dos quais 27 ms eram a parte que depende da linha.
--
-- Mesma regra, avaliada em duas partes:
--   * service_core_actor_state_current_user_v1() e
--     service_core_actor_module_access_current_user_v1(modulo) entram como
--     subselect escalar: uma vez por comando.
--   * service_core_row_module_current_user_v1(linha, tabela) roda por linha e
--     devolve o modulo exigido quando a linha pertence a empresa do usuario,
--     ou NULL. Usa os mesmos helpers internos e o mesmo tratamento de excecao
--     da funcao antiga.
--
-- service_core_can_read_row_v1 continua existindo, sem mudanca, para quem a
-- chama diretamente (testes e RPCs). Nome, comando, papel e natureza restritiva
-- das policies nao mudam; so a expressao USING.
--
-- Validacao em producao antes da aplicacao: funcao antiga x expressao nova para
-- os 195 usuarios nas 36 tabelas (todas as linhas da empresa do usuario mais
-- amostra das demais).
--
-- Rollback: no fim do arquivo.

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Estado do usuario, na mesma ordem da funcao antiga: sem sessao ou sem
--    perfil ativo nao le nada; super admin (com perfil ativo) le tudo.
-- 2. Assinatura vigente e modulo contratado da empresa do usuario.
-- 3. Modulo exigido pela linha, se ela e da empresa do usuario. '#allow' cobre
--    um modulo fora dos dois nomes fixos, ja conferido aqui dentro.
--    Sem STABLE, como a funcao antiga: os helpers internos de origem sao
--    VOLATILE e dependem do contexto de exclusao em cascata.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.service_core_actor_state_current_user_v1()
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
BEGIN
  IF auth.uid() IS NULL
     OR NOT EXISTS (
       SELECT 1 FROM public.profiles
        WHERE user_id = auth.uid() AND is_active IS TRUE
     )
  THEN
    RETURN 'none';
  END IF;

  IF public.is_super_admin(auth.uid()) IS TRUE THEN
    RETURN 'super_admin';
  END IF;

  RETURN 'tenant';
END
$fn$;

CREATE OR REPLACE FUNCTION public.service_core_actor_module_access_current_user_v1(p_module text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
DECLARE
  v_company uuid := public.get_user_company_id(auth.uid());
BEGIN
  RETURN public.pdv_company_access_entitled_internal(v_company)
     AND public.company_has_module(v_company, p_module);
END
$fn$;

CREATE OR REPLACE FUNCTION public.service_core_row_module_current_user_v1(p_row jsonb, p_table text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
DECLARE
  v_own uuid;
  v_company uuid;
  v_module text;
BEGIN
  SELECT company_id INTO v_own
    FROM public.profiles
   WHERE user_id = auth.uid() AND is_active IS TRUE;
  IF v_own IS NULL THEN
    RETURN NULL;
  END IF;

  IF p_table IN ('service_types','os_statuses','task_types','pmoc_activity_catalog')
     AND nullif(p_row->>'company_id','') IS NULL
  THEN
    v_company := v_own;
  ELSE
    BEGIN
      v_company := public.service_core_row_company_internal_v1(p_row, p_table, false);
    EXCEPTION WHEN insufficient_privilege OR invalid_text_representation THEN
      RETURN NULL;
    END;
  END IF;

  IF v_company IS NULL OR v_company <> v_own THEN
    RETURN NULL;
  END IF;

  v_module := public.service_core_required_module_internal_v1(p_table, p_row);
  IF v_module IN ('service_operations', 'contracts') THEN
    RETURN v_module;
  END IF;

  IF public.pdv_company_access_entitled_internal(v_own)
     AND public.company_has_module(v_own, v_module)
  THEN
    RETURN '#allow';
  END IF;

  RETURN NULL;
END
$fn$;

REVOKE ALL ON FUNCTION public.service_core_actor_state_current_user_v1() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.service_core_actor_module_access_current_user_v1(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.service_core_row_module_current_user_v1(jsonb, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.service_core_actor_state_current_user_v1() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.service_core_actor_module_access_current_user_v1(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.service_core_row_module_current_user_v1(jsonb, text) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. As 36 policies, com o mesmo jsonb_build_object de cada tabela.
-- ---------------------------------------------------------------------------
ALTER POLICY business_core_dependency_read_v1
  ON public.company_pmoc_document_templates
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('company_id', company_id), 'company_pmoc_document_templates'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.contract_attachments
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('company_id', company_id, 'contract_id', contract_id), 'contract_attachments'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.contract_environments
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('company_id', company_id, 'contract_id', contract_id), 'contract_environments'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.contract_items
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('contract_id', contract_id, 'environment_id', environment_id, 'equipment_id', equipment_id), 'contract_items'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.contract_plan_activities
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('company_id', company_id, 'contract_id', contract_id, 'contract_item_id', contract_item_id), 'contract_plan_activities'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.contracts
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('company_id', company_id, 'customer_id', customer_id), 'contracts'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.equipment
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('company_id', company_id, 'customer_id', customer_id), 'equipment'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.form_questions
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('pmoc_catalog_activity_id', pmoc_catalog_activity_id, 'template_id', template_id), 'form_questions'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.form_templates
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('company_id', company_id, 'is_pmoc_default', is_pmoc_default, 'pmoc_family', pmoc_family), 'form_templates'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.os_statuses
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('company_id', company_id), 'os_statuses'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.pmoc_activity_catalog
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object(), 'pmoc_activity_catalog'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.pmoc_certificate_number_counters
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('company_id', company_id), 'pmoc_certificate_number_counters'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.pmoc_certificate_validations
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('company_id', company_id, 'contract_document_id', contract_document_id, 'service_order_document_id', service_order_document_id, 'source_id', source_id, 'source_kind', source_kind), 'pmoc_certificate_validations'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.pmoc_contract_documents_custom
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('company_id', company_id, 'contract_id', contract_id), 'pmoc_contract_documents_custom'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.pmoc_documents
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('company_id', company_id, 'contract_id', contract_id, 'doc_type', doc_type), 'pmoc_documents'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.pmoc_schedules
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('contract_id', contract_id, 'equipment_id', equipment_id, 'service_order_id', service_order_id), 'pmoc_schedules'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.quote_form_drafts
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('company_id', company_id), 'quote_form_drafts'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.quote_item_materials
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('quote_item_id', quote_item_id), 'quote_item_materials'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.quote_items
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('quote_id', quote_id), 'quote_items'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.quote_number_reservations
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('company_id', company_id, 'quote_id', quote_id), 'quote_number_reservations'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.quote_views
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('company_id', company_id, 'quote_id', quote_id), 'quote_views'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.quotes
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('company_id', company_id, 'customer_id', customer_id), 'quotes'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.responsible_technicians
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('company_id', company_id), 'responsible_technicians'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.service_order_activities
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('company_id', company_id, 'equipment_id', equipment_id, 'plan_activity_id', plan_activity_id, 'service_order_id', service_order_id), 'service_order_activities'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.service_order_assignees
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('service_order_id', service_order_id), 'service_order_assignees'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.service_order_budget_items
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('company_id', company_id, 'service_order_id', service_order_id), 'service_order_budget_items'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.service_order_equipment
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('equipment_id', equipment_id, 'service_order_id', service_order_id), 'service_order_equipment'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.service_order_equipment_service_types
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('company_id', company_id, 'equipment_id', equipment_id, 'service_order_id', service_order_id), 'service_order_equipment_service_types'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.service_order_materials
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('company_id', company_id, 'service_order_id', service_order_id), 'service_order_materials'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.service_order_number_reservations
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('company_id', company_id, 'service_order_id', service_order_id), 'service_order_number_reservations'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.service_order_pmoc_document_links
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('company_id', company_id, 'customer_id', customer_id, 'equipment_id', equipment_id, 'pmoc_document_id', pmoc_document_id), 'service_order_pmoc_document_links'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.service_order_pmoc_documents
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('company_id', company_id, 'doc_type', doc_type, 'service_order_id', service_order_id), 'service_order_pmoc_documents'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.service_order_service_types
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('company_id', company_id, 'service_order_id', service_order_id), 'service_order_service_types'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.service_orders
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('company_id', company_id, 'contract_id', contract_id, 'customer_id', customer_id, 'equipment_id', equipment_id, 'quote_id', quote_id), 'service_orders'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.service_types
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('company_id', company_id), 'service_types'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

ALTER POLICY business_core_dependency_read_v1
  ON public.task_types
  USING (CASE ( SELECT public.service_core_actor_state_current_user_v1())
      WHEN 'super_admin' THEN true
      WHEN 'tenant' THEN
        CASE public.service_core_row_module_current_user_v1(jsonb_build_object('company_id', company_id), 'task_types'::text)
          WHEN 'service_operations' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('service_operations'::text))
          WHEN 'contracts' THEN ( SELECT public.service_core_actor_module_access_current_user_v1('contracts'::text))
          WHEN '#allow' THEN true
          ELSE false
        END
      ELSE false
    END);

COMMIT;

-- ---------------------------------------------------------------------------
-- ROLLBACK (rodar manualmente se precisar voltar ao comportamento anterior):
--
-- BEGIN;
-- ALTER POLICY business_core_dependency_read_v1 ON public.company_pmoc_document_templates
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('company_id', company_id), 'company_pmoc_document_templates'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.contract_attachments
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('company_id', company_id, 'contract_id', contract_id), 'contract_attachments'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.contract_environments
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('company_id', company_id, 'contract_id', contract_id), 'contract_environments'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.contract_items
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('contract_id', contract_id, 'environment_id', environment_id, 'equipment_id', equipment_id), 'contract_items'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.contract_plan_activities
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('company_id', company_id, 'contract_id', contract_id, 'contract_item_id', contract_item_id), 'contract_plan_activities'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.contracts
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('company_id', company_id, 'customer_id', customer_id), 'contracts'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.equipment
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('company_id', company_id, 'customer_id', customer_id), 'equipment'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.form_questions
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('pmoc_catalog_activity_id', pmoc_catalog_activity_id, 'template_id', template_id), 'form_questions'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.form_templates
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('company_id', company_id, 'is_pmoc_default', is_pmoc_default, 'pmoc_family', pmoc_family), 'form_templates'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.os_statuses
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('company_id', company_id), 'os_statuses'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.pmoc_activity_catalog
--   USING (public.service_core_can_read_row_v1(jsonb_build_object(), 'pmoc_activity_catalog'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.pmoc_certificate_number_counters
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('company_id', company_id), 'pmoc_certificate_number_counters'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.pmoc_certificate_validations
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('company_id', company_id, 'contract_document_id', contract_document_id, 'service_order_document_id', service_order_document_id, 'source_id', source_id, 'source_kind', source_kind), 'pmoc_certificate_validations'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.pmoc_contract_documents_custom
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('company_id', company_id, 'contract_id', contract_id), 'pmoc_contract_documents_custom'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.pmoc_documents
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('company_id', company_id, 'contract_id', contract_id, 'doc_type', doc_type), 'pmoc_documents'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.pmoc_schedules
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('contract_id', contract_id, 'equipment_id', equipment_id, 'service_order_id', service_order_id), 'pmoc_schedules'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.quote_form_drafts
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('company_id', company_id), 'quote_form_drafts'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.quote_item_materials
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('quote_item_id', quote_item_id), 'quote_item_materials'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.quote_items
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('quote_id', quote_id), 'quote_items'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.quote_number_reservations
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('company_id', company_id, 'quote_id', quote_id), 'quote_number_reservations'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.quote_views
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('company_id', company_id, 'quote_id', quote_id), 'quote_views'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.quotes
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('company_id', company_id, 'customer_id', customer_id), 'quotes'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.responsible_technicians
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('company_id', company_id), 'responsible_technicians'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.service_order_activities
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('company_id', company_id, 'equipment_id', equipment_id, 'plan_activity_id', plan_activity_id, 'service_order_id', service_order_id), 'service_order_activities'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.service_order_assignees
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('service_order_id', service_order_id), 'service_order_assignees'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.service_order_budget_items
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('company_id', company_id, 'service_order_id', service_order_id), 'service_order_budget_items'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.service_order_equipment
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('equipment_id', equipment_id, 'service_order_id', service_order_id), 'service_order_equipment'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.service_order_equipment_service_types
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('company_id', company_id, 'equipment_id', equipment_id, 'service_order_id', service_order_id), 'service_order_equipment_service_types'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.service_order_materials
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('company_id', company_id, 'service_order_id', service_order_id), 'service_order_materials'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.service_order_number_reservations
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('company_id', company_id, 'service_order_id', service_order_id), 'service_order_number_reservations'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.service_order_pmoc_document_links
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('company_id', company_id, 'customer_id', customer_id, 'equipment_id', equipment_id, 'pmoc_document_id', pmoc_document_id), 'service_order_pmoc_document_links'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.service_order_pmoc_documents
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('company_id', company_id, 'doc_type', doc_type, 'service_order_id', service_order_id), 'service_order_pmoc_documents'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.service_order_service_types
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('company_id', company_id, 'service_order_id', service_order_id), 'service_order_service_types'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.service_orders
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('company_id', company_id, 'contract_id', contract_id, 'customer_id', customer_id, 'equipment_id', equipment_id, 'quote_id', quote_id), 'service_orders'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.service_types
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('company_id', company_id), 'service_types'::text));
-- ALTER POLICY business_core_dependency_read_v1 ON public.task_types
--   USING (public.service_core_can_read_row_v1(jsonb_build_object('company_id', company_id), 'task_types'::text));
-- DROP FUNCTION IF EXISTS public.service_core_row_module_current_user_v1(jsonb, text);
-- DROP FUNCTION IF EXISTS public.service_core_actor_module_access_current_user_v1(text);
-- DROP FUNCTION IF EXISTS public.service_core_actor_state_current_user_v1();
-- COMMIT;
-- ---------------------------------------------------------------------------
