-- ════════════════════════════════════════════════════════════════════════════
-- Indique e Ganhe v2 — vínculo, crédito em extrato e controle administrativo
--
-- Dominex: mesmo programa do EcoSistema, adaptado ao schema (sem `voided`,
-- sem série anual parcelada, conta de demonstração em `is_demo`):
--   • indicado: 30% na 1ª mensalidade ou 10% na 1ª anuidade (parcelada ou não);
--   • quem indica: o MESMO valor em crédito, liberado 14 dias após o pagamento
--     (garantia); parcelas seguintes do 1º contrato liberam proporcionalmente;
--   • uso: até 50% de uma renovação; sobra fica no saldo; sem saque;
--   • exclusão do pagamento que originou o crédito gera estorno no extrato.
--
-- O crédito nasce de `company_payments` (fonte única de pagamento confirmado,
-- seja webhook, confirmação manual, venda direta ou lançamento admin), por
-- gatilho — mesmo padrão das comissões de afiliado.
-- ════════════════════════════════════════════════════════════════════════════

-- ─── 1. Código da empresa e vínculo de indicação ─────────────────────────────
ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS referral_code text;
CREATE UNIQUE INDEX IF NOT EXISTS companies_referral_code_key ON public.companies (referral_code);

CREATE OR REPLACE FUNCTION public.generate_company_referral_code()
RETURNS text
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_code text;
BEGIN
  LOOP
    v_code := 'DMX-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.companies WHERE referral_code = v_code);
  END LOOP;
  RETURN v_code;
END;
$$;
REVOKE ALL ON FUNCTION public.generate_company_referral_code() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.companies_set_referral_code()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.referral_code IS NULL THEN
    NEW.referral_code := public.generate_company_referral_code();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_companies_set_referral_code ON public.companies;
CREATE TRIGGER trg_companies_set_referral_code
  BEFORE INSERT ON public.companies
  FOR EACH ROW EXECUTE FUNCTION public.companies_set_referral_code();

UPDATE public.companies SET referral_code = public.generate_company_referral_code()
 WHERE referral_code IS NULL;

CREATE TABLE IF NOT EXISTS public.referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  referred_company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
  referral_code text NOT NULL,
  status text NOT NULL DEFAULT 'registered',
  program_version smallint NOT NULL DEFAULT 2,
  referred_cycle text,
  referred_discount_percent numeric(5,2),
  contract_installments smallint,
  first_payment_id uuid,
  paid_at timestamptz,
  releases_at timestamptz,
  cancelled_at timestamptz,
  cancel_reason text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT referrals_status_check CHECK (status IN ('registered', 'paid', 'cancelled')),
  CONSTRAINT referrals_not_self_check
    CHECK (referred_company_id IS NULL OR referred_company_id <> referrer_company_id),
  CONSTRAINT referrals_referred_cycle_check
    CHECK (referred_cycle IS NULL OR referred_cycle IN ('monthly', 'yearly'))
);

CREATE INDEX IF NOT EXISTS referrals_referrer_idx ON public.referrals (referrer_company_id);
CREATE UNIQUE INDEX IF NOT EXISTS referrals_one_per_referred_company
  ON public.referrals (referred_company_id)
  WHERE referred_company_id IS NOT NULL;

ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service_role_full_access_referrals" ON public.referrals;
CREATE POLICY "service_role_full_access_referrals"
  ON public.referrals FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Users can view their company referrals" ON public.referrals;
CREATE POLICY "Users can view their company referrals"
  ON public.referrals FOR SELECT TO authenticated
  USING (
    referrer_company_id = (SELECT public.get_user_company_id((SELECT auth.uid())))
    OR referred_company_id = (SELECT public.get_user_company_id((SELECT auth.uid())))
    OR (SELECT public.is_super_admin((SELECT auth.uid())))
  );

REVOKE ALL ON public.referrals FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.referrals FROM authenticated;
GRANT SELECT ON public.referrals TO authenticated;

-- Indicação nova nasce sempre aguardando contratação.
CREATE OR REPLACE FUNCTION public.referrals_normalize_v2()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.program_version := 2;
  NEW.status := 'registered';
  NEW.paid_at := NULL;
  NEW.releases_at := NULL;
  NEW.first_payment_id := NULL;
  NEW.referral_code := upper(trim(NEW.referral_code));
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_referrals_normalize_v2 ON public.referrals;
CREATE TRIGGER trg_referrals_normalize_v2
  BEFORE INSERT ON public.referrals
  FOR EACH ROW EXECUTE FUNCTION public.referrals_normalize_v2();

