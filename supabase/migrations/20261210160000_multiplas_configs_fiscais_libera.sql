-- Múltiplas configurações fiscais — M2: libera o 2º emitente.
--
-- Plano: docs/planos/2026-12-10-multiplas-configuracoes-fiscais.md
--
-- PRÉ-CONDIÇÃO: M1 (20261210150000) aplicada, a migration de DF-e por emitente
-- (20261210150100) aplicada, e edges/front que leem/gravam por
-- `fiscal_config_id` JÁ PUBLICADOS. Aplicar antes disso quebra:
--   * upsert por `company_id` em company_fiscal_settings/company_nfe_settings;
--   * ON CONFLICT (company_id, tipo) em dfe_sync_state;
--   * ON CONFLICT (company_id) em company_nfe_settings.
--
-- Troca as unicidades POR EMPRESA por unicidades POR EMITENTE. Nenhuma linha é
-- criada ou apagada: hoje toda empresa tem 1 config, então as unicidades novas
-- são satisfeitas pelos mesmos dados.

BEGIN;

SET LOCAL lock_timeout = '15s';

-- ---------------------------------------------------------------------------
-- 1) company_fiscal_settings: N por empresa, 1 principal
-- ---------------------------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS uq_company_fiscal_settings_one_default
  ON public.company_fiscal_settings (company_id)
  WHERE is_default;

ALTER TABLE public.company_fiscal_settings
  DROP CONSTRAINT IF EXISTS company_fiscal_settings_company_id_key;

-- O upsert por company_id deixou de existir; mover linha de tenant nunca foi
-- uso legítimo.
REVOKE UPDATE (company_id) ON public.company_fiscal_settings FROM authenticated;

-- ---------------------------------------------------------------------------
-- 2) company_nfe_settings / company_nfce_settings: 1 linha por emitente
-- ---------------------------------------------------------------------------
DO $pk$
DECLARE
  v_table text;
BEGIN
  FOREACH v_table IN ARRAY ARRAY['company_nfe_settings', 'company_nfce_settings'] LOOP
    EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS id uuid NOT NULL DEFAULT gen_random_uuid()', v_table);

    IF EXISTS (
      SELECT 1 FROM pg_constraint
       WHERE conrelid = format('public.%I', v_table)::regclass
         AND contype = 'p'
         AND conname = v_table || '_pkey'
         AND pg_get_constraintdef(oid) = 'PRIMARY KEY (company_id)'
    ) THEN
      EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT %I', v_table, v_table || '_pkey');
      EXECUTE format('ALTER TABLE public.%I ADD CONSTRAINT %I PRIMARY KEY (id)', v_table, v_table || '_pkey');
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
       WHERE conrelid = format('public.%I', v_table)::regclass
         AND conname = v_table || '_company_config_uniq'
    ) THEN
      EXECUTE format(
        'ALTER TABLE public.%I ADD CONSTRAINT %I UNIQUE NULLS NOT DISTINCT (company_id, fiscal_config_id)',
        v_table, v_table || '_company_config_uniq'
      );
    END IF;
  END LOOP;
END
$pk$;

-- Bootstrap do rollout de NF-e: abre TODAS as configs da empresa; cria a da
-- principal se ainda não existir. (Antes: ON CONFLICT (company_id).)
CREATE OR REPLACE FUNCTION public.nfe_bootstrap_company(p_company_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_config uuid;
BEGIN
  IF p_company_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.companies company WHERE company.id = p_company_id
  ) THEN
    RETURN false;
  END IF;

  PERFORM pg_advisory_xact_lock(
    hashtextextended('nfe-bootstrap:' || p_company_id::text, 0)
  );

  IF public.company_has_module(p_company_id, 'nfe') IS NOT TRUE THEN
    RETURN false;
  END IF;

  UPDATE public.company_nfe_settings
     SET enabled = true,
         homologation_approved = true,
         production_approved = true
   WHERE company_id = p_company_id;

  v_config := public.get_default_fiscal_config_id(p_company_id);

  IF NOT EXISTS (
    SELECT 1 FROM public.company_nfe_settings
     WHERE company_id = p_company_id
       AND fiscal_config_id IS NOT DISTINCT FROM v_config
  ) THEN
    INSERT INTO public.company_nfe_settings (
      company_id, fiscal_config_id, enabled, homologation_approved, production_approved
    ) VALUES (p_company_id, v_config, true, true, true)
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.nfe_bootstrap_company(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nfe_bootstrap_company(uuid) TO service_role;

-- ---------------------------------------------------------------------------
-- 3) nfe_series: série por emitente
-- ---------------------------------------------------------------------------
ALTER TABLE public.nfe_series DROP CONSTRAINT IF EXISTS nfe_series_company_number_unique;

DO $uk$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.nfe_series'::regclass
       AND conname = 'nfe_series_company_config_number_unique'
  ) THEN
    ALTER TABLE public.nfe_series
      ADD CONSTRAINT nfe_series_company_config_number_unique
      UNIQUE NULLS NOT DISTINCT (company_id, fiscal_config_id, series);
  END IF;
END
$uk$;

-- ---------------------------------------------------------------------------
-- 4) dfe_sync_state: cursor NSU por emitente
-- ---------------------------------------------------------------------------
ALTER TABLE public.dfe_sync_state DROP CONSTRAINT IF EXISTS dfe_sync_state_company_tipo_uniq;

DO $uk2$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.dfe_sync_state'::regclass
       AND conname = 'dfe_sync_state_company_config_tipo_uniq'
  ) THEN
    ALTER TABLE public.dfe_sync_state
      ADD CONSTRAINT dfe_sync_state_company_config_tipo_uniq
      UNIQUE NULLS NOT DISTINCT (company_id, fiscal_config_id, tipo);
  END IF;
END
$uk2$;

-- ---------------------------------------------------------------------------
-- 5) Nenhuma função pode continuar com alvo de conflito antigo
-- ---------------------------------------------------------------------------
DO $guard$
DECLARE
  v_def text;
  v_fn regprocedure;
BEGIN
  FOR v_fn IN
    SELECT p.oid::regprocedure
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.prokind = 'f'
  LOOP
    v_def := pg_get_functiondef(v_fn);
    IF v_def ~* 'INSERT INTO public\.(company_nfe_settings|company_nfce_settings)[^;]*ON CONFLICT \(company_id\)'
       OR v_def ~* 'INSERT INTO public\.dfe_sync_state[^;]*ON CONFLICT \(company_id, ?tipo\)'
       OR v_def ~* 'INSERT INTO public\.nfe_series[^;]*ON CONFLICT \(company_id, ?series\)'
       OR v_def ~* 'INSERT INTO public\.company_fiscal_settings[^;]*ON CONFLICT \(company_id\)' THEN
      RAISE EXCEPTION 'Função % ainda usa alvo de conflito por empresa; migre antes da M2.', v_fn;
    END IF;
  END LOOP;
END
$guard$;

COMMIT;
