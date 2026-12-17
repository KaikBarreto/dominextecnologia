BEGIN;

-- Assinatura do cliente por link (responsável ausente na hora do serviço).
--
-- O técnico gera um link para um campo de assinatura (assinatura do cliente da
-- OS ou pergunta "Assinatura" de um checklist). O responsável abre o link, assina
-- e a assinatura cai como resposta daquele campo, durante o preenchimento ou
-- depois da OS concluída. A OS não muda de status.
--
-- Segurança:
-- - O token vai só no link; o banco guarda apenas o SHA-256 dele.
-- - Uso único, validade de 7 dias, um pedido pendente por campo (gerar de novo
--   cancela o anterior).
-- - Nunca sobrescreve: se o campo já tem assinatura, o link é recusado.
-- - Empresa e campo vêm do pedido gravado no servidor, nunca do navegador.
-- - Registro: nome digitado, data/hora do servidor, IP e aparelho. Sem
--   localização (quem assina à distância não está no local do serviço).

CREATE TABLE IF NOT EXISTS public.os_remote_signature_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  service_order_id uuid NOT NULL REFERENCES public.service_orders(id) ON DELETE CASCADE,
  target text NOT NULL CHECK (target IN ('client_signature', 'form_question')),
  question_id uuid NULL REFERENCES public.form_questions(id) ON DELETE CASCADE,
  equipment_id uuid NULL,
  label text NULL,
  token_hash text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'signed', 'canceled')),
  expires_at timestamptz NOT NULL,
  created_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  signed_at timestamptz NULL,
  signer_name text NULL,
  signer_ip text NULL,
  signer_user_agent text NULL,
  canceled_at timestamptz NULL,
  CONSTRAINT os_remote_signature_target_question_chk
    CHECK ((target = 'form_question') = (question_id IS NOT NULL)),
  CONSTRAINT os_remote_signature_client_no_equipment_chk
    CHECK (target = 'form_question' OR equipment_id IS NULL)
);

COMMENT ON TABLE public.os_remote_signature_requests IS
  'Pedidos de assinatura do cliente por link (responsável ausente). Token só em hash; uso único; acesso anônimo só pelas RPCs.';

CREATE INDEX IF NOT EXISTS os_remote_signature_requests_os_idx
  ON public.os_remote_signature_requests (service_order_id, created_at DESC);

-- Um pedido pendente por campo (OS + alvo + pergunta + equipamento).
CREATE UNIQUE INDEX IF NOT EXISTS os_remote_signature_requests_one_pending_uniq
  ON public.os_remote_signature_requests (service_order_id, target, question_id, equipment_id)
  NULLS NOT DISTINCT
  WHERE status = 'pending';

ALTER TABLE public.os_remote_signature_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service_role_full_access_os_remote_signature_requests"
  ON public.os_remote_signature_requests;
CREATE POLICY "service_role_full_access_os_remote_signature_requests"
  ON public.os_remote_signature_requests FOR ALL TO service_role
  USING (true) WITH CHECK (true);

-- Leitura pela própria empresa. Escrita só pelas RPCs abaixo.
DROP POLICY IF EXISTS "Company members view os_remote_signature_requests"
  ON public.os_remote_signature_requests;
CREATE POLICY "Company members view os_remote_signature_requests"
  ON public.os_remote_signature_requests FOR SELECT TO authenticated
  USING (
    company_id = public.get_user_company_id(auth.uid())
    OR public.is_super_admin(auth.uid())
  );

REVOKE ALL ON public.os_remote_signature_requests FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.os_remote_signature_requests FROM authenticated;
GRANT SELECT ON public.os_remote_signature_requests TO authenticated;

