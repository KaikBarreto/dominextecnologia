-- ============================================================================
-- Ponto eletrônico — CRUD administrativo transacional e permissão por função
-- ============================================================================
-- Quem recebeu "Gerenciar ponto" OU "Gerenciar funcionários" precisa ter no
-- banco o mesmo acesso que a tela Funcionários concede. Frontend é apenas UX:
-- cada RPC deriva a empresa de auth.uid(), confere o funcionário e mantém a
-- recomposição do espelho na mesma transação da alteração.

BEGIN;
SET LOCAL lock_timeout = '10s';

-- Motivo da invalidação não pode ser misturado às observações originais da
-- batida: ambos fazem parte da trilha trabalhista e precisam permanecer
-- distinguíveis na consulta administrativa.
ALTER TABLE public.time_records
  ADD COLUMN IF NOT EXISTS invalidation_reason text;

-- O schema legado permitia NULL, enquanto a UI sempre interpretou NULL como
-- uma batida válida. A recomposição do espelho, porém, filtra `is_valid = true`.
-- Normalizar antes de habilitar o CRUD evita que uma edição administrativa
-- faça batidas antigas desaparecerem do total do dia.
UPDATE public.time_records
SET is_valid = true
WHERE is_valid IS NULL;

COMMENT ON COLUMN public.time_records.invalidation_reason IS
  'Justificativa administrativa da exclusão lógica da batida.';

