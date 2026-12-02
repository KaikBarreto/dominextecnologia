-- Consolida o dinheiro fisico em uma unica conta sistemica por empresa.
--
-- A conta representa todo o numerario da empresa. O PDV apenas separa em
-- custodia a parcela que esta em cada caixa aberto; ele nao cria outra conta
-- financeira. Por isso a conta nao e um cadastro administravel pelo cliente.

BEGIN;

SET LOCAL lock_timeout = '15s';
SET LOCAL statement_timeout = '180s';

-- Empresas antigas sem conta fisica passam a ter a conta sistemica.
INSERT INTO public.financial_accounts (
  company_id,
  name,
  type,
  initial_balance,
  color,
  icon,
  is_active,
  is_cash_account,
  sort_order
)
SELECT
  company.id,
  'Dinheiro em espécie / Cofre',
  'caixa',
  0,
  '#10b981',
  'Wallet',
  true,
  true,
  0
FROM public.companies company
WHERE NOT EXISTS (
  SELECT 1
  FROM public.financial_accounts account
  WHERE account.company_id = company.id
    AND account.type = 'caixa'
);

-- A conta configurada no PDV vence. Sem configuracao, nomes historicamente
-- sistemicos vencem nomes livres (inclusive banco classificado como caixa por
-- engano). Os criterios finais tornam a escolha deterministica.
CREATE TEMP TABLE cash_account_canonical ON COMMIT DROP AS
SELECT
  company.id AS company_id,
  candidate.id AS canonical_id
FROM public.companies company
LEFT JOIN public.company_settings settings
  ON settings.company_id = company.id
CROSS JOIN LATERAL (
  SELECT account.id
  FROM public.financial_accounts account
  WHERE account.company_id = company.id
    AND account.type = 'caixa'
  ORDER BY
    (account.id = settings.pdv_cash_account_id) DESC,
    (lower(btrim(account.name)) IN (
      'caixa',
      'caixa geral',
      'dinheiro em espécie',
      'dinheiro em especie',
      'dinheiro em espécie / cofre',
      'dinheiro em especie / cofre'
    )) DESC,
    account.is_active DESC,
    account.sort_order NULLS LAST,
    account.created_at,
    account.id
  LIMIT 1
) candidate;

CREATE UNIQUE INDEX cash_account_canonical_company_uq
  ON cash_account_canonical (company_id);
CREATE UNIQUE INDEX cash_account_canonical_account_uq
  ON cash_account_canonical (canonical_id);

CREATE TEMP TABLE cash_account_remap ON COMMIT DROP AS
SELECT
  account.company_id,
  account.id AS old_id,
  canonical.canonical_id AS new_id
FROM public.financial_accounts account
JOIN cash_account_canonical canonical
  ON canonical.company_id = account.company_id
WHERE account.type = 'caixa'
  AND account.id <> canonical.canonical_id;

CREATE UNIQUE INDEX cash_account_remap_old_uq
  ON cash_account_remap (old_id);

-- A consolidacao nao pode escolher silenciosamente qual registro manter se
-- duas contas fisicas tiverem chaves naturais iguais em tabelas conciliadas.
DO $collision_guard$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.bank_statement_imports import
    JOIN public.financial_accounts account ON account.id = import.account_id
    WHERE account.type = 'caixa'
      AND import.file_hash IS NOT NULL
    GROUP BY import.company_id, import.file_hash
    HAVING count(DISTINCT import.account_id) > 1
  ) THEN
    RAISE EXCEPTION
      'Contas fisicas possuem importacoes bancarias com o mesmo arquivo; consolide os registros antes desta migration.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.bank_statement_entries entry
    JOIN public.financial_accounts account ON account.id = entry.account_id
    WHERE account.type = 'caixa'
      AND entry.dedup_key IS NOT NULL
    GROUP BY account.company_id, entry.dedup_key
    HAVING count(DISTINCT entry.account_id) > 1
  ) THEN
    RAISE EXCEPTION
      'Contas fisicas possuem extratos com a mesma chave de deduplicacao; consolide os registros antes desta migration.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.credit_card_bills bill
    JOIN public.financial_accounts account ON account.id = bill.account_id
    WHERE account.type = 'caixa'
      AND bill.reference_month IS NOT NULL
    GROUP BY account.company_id, bill.reference_month
    HAVING count(DISTINCT bill.account_id) > 1
  ) THEN
    RAISE EXCEPTION
      'Contas fisicas possuem faturas no mesmo mes de referencia; consolide os registros antes desta migration.';
  END IF;
END
$collision_guard$;

