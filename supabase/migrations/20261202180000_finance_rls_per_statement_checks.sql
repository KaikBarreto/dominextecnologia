-- Leitura do Financeiro: checagens do usuario uma vez por consulta, nao por linha.
--
-- Sintoma (V Sabrina, 02/12/2026): salvar uma conta a pagar ficava ~20 s em
-- "Criando...". O cliente recarrega a lista inteira de lancamentos depois de
-- gravar, e cada pagina de 1000 linhas levava ~5 s no servidor.
--
-- Causa: as policies de leitura chamavam, PARA CADA LINHA, funcoes cujo
-- resultado depende so do usuario (empresa, perfil ativo, assinatura, modulo
-- PDV, permissoes). Com 3.197 lancamentos, ~95% do tempo era repeticao dessas
-- checagens; a parte que realmente depende da linha (vinculo com caixa) custava
-- 0,1 s para todas as linhas.
--
-- Correcao: mesma regra de quem ve o que, avaliada de outro jeito.
--   1. Valores que dependem so do usuario entram como subselect escalar
--      `(SELECT ...)`, que o PostgreSQL calcula uma unica vez por comando.
--   2. Linha de outra empresa e descartada pela comparacao de company_id, sem
--      chamar funcao (as funcoes antigas ja devolviam FALSE nesse caso).
--   3. Lancamento "geral" (sem nenhum vinculo possivel com caixa do PDV) usa a
--      decisao da PROPRIA can_read_financial_transaction_row_current_user_v4,
--      calculada uma vez com os mesmos argumentos que uma linha geral produz.
--      Lancamento com vinculo de caixa continua avaliado linha a linha pela v4,
--      sem nenhuma mudanca.
--
-- Nada muda em INSERT/UPDATE/DELETE de lancamentos nem na v4. A equivalencia
-- foi conferida em producao antes da aplicacao: para cada usuario da base, o
-- predicado antigo e o novo deram o mesmo resultado em todas as linhas de
-- financial_transactions, financial_accounts e customers.
--
-- Rollback: reaplicar as expressoes antigas, listadas no fim deste arquivo.

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Linha "geral": nao e do PDV, nao tem sessao de caixa e nenhuma ordem de
--    compra aponta para ela. Para essas linhas,
--    pdv_resolve_financial_cash_context_internal_v5 sempre devolve
--    (is_cash_bound = false, cash_session_id = NULL, context_valid = true), e
--    a decisao da v4 passa a depender apenas do usuario.
--
--    SECURITY DEFINER porque o vinculo em compra_ordens precisa ser enxergado
--    independentemente da RLS de compras do usuario, igual ao helper interno.
--    Presa ao auth.uid(): para empresa que nao e a do usuario devolve FALSE, e
--    a policy cai na v4, que tambem nega. Nao serve para sondar outro tenant.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.finance_tx_is_general_row_current_user_v1(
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
BEGIN
  IF p_origin IS NOT DISTINCT FROM 'pdv' OR p_pdv_cash_session_id IS NOT NULL THEN
    RETURN FALSE;
  END IF;

  IF p_company_id IS DISTINCT FROM public.get_user_company_id(auth.uid()) THEN
    RETURN FALSE;
  END IF;

  -- Mesma consulta do helper v5: o vinculo financeiro da OC e buscado so pelo
  -- ID do lancamento. Havendo qualquer vinculo, a linha deixa de ser "geral" e
  -- volta para a avaliacao completa da v4.
  RETURN NOT EXISTS (
    SELECT 1
      FROM public.compra_ordens orders
     WHERE orders.financial_transaction_id = p_transaction_id
  );
END
$fn$;

REVOKE ALL ON FUNCTION public.finance_tx_is_general_row_current_user_v1(uuid, uuid, text, uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.finance_tx_is_general_row_current_user_v1(uuid, uuid, text, uuid)
  TO authenticated, service_role;

COMMENT ON FUNCTION public.finance_tx_is_general_row_current_user_v1(uuid, uuid, text, uuid) IS
  'Usada so pela policy de leitura de financial_transactions: TRUE quando o lancamento da empresa do usuario nao tem vinculo possivel com caixa do PDV.';

-- ---------------------------------------------------------------------------
-- 2. financial_transactions: leitura.
--    Antes:
--      is_super_admin(auth.uid())
--      OR (tenant_subscription_allows_access(company_id)
--          AND can_read_financial_transaction_row_current_user_v4(
--                company_id, id, origin, pdv_cash_session_id))
-- ---------------------------------------------------------------------------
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
          -- Decisao da v4 para uma linha geral da empresa do usuario. ID, origem
          -- e sessao nulos reproduzem exatamente o contexto de uma linha geral.
          THEN (SELECT public.can_read_financial_transaction_row_current_user_v4(
                  (SELECT public.get_user_company_id(auth.uid())),
                  NULL::uuid, NULL::text, NULL::uuid))
        ELSE public.can_read_financial_transaction_row_current_user_v4(
               company_id, id, origin, pdv_cash_session_id)
      END
    )
  );