CREATE OR REPLACE FUNCTION public.can_manage_timeclock(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT _user_id IS NOT NULL
    AND _user_id = auth.uid()
    AND (
    public.is_admin_or_gestor(_user_id)
    OR EXISTS (
      SELECT 1
      FROM public.user_permissions up
      WHERE up.user_id = _user_id
        AND up.is_active = true
        AND (
          up.permissions ? '*'
          OR up.permissions ? 'fn:manage_timeclock'
          OR up.permissions ? 'fn:manage_employees'
        )
    )
  );
$$;

COMMENT ON FUNCTION public.can_manage_timeclock(uuid) IS
  'Autoriza o usuário autenticado a gerir o ponto: admin/gestor ou permissão explícita de gerenciar ponto/funcionários.';

REVOKE ALL ON FUNCTION public.can_manage_timeclock(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_manage_timeclock(uuid) TO authenticated;

-- Entrada autenticada. Mantém a assinatura pública existente e amplia apenas
-- o gate administrativo. Lançamentos administrativos exigem justificativa.
CREATE OR REPLACE FUNCTION public.register_time_punch(
  p_type        text,
  p_recorded_at timestamptz DEFAULT NULL,
  p_employee_id uuid        DEFAULT NULL,
  p_latitude    numeric     DEFAULT NULL,
  p_longitude   numeric     DEFAULT NULL,
  p_address     text        DEFAULT NULL,
  p_photo_url   text        DEFAULT NULL,
  p_device_info jsonb       DEFAULT NULL,
  p_source      text        DEFAULT 'app',
  p_notes       text        DEFAULT NULL,
  p_force_date  date        DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid         uuid := auth.uid();
  v_company     uuid;
  v_self_emp    uuid;
  v_emp         uuid;
  v_emp_company uuid;
  v_emp_user    uuid;
  v_can_manage  boolean;
  v_is_admin_op boolean;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '28000';
  END IF;

  v_company := public.get_user_company_id(v_uid);
  IF v_company IS NULL THEN
    RAISE EXCEPTION 'company_not_found' USING ERRCODE = 'P0001';
  END IF;

  v_can_manage := public.can_manage_timeclock(v_uid);

  SELECT e.id INTO v_self_emp
  FROM public.employees e
  WHERE e.user_id = v_uid AND e.company_id = v_company
  LIMIT 1;

  IF p_employee_id IS NULL THEN
    v_emp := v_self_emp;
    IF v_emp IS NULL THEN
      RAISE EXCEPTION 'employee_not_linked' USING ERRCODE = 'P0001';
    END IF;
  ELSE
    v_emp := p_employee_id;
    IF v_emp IS DISTINCT FROM v_self_emp AND NOT v_can_manage THEN
      RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF p_force_date IS NOT NULL AND NOT v_can_manage THEN
    RAISE EXCEPTION 'forbidden_force_date' USING ERRCODE = '42501';
  END IF;

  v_is_admin_op := v_emp IS DISTINCT FROM v_self_emp
    OR p_force_date IS NOT NULL
    OR COALESCE(p_source, 'app') = 'admin';

  IF v_is_admin_op AND NULLIF(btrim(p_notes), '') IS NULL THEN
    RAISE EXCEPTION 'punch_notes_required' USING ERRCODE = '22023';
  END IF;

  SELECT e.company_id, e.user_id INTO v_emp_company, v_emp_user
  FROM public.employees e
  WHERE e.id = v_emp;

  IF v_emp_company IS NULL OR v_emp_company IS DISTINCT FROM v_company THEN
    RAISE EXCEPTION 'employee_not_in_company' USING ERRCODE = '42501';
  END IF;

  RETURN public._register_time_punch_core(
    p_company_id         => v_company,
    p_employee_id        => v_emp,
    p_user_id            => v_emp_user,
    p_type               => p_type,
    p_recorded_at        => p_recorded_at,
    p_latitude           => p_latitude,
    p_longitude          => p_longitude,
    p_address            => p_address,
    p_photo_url          => p_photo_url,
    p_device_info        => p_device_info,
    p_source             => COALESCE(p_source, 'app'),
    p_notes              => p_notes,
    p_face_match         => NULL,
    p_face_score         => NULL,
    p_face_model_version => NULL,
    p_force_date         => p_force_date
  );
END;
$$;

COMMENT ON FUNCTION public.register_time_punch(text, timestamptz, uuid, numeric, numeric, text, text, jsonb, text, text, date) IS
  'Registra batida autenticada; gestão por outro funcionário/data exige can_manage_timeclock e justificativa.';

REVOKE ALL ON FUNCTION public.register_time_punch(text, timestamptz, uuid, numeric, numeric, text, text, jsonb, text, text, date)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_time_punch(text, timestamptz, uuid, numeric, numeric, text, text, jsonb, text, text, date)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.update_time_punch_admin(
  p_record_id  uuid,
  p_type       text,
  p_recorded_at timestamptz,
  p_notes      text
)
RETURNS public.time_records
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid       uuid := auth.uid();
  v_company   uuid;
  v_record    public.time_records%ROWTYPE;
  v_updated   public.time_records%ROWTYPE;
  v_timezone  text;
  v_new_date  date;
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
  IF p_type NOT IN ('clock_in', 'break_start', 'break_end', 'clock_out') THEN
    RAISE EXCEPTION 'punch_invalid_type' USING ERRCODE = '22023';
  END IF;
  IF p_recorded_at IS NULL THEN
    RAISE EXCEPTION 'punch_recorded_at_required' USING ERRCODE = '22023';
  END IF;
  IF NULLIF(btrim(p_notes), '') IS NULL THEN
    RAISE EXCEPTION 'punch_notes_required' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_record
  FROM public.time_records tr
  WHERE tr.id = p_record_id
    AND tr.company_id = v_company
    AND COALESCE(tr.is_valid, true)
  FOR UPDATE;

  IF NOT FOUND OR v_record.employee_id IS NULL THEN
    RAISE EXCEPTION 'time_punch_not_found' USING ERRCODE = 'P0002';
  END IF;

  SELECT COALESCE(NULLIF(cs.timezone, ''), 'America/Sao_Paulo')
    INTO v_timezone
  FROM public.company_settings cs
  WHERE cs.company_id = v_company;
  v_timezone := COALESCE(v_timezone, 'America/Sao_Paulo');
  v_new_date := (p_recorded_at AT TIME ZONE v_timezone)::date;

  UPDATE public.time_records
  SET type = p_type,
      recorded_at = p_recorded_at,
      date = v_new_date,
      notes = btrim(p_notes),
      edited_at = now(),
      edited_by = v_uid,
      original_recorded_at = COALESCE(original_recorded_at, recorded_at)
  WHERE id = v_record.id
  RETURNING * INTO v_updated;

  PERFORM public.recompute_time_sheet(v_company, v_record.employee_id, v_record.date);
  IF v_new_date IS DISTINCT FROM v_record.date THEN
    PERFORM public.recompute_time_sheet(v_company, v_record.employee_id, v_new_date);
  END IF;

  RETURN v_updated;
END;
$$;

COMMENT ON FUNCTION public.update_time_punch_admin(uuid, text, timestamptz, text) IS
  'Edita batida válida da empresa do gestor e recompõe, atomicamente, os dias antigo e novo.';
REVOKE ALL ON FUNCTION public.update_time_punch_admin(uuid, text, timestamptz, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_time_punch_admin(uuid, text, timestamptz, text) TO authenticated;

DROP FUNCTION IF EXISTS public.invalidate_time_punch_admin(uuid);

CREATE OR REPLACE FUNCTION public.invalidate_time_punch_admin(
  p_record_id uuid,
  p_notes     text
)
RETURNS public.time_records
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid       uuid := auth.uid();
  v_company   uuid;
  v_record    public.time_records%ROWTYPE;
  v_updated   public.time_records%ROWTYPE;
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
  IF NULLIF(btrim(p_notes), '') IS NULL THEN
    RAISE EXCEPTION 'punch_notes_required' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_record
  FROM public.time_records tr
  WHERE tr.id = p_record_id
    AND tr.company_id = v_company
    AND COALESCE(tr.is_valid, true)
  FOR UPDATE;

  IF NOT FOUND OR v_record.employee_id IS NULL THEN
    RAISE EXCEPTION 'time_punch_not_found' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.time_records
  SET is_valid = false,
      invalidated_at = now(),
      invalidated_by = v_uid,
      invalidation_reason = btrim(p_notes)
  WHERE id = v_record.id
  RETURNING * INTO v_updated;

  PERFORM public.recompute_time_sheet(v_company, v_record.employee_id, v_record.date);
  RETURN v_updated;
END;
$$;

COMMENT ON FUNCTION public.invalidate_time_punch_admin(uuid, text) IS
  'Invalida (soft delete) uma batida da empresa do gestor e recompõe o espelho na mesma transação.';
REVOKE ALL ON FUNCTION public.invalidate_time_punch_admin(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.invalidate_time_punch_admin(uuid, text) TO authenticated;

-- recompute_time_sheet é detalhe interno das RPCs transacionais. Chamá-la
-- diretamente do browser permitia recompor qualquer empresa informada.
REVOKE ALL ON FUNCTION public.recompute_time_sheet(uuid, uuid, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.recompute_time_sheet(uuid, uuid, date) TO service_role;

-- Alinha as policies de leitura com a mesma permissão das RPCs e da tela.
-- Escritas em batidas e espelhos passam exclusivamente pelas RPCs acima, para
-- impedir hard delete, alteração sem justificativa ou espelho inconsistente.
DROP POLICY IF EXISTS "Admin can manage time_records" ON public.time_records;
DROP POLICY IF EXISTS "Admin can view company time_records" ON public.time_records;
DROP POLICY IF EXISTS "Admin can insert time_records" ON public.time_records;
DROP POLICY IF EXISTS "Admin can update time_records" ON public.time_records;
CREATE POLICY "Admin can view company time_records"
  ON public.time_records FOR SELECT TO authenticated
  USING (
    company_id = (SELECT public.get_user_company_id(auth.uid()))
    AND (SELECT public.can_manage_timeclock(auth.uid()))
  );

DROP POLICY IF EXISTS "Users can insert own time_records" ON public.time_records;

DROP POLICY IF EXISTS "Admin can manage schedules" ON public.time_schedules;
CREATE POLICY "Admin can manage schedules"
  ON public.time_schedules FOR ALL TO authenticated
  USING (
    company_id = (SELECT public.get_user_company_id(auth.uid()))
    AND (SELECT public.can_manage_timeclock(auth.uid()))
  )
  WITH CHECK (
    company_id = (SELECT public.get_user_company_id(auth.uid()))
    AND (SELECT public.can_manage_timeclock(auth.uid()))
  );

DROP POLICY IF EXISTS "Admin can manage time_settings" ON public.time_settings;
CREATE POLICY "Admin can manage time_settings"
  ON public.time_settings FOR ALL TO authenticated
  USING (
    company_id = (SELECT public.get_user_company_id(auth.uid()))
    AND (SELECT public.can_manage_timeclock(auth.uid()))
  )
  WITH CHECK (
    company_id = (SELECT public.get_user_company_id(auth.uid()))
    AND (SELECT public.can_manage_timeclock(auth.uid()))
  );

DROP POLICY IF EXISTS "Admin can manage time_sheets" ON public.time_sheets;
DROP POLICY IF EXISTS "Users can manage own time_sheets" ON public.time_sheets;
DROP POLICY IF EXISTS "Users can insert own time_sheets" ON public.time_sheets;
DROP POLICY IF EXISTS "Users can update own time_sheets" ON public.time_sheets;

DROP POLICY IF EXISTS "Admin can view company time_sheets" ON public.time_sheets;
CREATE POLICY "Admin can view company time_sheets"
  ON public.time_sheets FOR SELECT TO authenticated
  USING (
    company_id = (SELECT public.get_user_company_id(auth.uid()))
    AND (SELECT public.can_manage_timeclock(auth.uid()))
  );

COMMIT;
