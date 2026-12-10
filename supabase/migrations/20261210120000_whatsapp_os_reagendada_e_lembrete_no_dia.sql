-- =============================================================================
-- WhatsApp: lembrete de véspera não se perde + novo aviso "OS reagendada".
--
-- Parte A (bug, lembrete de véspera descartado):
--   O lembrete "day_before" só era aceito no dia anterior à visita. Quando a OS
--   era criada ou adiada para o dia seguinte DEPOIS do fim da janela de
--   lembretes (ex.: 21h, janela até 18h), o job era adiado para a manhã
--   seguinte e lá descartado como `reminder_day_passed`. O mesmo acontecia com
--   OS adiada para o próprio dia e com visita de segunda quando a janela não
--   inclui domingo. Em 30 dias, ~13 OS de um único tenant ficaram sem lembrete.
--   Agora, se a véspera passou sem envio, o lembrete sai na manhã da visita
--   (quando a janela abrir) desde que o horário ainda não tenha passado. A
--   chave de idempotência é a mesma da véspera, então quem já recebeu na
--   véspera não recebe de novo. O texto usa a data por extenso, sem "amanhã".
--
-- Parte B (novo aviso opt-in `os.reagendada`):
--   Mudou a data/hora da primeira jornada de uma OS ainda agendada/pendente, o
--   cliente recebe "sua visita foi remarcada para ...". Regras:
--     - opt-in em automation_preferences #>> '{os,events,reagendada,enabled}'
--       (ausente = desligado; sem backfill, nenhum tenant liga sozinho);
--     - só avisa quem JÁ recebeu algo sobre essa OS (OS criada, lembrete ou
--       remarcação anterior). Quem nunca soube da data não precisa saber que
--       ela mudou, e replanejamento em lote de contrato não vira disparo em massa;
--     - 3 min de folga; nova remarcação nesse intervalo cancela a anterior e
--       só a última data é avisada;
--     - janela de lembretes (mesma do "OS criada");
--     - no envio revalida: OS ainda aberta, mesma agenda do momento da
--       remarcação, visita no futuro e o cliente ainda não sabe dessa data
--       (`already_notified`), evitando aviso + lembrete repetidos às 8h;
--     - o gatilho NUNCA impede salvar a OS: falha vira WARNING.
--
-- Base: definições vigentes em produção em 2026-12-10 (pg_get_functiondef).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 0. Instante da visita (primeira jornada) no fuso da empresa. Fonte única para
--    gatilho e validações; NULL quando falta data, hora ou fuso válido.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.whatsapp_os_visit_at(
  p_company_id uuid,
  p_scheduled_date date,
  p_scheduled_time time,
  p_schedule_plan jsonb
)
RETURNS timestamptz
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_date date := p_scheduled_date;
  v_time time := p_scheduled_time;
  v_timezone text;
BEGIN
  IF jsonb_typeof(p_schedule_plan) = 'array' AND jsonb_array_length(p_schedule_plan) > 0 THEN
    v_date := (p_schedule_plan->0->>'date')::date;
    v_time := (p_schedule_plan->0->>'time')::time;
  END IF;
  IF v_date IS NULL OR v_time IS NULL THEN RETURN NULL; END IF;
  v_timezone := public.whatsapp_company_timezone(p_company_id);
  IF v_timezone IS NULL THEN RETURN NULL; END IF;
  RETURN (v_date + v_time) AT TIME ZONE v_timezone;
END;
$function$;

COMMENT ON FUNCTION public.whatsapp_os_visit_at(uuid, date, time, jsonb) IS
  'Instante da primeira jornada da OS no fuso IANA da empresa; NULL sem data, hora ou fuso valido.';

