-- ============================================================================
-- Ponto eletrônico: feriados da empresa, abono de dia e correção da RLS
-- ============================================================================
-- 1) A RLS de `holidays` permitia que QUALQUER usuário autenticado apagasse ou
--    "tomasse" (UPDATE company_id) os feriados nacionais (company_id NULL), que
--    valem para todas as empresas. A leitura também era aberta (USING true) e
--    expunha os feriados cadastrados por outras empresas. Agora:
--      • leitura: feriados nacionais + os da própria empresa;
--      • escrita: somente linhas da própria empresa e por quem gere o ponto
--        (mesmo gate das RPCs administrativas do ponto: can_manage_timeclock);
--      • feriado nacional (company_id NULL) não é alterável pelo tenant.
-- 2) Feriado nacional de 20/11 (Consciência Negra, Lei 14.759/2023) faltava no
--    seed e o dia aparecia como falta para todo mundo.
-- 3) Abono de dia por funcionário. Fica em tabela própria, e NÃO em
--    time_sheets, porque recompute_time_sheet apaga a linha do dia sem batidas
--    e sobrescreve status/saldo a cada batida: um abono gravado ali sumiria.
--    Escrita apenas por RPC (empresa derivada de auth.uid(), justificativa
--    obrigatória) e remoção lógica com motivo, preservando a trilha.

BEGIN;
SET LOCAL lock_timeout = '10s';

-- ─── 1) Feriados: auditoria mínima e validação ──────────────────────────────
ALTER TABLE public.holidays
  ADD COLUMN IF NOT EXISTS created_by uuid DEFAULT auth.uid(),
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'holidays_name_length_check'
  ) THEN
    ALTER TABLE public.holidays
      ADD CONSTRAINT holidays_name_length_check
      CHECK (char_length(btrim(name)) BETWEEN 1 AND 120);
  END IF;
END $$;

DROP TRIGGER IF EXISTS trg_holidays_updated_at ON public.holidays;
CREATE TRIGGER trg_holidays_updated_at
  BEFORE UPDATE ON public.holidays
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

COMMENT ON TABLE public.holidays IS
  'Feriados considerados pelo ponto. company_id NULL = nacional (somente leitura para tenants); '
  'company_id preenchido = feriado cadastrado pela empresa (municipal, estadual, ponto facultativo). '
  'is_recurring repete pelo mês/dia em todos os anos.';

-- ─── RLS de holidays ───────────────────────────────────────────────────────
DROP POLICY IF EXISTS "Anyone authenticated can read holidays" ON public.holidays;
DROP POLICY IF EXISTS "Manage own company holidays" ON public.holidays;
DROP POLICY IF EXISTS "Read national and own company holidays" ON public.holidays;
DROP POLICY IF EXISTS "Timeclock managers insert company holidays" ON public.holidays;
DROP POLICY IF EXISTS "Timeclock managers update company holidays" ON public.holidays;
DROP POLICY IF EXISTS "Timeclock managers delete company holidays" ON public.holidays;

CREATE POLICY "Read national and own company holidays"
  ON public.holidays FOR SELECT TO authenticated
  USING (
    company_id IS NULL
    OR company_id = (SELECT public.get_user_company_id(auth.uid()))
  );

CREATE POLICY "Timeclock managers insert company holidays"
  ON public.holidays FOR INSERT TO authenticated
  WITH CHECK (
    company_id = (SELECT public.get_user_company_id(auth.uid()))
    AND (SELECT public.can_manage_timeclock(auth.uid()))
  );

CREATE POLICY "Timeclock managers update company holidays"
  ON public.holidays FOR UPDATE TO authenticated
  USING (
    company_id = (SELECT public.get_user_company_id(auth.uid()))
    AND (SELECT public.can_manage_timeclock(auth.uid()))
  )
  WITH CHECK (
    company_id = (SELECT public.get_user_company_id(auth.uid()))
    AND (SELECT public.can_manage_timeclock(auth.uid()))
  );

CREATE POLICY "Timeclock managers delete company holidays"
  ON public.holidays FOR DELETE TO authenticated
  USING (
    company_id = (SELECT public.get_user_company_id(auth.uid()))
    AND (SELECT public.can_manage_timeclock(auth.uid()))
  );

-- A linha precisa nascer com autor confiável: o default auth.uid() pode ser
-- sobrescrito pelo cliente, então o trigger fixa o autor no INSERT.
CREATE OR REPLACE FUNCTION public.holidays_set_created_by()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.company_id IS NOT NULL THEN
    NEW.created_by := auth.uid();
  END IF;
  NEW.name := btrim(NEW.name);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_holidays_set_created_by ON public.holidays;
CREATE TRIGGER trg_holidays_set_created_by
  BEFORE INSERT ON public.holidays
  FOR EACH ROW EXECUTE FUNCTION public.holidays_set_created_by();

-- Na edição, empresa e autor não mudam; o nome continua normalizado.
CREATE OR REPLACE FUNCTION public.holidays_guard_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.company_id := OLD.company_id;
  NEW.created_by := OLD.created_by;
  NEW.created_at := OLD.created_at;
  NEW.name := btrim(NEW.name);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_holidays_guard_update ON public.holidays;
CREATE TRIGGER trg_holidays_guard_update
  BEFORE UPDATE ON public.holidays
  FOR EACH ROW EXECUTE FUNCTION public.holidays_guard_update();

-- Uma data só pode ter um feriado cadastrado pela mesma empresa.
CREATE UNIQUE INDEX IF NOT EXISTS idx_holidays_company_date_unique
  ON public.holidays (company_id, date)
  WHERE company_id IS NOT NULL;

-- ─── 2) Feriado nacional que faltava ───────────────────────────────────────
INSERT INTO public.holidays (company_id, date, name, is_recurring)
VALUES (NULL, '2026-11-20', 'Consciência Negra', true)
ON CONFLICT DO NOTHING;