-- Migra todos os relacionamentos atualmente ligados a financial_accounts.
UPDATE public.financial_transactions target
SET account_id = remap.new_id
FROM cash_account_remap remap
WHERE target.account_id = remap.old_id;

UPDATE public.bank_statement_imports target
SET account_id = remap.new_id
FROM cash_account_remap remap
WHERE target.account_id = remap.old_id;

UPDATE public.bank_statement_entries target
SET account_id = remap.new_id
FROM cash_account_remap remap
WHERE target.account_id = remap.old_id;

UPDATE public.credit_card_bills target
SET account_id = remap.new_id
FROM cash_account_remap remap
WHERE target.account_id = remap.old_id;

UPDATE public.pdv_cash_sessions target
SET cash_account_id = remap.new_id
FROM cash_account_remap remap
WHERE target.cash_account_id = remap.old_id;

UPDATE public.pdv_cash_custody_entries target
SET cash_account_id = remap.new_id
FROM cash_account_remap remap
WHERE target.cash_account_id = remap.old_id;

UPDATE public.pdv_cash_movements target
SET to_account_id = remap.new_id
FROM cash_account_remap remap
WHERE target.to_account_id = remap.old_id;

UPDATE public.pdv_order_payments target
SET financial_account_id = remap.new_id
FROM cash_account_remap remap
WHERE target.financial_account_id = remap.old_id;

UPDATE public.pdv_card_settlement_details target
SET bank_account_id = remap.new_id
FROM cash_account_remap remap
WHERE target.bank_account_id = remap.old_id;

UPDATE public.tenant_charge_batches target
SET finance_account_id = remap.new_id
FROM cash_account_remap remap
WHERE target.finance_account_id = remap.old_id;

UPDATE public.tenant_payment_accounts target
SET default_finance_account_id = remap.new_id
FROM cash_account_remap remap
WHERE target.default_finance_account_id = remap.old_id;

-- O PDV sempre aponta para a conta sistemica, mesmo em empresas que nunca
-- haviam escolhido uma conta nas configuracoes.
UPDATE public.company_settings settings
SET pdv_cash_account_id = canonical.canonical_id
FROM cash_account_canonical canonical
WHERE settings.company_id = canonical.company_id
  AND settings.pdv_cash_account_id IS DISTINCT FROM canonical.canonical_id;

-- Preserva o saldo inicial total das contas consolidadas. O trigger existente
-- impede alterar initial_balance depois do primeiro uso; a excecao e limitada
-- a esta transacao de migration e o trigger e reativado antes do COMMIT.
ALTER TABLE public.financial_accounts
  DISABLE TRIGGER tg_zz_pdv_financial_account_treasury_v2;

WITH totals AS (
  SELECT
    canonical.canonical_id,
    sum(account.initial_balance) AS initial_balance
  FROM cash_account_canonical canonical
  JOIN public.financial_accounts account
    ON account.company_id = canonical.company_id
   AND account.type = 'caixa'
  GROUP BY canonical.canonical_id
)
UPDATE public.financial_accounts account
SET
  name = 'Dinheiro em espécie / Cofre',
  initial_balance = totals.initial_balance,
  color = '#10b981',
  icon = 'Wallet',
  is_active = true,
  is_cash_account = true,
  sort_order = 0,
  updated_at = now()
FROM totals
WHERE account.id = totals.canonical_id;

ALTER TABLE public.financial_accounts
  ENABLE TRIGGER tg_zz_pdv_financial_account_treasury_v2;

DELETE FROM public.financial_accounts account
USING cash_account_remap remap
WHERE account.id = remap.old_id;

CREATE UNIQUE INDEX IF NOT EXISTS financial_accounts_one_cash_per_company_uq
  ON public.financial_accounts (company_id)
  WHERE type = 'caixa';

-- O cliente pode administrar bancos e cartoes. A conta fisica e infraestrutura
-- do financeiro/PDV e so pode ser mantida por rotinas internas ou service_role.
CREATE OR REPLACE FUNCTION public.guard_system_cash_account_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $function$
BEGIN
  IF current_user <> 'authenticated' THEN
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
  END IF;

  IF (TG_OP = 'INSERT' AND NEW.type = 'caixa')
     OR (TG_OP = 'UPDATE' AND (OLD.type = 'caixa' OR NEW.type = 'caixa'))
     OR (TG_OP = 'DELETE' AND OLD.type = 'caixa') THEN
    RAISE EXCEPTION
      'A conta Dinheiro em espécie / Cofre é sistêmica e não pode ser cadastrada, editada ou excluída.'
      USING ERRCODE = '42501', DETAIL = 'code=system_cash_account_immutable';
  END IF;

  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END
$function$;

