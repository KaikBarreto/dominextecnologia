-- ============================================================================
-- Comissão de vendedor: a TAXA deixa de ser constante no motor e passa a ser
-- CONFIGURÁVEL POR VENDEDOR, na ficha dele (public.salespeople).
-- ----------------------------------------------------------------------------
-- QUEM PEDIU / QUANDO: CEO, 2026-12-15 (mesma data da migration anterior
-- 20261215120000_commission_rule_monthly_50.sql, que baixou o mensal de 1.00
-- para 0.50 — esta aqui substitui aquela constante por configuração).
--
-- O QUE MUDA:
--   - public.salespeople ganha commission_rate_monthly (default 0.50) e
--     commission_rate_yearly (default 0.20), guardadas como FRAÇÃO (0.50 = 50%)
--     pra casar 1:1 com o motor, que multiplica a base pela taxa.
--   - As duas RPCs de comissão (register_manual_company_payment e
--     record_subscription_first_sale_attribution) passam a LER a taxa da ficha
--     do CLOSER em vez de usar a constante. Mesma troca em
--     supabase/functions/asaas-webhook/index.ts (deployada no mesmo lote).
--   - Só o master (super_admin) pode alterar as duas colunas de taxa — trigger
--     BEFORE UPDATE, ver seção 3.
--
-- O QUE NÃO MUDA:
--   - split closer/SDR 80/20 (centavo-safe: closer arredonda, SDR leva o resto)
--   - "só a 1ª venda da empresa gera comissão"
--   - guarda "afiliado zera vendedor" (affiliate_id != null => sem comissão)
--   - base de comissão = subscription_value efetivo, fallback no valor pago
--   - status 'pending_work' pra lead self-service ainda não trabalhado
--
-- POR QUÊ FRAÇÃO E NÃO PERCENTUAL (50 em vez de 0.50): o motor faz
-- base * taxa. Guardar 50 exigiria /100 em TRÊS lugares (2 RPCs + edge) e um
-- deles ia esquecer — pagaria 50x. CHECK (>=0 e <=1) torna o engano visível
-- na escrita, não na folha de pagamento.
--
-- FALLBACK 0.50/0.20: se a ficha do closer não for resolvível (apagada, ou
-- salesperson_id apontando pra lugar nenhum) o motor cai na régua antiga em vez
-- de pagar 0. Comissão faltando é reclamação silenciosa; é melhor o valor
-- conhecido do que zero.
--
-- PROCEDÊNCIA DO CORPO DAS RPCs: extraído do BANCO via pg_get_functiondef em
-- 2026-12-15 e conferido byte-a-byte contra a migration 20261215120000
-- (IDÊNTICO). Só o trecho da taxa e os comentários foram tocados. SECURITY
-- DEFINER, search_path e ACLs preservados exatamente como estavam.
--
-- Idempotente: ADD COLUMN IF NOT EXISTS, DROP CONSTRAINT/TRIGGER IF EXISTS
-- antes de criar, CREATE OR REPLACE nas funções, backfill por id (UPDATE).
-- Mudança de schema => types.ts regenerado no mesmo lote.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1) Colunas de taxa na ficha do vendedor
-- ----------------------------------------------------------------------------
ALTER TABLE public.salespeople
  ADD COLUMN IF NOT EXISTS commission_rate_monthly numeric NOT NULL DEFAULT 0.50;

ALTER TABLE public.salespeople
  ADD COLUMN IF NOT EXISTS commission_rate_yearly numeric NOT NULL DEFAULT 0.20;

-- CHECK recriado sempre (a coluna pode já existir de uma execução parcial).
ALTER TABLE public.salespeople
  DROP CONSTRAINT IF EXISTS salespeople_commission_rate_monthly_range;
ALTER TABLE public.salespeople
  ADD CONSTRAINT salespeople_commission_rate_monthly_range
  CHECK (commission_rate_monthly >= 0 AND commission_rate_monthly <= 1);

ALTER TABLE public.salespeople
  DROP CONSTRAINT IF EXISTS salespeople_commission_rate_yearly_range;