-- -----------------------------------------------------------------------------
-- Gera o link (técnico/gestor logado da empresa da OS)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_os_remote_signature_request(
  p_service_order_id uuid,
  p_target text,
  p_question_id uuid DEFAULT NULL,
  p_equipment_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_os record;
  v_question record;
  v_label text;
  v_token text;
  v_expires timestamptz := now() + interval '7 days';
  v_id uuid;
  v_existing text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Faça login para enviar o link de assinatura';
  END IF;

  IF p_target IS NULL OR p_target NOT IN ('client_signature', 'form_question') THEN
    RAISE EXCEPTION 'Campo de assinatura inválido';
  END IF;

  SELECT so.id, so.company_id, so.status, so.client_signature, so.form_template_id
    INTO v_os
    FROM public.service_orders so
   WHERE so.id = p_service_order_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ordem de serviço não encontrada';
  END IF;

  -- COALESCE: usuário sem empresa devolve NULL e `IF NOT (NULL)` não barraria.
  IF NOT (
    COALESCE(v_os.company_id = public.get_user_company_id(v_uid), false)
    OR COALESCE(public.is_super_admin(v_uid), false)
  ) THEN
    RAISE EXCEPTION 'Sem acesso a esta ordem de serviço';
  END IF;

  IF v_os.status = 'cancelada'::public.os_status THEN
    RAISE EXCEPTION 'Esta ordem de serviço foi cancelada';
  END IF;

  -- Serializa pedidos do mesmo campo (cancelar anterior + criar novo).
  PERFORM pg_advisory_xact_lock(hashtextextended(
    concat_ws(':', p_service_order_id, p_target, p_question_id, p_equipment_id), 0
  ));

  IF p_target = 'client_signature' THEN
    IF p_question_id IS NOT NULL OR p_equipment_id IS NOT NULL THEN
      RAISE EXCEPTION 'Campo de assinatura inválido';
    END IF;
    IF NULLIF(btrim(COALESCE(v_os.client_signature, '')), '') IS NOT NULL THEN
      RAISE EXCEPTION 'Esta assinatura já foi feita';
    END IF;
    v_label := NULL;
  ELSE
    IF p_question_id IS NULL THEN
      RAISE EXCEPTION 'Campo de assinatura inválido';
    END IF;

    SELECT q.id, q.question, q.template_id, ft.company_id AS template_company_id
      INTO v_question
      FROM public.form_questions q
      JOIN public.form_templates ft ON ft.id = q.template_id
     WHERE q.id = p_question_id
       AND (
         q.question_type = 'signature'
         OR (jsonb_typeof(q.answer_types) = 'array' AND q.answer_types ? 'signature')
       );

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Campo de assinatura inválido';
    END IF;

    -- O checklist precisa ser da empresa da OS ou estar vinculado a ela.
    IF NOT (
      v_question.template_company_id = v_os.company_id
      OR v_os.form_template_id = v_question.template_id
      OR EXISTS (
        SELECT 1 FROM public.service_order_equipment soe
         WHERE soe.service_order_id = v_os.id
           AND soe.form_template_id = v_question.template_id
      )
      OR EXISTS (
        SELECT 1 FROM public.service_order_activities soa
         WHERE soa.service_order_id = v_os.id
           AND soa.form_template_id = v_question.template_id
      )
    ) THEN
      RAISE EXCEPTION 'Campo de assinatura inválido';
    END IF;

    IF p_equipment_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.equipment e
       WHERE e.id = p_equipment_id AND e.company_id = v_os.company_id
    ) THEN
      RAISE EXCEPTION 'Equipamento inválido';
    END IF;

    SELECT fr.response_value INTO v_existing
      FROM public.form_responses fr
     WHERE fr.service_order_id = v_os.id
       AND fr.question_id = p_question_id
       AND fr.equipment_id IS NOT DISTINCT FROM p_equipment_id
     LIMIT 1;
    IF NULLIF(btrim(COALESCE(v_existing, '')), '') IS NOT NULL THEN
      RAISE EXCEPTION 'Esta assinatura já foi feita';
    END IF;

    v_label := left(v_question.question, 300);
  END IF;

  -- Gerar de novo = reenviar: o link anterior deixa de valer.
  UPDATE public.os_remote_signature_requests r
     SET status = 'canceled', canceled_at = now()
   WHERE r.service_order_id = v_os.id
     AND r.target = p_target
     AND r.question_id IS NOT DISTINCT FROM p_question_id
     AND r.equipment_id IS NOT DISTINCT FROM p_equipment_id
     AND r.status = 'pending';

  v_token := encode(gen_random_bytes(24), 'hex');

  INSERT INTO public.os_remote_signature_requests (
    company_id, service_order_id, target, question_id, equipment_id, label,
    token_hash, expires_at, created_by
  ) VALUES (
    v_os.company_id, v_os.id, p_target, p_question_id, p_equipment_id, v_label,
    encode(digest(v_token, 'sha256'), 'hex'), v_expires, v_uid
  )
  RETURNING id INTO v_id;

  RETURN jsonb_build_object(
    'request_id', v_id,
    'token', v_token,
    'expires_at', v_expires
  );
