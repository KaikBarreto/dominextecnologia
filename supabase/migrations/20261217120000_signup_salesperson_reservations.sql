-- =============================================================================
-- Reserva de vendedor no cadastro público (float do WhatsApp em /cadastro)
-- =============================================================================
-- Objetivo: um lead = um vendedor. O visitante do /cadastro fica preso ao
-- vendedor escolhido pelo MESMO rodízio do self-register
-- (assign_next_lead_salesperson) a partir da primeira intenção (clique no float,
-- primeiro campo ou envio). O float mostra o WhatsApp desse vendedor e a empresa
-- nasce com ele.
--
-- Segurança:
--   • O navegador guarda só um token opaco (256 bits). O banco guarda apenas o
--     SHA-256 do token; o vendedor nunca é escolhido nem informado pelo cliente.
--   • Tabelas e RPCs são exclusivas de service_role (edges públicas
--     reserve-signup-salesperson e self-register fazem a fronteira).
--   • Reserva não guarda dado pessoal (sem IP, telefone, e-mail ou CNPJ). O rate
--     limit usa hash com salt do IP numa tabela separada, limpa em 2 dias.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1) Reservas
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.signup_salesperson_reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash text NOT NULL UNIQUE
    CONSTRAINT signup_salesperson_reservations_token_hash_format
    CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  -- Código curto exibido na mensagem do WhatsApp ("ref XXXXXX") e no aviso do
  -- rodízio, pra o vendedor casar a conversa com o cadastro. Não é credencial.
  ref_code text NOT NULL UNIQUE
    CONSTRAINT signup_salesperson_reservations_ref_code_format
    CHECK (ref_code ~ '^[A-Z2-9]{6}$'),
  salesperson_id uuid REFERENCES public.salespeople(id) ON DELETE SET NULL,
  utm jsonb NOT NULL DEFAULT '{}'::jsonb
    CONSTRAINT signup_salesperson_reservations_utm_object
    CHECK (jsonb_typeof(utm) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
  converted_at timestamptz
);

CREATE INDEX IF NOT EXISTS signup_salesperson_reservations_salesperson_idx
  ON public.signup_salesperson_reservations (salesperson_id, created_at DESC);
CREATE INDEX IF NOT EXISTS signup_salesperson_reservations_company_idx
  ON public.signup_salesperson_reservations (company_id)
  WHERE company_id IS NOT NULL;

ALTER TABLE public.signup_salesperson_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.signup_salesperson_reservations FORCE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.signup_salesperson_reservations
  FROM anon, authenticated, PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.signup_salesperson_reservations
  TO service_role;

COMMENT ON TABLE public.signup_salesperson_reservations IS
  'Reserva de vendedor do rodízio para o visitante do /cadastro (token opaco, só hash). Sem dado pessoal. Apenas service_role.';

-- -----------------------------------------------------------------------------
-- 2) Rate limit da edge pública (hash com salt do IP, nunca o IP em claro)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.signup_salesperson_reservation_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ip_hash text NOT NULL
    CONSTRAINT signup_salesperson_reservation_attempts_ip_hash_format
    CHECK (ip_hash ~ '^[0-9a-f]{64}$'),
  created_reservation boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS signup_salesperson_reservation_attempts_ip_idx
  ON public.signup_salesperson_reservation_attempts (ip_hash, created_at DESC);

ALTER TABLE public.signup_salesperson_reservation_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.signup_salesperson_reservation_attempts FORCE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.signup_salesperson_reservation_attempts
  FROM anon, authenticated, PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.signup_salesperson_reservation_attempts
  TO service_role;

