-- =============================================================================
-- Cadastro iniciado (/cadastro): contato salvo desde o preenchimento
-- =============================================================================
-- Quando o WhatsApp do visitante fica completo e válido, o servidor grava um
-- "cadastro iniciado". Cada campo válido depois atualiza o MESMO registro; ao
-- criar a conta, o self-register liga o registro à empresa. Se a pessoa não
-- concluir em ~30 min, o vendedor do rodízio reservado (ou o dono atual do
-- contato) recebe um aviso no painel.
--
-- Fronteira: edge pública `signup-lead` (rate limit por hash de IP + honeypot)
-- chama a RPC service-role `upsert_signup_lead`. O cliente nunca escolhe
-- vendedor, etapa anterior ou empresa. Leitura: super_admin, permissão do CRM
-- admin ou o próprio vendedor dono do registro.
-- LGPD: só campo completo e válido; registro não convertido é apagado em 90 dias.
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.signup_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- SHA-256 do token opaco do navegador (o mesmo navegador atualiza o registro).
  token_hash text NOT NULL UNIQUE
    CONSTRAINT signup_leads_token_hash_format CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  phone_digits text NOT NULL
    CONSTRAINT signup_leads_phone_format CHECK (phone_digits ~ '^[0-9]{8,15}$'),
  country_code text NOT NULL DEFAULT 'BR'
    CONSTRAINT signup_leads_country_format CHECK (country_code ~ '^[A-Z]{2}$'),
  contact_name text CHECK (contact_name IS NULL OR length(contact_name) <= 200),
  email text CHECK (email IS NULL OR length(email) <= 255),
  company_name text CHECK (company_name IS NULL OR length(company_name) <= 200),
  utm jsonb NOT NULL DEFAULT '{}'::jsonb
    CONSTRAINT signup_leads_utm_object CHECK (jsonb_typeof(utm) = 'object'),
  salesperson_id uuid REFERENCES public.salespeople(id) ON DELETE SET NULL,
  reservation_id uuid REFERENCES public.signup_salesperson_reservations(id) ON DELETE SET NULL,
  stage text NOT NULL DEFAULT 'whatsapp'
    CONSTRAINT signup_leads_stage_check CHECK (stage IN ('whatsapp', 'senha', 'convertido')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  reached_password_at timestamptz,
  converted_at timestamptz,
  company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
  abandoned_notified_at timestamptz
);

CREATE INDEX IF NOT EXISTS signup_leads_phone_idx ON public.signup_leads (phone_digits, created_at DESC);
CREATE INDEX IF NOT EXISTS signup_leads_email_idx ON public.signup_leads (lower(email)) WHERE email IS NOT NULL;
CREATE INDEX IF NOT EXISTS signup_leads_pending_idx ON public.signup_leads (updated_at)
  WHERE converted_at IS NULL AND abandoned_notified_at IS NULL;
CREATE INDEX IF NOT EXISTS signup_leads_salesperson_idx ON public.signup_leads (salesperson_id, created_at DESC);

ALTER TABLE public.signup_leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.signup_leads FORCE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.signup_leads FROM anon, authenticated, PUBLIC;
GRANT SELECT ON TABLE public.signup_leads TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.signup_leads TO service_role;

DROP POLICY IF EXISTS "Platform sales read signup leads" ON public.signup_leads;
CREATE POLICY "Platform sales read signup leads"
  ON public.signup_leads FOR SELECT TO authenticated
  USING (
    public.has_role((SELECT auth.uid()), 'super_admin'::public.app_role)
    OR public.has_admin_permission((SELECT auth.uid()), 'admin_crm')
    OR (salesperson_id IS NOT NULL AND salesperson_id = public.current_salesperson_id())
  );

COMMENT ON TABLE public.signup_leads IS
  'Cadastro iniciado no /cadastro (contato salvo antes da conta). Escrita só via edge signup-lead (service_role). Não convertidos expiram em 90 dias.';

-- Rate limit da edge pública (hash com salt do IP; limpo em 2 dias).
CREATE TABLE IF NOT EXISTS public.signup_lead_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ip_hash text NOT NULL CHECK (ip_hash ~ '^[0-9a-f]{64}$'),
  created_lead boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS signup_lead_attempts_ip_idx
  ON public.signup_lead_attempts (ip_hash, created_at DESC);