-- ---------------------------------------------------------------------------
-- 3. Plano permite Financeiro (restritiva, todos os comandos).
--    Antes: company_plan_allows_product_area(company_id, 'finance').
--    A funcao so libera empresa alheia para super admin ou service_role; para
--    os demais, linha de outra empresa e negada sem chamar a funcao.
-- ---------------------------------------------------------------------------
ALTER POLICY "Subscription plan allows finance"
  ON public.financial_transactions
  USING (
    CASE
      WHEN company_id = (SELECT public.get_user_company_id(auth.uid()))
        THEN (SELECT public.company_plan_allows_product_area(
                (SELECT public.get_user_company_id(auth.uid())), 'finance'))
      WHEN (SELECT public.is_super_admin(auth.uid()))
           OR (SELECT auth.role()) = 'service_role'
        THEN public.company_plan_allows_product_area(company_id, 'finance')
      ELSE false
    END
  )
  WITH CHECK (
    CASE
      WHEN company_id = (SELECT public.get_user_company_id(auth.uid()))
        THEN (SELECT public.company_plan_allows_product_area(
                (SELECT public.get_user_company_id(auth.uid())), 'finance'))
      WHEN (SELECT public.is_super_admin(auth.uid()))
           OR (SELECT auth.role()) = 'service_role'
        THEN public.company_plan_allows_product_area(company_id, 'finance')
      ELSE false
    END
  );

ALTER POLICY "Subscription plan allows finance"
  ON public.financial_accounts
  USING (
    CASE
      WHEN company_id = (SELECT public.get_user_company_id(auth.uid()))
        THEN (SELECT public.company_plan_allows_product_area(
                (SELECT public.get_user_company_id(auth.uid())), 'finance'))
      WHEN (SELECT public.is_super_admin(auth.uid()))
           OR (SELECT auth.role()) = 'service_role'
        THEN public.company_plan_allows_product_area(company_id, 'finance')
      ELSE false
    END
  )
  WITH CHECK (
    CASE
      WHEN company_id = (SELECT public.get_user_company_id(auth.uid()))
        THEN (SELECT public.company_plan_allows_product_area(
                (SELECT public.get_user_company_id(auth.uid())), 'finance'))
      WHEN (SELECT public.is_super_admin(auth.uid()))
           OR (SELECT auth.role()) = 'service_role'
        THEN public.company_plan_allows_product_area(company_id, 'finance')
      ELSE false
    END
  );

-- ---------------------------------------------------------------------------
-- 4. financial_accounts: a conta vem embutida em cada linha da lista de
--    lancamentos, entao a policy rodava mil vezes por pagina.
--    Antes (USING e WITH CHECK):
--      company_id = get_user_company_id(auth.uid())
--      AND can_manage_bank_accounts(auth.uid())
-- ---------------------------------------------------------------------------
ALTER POLICY "Bank managers can manage own company accounts"
  ON public.financial_accounts
  USING (
    company_id = (SELECT public.get_user_company_id(auth.uid()))
    AND (SELECT public.can_manage_bank_accounts(auth.uid()))
  )
  WITH CHECK (
    company_id = (SELECT public.get_user_company_id(auth.uid()))
    AND (SELECT public.can_manage_bank_accounts(auth.uid()))
  );

-- ---------------------------------------------------------------------------
-- 5. customers: o cliente tambem vem embutido em cada linha da lista.
--    Antes:
--      (SELECT is_super_admin(auth.uid()))
--      OR (company_id = (SELECT get_user_company_id(auth.uid()))
--          AND tenant_subscription_allows_access(company_id))
-- ---------------------------------------------------------------------------
ALTER POLICY "Users view entitled own company customers"
  ON public.customers
  USING (
    (SELECT public.is_super_admin(auth.uid()))
    OR (
      company_id = (SELECT public.get_user_company_id(auth.uid()))
      AND (SELECT public.tenant_subscription_allows_access(
             (SELECT public.get_user_company_id(auth.uid()))))
    )
  );

COMMIT;

NOTIFY pgrst, 'reload schema';

-- ---------------------------------------------------------------------------
-- ROLLBACK (rodar manualmente se precisar voltar ao comportamento anterior):
--
-- BEGIN;
-- ALTER POLICY "Scoped financial transaction reads v3" ON public.financial_transactions
--   USING (public.is_super_admin(auth.uid())
--          OR (public.tenant_subscription_allows_access(company_id)
--              AND public.can_read_financial_transaction_row_current_user_v4(
--                    company_id, id, origin, pdv_cash_session_id)));
-- ALTER POLICY "Subscription plan allows finance" ON public.financial_transactions
--   USING (public.company_plan_allows_product_area(company_id, 'finance'))
--   WITH CHECK (public.company_plan_allows_product_area(company_id, 'finance'));
-- ALTER POLICY "Subscription plan allows finance" ON public.financial_accounts
--   USING (public.company_plan_allows_product_area(company_id, 'finance'))
--   WITH CHECK (public.company_plan_allows_product_area(company_id, 'finance'));
-- ALTER POLICY "Bank managers can manage own company accounts" ON public.financial_accounts
--   USING (company_id = public.get_user_company_id(auth.uid())
--          AND public.can_manage_bank_accounts(auth.uid()))
--   WITH CHECK (company_id = public.get_user_company_id(auth.uid())
--               AND public.can_manage_bank_accounts(auth.uid()));
-- ALTER POLICY "Users view entitled own company customers" ON public.customers
--   USING ((SELECT public.is_super_admin(auth.uid()))
--          OR (company_id = (SELECT public.get_user_company_id(auth.uid()))
--              AND public.tenant_subscription_allows_access(company_id)));
-- DROP FUNCTION IF EXISTS public.finance_tx_is_general_row_current_user_v1(uuid, uuid, text, uuid);
-- COMMIT;
-- ---------------------------------------------------------------------------