REVOKE ALL ON FUNCTION public.guard_system_cash_account_mutation()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_guard_system_cash_account_mutation
  ON public.financial_accounts;
CREATE TRIGGER trg_guard_system_cash_account_mutation
  BEFORE INSERT OR UPDATE OR DELETE ON public.financial_accounts
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_system_cash_account_mutation();

CREATE OR REPLACE FUNCTION public.pdv_get_cash_account_setting_v2()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_context record;
  v_account record;
BEGIN
  SELECT * INTO v_context
  FROM public.pdv_counter_context_v2('screen:pdv_settings', NULL, false);

  SELECT account.id, account.name
  INTO v_account
  FROM public.financial_accounts account
  WHERE account.company_id = v_context.company_id
    AND account.type = 'caixa'
    AND account.is_active IS TRUE;

  RETURN jsonb_build_object(
    'selected_account', CASE
      WHEN v_account.id IS NULL THEN NULL
      ELSE jsonb_build_object('id', v_account.id, 'name', v_account.name)
    END,
    'accounts', CASE
      WHEN v_account.id IS NULL THEN '[]'::jsonb
      ELSE jsonb_build_array(
        jsonb_build_object('id', v_account.id, 'name', v_account.name)
      )
    END,
    'open_sessions', (
      SELECT count(*)
      FROM public.pdv_cash_sessions session
      WHERE session.company_id = v_context.company_id
        AND session.status = 'aberta'
    )
  );
END
$function$;

