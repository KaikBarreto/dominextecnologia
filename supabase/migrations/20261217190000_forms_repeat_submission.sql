BEGIN;

-- Modo balcão: presentation.repeat permite novo preenchimento logo após o envio.
-- Aditivo: formulários sem a chave seguem com o comportamento e os limites atuais.
CREATE OR REPLACE FUNCTION public.validate_form_presentation(p jsonb, ids text[] DEFAULT NULL::text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
DECLARE s jsonb; q text; k text; v text; seen text[] := '{}'; sections text[] := '{}';
BEGIN
 IF p IS NULL THEN RETURN '{"mode":"single","sections":[],"formats":{}}'::jsonb; END IF;
 IF jsonb_typeof(p) IS DISTINCT FROM 'object' OR octet_length(p::text)>30000
 OR (p->>'mode') IS NULL OR (p->>'mode') NOT IN ('single','steps')
 OR jsonb_typeof(p->'sections') IS DISTINCT FROM 'array' OR jsonb_array_length(p->'sections')>20
 OR jsonb_typeof(p->'formats') IS DISTINCT FROM 'object'
 OR EXISTS(SELECT 1 FROM jsonb_object_keys(p) a WHERE a NOT IN ('mode','sections','formats','repeat'))
 OR (p ? 'repeat' AND jsonb_typeof(p->'repeat') IS DISTINCT FROM 'boolean') THEN RAISE EXCEPTION 'Revise o modo de preenchimento'; END IF;
 FOR s IN SELECT value FROM jsonb_array_elements(p->'sections') LOOP
  IF jsonb_typeof(s) IS DISTINCT FROM 'object' OR COALESCE(s->>'id','') !~ '^[a-zA-Z0-9_-]{1,64}$'
   OR char_length(btrim(COALESCE(s->>'title',''))) NOT BETWEEN 1 AND 100
   OR (s->>'id')=ANY(sections) OR jsonb_typeof(s->'questionIds') IS DISTINCT FROM 'array'
   OR jsonb_array_length(s->'questionIds')>150 THEN RAISE EXCEPTION 'Revise as seções do formulário'; END IF;
  sections:=array_append(sections,s->>'id');
  FOR q IN SELECT jsonb_array_elements_text(s->'questionIds') LOOP
   IF q=ANY(seen) OR char_length(q)>64 OR (ids IS NOT NULL AND NOT q=ANY(ids)) THEN RAISE EXCEPTION 'Uma pergunta só pode estar em uma seção'; END IF;
   seen:=array_append(seen,q);
  END LOOP;
 END LOOP;
 IF (SELECT count(*) FROM jsonb_object_keys(p->'formats'))>150 THEN RAISE EXCEPTION 'Revise os formatos'; END IF;
 FOR k,v IN SELECT * FROM jsonb_each_text(p->'formats') LOOP
  IF char_length(k)>64 OR v IS NULL OR v NOT IN ('none','phone','cpf','cnpj','cep') OR (ids IS NOT NULL AND NOT k=ANY(ids)) THEN RAISE EXCEPTION 'Revise os formatos das perguntas'; END IF;
 END LOOP;
 RETURN p;
END $function$;

CREATE OR REPLACE FUNCTION public.submit_lead_capture_form(p_short_code text, p_fields jsonb, p_consent boolean, p_ip_hash text DEFAULT NULL::text, p_answers jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  v_form      public.lead_capture_forms%ROWTYPE;
  v_cfg       jsonb;
  v_ins       jsonb;      -- campos de cadastro sanitizados
  v_answers   jsonb;      -- respostas validadas/normalizadas
  v_ctype     text;
  v_recent    int;
  v_daily     int;
  v_payload   jsonb;      -- v_ins + colunas de sistema
  v_col_list  text;       -- "a", "b", ... (do catalogo)
  v_sel_list  text;       -- r."a", r."b", ...
  v_ncols     int;
  v_nkeys     int;
BEGIN
  -- ---- a. resolve o formulário ativo/válido pelo short_code (server-side) ----
  SELECT * INTO v_form
  FROM public.lead_capture_forms
  WHERE short_code = p_short_code
    AND is_active = true
    AND (expires_at IS NULL OR expires_at > now())
    AND (max_submissions IS NULL OR submission_count < max_submissions)
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Formulário indisponível';  -- genérico, não vaza motivo
  END IF;

  v_cfg := v_form.field_config;

  -- ---- i. rate-limit (defensivo; só quando ip_hash informado) ----
  IF p_ip_hash IS NOT NULL AND length(trim(p_ip_hash)) > 0 THEN
    SELECT count(*) INTO v_recent
    FROM public.lead_capture_submissions_log
    WHERE short_code = p_short_code
      AND ip_hash = p_ip_hash
      AND created_at > now() - interval '10 minutes';
    -- Modo balcão (presentation.repeat): o mesmo aparelho envia vários cadastros seguidos.
    IF v_recent >= (CASE WHEN COALESCE((v_form.presentation->>'repeat')::boolean,false) THEN 30 ELSE 5 END) THEN
      RAISE EXCEPTION 'Muitas tentativas. Tente novamente mais tarde.';
    END IF;

    SELECT count(*) INTO v_daily
    FROM public.lead_capture_submissions_log
    WHERE ip_hash = p_ip_hash
      AND created_at > now() - interval '1 day';
    IF v_daily >= (CASE WHEN COALESCE((v_form.presentation->>'repeat')::boolean,false) THEN 300 ELSE 30 END) THEN
      RAISE EXCEPTION 'Muitas tentativas. Tente novamente mais tarde.';
    END IF;
  END IF;

  -- ---- consentimento LGPD ----
  IF v_form.require_consent AND COALESCE(p_consent, false) = false THEN
    RAISE EXCEPTION 'Consentimento obrigatório';
  END IF;

  -- ---- perguntas personalizadas: whitelist estrita por question_id ----
  -- Antes de qualquer escrita: resposta invalida nao deixa meio cadastro atras.
  v_answers := public.validate_public_form_answers(v_form.id, p_answers);

  -- ---- campos de cadastro: whitelist dos 17 de field_config ----
  -- purpose='generic' nao exige os obrigatorios de field_config (o formulario
  -- pode nao ter nenhum campo de cadastro ligado), mas o que vier ainda e
  -- sanitizado e guardado na submissao.
  v_ins := public.sanitize_public_form_fields(v_cfg, p_fields, v_form.purpose = 'lead');

  -- =========================================================
  -- Bloco de `customers`: SO para purpose='lead'.
  -- purpose='generic' nunca cria nem altera cliente.
  -- =========================================================
  IF v_form.purpose = 'lead' THEN
    v_ctype := lower(trim(COALESCE(p_fields->>'customer_type', '')));
    IF v_ctype NOT IN ('pf','pj') THEN
      v_ctype := 'pf';
    END IF;

    -- customer_type sempre presente no insert: o DEFAULT da coluna no banco é
    -- 'pj', mas a regra desta RPC é 'pf' quando o campo está desabilitado no
    -- formulário. Deixar o default da tabela agir mudaria regra de negócio.
    IF NOT (v_ins ? 'customer_type') THEN
      v_ins := v_ins || jsonb_build_object('customer_type', v_ctype);
    END IF;

    -- name é NOT NULL **sem default** em customers: se não veio (campo
    -- desabilitado no form), fallback — obrigatório, não dá pra remover.
    IF NOT (v_ins ? 'name') THEN
      v_ins := v_ins || jsonb_build_object('name', 'Cliente (formulário)');
    END IF;

    -- ---- d + e: INSERT carimbando colunas de sistema SERVER-SIDE ----
    v_payload := v_ins || jsonb_build_object(
      'id',              gen_random_uuid(),
      'company_id',      v_form.company_id,
      'origin',          'public_form',
      'is_deleted',      false,
      'created_at',      now(),
      'updated_at',      now(),
      'lead_consent_at', CASE WHEN COALESCE(p_consent,false) THEN now() ELSE NULL END
    );

    -- Monta a lista de colunas a partir do CATÁLOGO (não do jsonb) intersectado
    -- com as chaves do payload. Só o que está presente entra no comando; todo o
    -- resto fica de fora e recebe o DEFAULT real da coluna — é isso que impede
    -- que uma coluna `NOT NULL DEFAULT` nova volte a receber NULL explícito e
    -- derrube o formulário público de todos os tenants.
    SELECT string_agg(quote_ident(a.attname), ', ' ORDER BY a.attname),
           string_agg('r.' || quote_ident(a.attname), ', ' ORDER BY a.attname),
           count(*)
      INTO v_col_list, v_sel_list, v_ncols
    FROM pg_attribute a
    WHERE a.attrelid = 'public.customers'::regclass
      AND a.attnum   > 0
      AND NOT a.attisdropped
      AND a.attname  = ANY (ARRAY(SELECT jsonb_object_keys(v_payload)));

    SELECT count(*) INTO v_nkeys FROM jsonb_object_keys(v_payload);

    -- Guarda: se alguma chave do payload não casa com coluna real de customers,
    -- ABORTA em vez de gravar cadastro incompleto em silêncio.
    IF v_col_list IS NULL OR v_ncols IS DISTINCT FROM v_nkeys THEN
      RAISE EXCEPTION 'Não foi possível registrar o cadastro.';
    END IF;

    EXECUTE format(
      'INSERT INTO public.customers (%s) SELECT %s '
      'FROM jsonb_populate_record(NULL::public.customers, $1) AS r',
      v_col_list, v_sel_list
    ) USING v_payload;
    -- public_short_code: fora do payload; o trigger trg_ensure_public_short_code
    -- de customers preenche. coords (lat/lng/latitude/longitude): não setadas.
  END IF;

  -- ---- registra a submissao (perguntas + campos) ----
  -- SEMPRE, inclusive em purpose='lead': e a aba "Respostas" do formulario e a
  -- unica prova do que foi enviado. company_id vem do form, nunca do client.
  INSERT INTO public.public_form_submissions
    (company_id, form_id, customer_id, source, answers, fields, ip_hash)
  VALUES (
    v_form.company_id, v_form.id, CASE WHEN v_form.purpose='lead' THEN (v_payload->>'id')::uuid ELSE NULL END, 'public_link',
    v_answers, v_ins, NULLIF(trim(COALESCE(p_ip_hash,'')), '')
  );

  -- ---- f: incrementa contador ----
  UPDATE public.lead_capture_forms
    SET submission_count = submission_count + 1
    WHERE id = v_form.id;

  -- ---- registra no log (rate-limit / auditoria) ----
  INSERT INTO public.lead_capture_submissions_log (form_id, short_code, ip_hash)
  VALUES (v_form.id, p_short_code, NULLIF(trim(COALESCE(p_ip_hash,'')), ''));

  -- ---- g: retorno NEUTRO ----
  RETURN jsonb_build_object('success', true);
END;
$function$;

COMMIT;
