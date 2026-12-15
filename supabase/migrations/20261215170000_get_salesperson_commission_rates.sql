-- ============================================================================
-- RPC de leitura da taxa de comissão do vendedor (pro painel master)
-- ----------------------------------------------------------------------------
-- QUEM PEDIU / QUANDO: Tech Lead, 2026-12-15, fechando o 4º ponto da régua de
-- comissão (o front). Complementa 20261215160000_commission_rate_per_salesperson.sql,
-- que criou salespeople.commission_rate_monthly / commission_rate_yearly.
--
-- POR QUE UMA RPC E NÃO A VIEW: a tela "Registrar Venda" precisa da taxa do
-- closer selecionado, mas a view public.salespeople_basic — que é o que a UI do
-- admin consome — É DELIBERADAMENTE SEM COMISSÃO. O COMMENT dela diz:
--   'Projecao de public.salespeople SEM colunas sensiveis (comissao, documentos,
--    dados bancarios)'
-- (migration 20261002120000_salesperson_daily_activity.sql, linhas 100-138).
-- Essa régua está mantida: a view NÃO foi tocada. Em vez de alargar a projeção
-- pública, expomos só o que a tela precisa, por um canal com autorização
-- explícita e auditável.
--
-- AUTORIZAÇÃO (dentro da função, porque DEFINER bypassa RLS):
--   is_admin_user(auth.uid()) = is_super_admin OR tem qualquer admin_permission.
--   É EXATAMENTE o mesmo público que já lê a policy "Admin users can view
--   salespeople" e que já vê a comissão CALCULADA na tela de vendas — então
--   não há superfície nova de vazamento, só a taxa que gerou aquele número.
--   Quem não é admin leva exceção, não uma resposta vazia (resposta vazia vira
--   bug silencioso na UI; exceção aparece).
--
-- FALLBACK 0.50 / 0.20 quando o vendedor não existe: a tela NUNCA pode mostrar
-- zero por engano (um zero na tela vira promessa errada pro vendedor). Mesmo
-- fallback das 2 RPCs do motor e da edge asaas-webhook — os quatro pontos têm
-- que bater.
--
-- ESCRITA CONTINUA PROIBIDA: esta RPC é STABLE e só lê. Alterar as taxas segue
-- sendo privilégio do master, via trg_salespeople_commission_rate_master_only.
--
-- Idempotente: CREATE OR REPLACE + REVOKE/GRANT. Sem mudança de schema; só o
-- bloco Functions de types.ts precisa acompanhar.
-- ============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.get_salesperson_commission_rates(p_salesperson_id uuid)
RETURNS TABLE (commission_rate_monthly numeric, commission_rate_yearly numeric)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
BEGIN
  -- Gate explícito: DEFINER bypassa a RLS de salespeople, então a autorização
  -- mora aqui. Mesmo público da policy "Admin users can view salespeople".
  IF NOT public.is_admin_user(auth.uid()) THEN
    RAISE EXCEPTION 'acesso_negado'
      USING HINT = 'Apenas usuários do painel administrativo podem ler a taxa de comissão.';
  END IF;

  -- Referências qualificadas (s.*) de propósito: os OUT params têm o MESMO nome
  -- das colunas, e sem o alias o plpgsql resolveria pela variável (ambiguidade).
  RETURN QUERY
  SELECT COALESCE(s.commission_rate_monthly, 0.50)::numeric,
         COALESCE(s.commission_rate_yearly, 0.20)::numeric
    FROM public.salespeople s
   WHERE s.id = p_salesperson_id;

  -- RETURN QUERY seta FOUND. Vendedor inexistente -> fallback, nunca vazio.
  IF NOT FOUND THEN
    RETURN QUERY SELECT 0.50::numeric, 0.20::numeric;
  END IF;
END $fn$;

COMMENT ON FUNCTION public.get_salesperson_commission_rates(uuid) IS
  'Taxa de comissão (fração: 0.50 = 50%) do vendedor informado, pro painel master. Existe porque a view salespeople_basic é deliberadamente SEM comissão. Exige is_admin_user(auth.uid()); vendedor inexistente devolve o fallback 0.50/0.20. Somente leitura. Tech Lead 2026-12-15.';

-- Defesa em profundidade igual à da view salespeople_basic: o default ACL do
-- schema public concede EXECUTE a PUBLIC (logo, a anon também). Revogamos e
-- concedemos nominalmente. service_role recebe EXECUTE por simetria com o resto
-- do motor, MAS o gate interno continua valendo: chamada de service_role sem JWT
-- de usuário tem auth.uid() NULL -> 'acesso_negado'. O backend que precisa da
-- taxa lê a tabela direto (service_role já bypassa RLS) — ver asaas-webhook.
REVOKE ALL ON FUNCTION public.get_salesperson_commission_rates(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_salesperson_commission_rates(uuid) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- Validação: aborta se a RPC nasceu sem gate, sem fallback, ou se a view
-- sensível foi contaminada com as colunas de comissão.
-- ----------------------------------------------------------------------------
DO $validate$
DECLARE
  v_src  text;
  v_acl  text;
  v_view text;
BEGIN
  SELECT p.prosrc, p.proacl::text
    INTO v_src, v_acl
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.proname = 'get_salesperson_commission_rates';

  IF v_src IS NULL THEN
    RAISE EXCEPTION 'get_salesperson_commission_rates não foi criada';
  END IF;
  IF v_src !~ 'is_admin_user' THEN
    RAISE EXCEPTION 'get_salesperson_commission_rates nasceu SEM gate de autorização';
  END IF;
  IF v_src !~ '0\.50' OR v_src !~ '0\.20' THEN
    RAISE EXCEPTION 'fallback 0.50/0.20 ausente em get_salesperson_commission_rates';
  END IF;
  IF v_acl ~ 'anon=' THEN
    RAISE EXCEPTION 'anon ficou com EXECUTE em get_salesperson_commission_rates';
  END IF;

  -- A view sensível continua sem comissão (régua de 20261002120000).
  SELECT pg_get_viewdef('public.salespeople_basic'::regclass, true) INTO v_view;
  IF v_view ~ 'commission_rate' THEN
    RAISE EXCEPTION 'salespeople_basic foi contaminada com coluna de comissão — a view é sem dado sensível';
  END IF;

  RAISE NOTICE 'RPC de taxa OK: gate is_admin_user, fallback 0.50/0.20, anon sem EXECUTE, salespeople_basic intacta.';
END $validate$;

COMMIT;

-- ============================================================================
-- ROLLBACK (comentado):
--   DROP FUNCTION IF EXISTS public.get_salesperson_commission_rates(uuid);
-- Nada mais a desfazer — a função é só leitura.
-- ============================================================================