CREATE OR REPLACE FUNCTION public.pdv_save_cash_account_setting_v2(
  p_cash_account_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_context record;
  v_account record;
BEGIN
  SELECT * INTO v_context
  FROM public.pdv_counter_context_v2(
    'screen:pdv_settings',
    'fn:manage_pdv_settings',
    false
  );

  SELECT account.id, account.name
  INTO v_account
  FROM public.financial_accounts account
  WHERE account.company_id = v_context.company_id
    AND account.type = 'caixa'
    AND account.is_active IS TRUE;

  IF v_account.id IS NULL THEN
    RAISE EXCEPTION 'A conta sistêmica de dinheiro não foi encontrada.'
      USING ERRCODE = 'P0002', DETAIL = 'code=system_cash_account_not_found';
  END IF;

  IF p_cash_account_id IS DISTINCT FROM v_account.id THEN
    RAISE EXCEPTION 'A conta de dinheiro do PDV é fixa e não pode ser trocada.'
      USING ERRCODE = '42501', DETAIL = 'code=system_cash_account_fixed';
  END IF;

  RETURN jsonb_build_object('id', v_account.id, 'name', v_account.name);
END
$function$;

REVOKE ALL ON FUNCTION public.pdv_get_cash_account_setting_v2()
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pdv_get_cash_account_setting_v2()
  TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.pdv_save_cash_account_setting_v2(uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pdv_save_cash_account_setting_v2(uuid)
  TO authenticated, service_role;

-- Novas empresas sempre recebem a conta fisica, mesmo se outro trigger tiver
-- criado primeiro uma conta bancaria. A conta bancaria inicial continua sendo
-- criada apenas quando ainda nao existe nenhuma.
CREATE OR REPLACE FUNCTION public.seed_default_financial_accounts_on_company_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.financial_accounts account
    WHERE account.company_id = NEW.id
      AND account.type = 'caixa'
  ) THEN
    INSERT INTO public.financial_accounts (
      company_id, name, type, initial_balance, is_active,
      is_cash_account, sort_order, color, icon
    ) VALUES (
      NEW.id, 'Dinheiro em espécie / Cofre', 'caixa', 0, true,
      true, 0, '#10b981', 'Wallet'
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.financial_accounts account
    WHERE account.company_id = NEW.id
      AND account.type = 'banco'
  ) THEN
    INSERT INTO public.financial_accounts (
      company_id, name, type, initial_balance, is_active,
      is_cash_account, sort_order, color, icon
    ) VALUES (
      NEW.id, 'Conta Principal', 'banco', 0, true,
      true, 1, '#3b82f6', 'Landmark'
    );
  END IF;

  RETURN NEW;
END
$function$;

REVOKE ALL ON FUNCTION public.seed_default_financial_accounts_on_company_insert()
  FROM PUBLIC, anon, authenticated;

-- Preserva as definicoes vivas, que receberam endurecimentos em migrations
-- posteriores, e altera somente o literal usado ao provisionar a conta.
DO $normalize_bootstrap_name$
DECLARE
  definition text;
BEGIN
  SELECT pg_get_functiondef('public.pdv_bootstrap_company(uuid)'::regprocedure)
  INTO definition;

  IF position('PDV_BOOTSTRAP_RETAIL_STOCK_V1' IN definition) = 0
     OR position('pdv_default_stock_id' IN definition) = 0
     OR position('stock_binding_mode' IN definition) = 0 THEN
    RAISE EXCEPTION
      'O bootstrap do PDV mudou; revise a conta sistêmica sem remover suas proteções.';
  END IF;

  IF position('''Dinheiro em espécie / Cofre''' IN definition) > 0 THEN
    NULL;
  ELSIF position('''Dinheiro em espécie''' IN definition) > 0 THEN
    EXECUTE replace(
      definition,
      '''Dinheiro em espécie''',
      '''Dinheiro em espécie / Cofre'''
    );
  ELSIF position('''Caixa Geral''' IN definition) > 0 THEN
    EXECUTE replace(
      definition,
      '''Caixa Geral''',
      '''Dinheiro em espécie / Cofre'''
    );
  ELSE
    RAISE EXCEPTION
      'O nome provisionado pelo bootstrap do PDV não foi reconhecido.';
  END IF;
END
$normalize_bootstrap_name$;

DO $normalize_reset_name$
DECLARE
  definition text;
BEGIN
  SELECT pg_get_functiondef(
    'public.reset_system_step(uuid,text,uuid)'::regprocedure
  ) INTO definition;

  IF position('financial_movements' IN definition) = 0
     OR position('pdv_cash_account_repointed' IN definition) = 0 THEN
    RAISE EXCEPTION
      'O reset financeiro mudou; revise a recriação da conta sistêmica.';
  END IF;

  IF position('''Dinheiro em espécie / Cofre''' IN definition) > 0 THEN
    NULL;
  ELSIF position('''Dinheiro em espécie''' IN definition) > 0 THEN
    EXECUTE replace(
      definition,
      '''Dinheiro em espécie''',
      '''Dinheiro em espécie / Cofre'''
    );
  ELSIF position('''Caixa Geral''' IN definition) > 0 THEN
    EXECUTE replace(
      definition,
      '''Caixa Geral''',
      '''Dinheiro em espécie / Cofre'''
    );
  ELSE
    RAISE EXCEPTION
      'O nome recriado pelo reset financeiro não foi reconhecido.';
  END IF;
END
$normalize_reset_name$;

DO $verify_single_cash_account$
DECLARE
  invalid_company_count integer;
  invalid_setting_count integer;
BEGIN
  SELECT count(*)
  INTO invalid_company_count
  FROM (
    SELECT company.id
    FROM public.companies company
    LEFT JOIN public.financial_accounts account
      ON account.company_id = company.id
     AND account.type = 'caixa'
    GROUP BY company.id
    HAVING count(account.id) <> 1
       OR min(account.name) <> 'Dinheiro em espécie / Cofre'
       OR bool_and(account.is_active) IS NOT TRUE
  ) invalid;

  IF invalid_company_count <> 0 THEN
    RAISE EXCEPTION
      'Consolidação incompleta: % empresa(s) sem a conta sistêmica única.',
      invalid_company_count;
  END IF;

  SELECT count(*)
  INTO invalid_setting_count
  FROM public.company_settings settings
  LEFT JOIN public.financial_accounts account
    ON account.id = settings.pdv_cash_account_id
   AND account.company_id = settings.company_id
   AND account.type = 'caixa'
  WHERE settings.company_id IS NOT NULL
    AND account.id IS NULL;

  IF invalid_setting_count <> 0 THEN
    RAISE EXCEPTION
      'Consolidação incompleta: % configuração(ões) de PDV sem conta sistêmica.',
      invalid_setting_count;
  END IF;
END
$verify_single_cash_account$;

COMMENT ON INDEX public.financial_accounts_one_cash_per_company_uq IS
  'Garante uma única conta sistêmica de dinheiro físico por empresa.';
COMMENT ON FUNCTION public.guard_system_cash_account_mutation() IS
  'Bloqueia CRUD autenticado da conta sistêmica; bancos e cartões continuam administráveis.';
COMMENT ON FUNCTION public.pdv_get_cash_account_setting_v2() IS
  'Retorna a conta sistêmica única de dinheiro físico usada pelo financeiro e pelo PDV.';
COMMENT ON FUNCTION public.pdv_save_cash_account_setting_v2(uuid) IS
  'Compatibilidade: valida a conta sistêmica fixa e rejeita qualquer tentativa de troca.';
COMMENT ON FUNCTION public.seed_default_financial_accounts_on_company_insert() IS
  'Garante conta sistêmica de dinheiro físico e conta bancária inicial para toda nova empresa.';

COMMIT;