REVOKE ALL ON FUNCTION public.whatsapp_os_visit_at(uuid, date, time, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.whatsapp_os_visit_at(uuid, date, time, jsonb) TO service_role;

-- Localiza rápido os avisos de uma OS (gatilho de remarcação e validações).
CREATE INDEX IF NOT EXISTS idx_whatsapp_send_jobs_service_order_source
  ON public.whatsapp_send_jobs (company_id, source_id, event_key)
  WHERE source_type = 'service_order';

-- -----------------------------------------------------------------------------
-- 1. CHECKs de event_key aceitam 'os.reagendada'
-- -----------------------------------------------------------------------------
ALTER TABLE public.whatsapp_template_bindings
  DROP CONSTRAINT IF EXISTS whatsapp_template_bindings_event_key_check;
ALTER TABLE public.whatsapp_template_bindings
  ADD CONSTRAINT whatsapp_template_bindings_event_key_check CHECK (event_key IN (
    'os.scheduled_reminder', 'os.criada', 'os.reagendada', 'os.a_caminho', 'os.em_andamento', 'os.concluida',
    'billing.created', 'billing.before_due', 'billing.due_today', 'billing.after_due',
    'birthday.greeting'
  )) NOT VALID;
ALTER TABLE public.whatsapp_template_bindings
  VALIDATE CONSTRAINT whatsapp_template_bindings_event_key_check;

ALTER TABLE public.whatsapp_send_jobs
  DROP CONSTRAINT IF EXISTS whatsapp_send_jobs_event_key_check;
ALTER TABLE public.whatsapp_send_jobs
  ADD CONSTRAINT whatsapp_send_jobs_event_key_check CHECK (event_key IN (
    'os.scheduled_reminder', 'os.criada', 'os.reagendada', 'os.a_caminho', 'os.em_andamento', 'os.concluida',
    'billing.created', 'billing.before_due', 'billing.due_today', 'billing.after_due',
    'birthday.greeting'
  )) NOT VALID;
ALTER TABLE public.whatsapp_send_jobs
  VALIDATE CONSTRAINT whatsapp_send_jobs_event_key_check;

COMMENT ON COLUMN public.whatsapp_send_jobs.schedule_snapshot_at IS
  'Instante da primeira jornada da OS que o aviso comunica: lembrete agendado e remarcacao gravam ao enfileirar; OS criada grava no marco de despacho.';

-- -----------------------------------------------------------------------------
-- 2. Enfileiramento: 'os.reagendada' respeita a preferência opt-in
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.whatsapp_enqueue_transactional_job(p_company_id uuid, p_customer_id uuid, p_event_key text, p_source_type text, p_source_id uuid, p_dedupe_key text, p_next_attempt_at timestamp with time zone DEFAULT now())
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_connection public.whatsapp_connections%ROWTYPE;
  v_settings public.company_whatsapp_settings%ROWTYPE;
  v_recipient record;
  v_inserted_id uuid;
  v_first_job_id uuid;
  v_enabled boolean := false;
  v_recipient_dedupe text;
BEGIN
  IF p_company_id IS NULL OR p_customer_id IS NULL OR p_source_id IS NULL THEN
    RETURN NULL;
  END IF;
  IF public.company_has_module(p_company_id, 'whatsapp') IS NOT TRUE THEN
    RETURN NULL;
  END IF;
  IF public.tenant_subscription_allows_access(p_company_id) IS NOT TRUE THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_settings
    FROM public.company_whatsapp_settings
   WHERE company_id = p_company_id;
  IF v_settings.id IS NULL OR v_settings.enabled IS NOT TRUE
     OR v_settings.active_connection_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_connection
    FROM public.whatsapp_connections
   WHERE id = v_settings.active_connection_id
     AND company_id = p_company_id
     AND status = 'connected';
  IF v_connection.id IS NULL THEN RETURN NULL; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.customers c
     WHERE c.id = p_customer_id
       AND c.company_id = p_company_id
       AND c.is_deleted IS FALSE
       AND c.whatsapp_notifications_enabled IS TRUE
  ) THEN RETURN NULL; END IF;

  IF p_event_key LIKE 'os.%' THEN
    v_enabled := CASE p_event_key
      -- Opt-in: ausente = desligado (sem coluna trigger_* legada de fallback).
      WHEN 'os.criada' THEN COALESCE((v_settings.automation_preferences #>> '{os,events,criada,enabled}')::boolean, false)
      WHEN 'os.reagendada' THEN COALESCE((v_settings.automation_preferences #>> '{os,events,reagendada,enabled}')::boolean, false)
      WHEN 'os.a_caminho' THEN COALESCE((v_settings.automation_preferences #>> '{os,events,a_caminho,enabled}')::boolean, v_settings.trigger_a_caminho)
      WHEN 'os.em_andamento' THEN COALESCE((v_settings.automation_preferences #>> '{os,events,em_andamento,enabled}')::boolean, v_settings.trigger_em_andamento)
      WHEN 'os.concluida' THEN COALESCE((v_settings.automation_preferences #>> '{os,events,concluida,enabled}')::boolean, v_settings.trigger_concluida)
      ELSE false END;
  ELSIF p_event_key LIKE 'billing.%' THEN
    v_enabled := COALESCE(
      (v_settings.automation_preferences #>> ARRAY['billing','events',split_part(p_event_key,'.',2),'enabled'])::boolean,
      false
    );
  ELSE
    RETURN NULL;
  END IF;
  IF v_enabled IS NOT TRUE THEN RETURN NULL; END IF;

  FOR v_recipient IN
    SELECT *
      FROM public.whatsapp_resolve_recipients(p_company_id, p_customer_id, p_event_key)
  LOOP
    v_recipient_dedupe := format(
      '%s:recipient:%s',
      p_dedupe_key,
      md5(v_recipient.normalized_phone)
    );
    v_inserted_id := NULL;

    INSERT INTO public.whatsapp_send_jobs (
      company_id, connection_id, provider, customer_id, event_key,
      source_type, source_id, dedupe_key, next_attempt_at,
      recipient_kind, customer_contact_id, recipient_route_id
    ) VALUES (
      p_company_id, v_connection.id, v_connection.provider, p_customer_id, p_event_key,
      p_source_type, p_source_id, v_recipient_dedupe, COALESCE(p_next_attempt_at, now()),
      v_recipient.recipient_kind, v_recipient.customer_contact_id, v_recipient.recipient_route_id
    )
    ON CONFLICT (company_id, dedupe_key) DO NOTHING
    RETURNING id INTO v_inserted_id;

    IF v_first_job_id IS NULL AND v_inserted_id IS NOT NULL THEN
      v_first_job_id := v_inserted_id;
    END IF;
  END LOOP;

  RETURN v_first_job_id;
END;
$function$;

-- -----------------------------------------------------------------------------
-- 3. Grupo de janela: 'os.reagendada' -> reminders (como 'os.criada')
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.whatsapp_event_window_group(p_event_key text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
  SELECT CASE
           WHEN COALESCE(p_event_key, '') IN ('os.scheduled_reminder', 'os.criada', 'os.reagendada') THEN 'reminders'
           WHEN COALESCE(p_event_key, '') LIKE 'os.%' THEN 'transactional'
           ELSE 'reminders'
         END;
$function$;

COMMENT ON FUNCTION public.whatsapp_event_window_group(text) IS
  'Grupo de janela: os.scheduled_reminder, os.criada, os.reagendada, billing.* e birthday.* usam as horas de reminders; demais os.* usam transactional; desconhecido falha fechado.';

REVOKE ALL ON FUNCTION public.whatsapp_event_window_group(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.whatsapp_event_window_group(text) TO service_role;

-- -----------------------------------------------------------------------------
-- 4. Cron do lembrete: véspera perdida vira lembrete na manhã da visita
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.whatsapp_enqueue_scheduled_os_reminders()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  r record;
  v_local_now timestamp;
  v_timing text;
  v_offset integer;
  v_scheduled_at timestamptz;
  v_dedupe_key text;
  v_id uuid;
  v_count integer := 0;
  v_prev_claims text;
  v_assumed_service boolean := false;
BEGIN
  -- Cron (pg_cron) roda sem JWT. Sem identidade, assume service_role só durante
  -- esta execução para passar pela guarda de assinatura das funções de fila.
  -- Só postgres/service_role têm EXECUTE nesta função.
  IF auth.role() IS NULL THEN
    v_prev_claims := current_setting('request.jwt.claims', true);
    PERFORM set_config('request.jwt.claims', '{"role":"service_role"}', true);
    v_assumed_service := true;
  END IF;

  -- O cron de recuperacao ja chama o worker a cada minuto. Suprimimos o trigger
  -- por INSERT durante este lote para nao gerar um HTTP wake por candidata que
  -- apenas colidiu com a chave idempotente.
  PERFORM set_config('app.suppress_whatsapp_worker_notify', 'true', true);

  FOR r IN
    WITH bounded_orders AS (
      SELECT so.id, so.company_id, so.customer_id, so.entry_type, so.status,
             so.scheduled_date, so.scheduled_time, so.schedule_plan
        FROM public.service_orders so
       WHERE so.entry_type = 'os'
         AND so.status IN ('agendada'::public.os_status, 'pendente'::public.os_status)
         AND so.scheduled_time IS NOT NULL
         AND so.scheduled_date BETWEEN ((now() AT TIME ZONE 'UTC')::date - 2)
                                     AND ((now() AT TIME ZONE 'UTC')::date + 2)
      UNION
      SELECT so.id, so.company_id, so.customer_id, so.entry_type, so.status,
             so.scheduled_date, so.scheduled_time, so.schedule_plan
        FROM public.service_orders so
       WHERE so.entry_type = 'os'
         AND so.status IN ('agendada'::public.os_status, 'pendente'::public.os_status)
         AND jsonb_array_length(so.schedule_plan) > 0
         AND (so.schedule_plan->0->>'date')
             BETWEEN (((now() AT TIME ZONE 'UTC')::date - 2)::text)
                 AND (((now() AT TIME ZONE 'UTC')::date + 2)::text)
    ), candidates AS (
      SELECT so.id, so.company_id, so.customer_id, so.entry_type, so.status,
             COALESCE(
               CASE WHEN jsonb_array_length(so.schedule_plan) > 0
                    THEN (so.schedule_plan->0->>'date')::date END,
               so.scheduled_date
             ) AS scheduled_date,
             COALESCE(
               CASE WHEN jsonb_array_length(so.schedule_plan) > 0
                    THEN (so.schedule_plan->0->>'time')::time END,
               so.scheduled_time
             ) AS scheduled_time,
             s.enabled, s.active_connection_id, s.automation_preferences,
             public.whatsapp_company_timezone(so.company_id) AS timezone
        FROM bounded_orders so
        JOIN public.company_whatsapp_settings s ON s.company_id = so.company_id
    )
    SELECT * FROM candidates c
     WHERE c.entry_type = 'os'
       AND c.customer_id IS NOT NULL
       AND c.scheduled_date IS NOT NULL
       AND c.scheduled_time IS NOT NULL
       AND c.status::text IN ('agendada', 'pendente')
       AND c.enabled IS TRUE
       AND c.active_connection_id IS NOT NULL
       AND c.timezone IS NOT NULL
       AND COALESCE(c.automation_preferences #>> '{os,events,scheduled_reminder,enabled}', 'false') = 'true'
  LOOP
    v_timing := CASE
      WHEN r.automation_preferences #>> '{os,events,scheduled_reminder,timing}' = 'same_day' THEN 'same_day'
      ELSE 'day_before'
    END;
    v_offset := CASE WHEN v_timing = 'same_day' THEN 0 ELSE 1 END;
    IF r.timezone IS NULL THEN CONTINUE; END IF;
    v_local_now := now() AT TIME ZONE r.timezone;
    v_scheduled_at := (r.scheduled_date + r.scheduled_time) AT TIME ZONE r.timezone;
    v_dedupe_key := format(
      'os.scheduled_reminder:%s:at=%s:timing=%s',
      r.id,
      floor(EXTRACT(EPOCH FROM v_scheduled_at))::bigint,
      v_timing
    );

    -- Véspera normal OU, para day_before, o próprio dia da visita quando a
    -- véspera passou sem envio (OS criada/adiada depois da janela). A mesma
    -- chave idempotente impede segundo envio para quem já recebeu na véspera.
    -- No dia da visita, só enquanto o horário ainda não passou.
    IF (r.scheduled_date = v_local_now::date + v_offset
        OR (v_timing = 'day_before' AND r.scheduled_date = v_local_now::date))
       AND (r.scheduled_date <> v_local_now::date OR now() < v_scheduled_at) THEN
      BEGIN
        v_id := public.whatsapp_enqueue_scheduled_os_reminder_job(
          r.company_id,
          r.customer_id,
          r.id,
          v_dedupe_key,
          v_scheduled_at,
          v_timing,
          now()
        );
        IF v_id IS NOT NULL THEN v_count := v_count + 1; END IF;
      EXCEPTION WHEN OTHERS THEN
        -- Uma OS inconsistente nao pode impedir os demais tenants do lote.
        RAISE WARNING 'Falha ao enfileirar lembrete WhatsApp da OS %: %', r.id, SQLERRM;
      END;
    END IF;
  END LOOP;

  IF v_assumed_service THEN
    PERFORM set_config('request.jwt.claims', COALESCE(v_prev_claims, ''), true);
  END IF;

  RETURN v_count;
END;
$function$;

REVOKE ALL ON FUNCTION public.whatsapp_enqueue_scheduled_os_reminders() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.whatsapp_enqueue_scheduled_os_reminders() TO service_role;

-- -----------------------------------------------------------------------------
-- 5. Revalidação do lembrete: aceita a manhã da visita e não repete aviso
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.whatsapp_validate_scheduled_os_reminder(p_job_id uuid, p_company_id uuid, p_phone text)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_job public.whatsapp_send_jobs%ROWTYPE;
  v_order public.service_orders%ROWTYPE;
  v_settings public.company_whatsapp_settings%ROWTYPE;
  v_customer public.customers%ROWTYPE;
  v_connection public.whatsapp_connections%ROWTYPE;
  v_recipient record;
  v_timezone text;
  v_local_now timestamp;
  v_timing text;
  v_offset integer;
  v_scheduled_at timestamptz;
  v_expected_dedupe_base text;
  v_expected_dedupe_recipient text;
  v_phone text;
BEGIN
  SELECT * INTO v_job
    FROM public.whatsapp_send_jobs j
   WHERE j.id = p_job_id
     AND j.company_id = p_company_id
     AND j.event_key = 'os.scheduled_reminder'
     AND j.source_type = 'service_order'
     AND j.status = 'processing';
  IF v_job.id IS NULL THEN RETURN 'job_unavailable'; END IF;

  SELECT * INTO v_order
    FROM public.service_orders so
   WHERE so.id = v_job.source_id
     AND so.company_id = p_company_id
     AND so.entry_type = 'os';
  IF v_order.id IS NULL THEN RETURN 'source_unavailable'; END IF;
  IF v_job.customer_id IS DISTINCT FROM v_order.customer_id THEN RETURN 'customer_changed'; END IF;

  IF public.company_has_module(p_company_id, 'whatsapp') IS NOT TRUE THEN
    RETURN 'module_inactive';
  END IF;
  IF public.tenant_subscription_allows_access(p_company_id) IS NOT TRUE THEN
    RETURN 'subscription_inactive';
  END IF;

  SELECT * INTO v_settings
    FROM public.company_whatsapp_settings s
   WHERE s.company_id = p_company_id
     AND s.enabled IS TRUE;
  IF v_settings.id IS NULL THEN RETURN 'automation_disabled'; END IF;
  IF v_settings.active_connection_id IS DISTINCT FROM v_job.connection_id THEN
    RETURN 'connection_changed';
  END IF;
  IF COALESCE(v_settings.automation_preferences #>> '{os,events,scheduled_reminder,enabled}', 'false') <> 'true' THEN
    RETURN 'automation_disabled';
  END IF;

  SELECT * INTO v_connection
    FROM public.whatsapp_connections c
   WHERE c.id = v_job.connection_id
     AND c.company_id = p_company_id
     AND c.provider = v_job.provider
     AND c.status = 'connected';
  IF v_connection.id IS NULL THEN RETURN 'connection_unavailable'; END IF;

  SELECT * INTO v_customer
    FROM public.customers c
   WHERE c.id = v_order.customer_id
     AND c.company_id = p_company_id
     AND c.is_deleted IS FALSE;
  IF v_customer.id IS NULL OR v_customer.whatsapp_notifications_enabled IS NOT TRUE THEN
    RETURN 'customer_opt_out';
  END IF;

  SELECT * INTO v_recipient
    FROM public.whatsapp_resolve_recipients(
      p_company_id, v_order.customer_id, 'os.scheduled_reminder'
    ) r
   WHERE r.recipient_kind = v_job.recipient_kind
     AND r.customer_contact_id IS NOT DISTINCT FROM v_job.customer_contact_id
   LIMIT 1;
  IF v_recipient.normalized_phone IS NULL THEN RETURN 'recipient_unavailable'; END IF;

  v_phone := v_recipient.normalized_phone;
  IF v_phone IS DISTINCT FROM regexp_replace(COALESCE(p_phone, ''), '\D', '', 'g') THEN
    RETURN 'recipient_phone_changed';
  END IF;

  IF v_order.status::text NOT IN ('agendada', 'pendente') THEN RETURN 'status_changed'; END IF;
  IF jsonb_array_length(v_order.schedule_plan) > 0 THEN
    v_order.scheduled_date := (v_order.schedule_plan->0->>'date')::date;
    v_order.scheduled_time := (v_order.schedule_plan->0->>'time')::time;
  END IF;
  IF v_order.scheduled_date IS NULL OR v_order.scheduled_time IS NULL THEN
    RETURN 'schedule_unavailable';
  END IF;

  v_timing := CASE
    WHEN v_settings.automation_preferences #>> '{os,events,scheduled_reminder,timing}' = 'same_day'
      THEN 'same_day'
    ELSE 'day_before'
  END;
  v_offset := CASE WHEN v_timing = 'same_day' THEN 0 ELSE 1 END;
  v_timezone := public.whatsapp_company_timezone(p_company_id);
  IF v_timezone IS NULL THEN RETURN 'timezone_unavailable'; END IF;
  v_scheduled_at := (v_order.scheduled_date + v_order.scheduled_time) AT TIME ZONE v_timezone;
  v_expected_dedupe_base := format(
    'os.scheduled_reminder:%s:at=%s:timing=%s',
    v_order.id,
    floor(EXTRACT(EPOCH FROM v_scheduled_at))::bigint,
    v_timing
  );
  v_expected_dedupe_recipient := format(
    '%s:recipient:%s',
    v_expected_dedupe_base,
    md5(v_phone)
  );

  -- Jobs criados antes desta migration possuem apenas a chave base e, por
  -- compatibilidade, continuam validos se o principal ainda estiver roteado.
  IF v_job.dedupe_key IS DISTINCT FROM v_expected_dedupe_base
     AND v_job.dedupe_key IS DISTINCT FROM v_expected_dedupe_recipient THEN
    RETURN 'schedule_changed';
  END IF;
  IF v_job.schedule_snapshot_at IS DISTINCT FROM v_scheduled_at
     OR v_job.schedule_snapshot_timing IS DISTINCT FROM v_timing THEN
    RETURN 'schedule_changed';
  END IF;

  v_local_now := now() AT TIME ZONE v_timezone;
  -- day_before também vale no próprio dia: é o lembrete que não pôde sair na
  -- véspera (OS criada/adiada depois da janela de envio).
  IF v_order.scheduled_date IS DISTINCT FROM (v_local_now::date + v_offset)
     AND NOT (v_timing = 'day_before' AND v_order.scheduled_date = v_local_now::date) THEN
    RETURN 'reminder_day_passed';
  END IF;
  IF v_order.scheduled_date = v_local_now::date AND now() >= v_scheduled_at THEN
    RETURN 'appointment_passed';
  END IF;

  -- O cliente já foi avisado desta mesma data/hora nas últimas 24h (OS criada
  -- ou remarcação): o lembrete seria a mesma informação repetida.
  IF EXISTS (
    SELECT 1
      FROM public.whatsapp_send_jobs o
     WHERE o.company_id = p_company_id
       AND o.source_type = 'service_order'
       AND o.source_id = v_job.source_id
       AND o.id <> v_job.id
       AND o.event_key IN ('os.criada', 'os.reagendada')
       AND o.sent_at IS NOT NULL
       AND o.sent_at > now() - interval '24 hours'
       AND o.schedule_snapshot_at = v_scheduled_at
       AND o.recipient_kind IS NOT DISTINCT FROM v_job.recipient_kind
       AND o.customer_contact_id IS NOT DISTINCT FROM v_job.customer_contact_id
  ) THEN
    RETURN 'already_notified';
  END IF;

  RETURN 'valid';
END;
$function$;

COMMENT ON FUNCTION public.whatsapp_validate_scheduled_os_reminder(uuid,uuid,text) IS
  'Revalida tenant, rota, destinatario, opt-out, telefone, status e agenda antes do envio; day_before perdido vale na manha da visita; pula quando a mesma data ja foi avisada nas ultimas 24h.';

REVOKE ALL ON FUNCTION public.whatsapp_validate_scheduled_os_reminder(uuid,uuid,text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.whatsapp_validate_scheduled_os_reminder(uuid,uuid,text)
  TO service_role;

-- -----------------------------------------------------------------------------
-- 6. Validação do aviso de remarcação no marco de despacho
-- -----------------------------------------------------------------------------
-- Retornos: 'valid' | 'job_unavailable' | 'source_unavailable' |
--           'customer_changed' | 'automation_disabled' | 'status_changed' |
--           'schedule_unavailable' | 'schedule_changed' | 'appointment_passed' |
--           'already_notified'
CREATE OR REPLACE FUNCTION public.whatsapp_validate_os_rescheduled_notice(
  p_job_id uuid,
  p_company_id uuid
)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_job public.whatsapp_send_jobs%ROWTYPE;
  v_order public.service_orders%ROWTYPE;
  v_enabled text;
  v_visit_at timestamptz;
  v_last_known_at timestamptz;
  v_last_known_found boolean := false;
BEGIN
  SELECT * INTO v_job
    FROM public.whatsapp_send_jobs j
   WHERE j.id = p_job_id
     AND j.company_id = p_company_id
     AND j.event_key = 'os.reagendada'
     AND j.source_type = 'service_order'
     AND j.status = 'processing';
  IF v_job.id IS NULL THEN RETURN 'job_unavailable'; END IF;

  SELECT * INTO v_order
    FROM public.service_orders so
   WHERE so.id = v_job.source_id
     AND so.company_id = p_company_id;
  IF v_order.id IS NULL OR v_order.entry_type IS DISTINCT FROM 'os' THEN
    RETURN 'source_unavailable';
  END IF;
  IF v_job.customer_id IS DISTINCT FROM v_order.customer_id THEN
    RETURN 'customer_changed';
  END IF;

  SELECT s.automation_preferences #>> '{os,events,reagendada,enabled}' INTO v_enabled
    FROM public.company_whatsapp_settings s
   WHERE s.company_id = p_company_id
     AND s.enabled IS TRUE;
  IF COALESCE(v_enabled, 'false') <> 'true' THEN RETURN 'automation_disabled'; END IF;

  IF v_order.status::text NOT IN ('agendada', 'pendente') THEN RETURN 'status_changed'; END IF;

  v_visit_at := public.whatsapp_os_visit_at(
    p_company_id, v_order.scheduled_date, v_order.scheduled_time, v_order.schedule_plan
  );
  IF v_visit_at IS NULL THEN RETURN 'schedule_unavailable'; END IF;
  -- Só vale a agenda do momento da remarcação. Outra mudança depois disso
  -- já cancelou este job ou gerou outro com a data mais nova.
  IF v_job.schedule_snapshot_at IS DISTINCT FROM v_visit_at THEN RETURN 'schedule_changed'; END IF;
  IF now() >= v_visit_at THEN RETURN 'appointment_passed'; END IF;

  -- Última data que este destinatário recebeu sobre a OS. Se já é a data
  -- atual (ex.: lembrete saiu antes, ou a OS voltou para a data original
  -- antes de o aviso anterior sair), não há novidade para contar.
  SELECT o.schedule_snapshot_at, true
    INTO v_last_known_at, v_last_known_found
    FROM public.whatsapp_send_jobs o
   WHERE o.company_id = p_company_id
     AND o.source_type = 'service_order'
     AND o.source_id = v_job.source_id
     AND o.id <> v_job.id
     AND o.event_key IN ('os.criada', 'os.scheduled_reminder', 'os.reagendada')
     AND o.sent_at IS NOT NULL
     AND o.recipient_kind IS NOT DISTINCT FROM v_job.recipient_kind
     AND o.customer_contact_id IS NOT DISTINCT FROM v_job.customer_contact_id
   ORDER BY o.sent_at DESC
   LIMIT 1;
  IF v_last_known_found AND v_last_known_at = v_visit_at THEN
    RETURN 'already_notified';
  END IF;

  RETURN 'valid';
END;
$function$;

COMMENT ON FUNCTION public.whatsapp_validate_os_rescheduled_notice(uuid, uuid) IS
  'Revalida o aviso os.reagendada no marco de despacho: OS aberta, mesmo cliente, aviso ligado, agenda igual a da remarcacao, visita futura e data ainda nao comunicada ao destinatario.';

REVOKE ALL ON FUNCTION public.whatsapp_validate_os_rescheduled_notice(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.whatsapp_validate_os_rescheduled_notice(uuid, uuid) TO service_role;

-- -----------------------------------------------------------------------------
-- 7. Marco de despacho: valida 'os.reagendada' e fotografa a data do
--    'os.criada' (o que o cliente ficou sabendo), base do "já avisado".
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.whatsapp_begin_send_job_dispatch(p_job_id uuid, p_company_id uuid, p_phone text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_job public.whatsapp_send_jobs%ROWTYPE;
  v_validation text;
  v_snapshot_at timestamptz;
BEGIN
  SELECT * INTO v_job
    FROM public.whatsapp_send_jobs j
   WHERE j.id = p_job_id
     AND j.company_id = p_company_id
     AND j.status = 'processing'
   FOR UPDATE;
  IF v_job.id IS NULL OR v_job.dispatch_started_at IS NOT NULL THEN
    RETURN 'job_unavailable';
  END IF;

  IF public.company_has_module(p_company_id, 'whatsapp') IS NOT TRUE THEN
    RETURN 'channel_module_inactive';
  END IF;
  IF v_job.event_key LIKE 'os.%'
     AND public.company_has_module(p_company_id, 'service_operations') IS NOT TRUE THEN
    RETURN 'event_module_inactive';
  END IF;
  IF v_job.event_key LIKE 'billing.%'
     AND public.company_has_module(p_company_id, 'cobrancas') IS NOT TRUE THEN
    RETURN 'event_module_inactive';
  END IF;

  v_snapshot_at := v_job.schedule_snapshot_at;

  IF v_job.event_key = 'os.scheduled_reminder' THEN
    v_validation := public.whatsapp_validate_scheduled_os_reminder(
      p_job_id, p_company_id, p_phone
    );
    IF v_validation IS DISTINCT FROM 'valid' THEN RETURN v_validation; END IF;
  ELSIF v_job.event_key = 'os.criada' THEN
    v_validation := public.whatsapp_validate_os_created_notice(p_job_id, p_company_id);
    IF v_validation IS DISTINCT FROM 'valid' THEN RETURN v_validation; END IF;
    SELECT public.whatsapp_os_visit_at(so.company_id, so.scheduled_date, so.scheduled_time, so.schedule_plan)
      INTO v_snapshot_at
      FROM public.service_orders so
     WHERE so.id = v_job.source_id
       AND so.company_id = p_company_id;
  ELSIF v_job.event_key = 'os.reagendada' THEN
    v_validation := public.whatsapp_validate_os_rescheduled_notice(p_job_id, p_company_id);
    IF v_validation IS DISTINCT FROM 'valid' THEN RETURN v_validation; END IF;
  ELSIF v_job.event_key = 'birthday.greeting' THEN
    v_validation := public.whatsapp_validate_birthday_dispatch(
      p_job_id, p_company_id, p_phone
    );
    IF v_validation IS DISTINCT FROM 'valid' THEN RETURN v_validation; END IF;
  END IF;

  UPDATE public.whatsapp_send_jobs j
     SET dispatch_started_at = now(),
         locked_at = now(),
         schedule_snapshot_at = v_snapshot_at
   WHERE j.id = v_job.id
     AND j.company_id = v_job.company_id
     AND j.status = 'processing'
     AND j.dispatch_started_at IS NULL;
  IF NOT FOUND THEN RETURN 'job_unavailable'; END IF;
  RETURN 'ready';
END;
$function$;

REVOKE ALL ON FUNCTION public.whatsapp_begin_send_job_dispatch(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.whatsapp_begin_send_job_dispatch(uuid, uuid, text) TO service_role;

-- -----------------------------------------------------------------------------
-- 8. Gatilho AFTER UPDATE em service_orders: enfileira 'os.reagendada'
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enqueue_whatsapp_service_order_rescheduled()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_old_at timestamptz;
  v_new_at timestamptz;
  v_dedupe_key text;
BEGIN
  IF NEW.entry_type IS DISTINCT FROM 'os'
     OR NEW.customer_id IS NULL
     OR NEW.customer_id IS DISTINCT FROM OLD.customer_id
     OR NEW.company_id IS DISTINCT FROM OLD.company_id
     OR OLD.status::text NOT IN ('agendada', 'pendente')
     OR NEW.status::text NOT IN ('agendada', 'pendente') THEN
    RETURN NEW;
  END IF;

  -- Nunca impedir a gravação da OS: qualquer falha do aviso vira WARNING.
  BEGIN
    v_old_at := public.whatsapp_os_visit_at(
      OLD.company_id, OLD.scheduled_date, OLD.scheduled_time, OLD.schedule_plan
    );
    v_new_at := public.whatsapp_os_visit_at(
      NEW.company_id, NEW.scheduled_date, NEW.scheduled_time, NEW.schedule_plan
    );
    -- Mexer em outra jornada não muda a data da visita: nada a fazer.
    IF v_old_at IS NOT DISTINCT FROM v_new_at THEN
      RETURN NEW;
    END IF;

    -- A data mudou: remarcação anterior ainda na fila perde a vez, só a
    -- última data é avisada.
    UPDATE public.whatsapp_send_jobs j
       SET status = 'cancelled',
           locked_at = NULL,
           last_error_code = 'schedule_changed',
           last_error = 'A OS foi remarcada de novo antes do envio; só a última data é avisada.'
     WHERE j.company_id = NEW.company_id
       AND j.source_type = 'service_order'
       AND j.source_id = NEW.id
       AND j.event_key = 'os.reagendada'
       AND j.status IN ('pending', 'retry', 'processing')
       AND j.dispatch_started_at IS NULL;

    -- Só é remarcação quando havia data e hora e elas mudaram para outra
    -- data e hora ainda no futuro.
    IF v_old_at IS NULL OR v_new_at IS NULL OR v_new_at <= now() THEN
      RETURN NEW;
    END IF;

    -- Só avisa quem já recebeu algo sobre esta OS. Quem nunca soube da data
    -- recebe o próprio "OS criada" ou o lembrete já com a data nova.
    IF NOT EXISTS (
      SELECT 1
        FROM public.whatsapp_send_jobs j
       WHERE j.company_id = NEW.company_id
         AND j.source_type = 'service_order'
         AND j.source_id = NEW.id
         AND j.event_key IN ('os.criada', 'os.scheduled_reminder', 'os.reagendada')
         AND j.sent_at IS NOT NULL
    ) THEN
      RETURN NEW;
    END IF;

    v_dedupe_key := format(
      'os.reagendada:%s:at=%s:chg=%s',
      NEW.id,
      floor(EXTRACT(EPOCH FROM v_new_at))::bigint,
      floor(EXTRACT(EPOCH FROM clock_timestamp()) * 1000)::bigint
    );
    PERFORM public.whatsapp_enqueue_transactional_job(
      NEW.company_id, NEW.customer_id, 'os.reagendada', 'service_order', NEW.id,
      v_dedupe_key, now() + interval '3 minutes'
    );
    -- Fotografa a data avisada: o envio só sai se a agenda continuar igual.
    UPDATE public.whatsapp_send_jobs j
       SET schedule_snapshot_at = v_new_at
     WHERE j.company_id = NEW.company_id
       AND j.source_type = 'service_order'
       AND j.source_id = NEW.id
       AND j.event_key = 'os.reagendada'
       AND starts_with(j.dedupe_key, v_dedupe_key || ':recipient:');
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'whatsapp os.reagendada nao enfileirado (os=%): % %', NEW.id, SQLSTATE, SQLERRM;
  END;

  RETURN NEW;
END;
$function$;

COMMENT ON FUNCTION public.enqueue_whatsapp_service_order_rescheduled() IS
  'AFTER UPDATE em service_orders: enfileira o aviso opt-in os.reagendada (+3 min) quando a primeira jornada de uma OS aberta muda para outra data futura e o cliente ja recebeu algum aviso da OS. Falha nunca bloqueia a gravacao.';

REVOKE ALL ON FUNCTION public.enqueue_whatsapp_service_order_rescheduled() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enqueue_whatsapp_service_order_rescheduled ON public.service_orders;
CREATE TRIGGER enqueue_whatsapp_service_order_rescheduled
  AFTER UPDATE OF scheduled_date, scheduled_time, schedule_plan ON public.service_orders
  FOR EACH ROW
  WHEN (
    NEW.entry_type = 'os'
    AND NEW.customer_id IS NOT NULL
    AND (OLD.scheduled_date IS DISTINCT FROM NEW.scheduled_date
         OR OLD.scheduled_time IS DISTINCT FROM NEW.scheduled_time
         OR OLD.schedule_plan IS DISTINCT FROM NEW.schedule_plan)
  )
  EXECUTE FUNCTION public.enqueue_whatsapp_service_order_rescheduled();