END;
$function$;

-- -----------------------------------------------------------------------------
-- Página pública: dados mínimos para o responsável saber o que está assinando
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_os_remote_signature_request(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  v_req public.os_remote_signature_requests%ROWTYPE;
  v_status text;
  v_result jsonb;
BEGIN
  IF p_token IS NULL OR p_token !~ '^[0-9a-f]{48}$' THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;

  SELECT * INTO v_req
    FROM public.os_remote_signature_requests r
   WHERE r.token_hash = encode(digest(p_token, 'sha256'), 'hex');

  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;

  v_status := CASE
    WHEN v_req.status = 'pending' AND v_req.expires_at <= now() THEN 'expired'
    ELSE v_req.status
  END;

  SELECT jsonb_build_object(
    'status', v_status,
    'target', v_req.target,
    'label', v_req.label,
    'expires_at', v_req.expires_at,
    'signed_at', v_req.signed_at,
    'signer_name', CASE WHEN v_req.status = 'signed' THEN v_req.signer_name END,
    'service_order', jsonb_build_object(
      'id', so.id,
      'order_number', so.order_number,
      'public_short_code', so.public_short_code,
      'scheduled_date', so.scheduled_date,
      'customer_name', c.name,
      'service_type_name', st.name,
      'equipment_name', e.name
    ),
    'company', jsonb_build_object(
      'name', COALESCE(NULLIF(btrim(cs.name), ''), NULLIF(btrim(co.name), '')),
      'logo_url', COALESCE(NULLIF(cs.white_label_logo_url, ''), NULLIF(cs.logo_url, ''), co.logo_url),
      'primary_color', cs.white_label_primary_color,
      'language', cs.language,
      'timezone', cs.timezone,
      'currency', cs.currency,
      'country_code', cs.country_code
    )
  )
  INTO v_result
  FROM public.service_orders so
  JOIN public.companies co ON co.id = so.company_id
  LEFT JOIN public.company_settings cs ON cs.company_id = so.company_id
  LEFT JOIN public.customers c ON c.id = so.customer_id
  LEFT JOIN public.service_types st ON st.id = so.service_type_id
  LEFT JOIN public.equipment e ON e.id = v_req.equipment_id
  WHERE so.id = v_req.service_order_id;

  RETURN COALESCE(v_result, jsonb_build_object('status', 'not_found'));
END;
$function$;

-- -----------------------------------------------------------------------------
-- Página pública: grava a assinatura (uso único, nunca sobrescreve)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.submit_os_remote_signature(
  p_token text,
  p_signer_name text,
  p_signature text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  v_req public.os_remote_signature_requests%ROWTYPE;
  v_name text := btrim(regexp_replace(COALESCE(p_signer_name, ''), '\s+', ' ', 'g'));
  v_headers jsonb;
  v_ip text;
  v_ua text;
  v_os_status public.os_status;
  v_current text;
  v_response_id uuid;
  v_now timestamptz := now();
BEGIN
  IF p_token IS NULL OR p_token !~ '^[0-9a-f]{48}$' THEN
    RAISE EXCEPTION 'Link de assinatura inválido';
  END IF;

  SELECT * INTO v_req
    FROM public.os_remote_signature_requests r
   WHERE r.token_hash = encode(digest(p_token, 'sha256'), 'hex')
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Link de assinatura inválido';
  END IF;
  IF v_req.status = 'signed' THEN
    RAISE EXCEPTION 'Esta assinatura já foi feita';
  END IF;
  IF v_req.status = 'canceled' THEN
    RAISE EXCEPTION 'Este link foi substituído por um novo. Peça o link mais recente';
  END IF;
  IF v_req.expires_at <= v_now THEN
    RAISE EXCEPTION 'Este link expirou. Peça um novo link';
  END IF;

  IF char_length(v_name) < 2 OR char_length(v_name) > 120 THEN
    RAISE EXCEPTION 'Informe seu nome completo';
  END IF;

  IF p_signature IS NULL
     OR p_signature !~ '^data:image/png;base64,[A-Za-z0-9+/]+=*$'
     OR octet_length(p_signature) > 800000 THEN
    RAISE EXCEPTION 'Assinatura inválida. Assine de novo';
  END IF;

  SELECT so.status, so.client_signature
    INTO v_os_status, v_current
    FROM public.service_orders so
   WHERE so.id = v_req.service_order_id
   FOR UPDATE;

  IF NOT FOUND OR v_os_status = 'cancelada'::public.os_status THEN
    RAISE EXCEPTION 'Esta ordem de serviço não está mais disponível';
  END IF;

  IF v_req.target = 'client_signature' THEN
    IF NULLIF(btrim(COALESCE(v_current, '')), '') IS NOT NULL THEN
      UPDATE public.os_remote_signature_requests
         SET status = 'canceled', canceled_at = v_now
       WHERE id = v_req.id;
      RETURN jsonb_build_object('ok', false, 'reason', 'already_signed');
    END IF;

    UPDATE public.service_orders
       SET client_signature = p_signature,
           client_signature_at = v_now,
           client_signed_by = v_name,
           client_signed_location = NULL
     WHERE id = v_req.service_order_id;
  ELSE
    SELECT fr.id, fr.response_value
      INTO v_response_id, v_current
      FROM public.form_responses fr
     WHERE fr.service_order_id = v_req.service_order_id
       AND fr.question_id = v_req.question_id
       AND fr.equipment_id IS NOT DISTINCT FROM v_req.equipment_id
     ORDER BY fr.responded_at DESC
     LIMIT 1
     FOR UPDATE;

    IF NULLIF(btrim(COALESCE(v_current, '')), '') IS NOT NULL THEN
      UPDATE public.os_remote_signature_requests
         SET status = 'canceled', canceled_at = v_now
       WHERE id = v_req.id;
      RETURN jsonb_build_object('ok', false, 'reason', 'already_signed');
    END IF;

    IF v_response_id IS NOT NULL THEN
      UPDATE public.form_responses
         SET response_value = p_signature,
             responded_at = v_now,
             responded_by = NULL
       WHERE id = v_response_id;
    ELSE
      INSERT INTO public.form_responses (
        service_order_id, question_id, equipment_id, response_value, responded_at, responded_by
      ) VALUES (
        v_req.service_order_id, v_req.question_id, v_req.equipment_id, p_signature, v_now, NULL
      );
    END IF;
  END IF;

  BEGIN
    v_headers := NULLIF(current_setting('request.headers', true), '')::jsonb;
  EXCEPTION WHEN others THEN
    v_headers := NULL;
  END;
  v_ip := left(btrim(split_part(COALESCE(
    v_headers->>'cf-connecting-ip',
    v_headers->>'x-real-ip',
    v_headers->>'x-forwarded-for',
    ''
  ), ',', 1)), 64);
  v_ua := left(COALESCE(v_headers->>'user-agent', ''), 400);

  UPDATE public.os_remote_signature_requests
     SET status = 'signed',
         signed_at = v_now,
         signer_name = v_name,
         signer_ip = NULLIF(v_ip, ''),
         signer_user_agent = NULLIF(v_ua, '')
   WHERE id = v_req.id;

  RETURN jsonb_build_object('ok', true, 'signed_at', v_now, 'signer_name', v_name);
END;
$function$;

-- -----------------------------------------------------------------------------
-- Situação das assinaturas por link de uma OS (relatório e tela do técnico)
-- -----------------------------------------------------------------------------
-- Anônimo (link público da OS, que já é aberto só com o id): recebe apenas as
-- assinaturas feitas e os pedidos pendentes, sem token. Logado da empresa da OS:
-- recebe também os campos de assinatura ainda vazios ("open_slots"), para enviar
-- o link depois da OS concluída.
CREATE OR REPLACE FUNCTION public.get_os_remote_signatures(p_service_order_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_os record;
  v_member boolean := false;
  v_requests jsonb;
  v_slots jsonb := '[]'::jsonb;
BEGIN
  SELECT so.id, so.company_id, so.form_template_id, so.require_client_signature, so.client_signature
    INTO v_os
    FROM public.service_orders so
   WHERE so.id = p_service_order_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('requests', '[]'::jsonb, 'open_slots', '[]'::jsonb);
  END IF;

  IF v_uid IS NOT NULL THEN
    v_member := COALESCE(v_os.company_id = public.get_user_company_id(v_uid), false)
      OR COALESCE(public.is_super_admin(v_uid), false);
  END IF;

  -- Último pedido de cada campo (signed > pending > canceled).
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
           'id', x.id,
           'target', x.target,
           'question_id', x.question_id,
           'equipment_id', x.equipment_id,
           'label', x.label,
           'status', CASE WHEN x.status = 'pending' AND x.expires_at <= now() THEN 'expired' ELSE x.status END,
           'created_at', x.created_at,
           'expires_at', x.expires_at,
           'signed_at', x.signed_at,
           'signer_name', x.signer_name
         ) ORDER BY x.created_at), '[]'::jsonb)
    INTO v_requests
    FROM (
      SELECT DISTINCT ON (r.target, r.question_id, r.equipment_id) r.*
        FROM public.os_remote_signature_requests r
       WHERE r.service_order_id = v_os.id
         AND r.status IN ('pending', 'signed')
       ORDER BY r.target, r.question_id, r.equipment_id,
                (r.status = 'signed') DESC, r.created_at DESC
    ) x;

  IF v_member THEN
    WITH linked AS (
      SELECT soe.form_template_id AS template_id, soe.equipment_id
        FROM public.service_order_equipment soe
       WHERE soe.service_order_id = v_os.id
         AND soe.form_template_id IS NOT NULL
      UNION
      SELECT v_os.form_template_id, NULL::uuid
       WHERE v_os.form_template_id IS NOT NULL
         AND NOT EXISTS (
           SELECT 1 FROM public.service_order_equipment soe2
            WHERE soe2.service_order_id = v_os.id
              AND soe2.form_template_id IS NOT NULL
         )
    ),
    slots AS (
      SELECT q.id AS question_id, l.equipment_id, q.question, q.position,
             ft.name AS template_name, e.name AS equipment_name
        FROM linked l
        JOIN public.form_questions q ON q.template_id = l.template_id
        JOIN public.form_templates ft ON ft.id = q.template_id
        LEFT JOIN public.equipment e ON e.id = l.equipment_id
       WHERE (
               q.question_type = 'signature'
               OR (jsonb_typeof(q.answer_types) = 'array' AND q.answer_types ? 'signature')
             )
         AND NOT EXISTS (
           SELECT 1 FROM public.form_responses fr
            WHERE fr.service_order_id = v_os.id
              AND fr.question_id = q.id
              AND fr.equipment_id IS NOT DISTINCT FROM l.equipment_id
              AND NULLIF(btrim(COALESCE(fr.response_value, '')), '') IS NOT NULL
         )
    )
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
             'target', 'form_question',
             'question_id', s.question_id,
             'equipment_id', s.equipment_id,
             'label', s.question,
             'template_name', s.template_name,
             'equipment_name', s.equipment_name
           ) ORDER BY s.equipment_name NULLS FIRST, s.template_name, s.position), '[]'::jsonb)
      INTO v_slots
      FROM slots s;

    IF COALESCE(v_os.require_client_signature, false)
       AND NULLIF(btrim(COALESCE(v_os.client_signature, '')), '') IS NULL THEN
      v_slots := jsonb_build_array(jsonb_build_object(
        'target', 'client_signature',
        'question_id', NULL,
        'equipment_id', NULL,
        'label', NULL,
        'template_name', NULL,
        'equipment_name', NULL
      )) || v_slots;
    END IF;
  END IF;

  RETURN jsonb_build_object('requests', v_requests, 'open_slots', v_slots);
END;
$function$;

REVOKE ALL ON FUNCTION public.create_os_remote_signature_request(uuid, text, uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_os_remote_signature_request(uuid, text, uuid, uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_os_remote_signature_request(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_os_remote_signature_request(text) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.submit_os_remote_signature(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_os_remote_signature(text, text, text) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_os_remote_signatures(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_os_remote_signatures(uuid) TO anon, authenticated, service_role;

COMMIT;