ALTER TABLE public.salespeople
  ADD CONSTRAINT salespeople_commission_rate_yearly_range
  CHECK (commission_rate_yearly >= 0 AND commission_rate_yearly <= 1);

COMMENT ON COLUMN public.salespeople.commission_rate_monthly IS
  'Fração da base de comissão paga quando a venda é MENSAL (0.50 = 50%). Lida pelo motor de comissão (2 RPCs + asaas-webhook) a partir da ficha do CLOSER. Só o master (super_admin) pode alterar — trg_salespeople_commission_rate_master_only. CEO 2026-12-15.';

COMMENT ON COLUMN public.salespeople.commission_rate_yearly IS
  'Fração da base de comissão paga quando a venda é ANUAL (0.20 = 20%, sem /12). Lida pelo motor de comissão (2 RPCs + asaas-webhook) a partir da ficha do CLOSER. Só o master (super_admin) pode alterar — trg_salespeople_commission_rate_master_only. CEO 2026-12-15.';

-- ----------------------------------------------------------------------------
-- 2) Backfill explícito por id (CEO 2026-12-15)
--    Nicolas é REPRESENTANTE: leva 100% do 1º mensal (1.00), anual segue 0.20.
--    Maicon / Gabrielly / Daniella: a régua padrão 0.50 / 0.20.
--    kaik barreto e qualquer outra ficha (inclusive Lívia): ficam no DEFAULT —
--    não são tocadas aqui de propósito.
-- ----------------------------------------------------------------------------
DO $backfill$
DECLARE
  v_n integer;
BEGIN
  UPDATE public.salespeople
     SET commission_rate_monthly = 1.00,
         commission_rate_yearly  = 0.20
   WHERE id = '17628960-9f19-4a82-9c14-584862c4eedb'::uuid;  -- Nicolas (representante)
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RAISE NOTICE 'backfill Nicolas (1.00/0.20): % linha(s)', v_n;

  UPDATE public.salespeople
     SET commission_rate_monthly = 0.50,
         commission_rate_yearly  = 0.20
   WHERE id IN (
     '8b584853-5842-48a2-bca6-4dce892ece17'::uuid,  -- Maicon Silva
     '4353027a-3e8d-4b8d-868d-67070fa3ab53'::uuid,  -- Gabrielly Costa
     '96b4bb05-d007-457a-bcd7-f277f6f8546b'::uuid   -- Daniella
   );
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RAISE NOTICE 'backfill Maicon/Gabrielly/Daniella (0.50/0.20): % linha(s)', v_n;
END $backfill$;

-- ----------------------------------------------------------------------------
-- 3) Proteção de escrita: SÓ O MASTER muda taxa
-- ----------------------------------------------------------------------------
-- A RLS viva de UPDATE em salespeople ("Super admins can update salespeople")
-- aceita DOIS caminhos:
--     is_super_admin(auth.uid())
--  OR has_admin_permission(auth.uid(), 'admin_vendedores_gerenciar')
-- Ou seja: um admin NÃO-master que receba 'admin_vendedores_gerenciar' passa
-- pela RLS e conseguiria editar a própria taxa de comissão. Hoje ninguém tem
-- essa permissão (conferido em 2026-12-15: os 4 admins operacionais têm
-- 'admin_vendedores', não '..._gerenciar'), mas isso é um GRANT de distância.
-- Por isso a proteção fica em TRIGGER e não em policy nova: a policy decide
-- quem escreve na LINHA, o trigger decide quem escreve nestas DUAS COLUNAS.
--
-- Quem passa: super_admin autenticado, e contexto sem JWT (migration/manutenção
-- via postgres ou service_role — chave server-side, nunca no navegador).
-- Quem é barrado: qualquer usuário autenticado que não seja super_admin.
CREATE OR REPLACE FUNCTION public.enforce_salesperson_commission_rate_master_only()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $guard$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  -- auth.uid() NULL = sem JWT de usuário (postgres na migration, service_role no
  -- backend). anon não chega aqui: a policy de UPDATE é TO authenticated.
  IF v_uid IS NOT NULL AND NOT public.is_super_admin(v_uid) THEN
    RAISE EXCEPTION 'taxa_comissao_somente_master'
      USING HINT = 'Só o usuário master pode alterar a taxa de comissão do vendedor.';
  END IF;
  RETURN NEW;