-- -----------------------------------------------------------------------------
-- 3) Helpers
-- -----------------------------------------------------------------------------
-- Telefone só com dígitos; remove o DDI 55 de números brasileiros completos pra
-- "(21) 99999-0000" e "+55 21 99999-0000" casarem.
CREATE OR REPLACE FUNCTION public.signup_phone_digits(p_phone text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
BEGIN
  IF length(v) IN (12, 13) AND left(v, 2) = '55' THEN
    v := substr(v, 3);
  END IF;
  RETURN v;
END
$fn$;

REVOKE ALL ON FUNCTION public.signup_phone_digits(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.signup_phone_digits(text) TO service_role;

-- Vendedor que pode continuar dono de um lead já reservado. `in_rotation` só
-- importa no momento do sorteio (regra 5 do rodízio); depois disso o lead fica
-- com a pessoa enquanto ela seguir ativa, comercial e com WhatsApp.
CREATE OR REPLACE FUNCTION public.signup_salesperson_can_keep_lead(p_salesperson_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
  SELECT EXISTS (
    SELECT 1
    FROM public.salespeople s
    WHERE s.id = p_salesperson_id
      AND s.is_active = true
      AND s.can_receive_sales = true
      AND s.phone IS NOT NULL
      AND btrim(s.phone) <> ''
  );
$fn$;

REVOKE ALL ON FUNCTION public.signup_salesperson_can_keep_lead(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.signup_salesperson_can_keep_lead(uuid) TO service_role;

-- -----------------------------------------------------------------------------
-- 4) Reserva (chamada pela edge pública reserve-signup-salesperson)
-- -----------------------------------------------------------------------------
-- p_token_hash      SHA-256 do token que o navegador já tinha (ou NULL).
-- p_new_token_hash  SHA-256 do token NOVO gerado pela edge, usado só se for
--                   preciso criar a reserva.
-- p_restore_only    true no carregamento da página: devolve a reserva válida,
--                   mas NUNCA cria uma nova (visita sem interação não gasta a
--                   vez de ninguém no rodízio).
-- Retorno: { status, ref_code, salesperson_name, salesperson_phone, reused }
--   status: reserved | none | no_salesperson | rate_limited | invalid
CREATE OR REPLACE FUNCTION public.reserve_signup_salesperson(
  p_token_hash text,
  p_new_token_hash text,
  p_ip_hash text,
  p_utm jsonb,
  p_restore_only boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_reservation public.signup_salesperson_reservations%ROWTYPE;
  v_salesperson_id uuid;
  v_ref text;
  v_calls integer := 0;
  v_created integer := 0;
  v_attempt_id uuid;
  v_utm jsonb := '{}'::jsonb;
  v_key text;
  v_value text;
  v_tries integer := 0;
  v_name text;
  v_phone text;
BEGIN
  IF p_ip_hash IS NULL OR p_ip_hash !~ '^[0-9a-f]{64}$'
     OR (p_token_hash IS NOT NULL AND p_token_hash !~ '^[0-9a-f]{64}$')
     OR (p_new_token_hash IS NOT NULL AND p_new_token_hash !~ '^[0-9a-f]{64}$') THEN
    RETURN jsonb_build_object('status', 'invalid');
  END IF;

  -- Rate limit por IP: 60 chamadas/h no total e 10 reservas novas/h.
  PERFORM pg_advisory_xact_lock(hashtextextended('signup-seller-ip:' || p_ip_hash, 0));
  SELECT count(*)::integer,
         count(*) FILTER (WHERE created_reservation)::integer
    INTO v_calls, v_created
  FROM public.signup_salesperson_reservation_attempts
  WHERE ip_hash = p_ip_hash
    AND created_at >= now() - interval '1 hour';

  IF v_calls >= 60 THEN
    RETURN jsonb_build_object('status', 'rate_limited');
  END IF;

  INSERT INTO public.signup_salesperson_reservation_attempts (ip_hash)
  VALUES (p_ip_hash)
  RETURNING id INTO v_attempt_id;

  -- 1) Token existente e válido → mesmo vendedor (idempotente).
  IF p_token_hash IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('signup-seller-token:' || p_token_hash, 0));

    SELECT * INTO v_reservation
    FROM public.signup_salesperson_reservations
    WHERE token_hash = p_token_hash
      AND expires_at > now()
    FOR UPDATE;

    IF FOUND THEN
      -- Vendedor desligado/sem WhatsApp depois da reserva: o lead não pode
      -- ficar apontando pra um número morto. Sorteia o próximo e grava.
      IF v_reservation.salesperson_id IS NULL
         OR NOT public.signup_salesperson_can_keep_lead(v_reservation.salesperson_id) THEN
        v_salesperson_id := public.assign_next_lead_salesperson();
        UPDATE public.signup_salesperson_reservations
           SET salesperson_id = v_salesperson_id
         WHERE id = v_reservation.id;
        v_reservation.salesperson_id := v_salesperson_id;
      END IF;

      IF v_reservation.salesperson_id IS NULL THEN
        RETURN jsonb_build_object('status', 'no_salesperson', 'ref_code', v_reservation.ref_code);
      END IF;

      SELECT s.name, s.phone INTO v_name, v_phone
      FROM public.salespeople s
      WHERE s.id = v_reservation.salesperson_id;

      RETURN jsonb_build_object(
        'status', 'reserved',
        'reused', true,
        'ref_code', v_reservation.ref_code,
        'salesperson_name', v_name,
        'salesperson_phone', v_phone
      );
    END IF;
  END IF;

  -- 2) Sem reserva válida.
  IF coalesce(p_restore_only, false) THEN
    RETURN jsonb_build_object('status', 'none');
  END IF;

  IF p_new_token_hash IS NULL THEN
    RETURN jsonb_build_object('status', 'invalid');
  END IF;

  IF v_created >= 10 THEN
    RETURN jsonb_build_object('status', 'rate_limited');
  END IF;

  -- MESMO rodízio do self-register (justo, SKIP LOCKED, pula inativo/fora do
  -- rodízio/sem telefone e carimba last_lead_assigned_at).
  v_salesperson_id := public.assign_next_lead_salesperson();
  IF v_salesperson_id IS NULL THEN
    RETURN jsonb_build_object('status', 'no_salesperson');
  END IF;

  -- UTM: só chaves conhecidas e texto curto. Nada de dado pessoal.
  IF jsonb_typeof(p_utm) = 'object' THEN
    FOR v_key IN SELECT unnest(ARRAY['utm_source','utm_medium','utm_campaign','utm_content','utm_term']) LOOP
      v_value := left(btrim(regexp_replace(coalesce(p_utm ->> v_key, ''), '[[:cntrl:]]', ' ', 'g')), 200);
      IF v_value <> '' THEN
        v_utm := v_utm || jsonb_build_object(v_key, v_value);
      END IF;
    END LOOP;
    IF coalesce(p_utm ->> 'has_fbclid', '') = 'true' THEN
      v_utm := v_utm || jsonb_build_object('has_fbclid', true);
    END IF;
  END IF;

  -- Código curto sem caracteres ambíguos (0/O, 1/I/L).
  LOOP
    v_tries := v_tries + 1;
    SELECT string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::integer, 1), '')
      INTO v_ref
    FROM generate_series(1, 6);
    EXIT WHEN NOT EXISTS (
      SELECT 1 FROM public.signup_salesperson_reservations WHERE ref_code = v_ref
    );
    IF v_tries >= 10 THEN
      RAISE EXCEPTION 'signup_reservation_ref_exhausted';
    END IF;
  END LOOP;

  INSERT INTO public.signup_salesperson_reservations (token_hash, ref_code, salesperson_id, utm)
  VALUES (p_new_token_hash, v_ref, v_salesperson_id, v_utm);

  UPDATE public.signup_salesperson_reservation_attempts
     SET created_reservation = true
   WHERE id = v_attempt_id;

  SELECT s.name, s.phone INTO v_name, v_phone
  FROM public.salespeople s
  WHERE s.id = v_salesperson_id;

  RETURN jsonb_build_object(
    'status', 'reserved',
    'reused', false,
    'ref_code', v_ref,
    'salesperson_name', v_name,
    'salesperson_phone', v_phone
  );