ALTER TABLE public.signup_lead_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.signup_lead_attempts FORCE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.signup_lead_attempts FROM anon, authenticated, PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.signup_lead_attempts TO service_role;

-- -----------------------------------------------------------------------------
-- Upsert do cadastro iniciado (service_role, chamado pela edge signup-lead)
-- -----------------------------------------------------------------------------
-- Campos NULL/vazios não apagam o que já foi salvo. Etapa só avança.
-- Retorno: { status: saved|rate_limited|invalid, lead_id, created }
CREATE OR REPLACE FUNCTION public.upsert_signup_lead(
  p_token_hash text,
  p_ip_hash text,
  p_phone text,
  p_country_code text,
  p_contact_name text,
  p_email text,
  p_company_name text,
  p_stage text,
  p_utm jsonb,
  p_reservation_token_hash text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_phone text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  v_country text := upper(coalesce(nullif(btrim(p_country_code), ''), 'BR'));
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_name text := nullif(left(btrim(coalesce(p_contact_name, '')), 200), '');
  v_company text := nullif(left(btrim(coalesce(p_company_name, '')), 200), '');
  v_stage text := coalesce(p_stage, 'whatsapp');
  v_calls integer := 0;
  v_created_count integer := 0;
  v_attempt uuid;
  v_lead public.signup_leads%ROWTYPE;
  v_resolved jsonb;
  v_salesperson uuid;
  v_reservation uuid;
  v_utm jsonb := '{}'::jsonb;
  v_key text;
  v_value text;
  v_created boolean := false;
BEGIN
  IF p_token_hash IS NULL OR p_token_hash !~ '^[0-9a-f]{64}$'
     OR p_ip_hash IS NULL OR p_ip_hash !~ '^[0-9a-f]{64}$'
     OR (p_reservation_token_hash IS NOT NULL AND p_reservation_token_hash !~ '^[0-9a-f]{64}$')
     OR v_stage NOT IN ('whatsapp', 'senha')
     OR v_country !~ '^[A-Z]{2}$'
     OR length(v_phone) NOT BETWEEN 8 AND 15
     OR (v_country = 'BR' AND length(public.signup_phone_digits(v_phone)) NOT IN (10, 11))
     OR (v_email IS NOT NULL AND (length(v_email) > 255 OR v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$')) THEN
    RETURN jsonb_build_object('status', 'invalid');
  END IF;

  -- Brasil: guarda sem DDI, igual ao telefone do cadastro da empresa.
  IF v_country = 'BR' THEN v_phone := public.signup_phone_digits(v_phone); END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('signup-lead-ip:' || p_ip_hash, 0));
  SELECT count(*)::integer, count(*) FILTER (WHERE created_lead)::integer
    INTO v_calls, v_created_count
  FROM public.signup_lead_attempts
  WHERE ip_hash = p_ip_hash AND created_at >= now() - interval '1 hour';
  IF v_calls >= 60 THEN
    RETURN jsonb_build_object('status', 'rate_limited');
  END IF;
  INSERT INTO public.signup_lead_attempts (ip_hash) VALUES (p_ip_hash) RETURNING id INTO v_attempt;

  IF jsonb_typeof(p_utm) = 'object' THEN
    FOR v_key IN SELECT unnest(ARRAY['utm_source','utm_medium','utm_campaign','utm_content','utm_term']) LOOP
      v_value := left(btrim(regexp_replace(coalesce(p_utm ->> v_key, ''), '[[:cntrl:]]', ' ', 'g')), 200);
      IF v_value <> '' THEN v_utm := v_utm || jsonb_build_object(v_key, v_value); END IF;
    END LOOP;
    IF coalesce(p_utm ->> 'has_fbclid', '') = 'true' THEN
      v_utm := v_utm || jsonb_build_object('has_fbclid', true);
    END IF;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('signup-lead-token:' || p_token_hash, 0));
  SELECT * INTO v_lead FROM public.signup_leads WHERE token_hash = p_token_hash FOR UPDATE;

  -- Outro navegador com o mesmo WhatsApp/e-mail e ainda não convertido:
  -- deduplica no registro existente (o token novo passa a apontar pra ele).
  IF NOT FOUND THEN
    SELECT * INTO v_lead FROM public.signup_leads
    WHERE converted_at IS NULL
      AND created_at >= now() - interval '30 days'
      AND (phone_digits = v_phone OR (v_email IS NOT NULL AND lower(email) = v_email))
    ORDER BY updated_at DESC
    LIMIT 1
    FOR UPDATE;
    IF FOUND THEN
      UPDATE public.signup_leads SET token_hash = p_token_hash WHERE id = v_lead.id;
    END IF;
  END IF;

  -- Vendedor: dono atual do contato > reserva do rodízio deste navegador.
  v_resolved := public.resolve_signup_salesperson(p_reservation_token_hash, v_email, v_phone, NULL);
  v_salesperson := nullif(v_resolved ->> 'salesperson_id', '')::uuid;
  v_reservation := nullif(v_resolved ->> 'reservation_id', '')::uuid;

  IF v_lead.id IS NULL THEN
    IF v_created_count >= 10 THEN
      RETURN jsonb_build_object('status', 'rate_limited');
    END IF;
    INSERT INTO public.signup_leads (
      token_hash, phone_digits, country_code, contact_name, email, company_name,
      utm, salesperson_id, reservation_id, stage, reached_password_at
    ) VALUES (
      p_token_hash, v_phone, v_country, v_name, v_email, v_company,
      v_utm, v_salesperson, v_reservation, v_stage,
      CASE WHEN v_stage = 'senha' THEN now() END
    )
    RETURNING * INTO v_lead;
    UPDATE public.signup_lead_attempts SET created_lead = true WHERE id = v_attempt;
    v_created := true;
  ELSIF v_lead.converted_at IS NULL THEN
    UPDATE public.signup_leads SET
      phone_digits = v_phone,
      country_code = v_country,
      contact_name = coalesce(v_name, contact_name),
      email = coalesce(v_email, email),
      company_name = coalesce(v_company, company_name),
      utm = CASE WHEN utm = '{}'::jsonb THEN v_utm ELSE utm END,
      salesperson_id = coalesce(salesperson_id, v_salesperson),
      reservation_id = coalesce(reservation_id, v_reservation),
      stage = CASE WHEN v_stage = 'senha' THEN 'senha' ELSE stage END,
      reached_password_at = CASE WHEN v_stage = 'senha' THEN coalesce(reached_password_at, now()) ELSE reached_password_at END,
      updated_at = now()
    WHERE id = v_lead.id;
  END IF;

  RETURN jsonb_build_object('status', 'saved', 'lead_id', v_lead.id, 'created', v_created);
END
$fn$;

REVOKE ALL ON FUNCTION public.upsert_signup_lead(text, text, text, text, text, text, text, text, jsonb, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_signup_lead(text, text, text, text, text, text, text, text, jsonb, text)
  TO service_role;

-- -----------------------------------------------------------------------------
-- Conversão (chamada pelo self-register depois de criar a empresa)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.convert_signup_lead(
  p_token_hash text,
  p_company_id uuid,
  p_phone text,
  p_email text
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_phone text := public.signup_phone_digits(p_phone);
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_count integer;
BEGIN
  UPDATE public.signup_leads
     SET stage = 'convertido',
         converted_at = now(),
         company_id = p_company_id,
         updated_at = now()
   WHERE converted_at IS NULL
     AND (
       (p_token_hash IS NOT NULL AND token_hash = p_token_hash)
       OR (length(v_phone) >= 8 AND phone_digits = v_phone)
       OR (v_email IS NOT NULL AND lower(email) = v_email)
     );
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END
$fn$;

REVOKE ALL ON FUNCTION public.convert_signup_lead(text, uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.convert_signup_lead(text, uuid, text, text) TO service_role;

-- -----------------------------------------------------------------------------
-- Desistência: aviso ao vendedor depois de 30 min sem conclusão
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.notify_abandoned_signup_leads()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  r record;
  v_count integer := 0;
  v_whatsapp text;
  v_stage_label text;
BEGIN
  FOR r IN
    SELECT l.*, s.user_id AS target_user_id
    FROM public.signup_leads l
    LEFT JOIN public.salespeople s ON s.id = l.salesperson_id
    WHERE l.converted_at IS NULL
      AND l.abandoned_notified_at IS NULL
      AND l.updated_at < now() - interval '30 minutes'
      AND l.created_at > now() - interval '2 days'
    ORDER BY l.updated_at
    LIMIT 200
    FOR UPDATE OF l SKIP LOCKED
  LOOP
    v_whatsapp := CASE WHEN r.country_code = 'BR' THEN '55' || r.phone_digits ELSE r.phone_digits END;
    v_stage_label := CASE r.stage WHEN 'senha' THEN 'chegou na senha' ELSE 'preencheu o WhatsApp' END;

    INSERT INTO public.admin_notifications (type, title, message, data, target_user_id)
    VALUES (
      'signup_abandoned',
      'Cadastro não concluído',
      concat_ws(' • ',
        coalesce(r.contact_name, 'Sem nome'),
        'WhatsApp: ' || v_whatsapp,
        nullif('Empresa: ' || coalesce(r.company_name, ''), 'Empresa: '),
        'Parou em: ' || v_stage_label),
      jsonb_build_object(
        'signup_lead_id', r.id,
        'contact_name', r.contact_name,
        'company_name', r.company_name,
        'whatsapp', v_whatsapp,
        'stage', r.stage,
        'utm_campaign', r.utm ->> 'utm_campaign',
        'utm_content', r.utm ->> 'utm_content'
      ),
      r.target_user_id
    );

    UPDATE public.signup_leads SET abandoned_notified_at = now() WHERE id = r.id;
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END
$fn$;

REVOKE ALL ON FUNCTION public.notify_abandoned_signup_leads() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.notify_abandoned_signup_leads() TO service_role;

-- -----------------------------------------------------------------------------
-- Funil por campanha/criativo (painel admin ou consulta)
-- -----------------------------------------------------------------------------
-- iniciou = primeira interação no /cadastro (reserva do vendedor)
-- whatsapp_salvo / chegou_senha / criou_conta = registros de cadastro iniciado
CREATE OR REPLACE FUNCTION public.admin_signup_funnel(p_from date, p_to date)
RETURNS TABLE (
  utm_campaign text,
  utm_content text,
  iniciou bigint,
  whatsapp_salvo bigint,
  chegou_senha bigint,
  criou_conta bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
BEGIN
  IF auth.role() <> 'service_role'
     AND NOT public.has_role(auth.uid(), 'super_admin'::public.app_role)
     AND NOT public.has_admin_permission(auth.uid(), 'admin_crm') THEN
    RAISE EXCEPTION 'acesso_negado' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  WITH r AS (
    SELECT coalesce(utm ->> 'utm_campaign', '(sem campanha)') AS camp,
           coalesce(utm ->> 'utm_content', '(sem criativo)') AS cont,
           count(*) AS n
    FROM public.signup_salesperson_reservations
    WHERE (created_at AT TIME ZONE 'America/Sao_Paulo')::date BETWEEN p_from AND p_to
    GROUP BY 1, 2
  ), l AS (
    SELECT coalesce(utm ->> 'utm_campaign', '(sem campanha)') AS camp,
           coalesce(utm ->> 'utm_content', '(sem criativo)') AS cont,
           count(*) AS wa,
           count(*) FILTER (WHERE reached_password_at IS NOT NULL OR converted_at IS NOT NULL) AS senha,
           count(*) FILTER (WHERE converted_at IS NOT NULL) AS conta
    FROM public.signup_leads
    WHERE (created_at AT TIME ZONE 'America/Sao_Paulo')::date BETWEEN p_from AND p_to
    GROUP BY 1, 2
  )
  SELECT coalesce(r.camp, l.camp), coalesce(r.cont, l.cont),
         coalesce(r.n, 0), coalesce(l.wa, 0), coalesce(l.senha, 0), coalesce(l.conta, 0)
  FROM r FULL OUTER JOIN l ON l.camp = r.camp AND l.cont = r.cont
  ORDER BY 3 DESC, 4 DESC;
END
$fn$;

REVOKE ALL ON FUNCTION public.admin_signup_funnel(date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_signup_funnel(date, date) TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Perfil do cadastro curto: segmento e "como nos conheceu" depois, no sistema
-- -----------------------------------------------------------------------------
-- O /cadastro curto não pergunta segmento nem origem. No primeiro acesso, o
-- admin da empresa responde com um clique. Só preenche campo VAZIO (nunca
-- troca o que já existe; a mudança continua com o painel master).
CREATE OR REPLACE FUNCTION public.get_company_signup_profile()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_company uuid := public.get_user_company_id(auth.uid());
  v_row record;
BEGIN
  IF auth.uid() IS NULL OR v_company IS NULL OR NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RETURN jsonb_build_object('can_edit', false, 'needs_segment', false, 'needs_origin', false);
  END IF;
  SELECT segments, origin, created_at INTO v_row FROM public.companies WHERE id = v_company;
  -- Só empresas do cadastro curto (lançado em 18/12/2026). Clientes antigos
  -- com campo vazio não recebem pergunta nova do nada.
  IF v_row.created_at < timestamptz '2026-12-18 00:00:00-03' THEN
    RETURN jsonb_build_object('can_edit', false, 'needs_segment', false, 'needs_origin', false);
  END IF;
  RETURN jsonb_build_object(
    'can_edit', true,
    'needs_segment', coalesce(cardinality(v_row.segments), 0) = 0,
    'needs_origin', nullif(btrim(coalesce(v_row.origin, '')), '') IS NULL
  );
END
$fn$;

REVOKE ALL ON FUNCTION public.get_company_signup_profile() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_company_signup_profile() TO authenticated;

CREATE OR REPLACE FUNCTION public.set_company_signup_profile(p_segment text, p_origin text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_company uuid := public.get_user_company_id(auth.uid());
  v_segment text := nullif(lower(btrim(coalesce(p_segment, ''))), '');
  v_origin text;
  v_segment_set boolean := false;
  v_origin_set boolean := false;
BEGIN
  IF auth.uid() IS NULL OR v_company IS NULL OR NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Somente o administrador da empresa pode responder.' USING ERRCODE = '42501';
  END IF;

  -- Mesma lista do cadastro do site (src/utils/companySegments.ts, site/selectableInSignup).
  IF v_segment IS NOT NULL AND v_segment NOT IN (
    'refrigeracao','eletrica','solar','telecom','cftv','construcao',
    'elevadores','limpeza','dedetizacao','ti_assistencia','outro'
  ) THEN
    RAISE EXCEPTION 'Segmento inválido.' USING ERRCODE = '22023';
  END IF;

  -- Origem: só as opções públicas do cadastro, com a grafia do catálogo.
  IF nullif(btrim(coalesce(p_origin, '')), '') IS NOT NULL THEN
    SELECT name INTO v_origin FROM public.company_origins
    WHERE show_in_signup = true AND lower(btrim(name)) = lower(btrim(p_origin))
    LIMIT 1;
    IF v_origin IS NULL THEN
      RAISE EXCEPTION 'Origem inválida.' USING ERRCODE = '22023';
    END IF;
  END IF;

  IF v_segment IS NOT NULL THEN
    UPDATE public.companies
       SET segment = v_segment, segments = ARRAY[v_segment]
     WHERE id = v_company AND coalesce(cardinality(segments), 0) = 0;
    v_segment_set := FOUND;
  END IF;

  IF v_origin IS NOT NULL THEN
    UPDATE public.companies
       SET origin = v_origin
     WHERE id = v_company AND nullif(btrim(coalesce(origin, '')), '') IS NULL;
    v_origin_set := FOUND;
  END IF;

  RETURN jsonb_build_object('segment_set', v_segment_set, 'origin_set', v_origin_set);
END
$fn$;

REVOKE ALL ON FUNCTION public.set_company_signup_profile(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_company_signup_profile(text, text) TO authenticated;

COMMIT;

-- -----------------------------------------------------------------------------
-- Crons: aviso de desistência (5/5 min) e retenção/limpeza (diária)
-- -----------------------------------------------------------------------------
DO $cron$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'notify-abandoned-signup-leads') THEN
    PERFORM cron.unschedule('notify-abandoned-signup-leads');
  END IF;
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'cleanup-signup-leads') THEN
    PERFORM cron.unschedule('cleanup-signup-leads');
  END IF;
END
$cron$;

SELECT cron.schedule(
  'notify-abandoned-signup-leads',
  '*/5 * * * *',
  $job$ SELECT public.notify_abandoned_signup_leads(); $job$
);

SELECT cron.schedule(
  'cleanup-signup-leads',
  '47 4 * * *',
  $job$
    DELETE FROM public.signup_lead_attempts WHERE created_at < now() - interval '2 days';
    DELETE FROM public.signup_leads WHERE converted_at IS NULL AND created_at < now() - interval '90 days';
  $job$
);