-- ─── 2. Extrato de crédito ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.referral_credit_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  referral_id uuid REFERENCES public.referrals(id) ON DELETE SET NULL,
  kind text NOT NULL CHECK (kind IN ('credit', 'usage', 'reversal', 'adjustment')),
  amount numeric(12,2) NOT NULL CHECK (amount <> 0),
  available_at timestamptz NOT NULL DEFAULT now(),
  -- Sem FK de propósito: o histórico sobrevive à exclusão do pagamento.
  company_payment_id uuid,
  source_amount numeric(12,2),
  percent_applied numeric(5,2),
  charge_reference text,
  reverses_entry_id uuid REFERENCES public.referral_credit_entries(id),
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT referral_credit_entries_sign_check CHECK (
    (kind = 'credit' AND amount > 0)
    OR (kind IN ('usage', 'reversal') AND amount < 0)
    OR kind = 'adjustment'
  )
);

CREATE INDEX IF NOT EXISTS referral_credit_entries_company_idx
  ON public.referral_credit_entries (company_id, available_at);
CREATE INDEX IF NOT EXISTS referral_credit_entries_referral_idx
  ON public.referral_credit_entries (referral_id);
-- Idempotência: um crédito por pagamento, um estorno por lançamento,
-- um uso por cobrança da empresa.
CREATE UNIQUE INDEX IF NOT EXISTS referral_credit_entries_one_credit_per_payment
  ON public.referral_credit_entries (company_payment_id)
  WHERE kind = 'credit' AND company_payment_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS referral_credit_entries_one_reversal_per_entry
  ON public.referral_credit_entries (reverses_entry_id)
  WHERE kind = 'reversal';
CREATE UNIQUE INDEX IF NOT EXISTS referral_credit_entries_one_usage_per_charge
  ON public.referral_credit_entries (company_id, charge_reference)
  WHERE kind = 'usage';

ALTER TABLE public.referral_credit_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service_role_full_access_referral_credit_entries" ON public.referral_credit_entries;
CREATE POLICY "service_role_full_access_referral_credit_entries"
  ON public.referral_credit_entries FOR ALL TO service_role
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Users can view their company referral credit" ON public.referral_credit_entries;
CREATE POLICY "Users can view their company referral credit"
  ON public.referral_credit_entries FOR SELECT TO authenticated
  USING (
    company_id = (SELECT public.get_user_company_id((SELECT auth.uid())))
    OR (SELECT public.is_super_admin((SELECT auth.uid())))
  );

REVOKE ALL ON public.referral_credit_entries FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.referral_credit_entries FROM authenticated;
GRANT SELECT ON public.referral_credit_entries TO authenticated;

-- ─── 3. Regras do programa ───────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.referral_program_rules()
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT jsonb_build_object(
    'monthly_percent', 30,
    'yearly_percent', 10,
    'renewal_limit_percent', 50,
    'guarantee_days', 14
  );
$$;