END
$fn$;

REVOKE ALL ON FUNCTION public.reserve_signup_salesperson(text, text, text, jsonb, boolean)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_signup_salesperson(text, text, text, jsonb, boolean)
  TO service_role;

-- -----------------------------------------------------------------------------
-- 5) Resolução do vendedor no envio do cadastro (chamada pelo self-register)
-- -----------------------------------------------------------------------------
-- Ordem (o vendedor do link de venda é resolvido antes, na própria edge):
--   1. dono atual: empresa ou oportunidade do CRM admin com o mesmo e-mail,
--      telefone ou CNPJ e vendedor ainda ativo e comercial;
--   2. vendedor da reserva válida do token;
--   3. NULL → a edge roda o rodízio normal.
-- Não grava nada; a vinculação da empresa é feita por
-- link_signup_salesperson_reservation depois do insert.
CREATE OR REPLACE FUNCTION public.resolve_signup_salesperson(
  p_token_hash text,
  p_email text,
  p_phone text,
  p_cnpj text
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_phone text := public.signup_phone_digits(p_phone);
  v_cnpj text := regexp_replace(coalesce(p_cnpj, ''), '\D', '', 'g');
  v_owner uuid;
  v_reservation public.signup_salesperson_reservations%ROWTYPE;
BEGIN
  IF length(v_phone) < 10 THEN v_phone := ''; END IF;
  IF length(v_cnpj) NOT IN (11, 14) THEN v_cnpj := ''; END IF;

  IF v_email <> '' OR v_phone <> '' OR v_cnpj <> '' THEN
    SELECT c.salesperson_id INTO v_owner
    FROM public.companies c
    WHERE c.salesperson_id IS NOT NULL
      AND public.signup_salesperson_can_keep_lead(c.salesperson_id)
      AND (
        (v_email <> '' AND lower(btrim(c.email)) = v_email)
        OR (v_phone <> '' AND public.signup_phone_digits(c.phone) = v_phone)
        OR (v_cnpj <> '' AND regexp_replace(coalesce(c.cnpj, ''), '\D', '', 'g') = v_cnpj)
      )
    ORDER BY c.created_at DESC
    LIMIT 1;

    IF v_owner IS NULL THEN
      SELECT s.id INTO v_owner
      FROM public.admin_leads l
      JOIN public.salespeople s ON s.user_id = l.responsible_id
      WHERE l.responsible_id IS NOT NULL
        AND public.signup_salesperson_can_keep_lead(s.id)
        AND (
          (v_email <> '' AND lower(btrim(l.email)) = v_email)
          OR (v_phone <> '' AND public.signup_phone_digits(l.phone) = v_phone)
        )
      ORDER BY l.updated_at DESC
      LIMIT 1;
    END IF;
  END IF;

  IF p_token_hash IS NOT NULL AND p_token_hash ~ '^[0-9a-f]{64}$' THEN
    SELECT * INTO v_reservation
    FROM public.signup_salesperson_reservations
    WHERE token_hash = p_token_hash
      AND expires_at > now();
  END IF;

  IF v_owner IS NOT NULL THEN
    RETURN jsonb_build_object(
      'salesperson_id', v_owner,
      'source', 'existing_owner',
      'reservation_id', v_reservation.id,
      'ref_code', v_reservation.ref_code
    );
  END IF;

  IF v_reservation.id IS NOT NULL
     AND v_reservation.salesperson_id IS NOT NULL
     AND public.signup_salesperson_can_keep_lead(v_reservation.salesperson_id) THEN
    RETURN jsonb_build_object(
      'salesperson_id', v_reservation.salesperson_id,
      'source', 'reservation',
      'reservation_id', v_reservation.id,
      'ref_code', v_reservation.ref_code
    );
  END IF;

  RETURN jsonb_build_object(
    'salesperson_id', NULL,
    'source', NULL,
    'reservation_id', v_reservation.id,
    'ref_code', v_reservation.ref_code
  );
END
$fn$;

REVOKE ALL ON FUNCTION public.resolve_signup_salesperson(text, text, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_signup_salesperson(text, text, text, text)
  TO service_role;

-- Marca a conversão (primeira empresa criada com o token). Idempotente.
CREATE OR REPLACE FUNCTION public.link_signup_salesperson_reservation(
  p_reservation_id uuid,
  p_company_id uuid
)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
  UPDATE public.signup_salesperson_reservations
     SET company_id = p_company_id,
         converted_at = now()
   WHERE id = p_reservation_id
     AND company_id IS NULL;
$fn$;

REVOKE ALL ON FUNCTION public.link_signup_salesperson_reservation(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.link_signup_salesperson_reservation(uuid, uuid)
  TO service_role;

COMMIT;

-- -----------------------------------------------------------------------------
-- 6) Limpeza diária: tentativas > 2 dias; reservas expiradas sem conversão > 30 dias.
-- -----------------------------------------------------------------------------
DO $cron$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'cleanup-signup-salesperson-reservations') THEN
    PERFORM cron.unschedule('cleanup-signup-salesperson-reservations');
  END IF;
END
$cron$;

SELECT cron.schedule(
  'cleanup-signup-salesperson-reservations',
  '37 4 * * *',
  $cleanup$
    DELETE FROM public.signup_salesperson_reservation_attempts
    WHERE created_at < now() - interval '2 days';
    DELETE FROM public.signup_salesperson_reservations
    WHERE company_id IS NULL
      AND expires_at < now() - interval '30 days';
  $cleanup$
);
