BEGIN;

-- Renovar um contrato precisa ser tudo-ou-nada: o horizonte só pode avançar
-- quando todas as novas visitas forem criadas. Antes desta RPC, o cliente
-- atualizava contracts.horizon_months e depois tentava criar as OSs; um
-- conflito de agenda deixava o contrato estendido sem as visitas esperadas.
CREATE OR REPLACE FUNCTION public.renew_contract_with_visits(
  p_contract_id uuid,
  p_expected_horizon integer,
  p_new_horizon integer,
  p_orders jsonb,
  p_override_justification text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_company_id uuid;
  v_status text;
  v_current_horizon integer;
  v_regeneration_result jsonb;
BEGIN
  PERFORM set_config('statement_timeout', '120000', true);
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_contract_id::text, 0)
  );

  SELECT c.company_id, c.status, c.horizon_months
    INTO v_company_id, v_status, v_current_horizon
    FROM public.contracts c
   WHERE c.id = p_contract_id
   FOR UPDATE;

  IF v_company_id IS NULL THEN
    RAISE EXCEPTION 'Contrato % nao encontrado', p_contract_id
      USING ERRCODE = 'no_data_found';
  END IF;

  IF v_user_id IS NULL OR auth.role() IS DISTINCT FROM 'authenticated' OR NOT (
       public.is_super_admin(v_user_id)
       OR (
         public.get_user_company_id(v_user_id) IS NOT DISTINCT FROM v_company_id
         AND public.can_manage_contracts(v_user_id)
       )
  ) THEN
    RAISE EXCEPTION 'Sem permissao para renovar o contrato %', p_contract_id
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF v_status IS DISTINCT FROM 'active' THEN
    RAISE EXCEPTION 'Somente contratos ativos podem ser renovados'
      USING ERRCODE = 'object_not_in_prerequisite_state';
  END IF;

  -- Compare-and-swap: impede duas abas de renovarem a partir do mesmo prazo.
  IF v_current_horizon IS DISTINCT FROM p_expected_horizon THEN
    RAISE EXCEPTION 'O prazo do contrato mudou. Atualize a tela e tente novamente.'
      USING ERRCODE = 'serialization_failure';
  END IF;

  IF p_new_horizon <= v_current_horizon THEN
    RAISE EXCEPTION 'O novo prazo deve ser maior que o prazo atual'
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  UPDATE public.contracts
     SET horizon_months = p_new_horizon
   WHERE id = p_contract_id;

  -- A RPC interna valida novamente tenant/permissao, valida o lote inteiro e
  -- só então cria as OSs. Qualquer erro (inclusive conflito de agenda) desfaz
  -- também o UPDATE do horizonte acima.
  v_regeneration_result := public.regenerate_contract_visits_with_override(
    p_contract_id,
    p_orders,
    '{}'::uuid[],
    p_override_justification,
    false
  );

  RETURN jsonb_build_object(
    'created_count', COALESCE((v_regeneration_result->>'created_count')::integer, 0),
    'old_horizon', v_current_horizon,
    'new_horizon', p_new_horizon
  );
END;
$function$;

COMMENT ON FUNCTION public.renew_contract_with_visits(uuid, integer, integer, jsonb, text) IS
  'Renova o horizonte e cria o novo lote de visitas na mesma transacao. Conflitos fazem rollback; override exige politica empresarial e justificativa auditada.';

REVOKE ALL ON FUNCTION public.renew_contract_with_visits(uuid, integer, integer, jsonb, text)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.renew_contract_with_visits(uuid, integer, integer, jsonb, text)
  TO authenticated;

COMMIT;