-- Nome exibido a quem indicou: primeira palavra + inicial da segunda.
CREATE OR REPLACE FUNCTION public.referral_masked_company_name(p_name text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN coalesce(trim(p_name), '') = '' THEN 'Empresa indicada'
    WHEN split_part(regexp_replace(trim(p_name), '\s+', ' ', 'g'), ' ', 2) = ''
      THEN split_part(trim(p_name), ' ', 1)
    ELSE split_part(regexp_replace(trim(p_name), '\s+', ' ', 'g'), ' ', 1) || ' ' ||
         upper(left(split_part(regexp_replace(trim(p_name), '\s+', ' ', 'g'), ' ', 2), 1)) || '.'
  END;
$$;

CREATE OR REPLACE FUNCTION public.referral_cnpj_root(p_cnpj text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN length(regexp_replace(coalesce(p_cnpj, ''), '\D', '', 'g')) = 14
      THEN left(regexp_replace(p_cnpj, '\D', '', 'g'), 8)
    ELSE NULL
  END;
$$;

REVOKE ALL ON FUNCTION public.referral_program_rules() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.referral_masked_company_name(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.referral_cnpj_root(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.referral_program_rules() TO authenticated;

-- ─── 4. Processamento de pagamento → crédito ─────────────────────────────────
-- Chamado pelo gatilho de company_payments e pelo reprocessamento admin.
-- Idempotente: um crédito por pagamento (índice único).
CREATE OR REPLACE FUNCTION public._referral_process_payment(p_payment_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_payment public.company_payments%ROWTYPE;
  v_ref public.referrals%ROWTYPE;
  v_referred RECORD;
  v_referrer RECORD;
  v_prior int;
  v_yearly boolean;
  v_pct numeric;
  v_n smallint;
  v_paid_at timestamptz;
  v_credited int;
  v_amount numeric(12,2);
  v_available_at timestamptz;
BEGIN
  SELECT * INTO v_payment FROM public.company_payments WHERE id = p_payment_id;
  IF NOT FOUND THEN RETURN 'payment_not_found'; END IF;
  IF coalesce(v_payment.amount, 0) <= 0 THEN RETURN 'payment_without_amount'; END IF;
  IF v_payment.type IS NULL OR v_payment.type NOT IN ('primeira_venda', 'renovacao', 'renewal') THEN
    RETURN 'payment_type_ignored';
  END IF;

  SELECT * INTO v_ref
    FROM public.referrals
   WHERE referred_company_id = v_payment.company_id
     AND program_version = 2
     AND status IN ('registered', 'paid')
   FOR UPDATE;
  IF NOT FOUND THEN RETURN 'no_referral'; END IF;

  SELECT c.id, c.billing_cycle, c.cnpj, c.is_demo
    INTO v_referred FROM public.companies c WHERE c.id = v_payment.company_id;
  SELECT c.id, c.cnpj, c.is_demo
    INTO v_referrer FROM public.companies c WHERE c.id = v_ref.referrer_company_id;

  IF coalesce(v_referred.is_demo, false) THEN
    RETURN 'test_account';
  END IF;

  -- Mesmo grupo (mesma raiz de CNPJ) não gera benefício.
  IF public.referral_cnpj_root(v_referred.cnpj) IS NOT NULL
     AND public.referral_cnpj_root(v_referred.cnpj) = public.referral_cnpj_root(v_referrer.cnpj) THEN
    UPDATE public.referrals
       SET status = 'cancelled', cancelled_at = now(), cancel_reason = 'mesmo_grupo', updated_at = now()
     WHERE id = v_ref.id;
    RETURN 'same_group';
  END IF;

  v_paid_at := coalesce(v_payment.payment_date, now());

  IF v_ref.status = 'registered' THEN
    -- Só a 1ª contratação conta: nenhum pagamento válido anterior a este.
    SELECT count(*) INTO v_prior
      FROM public.company_payments p
     WHERE p.company_id = v_payment.company_id
       AND p.id <> v_payment.id
       AND p.type IN ('primeira_venda', 'renovacao', 'renewal')
       AND (coalesce(p.payment_date, p.created_at), p.created_at)
           < (v_paid_at, v_payment.created_at);
    IF v_prior > 0 THEN RETURN 'not_first_contract'; END IF;

    v_yearly := (v_referred.billing_cycle = 'yearly');
    v_pct := CASE WHEN v_yearly THEN 10 ELSE 30 END;
    v_n := 1;

    UPDATE public.referrals
       SET status = 'paid',
           referred_cycle = CASE WHEN v_yearly THEN 'yearly' ELSE 'monthly' END,
           referred_discount_percent = v_pct,
           contract_installments = v_n,
           first_payment_id = v_payment.id,
           paid_at = v_paid_at,
           releases_at = v_paid_at + interval '14 days',
                      updated_at = now()
     WHERE id = v_ref.id
     RETURNING * INTO v_ref;
  ELSE
    -- Contrato já creditado (Dominex não tem série anual parcelada).
    SELECT count(*) INTO v_credited
      FROM public.referral_credit_entries e
     WHERE e.referral_id = v_ref.id
       AND e.kind = 'credit'
       AND NOT EXISTS (
         SELECT 1 FROM public.referral_credit_entries r
          WHERE r.kind = 'reversal' AND r.reverses_entry_id = e.id
       );
    IF v_credited >= coalesce(v_ref.contract_installments, 1) THEN
      RETURN 'contract_complete';
    END IF;
  END IF;

  v_pct := v_ref.referred_discount_percent;
  -- O valor pago já tem o desconto do indicado: crédito = mesmo valor do desconto.
  v_amount := round(v_payment.amount * v_pct / (100 - v_pct), 2);
  IF v_amount <= 0 THEN RETURN 'zero_credit'; END IF;

  v_available_at := greatest(v_paid_at, v_ref.releases_at);

  INSERT INTO public.referral_credit_entries
    (company_id, referral_id, kind, amount, available_at, company_payment_id,
     source_amount, percent_applied, notes)
  VALUES
    (v_ref.referrer_company_id, v_ref.id, 'credit', v_amount, v_available_at, v_payment.id,
     v_payment.amount, v_pct,
     'Indicação paga: ' || to_char(v_pct, 'FM990') || '% da contratação do indicado')
  ON CONFLICT (company_payment_id) WHERE kind = 'credit' AND company_payment_id IS NOT NULL
  DO NOTHING;

  RETURN 'credited';
END;
$$;

REVOKE ALL ON FUNCTION public._referral_process_payment(uuid) FROM PUBLIC, anon, authenticated;

-- Estorna os créditos originados por um pagamento (anulado ou excluído).
CREATE OR REPLACE FUNCTION public._referral_reverse_payment(p_payment_id uuid, p_reason text)
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_entry public.referral_credit_entries%ROWTYPE;
  v_count int := 0;
  v_ref_id uuid;
BEGIN
  FOR v_entry IN
    SELECT e.* FROM public.referral_credit_entries e
     WHERE e.company_payment_id = p_payment_id AND e.kind = 'credit'
       AND NOT EXISTS (
         SELECT 1 FROM public.referral_credit_entries r
          WHERE r.kind = 'reversal' AND r.reverses_entry_id = e.id
       )
     FOR UPDATE
  LOOP
    INSERT INTO public.referral_credit_entries
      (company_id, referral_id, kind, amount, available_at, company_payment_id,
       reverses_entry_id, notes)
    VALUES
      (v_entry.company_id, v_entry.referral_id, 'reversal', -v_entry.amount,
       -- Crédito ainda em garantia: estorno na mesma data (some do "a liberar").
       -- Crédito já liberado: estorno imediato no saldo disponível.
       CASE WHEN v_entry.available_at > now() THEN v_entry.available_at ELSE now() END,
       v_entry.company_payment_id, v_entry.id, p_reason)
    ON CONFLICT (reverses_entry_id) WHERE kind = 'reversal' DO NOTHING;
    v_count := v_count + 1;
    v_ref_id := v_entry.referral_id;
  END LOOP;

  -- Se o pagamento anulado era a 1ª contratação e nada mais segue creditado,
  -- a indicação volta a aguardar uma contratação válida.
  UPDATE public.referrals r
     SET status = 'registered', paid_at = NULL, releases_at = NULL, first_payment_id = NULL,
         updated_at = now()
   WHERE r.first_payment_id = p_payment_id
     AND r.status = 'paid'
     AND NOT EXISTS (
       SELECT 1 FROM public.referral_credit_entries e
        WHERE e.referral_id = r.id AND e.kind = 'credit'
          AND NOT EXISTS (
            SELECT 1 FROM public.referral_credit_entries x
             WHERE x.kind = 'reversal' AND x.reverses_entry_id = e.id
          )
     );

  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public._referral_reverse_payment(uuid, text) FROM PUBLIC, anon, authenticated;

-- Gatilhos: falha no programa nunca impede o registro do pagamento.
CREATE OR REPLACE FUNCTION public.referral_credit_on_payment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  BEGIN
    PERFORM public._referral_process_payment(NEW.id);
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING '[indique-e-ganhe] pagamento % não processado: %', NEW.id, SQLERRM;
  END;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.referral_credit_on_payment_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  BEGIN
    PERFORM public._referral_reverse_payment(OLD.id, 'Pagamento de origem excluído');
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING '[indique-e-ganhe] estorno do pagamento % não processado: %', OLD.id, SQLERRM;
  END;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_referral_credit_on_payment ON public.company_payments;
CREATE TRIGGER trg_referral_credit_on_payment
  AFTER INSERT ON public.company_payments
  FOR EACH ROW EXECUTE FUNCTION public.referral_credit_on_payment();

DROP TRIGGER IF EXISTS trg_referral_credit_on_payment_delete ON public.company_payments;
CREATE TRIGGER trg_referral_credit_on_payment_delete
  AFTER DELETE ON public.company_payments
  FOR EACH ROW EXECUTE FUNCTION public.referral_credit_on_payment_delete();

-- ─── 5. Saldo ────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public._referral_balance(p_company_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'available', coalesce(sum(amount) FILTER (WHERE available_at <= now()), 0),
    'pending', coalesce(sum(amount) FILTER (WHERE available_at > now()), 0),
    'earned', coalesce(sum(amount) FILTER (WHERE kind IN ('credit', 'reversal', 'adjustment')), 0),
    'used', coalesce(-sum(amount) FILTER (WHERE kind = 'usage'), 0)
  )
  FROM public.referral_credit_entries
  WHERE company_id = p_company_id;
$$;

REVOKE ALL ON FUNCTION public._referral_balance(uuid) FROM PUBLIC, anon, authenticated;

-- ─── 6. Tela do cliente ──────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.referral_my_program()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_company_id uuid := public.get_user_company_id(auth.uid());
  v_company RECORD;
  v_balance jsonb;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado' USING ERRCODE = '42501';
  END IF;
  IF v_company_id IS NULL THEN
    RAISE EXCEPTION 'Empresa não encontrada para o usuário' USING ERRCODE = '42501';
  END IF;

  SELECT c.id, c.referral_code, c.billing_cycle, c.subscription_value
    INTO v_company FROM public.companies c WHERE c.id = v_company_id;

  v_balance := public._referral_balance(v_company_id);

  RETURN jsonb_build_object(
    'referral_code', v_company.referral_code,
    'billing_cycle', v_company.billing_cycle,
    'rules', public.referral_program_rules(),
    'balance', jsonb_build_object(
      'available', greatest((v_balance->>'available')::numeric, 0),
      'pending', greatest((v_balance->>'pending')::numeric, 0),
      'earned', greatest((v_balance->>'earned')::numeric, 0),
      'used', (v_balance->>'used')::numeric
    ),
    'referrals', coalesce((
      SELECT jsonb_agg(row_to_json(x) ORDER BY x.created_at DESC)
        FROM (
          SELECT r.id,
                 public.referral_masked_company_name(c.name) AS company_name,
                 CASE
                   WHEN r.status = 'cancelled' THEN 'cancelled'
                   WHEN r.status = 'registered' THEN 'awaiting_payment'
                   WHEN r.status = 'paid' AND r.releases_at > now() THEN 'in_guarantee'
                   ELSE 'released'
                 END AS status,
                 r.program_version,
                 r.created_at,
                 r.paid_at,
                 r.releases_at,
                 r.referred_cycle,
                 r.referred_discount_percent,
                 r.contract_installments,
                 coalesce((
                   SELECT sum(e.amount) FROM public.referral_credit_entries e
                    WHERE e.referral_id = r.id AND e.kind IN ('credit', 'reversal')
                 ), 0) AS credit_amount
            FROM public.referrals r
            LEFT JOIN public.companies c ON c.id = r.referred_company_id
           WHERE r.referrer_company_id = v_company_id
             AND r.referred_company_id IS NOT NULL
        ) x
    ), '[]'::jsonb),
    'entries', coalesce((
      SELECT jsonb_agg(row_to_json(y) ORDER BY y.created_at DESC)
        FROM (
          SELECT e.id, e.kind, e.amount, e.available_at, e.created_at, e.notes,
                 e.source_amount, e.percent_applied,
                 public.referral_masked_company_name(c.name) AS company_name
            FROM public.referral_credit_entries e
            LEFT JOIN public.referrals r ON r.id = e.referral_id
            LEFT JOIN public.companies c ON c.id = r.referred_company_id
           WHERE e.company_id = v_company_id
           ORDER BY e.created_at DESC
           LIMIT 100
        ) y
    ), '[]'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.referral_my_program() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.referral_my_program() TO authenticated;

-- Cadastro: confirma o código sem expor nada além do nome de quem indicou.
CREATE OR REPLACE FUNCTION public.referral_code_lookup(p_code text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE WHEN c.id IS NULL THEN NULL ELSE
    jsonb_build_object('company_name', c.name, 'rules', public.referral_program_rules())
  END
  FROM (SELECT 1) dummy
  LEFT JOIN public.companies c
    ON c.referral_code = upper(trim(coalesce(p_code, '')))
   AND length(trim(coalesce(p_code, ''))) BETWEEN 4 AND 20;
$$;

REVOKE ALL ON FUNCTION public.referral_code_lookup(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.referral_code_lookup(text) TO anon, authenticated;

-- ─── 7. Administração ────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public._referral_assert_admin()
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_super_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Acesso restrito ao administrador da plataforma' USING ERRCODE = '42501';
  END IF;
  RETURN auth.uid();
END;
$$;

REVOKE ALL ON FUNCTION public._referral_assert_admin() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_referral_overview()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public._referral_assert_admin();

  RETURN jsonb_build_object(
    'rules', public.referral_program_rules(),
    'referrals', coalesce((
      SELECT jsonb_agg(row_to_json(x) ORDER BY x.created_at DESC)
        FROM (
          SELECT r.id, r.program_version, r.status AS raw_status,
                 CASE
                   WHEN r.status = 'cancelled' THEN 'cancelled'
                   WHEN r.status = 'registered' THEN 'awaiting_payment'
                   WHEN r.status = 'paid' AND r.releases_at > now() THEN 'in_guarantee'
                   ELSE 'released'
                 END AS status,
                 r.created_at, r.paid_at, r.releases_at, r.cancel_reason,
                 r.referred_cycle, r.referred_discount_percent, r.contract_installments,
                 r.referrer_company_id, rc.name AS referrer_name,
                 r.referred_company_id, dc.name AS referred_name,
                 dc.billing_cycle AS referred_billing_cycle,
                 dc.subscription_value AS referred_subscription_value,
                 dc.subscription_status AS referred_subscription_status,
                 coalesce((
                   SELECT sum(e.amount) FROM public.referral_credit_entries e
                    WHERE e.referral_id = r.id AND e.kind IN ('credit', 'reversal')
                 ), 0) AS credit_amount
            FROM public.referrals r
            LEFT JOIN public.companies rc ON rc.id = r.referrer_company_id
            LEFT JOIN public.companies dc ON dc.id = r.referred_company_id
           WHERE r.referred_company_id IS NOT NULL
        ) x
    ), '[]'::jsonb),
    'balances', coalesce((
      SELECT jsonb_agg(row_to_json(b) ORDER BY b.available DESC, b.company_name)
        FROM (
          SELECT e.company_id, c.name AS company_name, c.billing_cycle,
                 c.subscription_value, c.subscription_expires_at,
                 coalesce(sum(e.amount) FILTER (WHERE e.available_at <= now()), 0) AS available,
                 coalesce(sum(e.amount) FILTER (WHERE e.available_at > now()), 0) AS pending,
                 coalesce(-sum(e.amount) FILTER (WHERE e.kind = 'usage'), 0) AS used
            FROM public.referral_credit_entries e
            JOIN public.companies c ON c.id = e.company_id
           GROUP BY e.company_id, c.name, c.billing_cycle, c.subscription_value, c.subscription_expires_at
        ) b
    ), '[]'::jsonb),
    'entries', coalesce((
      SELECT jsonb_agg(row_to_json(y) ORDER BY y.created_at DESC)
        FROM (
          SELECT e.id, e.company_id, c.name AS company_name, e.kind, e.amount,
                 e.available_at, e.created_at, e.notes, e.charge_reference,
                 e.source_amount, e.percent_applied, e.company_payment_id
            FROM public.referral_credit_entries e
            JOIN public.companies c ON c.id = e.company_id
           ORDER BY e.created_at DESC
           LIMIT 300
        ) y
    ), '[]'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_referral_overview() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_referral_overview() TO authenticated;

-- Vincula indicação fechada fora do link (ex.: empresa criada pelo vendedor).
CREATE OR REPLACE FUNCTION public.admin_referral_link(
  p_referrer_company_id uuid,
  p_referred_company_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin uuid := public._referral_assert_admin();
  v_code text;
  v_id uuid;
BEGIN
  IF p_referrer_company_id IS NULL OR p_referred_company_id IS NULL THEN
    RAISE EXCEPTION 'Informe quem indicou e a empresa indicada';
  END IF;
  IF p_referrer_company_id = p_referred_company_id THEN
    RAISE EXCEPTION 'Uma empresa não pode indicar a si mesma';
  END IF;
  SELECT referral_code INTO v_code FROM public.companies WHERE id = p_referrer_company_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Empresa que indicou não encontrada'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.companies WHERE id = p_referred_company_id) THEN
    RAISE EXCEPTION 'Empresa indicada não encontrada';
  END IF;
  IF EXISTS (SELECT 1 FROM public.referrals WHERE referred_company_id = p_referred_company_id) THEN
    RAISE EXCEPTION 'Esta empresa já tem uma indicação registrada';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.company_payments
     WHERE company_id = p_referred_company_id
       AND type IN ('primeira_venda', 'renovacao', 'renewal')
  ) THEN
    RAISE EXCEPTION 'A empresa indicada já pagou uma contratação; a indicação precisa ser registrada antes';
  END IF;

  INSERT INTO public.referrals (referrer_company_id, referred_company_id, referral_code, created_by)
  VALUES (p_referrer_company_id, p_referred_company_id, coalesce(v_code, 'ADMIN'), v_admin)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_referral_link(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_referral_link(uuid, uuid) TO authenticated;

-- Registra o uso do crédito numa renovação (até 50% da cobrança).
CREATE OR REPLACE FUNCTION public.admin_referral_register_usage(
  p_company_id uuid,
  p_amount numeric,
  p_charge_amount numeric,
  p_charge_reference text,
  p_notes text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin uuid := public._referral_assert_admin();
  v_amount numeric(12,2) := round(coalesce(p_amount, 0), 2);
  v_available numeric(12,2);
  v_limit numeric(12,2);
  v_id uuid;
BEGIN
  IF v_amount <= 0 THEN RAISE EXCEPTION 'Informe um valor positivo'; END IF;
  IF coalesce(p_charge_amount, 0) <= 0 THEN RAISE EXCEPTION 'Informe o valor da cobrança da renovação'; END IF;
  IF coalesce(trim(p_charge_reference), '') = '' THEN
    RAISE EXCEPTION 'Informe a cobrança em que o crédito foi usado';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('referral_credit:' || p_company_id::text, 0));

  v_available := (public._referral_balance(p_company_id)->>'available')::numeric;
  v_limit := round(p_charge_amount * 50 / 100.0, 2);

  IF v_amount > v_available THEN
    RAISE EXCEPTION 'Saldo disponível insuficiente (R$ %)', to_char(v_available, 'FM999G999G990D00');
  END IF;
  IF v_amount > v_limit THEN
    RAISE EXCEPTION 'O crédito abate no máximo 50%% da cobrança (R$ %)', to_char(v_limit, 'FM999G999G990D00');
  END IF;

  INSERT INTO public.referral_credit_entries
    (company_id, kind, amount, available_at, source_amount, charge_reference, notes, created_by)
  VALUES
    (p_company_id, 'usage', -v_amount, now(), round(p_charge_amount, 2), trim(p_charge_reference),
     coalesce(nullif(trim(p_notes), ''), 'Crédito usado na renovação'), v_admin)
  RETURNING id INTO v_id;
  RETURN v_id;
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'Já existe uso registrado para esta cobrança';
END;
$$;

REVOKE ALL ON FUNCTION public.admin_referral_register_usage(uuid, numeric, numeric, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_referral_register_usage(uuid, numeric, numeric, text, text) TO authenticated;

-- Ajuste manual auditável (positivo ou negativo), com justificativa.
CREATE OR REPLACE FUNCTION public.admin_referral_adjust(
  p_company_id uuid,
  p_amount numeric,
  p_notes text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin uuid := public._referral_assert_admin();
  v_id uuid;
BEGIN
  IF round(coalesce(p_amount, 0), 2) = 0 THEN RAISE EXCEPTION 'Informe um valor diferente de zero'; END IF;
  IF length(trim(coalesce(p_notes, ''))) < 5 THEN RAISE EXCEPTION 'Descreva o motivo do ajuste'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.companies WHERE id = p_company_id) THEN
    RAISE EXCEPTION 'Empresa não encontrada';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('referral_credit:' || p_company_id::text, 0));

  INSERT INTO public.referral_credit_entries (company_id, kind, amount, available_at, notes, created_by)
  VALUES (p_company_id, 'adjustment', round(p_amount, 2), now(), trim(p_notes), v_admin)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_referral_adjust(uuid, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_referral_adjust(uuid, numeric, text) TO authenticated;

-- Cancela a indicação e estorna o que ela gerou.
CREATE OR REPLACE FUNCTION public.admin_referral_cancel(p_referral_id uuid, p_reason text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin uuid := public._referral_assert_admin();
  v_ref public.referrals%ROWTYPE;
  v_entry public.referral_credit_entries%ROWTYPE;
BEGIN
  IF length(trim(coalesce(p_reason, ''))) < 5 THEN RAISE EXCEPTION 'Descreva o motivo do cancelamento'; END IF;

  SELECT * INTO v_ref FROM public.referrals WHERE id = p_referral_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Indicação não encontrada'; END IF;
  IF v_ref.status = 'cancelled' THEN RETURN; END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('referral_credit:' || v_ref.referrer_company_id::text, 0));

  FOR v_entry IN
    SELECT e.* FROM public.referral_credit_entries e
     WHERE e.referral_id = v_ref.id AND e.kind = 'credit'
       AND NOT EXISTS (
         SELECT 1 FROM public.referral_credit_entries r
          WHERE r.kind = 'reversal' AND r.reverses_entry_id = e.id
       )
  LOOP
    INSERT INTO public.referral_credit_entries
      (company_id, referral_id, kind, amount, available_at, company_payment_id,
       reverses_entry_id, notes, created_by)
    VALUES
      (v_entry.company_id, v_entry.referral_id, 'reversal', -v_entry.amount,
       CASE WHEN v_entry.available_at > now() THEN v_entry.available_at ELSE now() END,
       v_entry.company_payment_id, v_entry.id, 'Indicação cancelada: ' || trim(p_reason), v_admin);
  END LOOP;

  UPDATE public.referrals
     SET status = 'cancelled', cancelled_at = now(), cancel_reason = trim(p_reason), updated_at = now()
   WHERE id = v_ref.id;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_referral_cancel(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_referral_cancel(uuid, text) TO authenticated;

-- Reprocessa os pagamentos da empresa indicada (recuperação após falha).
CREATE OR REPLACE FUNCTION public.admin_referral_reprocess(p_referral_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ref public.referrals%ROWTYPE;
  v_payment RECORD;
  v_results jsonb := '[]'::jsonb;
BEGIN
  PERFORM public._referral_assert_admin();
  SELECT * INTO v_ref FROM public.referrals WHERE id = p_referral_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Indicação não encontrada'; END IF;
  IF v_ref.referred_company_id IS NULL THEN RETURN v_results; END IF;

  FOR v_payment IN
    SELECT p.id FROM public.company_payments p
     WHERE p.company_id = v_ref.referred_company_id
       AND p.type IN ('primeira_venda', 'renovacao', 'renewal')
     ORDER BY p.payment_date, p.created_at
     LIMIT 6
  LOOP
    v_results := v_results || jsonb_build_object(
      'payment_id', v_payment.id,
      'result', public._referral_process_payment(v_payment.id)
    );
  END LOOP;
  RETURN v_results;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_referral_reprocess(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_referral_reprocess(uuid) TO authenticated;

COMMENT ON TABLE public.referral_credit_entries IS
  'Indique e Ganhe: extrato do crédito de quem indicou (crédito, uso, estorno, ajuste).';


-- ─── 8. Ficha da empresa (admin) ─────────────────────────────────────────────
-- Indique e Ganhe na ficha da empresa (admin): crédito da empresa, quem a
-- indicou (e o desconto que ela deve receber na 1ª contratação) e quantas
-- empresas ela já indicou. Leitura apenas.
-- Acesso: admin da plataforma, quem tem a tela Empresas por permissão
-- explícita, ou o vendedor responsável pela empresa.
CREATE OR REPLACE FUNCTION public.admin_company_referral_info(p_company_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_balance jsonb;
  v_referred_by jsonb;
BEGIN
  IF v_uid IS NULL OR NOT (
    public.is_super_admin(v_uid)
    OR EXISTS (SELECT 1 FROM public.admin_permissions ap WHERE ap.user_id = v_uid AND ap.permission = 'admin_empresas')
    OR EXISTS (
      SELECT 1 FROM public.companies c JOIN public.salespeople s ON s.id = c.salesperson_id
       WHERE c.id = p_company_id AND s.user_id = v_uid
    )
  ) THEN
    RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501';
  END IF;

  v_balance := public._referral_balance(p_company_id);

  SELECT jsonb_build_object(
           'referral_id', r.id,
           'company_id', r.referrer_company_id,
           'company_name', c.name,
           'status', CASE
             WHEN r.status = 'cancelled' THEN 'cancelled'
             WHEN r.status = 'registered' THEN 'awaiting_payment'
             WHEN r.status = 'paid' AND r.releases_at > now() THEN 'in_guarantee'
             ELSE 'released'
           END,
           'program_version', r.program_version,
           'discount_percent', CASE WHEN r.program_version = 2 THEN coalesce(r.referred_discount_percent,
             CASE WHEN d.billing_cycle = 'yearly' THEN 10 ELSE 30 END) END
         )
    INTO v_referred_by
    FROM public.referrals r
    JOIN public.companies d ON d.id = r.referred_company_id
    LEFT JOIN public.companies c ON c.id = r.referrer_company_id
   WHERE r.referred_company_id = p_company_id
   LIMIT 1;

  RETURN jsonb_build_object(
    'balance', v_balance,
    'referred_by', v_referred_by,
    'referrals_made', (
      SELECT count(*) FROM public.referrals r
       WHERE r.referrer_company_id = p_company_id AND r.referred_company_id IS NOT NULL
         AND r.status <> 'cancelled'
    ),
    'rules', public.referral_program_rules()
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_company_referral_info(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_company_referral_info(uuid) TO authenticated;