END $guard$;

REVOKE ALL ON FUNCTION public.enforce_salesperson_commission_rate_master_only() FROM PUBLIC, anon;

DROP TRIGGER IF EXISTS trg_salespeople_commission_rate_master_only ON public.salespeople;
CREATE TRIGGER trg_salespeople_commission_rate_master_only
  BEFORE UPDATE ON public.salespeople
  FOR EACH ROW
  WHEN (
    OLD.commission_rate_monthly IS DISTINCT FROM NEW.commission_rate_monthly
    OR OLD.commission_rate_yearly IS DISTINCT FROM NEW.commission_rate_yearly
  )
  EXECUTE FUNCTION public.enforce_salesperson_commission_rate_master_only();

-- ----------------------------------------------------------------------------
-- 4) register_manual_company_payment — venda/renovação lançada à mão no painel
--    (corpo do BANCO; só a taxa deixou de ser constante)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.register_manual_company_payment(p_company_id uuid, p_amount numeric, p_payment_date date, p_type text, p_payment_method text, p_notes text DEFAULT NULL::text, p_cpf_cnpj text DEFAULT NULL::text, p_closer_id uuid DEFAULT NULL::uuid, p_sdr_id uuid DEFAULT NULL::uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $regmanual$
DECLARE
  v_company           public.companies%ROWTYPE;
  v_payment_id        uuid;
  v_payment_type      text;
  v_billing_cycle     text;
  v_subscription_value numeric;
  v_category          text;
  v_description       text;
  -- promoção de pending / sync de módulos (espelha asaas-webhook)
  v_has_pending_plan  boolean;
  v_effective_plan    text;
  v_included          jsonb;
  v_target_modules    text[];
  -- comissão (regra espelhada de supabase/functions/asaas-webhook/index.ts)
  v_is_yearly         boolean;
  v_total_rate        numeric;
  -- [TAXA POR VENDEDOR 2026-12-15] taxas lidas da ficha do CLOSER (salespeople)
  v_rate_monthly      numeric;
  v_rate_yearly       numeric;
  v_commission_base   numeric;
  v_total_commission  numeric;
  v_closer_commission numeric;
  v_sdr_commission    numeric;
  -- [DELTA (i)] AFILIADO ZERA VENDEDOR
  v_affiliate_id      uuid;
BEGIN
  -- 1. Gate explícito (DEFINER bypassa RLS) — Forma A.
  IF NOT (
    public.has_role(auth.uid(), 'super_admin'::app_role)
    OR public.has_admin_permission(auth.uid(), 'admin_empresas_pagamento')
  ) THEN
    RAISE EXCEPTION 'acesso_negado';
  END IF;

  -- Validações de entrada.
  IF p_type NOT IN ('venda', 'renovacao') THEN
    RAISE EXCEPTION 'tipo_invalido';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'valor_invalido';
  END IF;

  SELECT * INTO v_company FROM public.companies WHERE id = p_company_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'empresa_nao_encontrada';
  END IF;

  -- [DELTA (ii)] Afiliado que indicou a empresa (NULL = venda sem afiliado).
  v_affiliate_id := v_company.affiliate_id;

  -- 2. Guarda de duplicidade: mesmo company+valor+data criado nos últimos 60s
  --    (protege contra duplo clique no salvar).
  IF EXISTS (
    SELECT 1
    FROM public.company_payments cp
    WHERE cp.company_id = p_company_id
      AND cp.amount = p_amount
      AND cp.payment_date::date = p_payment_date
      AND cp.created_at >= now() - interval '60 seconds'
  ) THEN
    RAISE EXCEPTION 'pagamento_duplicado';
  END IF;

  -- 3. CNPJ na venda (empresa em teste sem documento): companies.cnpj +
  --    espelho em company_settings.document (identidade dual — companies é a
  --    visão admin, company_settings é a visão tenant). O UPDATE em
  --    company_settings dispara trg_sync_company_settings_to_companies, que
  --    re-escreve companies.cnpj com o mesmo valor (inócuo, sem loop).
  --    Só atualiza se a linha de company_settings existir; não cria linha.
  IF p_cpf_cnpj IS NOT NULL AND p_type = 'venda' THEN
    UPDATE public.companies SET cnpj = p_cpf_cnpj WHERE id = p_company_id;
    UPDATE public.company_settings
    SET document = p_cpf_cnpj
    WHERE company_id = p_company_id;
  END IF;

  -- 4. company_payments. Mapeamento de type: venda → 'primeira_venda'
  --    (mesmo valor que o webhook Asaas grava e que detectIsFirstSale lê);
  --    renovacao → 'renewal' (compat com o que o AdminRenewalModal já grava).
  v_payment_type := CASE WHEN p_type = 'venda' THEN 'primeira_venda' ELSE 'renewal' END;

  INSERT INTO public.company_payments (
    company_id, amount, type, payment_method, payment_date, notes, origin, created_by
  ) VALUES (
    p_company_id,
    p_amount,
    v_payment_type,
    p_payment_method,
    p_payment_date::timestamptz,
    p_notes,
    v_company.origin,
    auth.uid()
  )
  RETURNING id INTO v_payment_id;

  -- 5. Ativação/LTV/vencimento. Promove pending_* ANTES de calcular a
  --    extensão (o ciclo promovido define +1 mês ou +12 meses).
  v_billing_cycle      := COALESCE(v_company.pending_billing_cycle, v_company.billing_cycle, 'monthly');
  v_subscription_value := COALESCE(v_company.pending_subscription_value, v_company.subscription_value);
  v_has_pending_plan   := v_company.pending_plan_code IS NOT NULL;
  v_effective_plan     := COALESCE(v_company.pending_plan_code, v_company.subscription_plan);

  UPDATE public.companies c
  SET ltv                        = COALESCE(c.ltv, 0) + p_amount,
      subscription_status        = 'active',
      -- compute_next_expiration soma 1 mês/1 ano BRT-aware (mesma helper do webhook).
      --
      -- ÂNCORA (espelha supabase/functions/asaas-webhook/index.ts):
      --  - PRIMEIRA VENDA (p_type = 'venda' numa empresa que ainda NÃO está active):
      --    ancora na DATA DO PAGAMENTO. Antes ancorava em subscription_expires_at,
      --    que numa empresa em teste é o FIM DO TESTE GRÁTIS — o mês pago era
      --    empilhado em cima do teste e o cliente ganhava ~1 mês de graça
      --    (incidente Predial Service 25/08 → gravou 24/10 em vez de 24/09).
      --  - RENOVAÇÃO: ancora no subscription_expires_at vigente (assim pagar
      --    adiantado NÃO perde dias — o próximo ciclo continua do vencimento atual).
      --  - GUARDA subscription_status <> 'active': se alguém registrar 'venda' numa
      --    empresa JÁ ativa (com período pago corrente), ancorar na data do pagamento
      --    ENCURTARIA o vencimento dela — nesse caso de borda mantemos o comportamento
      --    antigo (empilhar sobre o vencimento vigente).
      --  v_company foi lido ANTES deste UPDATE, então subscription_status aqui é o
      --  status PRÉ-pagamento (testing / pending_payment / inactive na 1ª venda).
      subscription_expires_at    = public.compute_next_expiration(
                                     CASE
                                       WHEN p_type = 'venda'
                                            AND COALESCE(v_company.subscription_status, '') <> 'active'
                                       THEN p_payment_date::timestamptz
                                       ELSE GREATEST(COALESCE(c.subscription_expires_at, now()), now())
                                     END,
                                     v_billing_cycle
                                   ),
      subscription_value         = COALESCE(c.pending_subscription_value, c.subscription_value),
      subscription_plan          = COALESCE(c.pending_plan_code, c.subscription_plan),
      billing_cycle              = COALESCE(c.pending_billing_cycle, c.billing_cycle),
      max_users                  = COALESCE(c.pending_max_users, c.max_users),
      pending_subscription_value = NULL,
      pending_plan_code          = NULL,
      pending_billing_cycle      = NULL,
      pending_max_users          = NULL,
      pending_modules            = NULL
  WHERE c.id = p_company_id;

  -- 5b. Sync de company_modules (espelha o webhook; best-effort como lá:
  --     falha aqui NÃO derruba o pagamento já registrado).
  BEGIN
    IF v_has_pending_plan THEN
      -- Conjunto-alvo: pending_modules explícito (jsonb array de strings),
      -- senão included_modules do plano-alvo; senão vazio.
      IF jsonb_typeof(v_company.pending_modules) = 'array' THEN
        SELECT COALESCE(array_agg(e.value #>> '{}'), '{}'::text[])
        INTO v_target_modules
        FROM jsonb_array_elements(v_company.pending_modules) e
        WHERE jsonb_typeof(e.value) = 'string';
      ELSE
        SELECT sp.included_modules INTO v_included
        FROM public.subscription_plans sp
        WHERE sp.code = v_company.pending_plan_code;

        IF jsonb_typeof(v_included) = 'array' THEN
          SELECT COALESCE(array_agg(e.value #>> '{}'), '{}'::text[])
          INTO v_target_modules
          FROM jsonb_array_elements(v_included) e
          WHERE jsonb_typeof(e.value) = 'string';
        ELSE
          v_target_modules := '{}'::text[];
        END IF;
      END IF;

      -- Sync EXATO (downgrade efetiva de verdade): remove o que sobra...
      DELETE FROM public.company_modules cm
      WHERE cm.company_id = p_company_id
        AND cm.module_code <> ALL (v_target_modules);

      -- ...e insere o que falta.
      INSERT INTO public.company_modules (company_id, module_code, quantity, activated_at)
      SELECT p_company_id, t.code, 1, now()
      FROM unnest(v_target_modules) AS t(code)
      WHERE NOT EXISTS (
        SELECT 1 FROM public.company_modules cm
        WHERE cm.company_id = p_company_id AND cm.module_code = t.code
      );
    ELSE
      -- Sem pending: aditivo — garante os included_modules do plano atual,
      -- NUNCA remove (preserva módulo extra comprado à la carte).
      SELECT sp.included_modules INTO v_included
      FROM public.subscription_plans sp
      WHERE sp.code = v_effective_plan;

      IF jsonb_typeof(v_included) = 'array' THEN
        INSERT INTO public.company_modules (company_id, module_code, quantity, activated_at)
        SELECT p_company_id, e.value #>> '{}', 1, now()
        FROM jsonb_array_elements(v_included) e
        WHERE jsonb_typeof(e.value) = 'string'
          AND NOT EXISTS (
            SELECT 1 FROM public.company_modules cm
            WHERE cm.company_id = p_company_id
              AND cm.module_code = e.value #>> '{}'
          );
      END IF;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'register_manual_company_payment: sync de módulos falhou (não-fatal): %', SQLERRM;
  END;

  -- 6. Receita no financeiro admin (espelho 1:1 do pagamento).
  v_category := CASE WHEN p_type = 'venda' THEN 'sale' ELSE 'renewal' END;
  v_description := CASE WHEN p_type = 'venda'
    THEN 'Venda manual — ' || v_company.name
    ELSE 'Renovação manual — ' || v_company.name
  END;

  INSERT INTO public.admin_financial_transactions (
    type, category, amount, description, transaction_date,
    reference_type, reference_id, created_by
  ) VALUES (
    'income', v_category, p_amount, v_description, p_payment_date::timestamptz,
    'company_payment', v_payment_id, auth.uid()
  );

  -- 7. Comissão — SÓ venda, SÓ com closer, SÓ se a empresa ainda não tem
  --    venda registrada (comissão é exclusiva da 1ª venda).
  --    RÉGUA VIGENTE (CEO 2026-12-15), espelhada do asaas-webhook:
  --      A TAXA TOTAL É CONFIGURÁVEL POR VENDEDOR, na ficha do CLOSER
  --      (public.salespeople.commission_rate_monthly / commission_rate_yearly,
  --      guardadas como FRAÇÃO: 0.50 = 50%). O ciclo da cobrança escolhe qual
  --      coluna vale: mensal -> _monthly, anual -> _yearly (sem /12).
  --      Fallback (ficha inexistente/removida ou coluna nula): 0.50 mensal /
  --      0.20 anual — a régua antiga, pra nunca pagar 0 por falta de cadastro.
  --      A taxa é SEMPRE a do closer; o SDR não tem taxa própria, ele divide
  --      o bolo do closer no split 80/20 abaixo.
  --      COM SDR → closer 80% / SDR 20% (closer arredondado, SDR o resto)
  --      SEM SDR → 100% closer
  --      base = subscription_value efetivo (pós-promoção); fallback p_amount.
  --    [LEAD SELF-SERVICE] status da comissão: 'pending_work' (segurada) só
  --      quando é lead self-service ainda não trabalhado; senão 'confirmed'.
  --
  --    [DELTA (iii)] AFILIADO ZERA VENDEDOR: empresa indicada por afiliado não
  --    gera comissão de vendedor. A venda já é remunerada pelo programa de
  --    afiliados (trigger trg_affiliate_commission_on_payment, que disparou no
  --    INSERT da seção 4). Sem esta guarda, a MESMA venda sairia do caixa duas
  --    vezes. Mesma guarda no supabase/functions/asaas-webhook/index.ts.
  IF v_affiliate_id IS NOT NULL THEN
    RAISE NOTICE '[afiliado zera vendedor] empresa % tem affiliate_id=%, sem comissão de vendedor',
      p_company_id, v_affiliate_id;
  END IF;

  IF p_type = 'venda' AND p_closer_id IS NOT NULL AND v_affiliate_id IS NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.salesperson_sales ss WHERE ss.company_id = p_company_id
    ) THEN
      v_is_yearly        := lower(COALESCE(v_billing_cycle, '')) IN ('yearly', 'annual', 'anual', 'year');
      -- Taxa da ficha do closer. Sem ficha resolvível -> fallback 0.50/0.20.
      SELECT sp.commission_rate_monthly, sp.commission_rate_yearly
        INTO v_rate_monthly, v_rate_yearly
        FROM public.salespeople sp
       WHERE sp.id = p_closer_id;
      v_total_rate       := CASE
                              WHEN v_is_yearly THEN COALESCE(v_rate_yearly, 0.20)
                              ELSE COALESCE(v_rate_monthly, 0.50)
                            END;
      v_commission_base  := COALESCE(NULLIF(v_subscription_value, 0), p_amount);
      v_total_commission := round(v_commission_base * v_total_rate, 2);

      IF p_sdr_id IS NOT NULL THEN
        -- 80/20 centavo-safe: closer leva 80% arredondado, SDR o resto.
        v_closer_commission := round(v_total_commission * 0.8, 2);
        v_sdr_commission    := round(v_total_commission - v_closer_commission, 2);
      ELSE
        v_closer_commission := v_total_commission;
        v_sdr_commission    := 0;
      END IF;

      INSERT INTO public.salesperson_sales (
        salesperson_id, sdr_id, company_id, customer_name, customer_origin,
        amount, paid_amount, commission_amount,
        closer_commission, sdr_commission, billing_cycle, created_by, status
      ) VALUES (
        p_closer_id, p_sdr_id, p_company_id, v_company.name, v_company.origin,
        v_commission_base, COALESCE(v_subscription_value, p_amount), v_total_commission,
        v_closer_commission, v_sdr_commission,
        CASE WHEN v_is_yearly THEN 'annual' ELSE 'monthly' END,
        auth.uid(),
        -- segura a comissão só quando é lead self-service ainda não trabalhado
        CASE WHEN (NOT v_company.is_self_service OR v_company.lead_worked_at IS NOT NULL)
             THEN 'confirmed' ELSE 'pending_work' END
      );
    END IF;
  END IF;

  -- 8. Id do pagamento criado.
  RETURN v_payment_id;
END;
$regmanual$;

-- ACL reafirmada (CREATE OR REPLACE preserva, mas garantir é barato).
REVOKE ALL ON FUNCTION public.register_manual_company_payment(uuid, numeric, date, text, text, text, text, uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_manual_company_payment(uuid, numeric, date, text, text, text, text, uuid, uuid) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 5) record_subscription_first_sale_attribution — atribuição da 1ª venda paga
--    via Asaas. Chamada com service_role (edge function); NUNCA por authenticated.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.record_subscription_first_sale_attribution(p_company_id uuid, p_asaas_payment_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $firstsale$
DECLARE c public.companies%ROWTYPE; p public.subscription_payments%ROWTYPE;
 q public.subscription_change_requests%ROWTYPE; v_base numeric; v_total numeric; v_closer numeric; v_sdr numeric;
 v_yearly boolean; v_id uuid;
 -- [TAXA POR VENDEDOR 2026-12-15] taxas lidas da ficha do CLOSER (salespeople)
 v_rate_monthly numeric; v_rate_yearly numeric;
BEGIN
 SELECT * INTO c FROM public.companies WHERE id=p_company_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'first_sale_company_not_found'; END IF;
 SELECT * INTO p FROM public.subscription_payments WHERE asaas_payment_id=p_asaas_payment_id AND company_id=p_company_id;
 IF NOT FOUND OR p.status NOT IN ('CONFIRMED','RECEIVED') OR p.type<>'primeira_venda'
 OR p.amount<=0 OR p.paid_at IS NULL OR p.ltv_credited_at IS NULL THEN
  RAISE EXCEPTION 'first_sale_payment_not_confirmed';
 END IF;
 IF c.affiliate_id IS NOT NULL OR c.salesperson_id IS NULL THEN RETURN jsonb_build_object('recorded',false,'eligible',false); END IF;
 SELECT id INTO v_id FROM public.salesperson_sales WHERE company_id=p_company_id LIMIT 1;
 IF FOUND THEN RETURN jsonb_build_object('recorded',false,'already_recorded',true); END IF;
 IF p.subscription_change_request_id IS NOT NULL THEN
  SELECT * INTO q FROM public.subscription_change_requests WHERE id=p.subscription_change_request_id AND company_id=p_company_id;
  IF NOT FOUND OR NOT q.initial_activation OR q.status<>'applied' OR q.asaas_payment_id<>p.asaas_payment_id THEN
   RAISE EXCEPTION 'first_sale_request_mismatch';
  END IF;
 END IF;
 v_base:=coalesce(nullif(CASE WHEN q.initial_activation THEN q.target_monthly_value ELSE c.subscription_value END,0),p.amount);
 v_yearly:=coalesce(p.billing_cycle,c.billing_cycle)='yearly';
 -- RÉGUA VIGENTE (CEO 2026-12-15): a taxa total é CONFIGURÁVEL POR VENDEDOR, na
 -- ficha do closer (public.salespeople.commission_rate_monthly/_yearly, fração:
 -- 0.50 = 50%). O ciclo da cobrança escolhe a coluna. Sem ficha resolvível ou
 -- coluna nula -> fallback 0.50 mensal / 0.20 anual. Split 80/20 inalterado.
 SELECT sp.commission_rate_monthly, sp.commission_rate_yearly
   INTO v_rate_monthly, v_rate_yearly
   FROM public.salespeople sp WHERE sp.id = c.salesperson_id;
 v_total:=round(v_base*CASE WHEN v_yearly THEN coalesce(v_rate_yearly,0.20) ELSE coalesce(v_rate_monthly,0.50) END,2);
 v_closer:=CASE WHEN c.sdr_id IS NOT NULL THEN round(v_total*0.8,2) ELSE v_total END;
 v_sdr:=v_total-v_closer;
 INSERT INTO public.salesperson_sales(salesperson_id,sdr_id,company_id,customer_name,customer_origin,
 amount,paid_amount,commission_amount,closer_commission,sdr_commission,billing_cycle,status,notes)
 VALUES(c.salesperson_id,c.sdr_id,c.id,c.name,c.origin,v_base,
 coalesce(CASE WHEN q.initial_activation THEN q.target_monthly_value ELSE c.subscription_value END,p.amount),v_total,v_closer,v_sdr,
 CASE WHEN v_yearly THEN 'annual' ELSE 'monthly' END,
 CASE WHEN NOT coalesce(c.is_self_service,false) OR c.lead_worked_at IS NOT NULL THEN 'confirmed' ELSE 'pending_work' END,
 'Pagamento Asaas - '||p_asaas_payment_id) RETURNING id INTO v_id;
 RETURN jsonb_build_object('recorded',true,'id',v_id);
END $firstsale$;

-- ACL reafirmada: service_role apenas (espelha a ACL viva no banco).
REVOKE ALL ON FUNCTION public.record_subscription_first_sale_attribution(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_subscription_first_sale_attribution(uuid, text) TO service_role;

-- ----------------------------------------------------------------------------
-- 6) Validação: aborta a transação se algo não ficou como decidido.
-- ----------------------------------------------------------------------------
DO $validate$
DECLARE
  v_src text;
  v_n   integer;
BEGIN
  -- 6a. As duas RPCs leem a taxa da ficha e mantêm o fallback.
  FOR v_src IN
    SELECT p.prosrc
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname IN ('register_manual_company_payment',
                         'record_subscription_first_sale_attribution')
  LOOP
    IF v_src !~* 'commission_rate_monthly' OR v_src !~* 'commission_rate_yearly' THEN
      RAISE EXCEPTION 'uma das RPCs de comissão não lê a taxa da ficha do vendedor';
    END IF;
    IF v_src !~* 'coalesce\(v_rate_yearly, ?0\.20\)' OR v_src !~* 'coalesce\(v_rate_monthly, ?0\.50\)' THEN
      RAISE EXCEPTION 'fallback 0.50/0.20 ausente em uma das RPCs de comissão';
    END IF;
    IF v_src !~ '0\.8' THEN
      RAISE EXCEPTION 'split closer/SDR 80/20 sumiu de uma das RPCs de comissão';
    END IF;
  END LOOP;

  -- 6b. Trigger de proteção no lugar.
  SELECT count(*) INTO v_n
    FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public'
     AND c.relname = 'salespeople'
     AND t.tgname = 'trg_salespeople_commission_rate_master_only';
  IF v_n <> 1 THEN
    RAISE EXCEPTION 'trigger de proteção da taxa de comissão não foi criado';
  END IF;

  -- 6c. Backfill conferido.
  SELECT count(*) INTO v_n
    FROM public.salespeople
   WHERE id = '17628960-9f19-4a82-9c14-584862c4eedb'::uuid
     AND commission_rate_monthly = 1.00
     AND commission_rate_yearly = 0.20;
  IF v_n <> 1 THEN
    RAISE EXCEPTION 'backfill do Nicolas (1.00/0.20) não aplicou';
  END IF;

  SELECT count(*) INTO v_n
    FROM public.salespeople
   WHERE id IN ('8b584853-5842-48a2-bca6-4dce892ece17'::uuid,
                '4353027a-3e8d-4b8d-868d-67070fa3ab53'::uuid,
                '96b4bb05-d007-457a-bcd7-f277f6f8546b'::uuid)
     AND commission_rate_monthly = 0.50
     AND commission_rate_yearly = 0.20;
  IF v_n <> 3 THEN
    RAISE EXCEPTION 'backfill 0.50/0.20 não aplicou nas 3 fichas (achou %)', v_n;
  END IF;

  RAISE NOTICE 'Comissão OK: taxa por vendedor ativa nas duas RPCs (fallback 0.50/0.20), split 80/20 intacto, trigger master-only criado, backfill conferido.';
END $validate$;

COMMIT;

-- ============================================================================
-- ROLLBACK (comentado): recriar as duas RPCs a partir de
-- 20261215120000_commission_rule_monthly_50.sql (volta à constante 0.50/0.20),
-- dropar trg_salespeople_commission_rate_master_only e a função do trigger. As
-- colunas podem ficar (inertes). NÃO apaga comissões já geradas —
-- salesperson_sales guarda o valor histórico da data da venda, de propósito.
-- ============================================================================