-- ─── 3) Abono de dia ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.time_day_allowances (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id     uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  employee_id    uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  date           date NOT NULL,
  reason         text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 1 AND 500),
  created_by     uuid NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  revoked_at     timestamptz,
  revoked_by     uuid,
  revoke_reason  text,
  CONSTRAINT time_day_allowances_revoke_consistency CHECK (
    (revoked_at IS NULL AND revoked_by IS NULL AND revoke_reason IS NULL)
    OR (revoked_at IS NOT NULL AND revoked_by IS NOT NULL
        AND char_length(btrim(revoke_reason)) BETWEEN 1 AND 500)
  )
);

-- No máximo um abono ATIVO por funcionário e dia; os removidos ficam na trilha.
CREATE UNIQUE INDEX IF NOT EXISTS idx_time_day_allowances_active_unique
  ON public.time_day_allowances (employee_id, date)
  WHERE revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_time_day_allowances_company_date
  ON public.time_day_allowances (company_id, date);

COMMENT ON TABLE public.time_day_allowances IS
  'Abono de um dia do funcionário (não conta falta nem saldo negativo). Escrita só pelas RPCs '
  'grant_time_day_allowance/revoke_time_day_allowance; remoção é lógica (revoked_*).';

ALTER TABLE public.time_day_allowances ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Timeclock managers view company allowances" ON public.time_day_allowances;
CREATE POLICY "Timeclock managers view company allowances"
  ON public.time_day_allowances FOR SELECT TO authenticated
  USING (
    company_id = (SELECT public.get_user_company_id(auth.uid()))
    AND (SELECT public.can_manage_timeclock(auth.uid()))
  );

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.time_day_allowances FROM anon, authenticated;
GRANT SELECT ON public.time_day_allowances TO authenticated;
GRANT ALL ON public.time_day_allowances TO service_role;

CREATE OR REPLACE FUNCTION public.grant_time_day_allowance(
  p_employee_id uuid,
  p_date        date,
  p_reason      text
)
RETURNS public.time_day_allowances
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid         uuid := auth.uid();
  v_company     uuid;
  v_emp_company uuid;
  v_row         public.time_day_allowances%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '28000';
  END IF;

  v_company := public.get_user_company_id(v_uid);
  IF v_company IS NULL THEN
    RAISE EXCEPTION 'company_not_found' USING ERRCODE = 'P0001';
  END IF;
  IF NOT public.can_manage_timeclock(v_uid) THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;
  IF p_date IS NULL THEN
    RAISE EXCEPTION 'allowance_date_required' USING ERRCODE = '22023';
  END IF;
  IF NULLIF(btrim(p_reason), '') IS NULL THEN
    RAISE EXCEPTION 'allowance_reason_required' USING ERRCODE = '22023';
  END IF;

  SELECT e.company_id INTO v_emp_company
  FROM public.employees e
  WHERE e.id = p_employee_id;

  IF v_emp_company IS NULL OR v_emp_company IS DISTINCT FROM v_company THEN
    RAISE EXCEPTION 'employee_not_in_company' USING ERRCODE = '42501';
  END IF;

  -- Serializa abonos concorrentes do mesmo funcionário/dia para devolver um
  -- erro de negócio claro em vez de violação de índice.
  PERFORM pg_advisory_xact_lock(hashtextextended(p_employee_id::text || '|' || p_date::text, 0));

  IF EXISTS (
    SELECT 1 FROM public.time_day_allowances a
    WHERE a.employee_id = p_employee_id
      AND a.date = p_date
      AND a.revoked_at IS NULL
  ) THEN
    RAISE EXCEPTION 'allowance_already_exists' USING ERRCODE = '23505';
  END IF;

  INSERT INTO public.time_day_allowances (company_id, employee_id, date, reason, created_by)
  VALUES (v_company, p_employee_id, p_date, btrim(p_reason), v_uid)
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

COMMENT ON FUNCTION public.grant_time_day_allowance(uuid, date, text) IS
  'Abona um dia do funcionário da empresa do gestor. Exige can_manage_timeclock e justificativa.';
REVOKE ALL ON FUNCTION public.grant_time_day_allowance(uuid, date, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.grant_time_day_allowance(uuid, date, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.revoke_time_day_allowance(
  p_allowance_id uuid,
  p_reason       text
)
RETURNS public.time_day_allowances
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid     uuid := auth.uid();
  v_company uuid;
  v_row     public.time_day_allowances%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '28000';
  END IF;

  v_company := public.get_user_company_id(v_uid);
  IF v_company IS NULL THEN
    RAISE EXCEPTION 'company_not_found' USING ERRCODE = 'P0001';
  END IF;
  IF NOT public.can_manage_timeclock(v_uid) THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;
  IF NULLIF(btrim(p_reason), '') IS NULL THEN
    RAISE EXCEPTION 'allowance_reason_required' USING ERRCODE = '22023';
  END IF;

  UPDATE public.time_day_allowances a
  SET revoked_at = now(),
      revoked_by = v_uid,
      revoke_reason = btrim(p_reason)
  WHERE a.id = p_allowance_id
    AND a.company_id = v_company
    AND a.revoked_at IS NULL
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'allowance_not_found' USING ERRCODE = 'P0002';
  END IF;

  RETURN v_row;
END;
$$;

COMMENT ON FUNCTION public.revoke_time_day_allowance(uuid, text) IS
  'Remove (logicamente) um abono ativo da empresa do gestor, registrando quem, quando e por quê.';
REVOKE ALL ON FUNCTION public.revoke_time_day_allowance(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.revoke_time_day_allowance(uuid, text) TO authenticated, service_role;

COMMIT;
