BEGIN;

-- Configuração aditiva: links, perguntas e respostas antigas seguem compatíveis.
CREATE OR REPLACE FUNCTION public.validate_form_presentation(p jsonb, ids text[] DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=public AS $$
DECLARE s jsonb; q text; k text; v text; seen text[] := '{}'; sections text[] := '{}';
BEGIN
 IF p IS NULL THEN RETURN '{"mode":"single","sections":[],"formats":{}}'::jsonb; END IF;
 IF jsonb_typeof(p) IS DISTINCT FROM 'object' OR octet_length(p::text)>30000
 OR (p->>'mode') IS NULL OR (p->>'mode') NOT IN ('single','steps')
 OR jsonb_typeof(p->'sections') IS DISTINCT FROM 'array' OR jsonb_array_length(p->'sections')>20
 OR jsonb_typeof(p->'formats') IS DISTINCT FROM 'object'
 OR EXISTS(SELECT 1 FROM jsonb_object_keys(p) a WHERE a NOT IN ('mode','sections','formats')) THEN RAISE EXCEPTION 'Revise o modo de preenchimento'; END IF;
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
END $$;
REVOKE ALL ON FUNCTION public.validate_form_presentation(jsonb,text[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.validate_form_presentation(jsonb,text[]) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.forms_assert_answer_formats(p jsonb, answers jsonb)
RETURNS void LANGUAGE plpgsql IMMUTABLE SET search_path=public AS $$
DECLARE k text; v text; raw text; d text; i int; j int; sum int; weight int; n int; expected int;
BEGIN
 FOR k,v IN SELECT * FROM jsonb_each_text(COALESCE(p->'formats','{}'::jsonb)) LOOP
  raw:=answers->>k;
  IF raw IS NULL OR btrim(raw)='' OR v='none' THEN CONTINUE; END IF;
  d:=regexp_replace(raw,'\D','','g');
  IF raw !~ '^[0-9 ()./+-]+$' OR (v='phone' AND length(d) NOT IN (10,11)) OR (v='cep' AND length(d)<>8)
   OR (v='cpf' AND length(d)<>11) OR (v='cnpj' AND length(d)<>14) THEN RAISE EXCEPTION 'Confira o formato desta resposta'; END IF;
  IF v IN ('cpf','cnpj') THEN
   IF d ~ E'^(.)\\1+$' THEN RAISE EXCEPTION 'Confira o documento informado'; END IF;
   n:=CASE WHEN v='cpf' THEN 9 ELSE 12 END;
   FOR j IN 0..1 LOOP
    sum:=0;weight:=CASE WHEN v='cpf' THEN n+j+1 ELSE 5+j END;
    FOR i IN 1..n+j LOOP
     sum:=sum+substr(d,i,1)::int*weight;weight:=weight-1;
     IF v='cnpj' AND weight<2 THEN weight:=9; END IF;
    END LOOP;
    expected:=CASE WHEN v='cpf' THEN (sum*10%11)%10 WHEN 11-sum%11>9 THEN 0 ELSE 11-sum%11 END;
    IF substr(d,n+j+1,1)::int<>expected THEN RAISE EXCEPTION 'Confira o documento informado'; END IF;
   END LOOP;
  END IF;
 END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.forms_assert_answer_formats(jsonb,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.forms_assert_answer_formats(jsonb,jsonb) TO service_role;

ALTER TABLE public.lead_capture_forms ADD COLUMN IF NOT EXISTS presentation jsonb NOT NULL DEFAULT '{"mode":"single","sections":[],"formats":{}}'::jsonb;
ALTER TABLE public.lead_capture_forms ADD CONSTRAINT lead_capture_forms_presentation_valid CHECK (presentation=public.validate_form_presentation(presentation,NULL));
CREATE OR REPLACE FUNCTION public.save_lead_capture_form_atomic(p_form_id uuid, p_form jsonb, p_questions jsonb, p_expected_updated_at timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  c uuid:=public.get_user_company_id(auth.uid());
  f public.lead_capture_forms;
  q jsonb;
  saved_questions jsonb;
  ids uuid[]:='{}';
BEGIN
  IF auth.uid() IS NULL OR c IS NULL THEN RAISE EXCEPTION 'Acesse sua conta novamente' USING ERRCODE='42501'; END IF;
  IF NOT (public.user_has_permission(auth.uid(),'fn:edit_customer')
    OR public.has_role(auth.uid(),'admin'::public.app_role)
    OR public.has_role(auth.uid(),'gestor'::public.app_role)
    OR public.has_role(auth.uid(),'super_admin'::public.app_role))
    THEN RAISE EXCEPTION 'Sem permissão para gerenciar formulários' USING ERRCODE='42501'; END IF;
  IF p_form_id IS NULL OR jsonb_typeof(p_form) IS DISTINCT FROM 'object'
    OR jsonb_typeof(p_questions) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Formulário inválido'; END IF;
  IF char_length(btrim(COALESCE(p_form->>'title',''))) NOT BETWEEN 1 AND 200 OR char_length(COALESCE(p_form->>'description',''))>2000
    OR char_length(COALESCE(p_form->>'success_message',''))>2000 THEN RAISE EXCEPTION 'Revise o título e a descrição do formulário'; END IF;
  IF jsonb_array_length(p_questions)>100 THEN RAISE EXCEPTION 'Use até 100 perguntas'; END IF;
  FOR q IN SELECT value FROM jsonb_array_elements(p_questions) LOOP
    IF jsonb_typeof(q) IS DISTINCT FROM 'object' OR jsonb_typeof(q->'question') IS DISTINCT FROM 'string'
      OR jsonb_typeof(q->'is_required') IS DISTINCT FROM 'boolean' OR q->>'id' IS NULL OR (q->>'id')::uuid=ANY(ids)
      OR char_length(btrim(COALESCE(q->>'question',''))) NOT BETWEEN 1 AND 500
      THEN RAISE EXCEPTION 'Revise os títulos das perguntas'; END IF;
    IF EXISTS(SELECT 1 FROM public.public_form_questions WHERE id=(q->>'id')::uuid AND form_id<>p_form_id)
      THEN RAISE EXCEPTION 'Pergunta indisponível'; END IF;
    IF jsonb_typeof(q->'options') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Opções inválidas'; END IF;
    IF q->>'question_type' IN ('select','multiselect') AND (jsonb_array_length(q->'options')<2
      OR (SELECT count(DISTINCT value) FROM jsonb_array_elements(q->'options'))<>jsonb_array_length(q->'options'))
      THEN RAISE EXCEPTION 'Informe pelo menos duas opções diferentes'; END IF;
    ids:=array_append(ids,(q->>'id')::uuid);
  END LOOP;
  IF p_form->>'purpose'='generic' AND jsonb_array_length(p_questions)=0
    AND COALESCE(p_form->'field_config','{}'::jsonb)='{}'::jsonb THEN RAISE EXCEPTION 'Adicione pelo menos uma pergunta'; END IF;
  PERFORM public.forms_validate_mapping(COALESCE(p_form->>'registration_mode','none'),COALESCE(p_form->'registration_mapping','{}'::jsonb),(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',entry.value->>'id','type',entry.value->>'question_type','required',entry.value->'is_required')),'[]'::jsonb) FROM jsonb_array_elements(p_questions) entry(value)));
  PERFORM public.validate_form_presentation(p_form->'presentation', ARRAY(SELECT q->>'id' FROM jsonb_array_elements(p_questions) q) || ARRAY(SELECT key FROM jsonb_each(COALESCE(p_form->'field_config','{}'::jsonb)) WHERE value->>'enabled'='true'));
  PERFORM pg_advisory_xact_lock(hashtextextended(p_form_id::text,1));
  SELECT * INTO f FROM public.lead_capture_forms WHERE id=p_form_id FOR UPDATE;
  IF FOUND THEN
    IF f.company_id<>c THEN RAISE EXCEPTION 'Formulário indisponível' USING ERRCODE='42501'; END IF;
    SELECT COALESCE(jsonb_agg(jsonb_build_object('id',item.id,'question',item.question,'description',item.description,
      'question_type',item.question_type,'options',item.options,'is_required',item.is_required) ORDER BY item.position,item.id),'[]'::jsonb)
      INTO saved_questions FROM public.public_form_questions item WHERE item.form_id=p_form_id;
    IF to_jsonb(f) @> (p_form - 'expires_at') AND f.expires_at IS NOT DISTINCT FROM (p_form->>'expires_at')::timestamptz
      AND saved_questions=p_questions THEN RETURN to_jsonb(f); END IF;
    IF p_expected_updated_at IS DISTINCT FROM f.updated_at THEN
      RAISE EXCEPTION 'Este formulário mudou em outra sessão. Reabra para continuar.' USING ERRCODE='40001'; END IF;
    UPDATE public.lead_capture_forms SET title=btrim(p_form->>'title'),description=p_form->>'description',
      field_config=p_form->'field_config',is_active=(p_form->>'is_active')::boolean,
      expires_at=(p_form->>'expires_at')::timestamptz,max_submissions=(p_form->>'max_submissions')::integer,
      require_consent=(p_form->>'require_consent')::boolean,consent_text=p_form->>'consent_text',
      purpose=p_form->>'purpose',show_in_customer_portal=(p_form->>'show_in_customer_portal')::boolean,
      success_message=p_form->>'success_message',registration_mode=COALESCE(p_form->>'registration_mode','none'),presentation=COALESCE(p_form->'presentation',presentation), registration_mapping=COALESCE(p_form->'registration_mapping','{}'::jsonb),updated_at=clock_timestamp()
    WHERE id=p_form_id RETURNING * INTO f;
  ELSE
    IF p_expected_updated_at IS NOT NULL THEN RAISE EXCEPTION 'Formulário indisponível'; END IF;
    INSERT INTO public.lead_capture_forms(id,company_id,created_by,title,description,field_config,is_active,expires_at,
      max_submissions,require_consent,consent_text,purpose,show_in_customer_portal,success_message,customer_id,supplier_id,registration_mode,registration_mapping,presentation)
    VALUES(p_form_id,c,auth.uid(),btrim(p_form->>'title'),p_form->>'description',p_form->'field_config',(p_form->>'is_active')::boolean,
      (p_form->>'expires_at')::timestamptz,(p_form->>'max_submissions')::integer,(p_form->>'require_consent')::boolean,
      p_form->>'consent_text',p_form->>'purpose',(p_form->>'show_in_customer_portal')::boolean,p_form->>'success_message',
      (p_form->>'customer_id')::uuid,(p_form->>'supplier_id')::uuid,COALESCE(p_form->>'registration_mode','none'),COALESCE(p_form->'registration_mapping','{}'::jsonb),public.validate_form_presentation(p_form->'presentation',NULL)) RETURNING * INTO f;
  END IF;
  DELETE FROM public.public_form_questions WHERE form_id=p_form_id AND NOT(id=ANY(ids));
  INSERT INTO public.public_form_questions(id,company_id,form_id,question,description,question_type,options,is_required,position)
    SELECT (e.q->>'id')::uuid,c,p_form_id,btrim(e.q->>'question'),NULLIF(btrim(e.q->>'description'),''),e.q->>'question_type',
      COALESCE(e.q->'options','[]'::jsonb),COALESCE((e.q->>'is_required')::boolean,false),(e.ord-1)::integer
    FROM jsonb_array_elements(p_questions) WITH ORDINALITY e(q,ord)
    ON CONFLICT(id) DO UPDATE SET question=excluded.question,description=excluded.description,
      question_type=excluded.question_type,options=excluded.options,is_required=excluded.is_required,position=excluded.position;
  RETURN to_jsonb(f);
END;
$function$
;
CREATE OR REPLACE FUNCTION public.get_lead_capture_form(p_short_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  v_form    public.lead_capture_forms%ROWTYPE;
  v_expired boolean;
BEGIN
  IF p_short_code IS NULL OR length(trim(p_short_code)) = 0 THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_form
  FROM public.lead_capture_forms
  WHERE short_code = p_short_code
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;  -- página trata como "não encontrado"
  END IF;

  v_expired := (v_form.expires_at IS NOT NULL AND v_form.expires_at <= now())
            OR (v_form.max_submissions IS NOT NULL AND v_form.submission_count >= v_form.max_submissions);

  RETURN jsonb_build_object(
    'form', jsonb_build_object(
      'title',           v_form.title,
      'description',     v_form.description,
      'field_config',    v_form.field_config,
      'presentation', v_form.presentation,
      'require_consent', v_form.require_consent,
      'consent_text',    v_form.consent_text,
      'is_active',       v_form.is_active,
      'expired',         v_expired,
      -- Novos em 2026-11-09. `purpose` diz se a pagina mostra o bloco de
      -- cadastro; `success_message` e a tela de agradecimento; `questions` sao
      -- as perguntas personalizadas. NENHUM dado interno do tenant aqui.
      'purpose',         v_form.purpose,
      'success_message', v_form.success_message,
      'questions',       COALESCE((
        SELECT jsonb_agg(
                 jsonb_build_object(
                   'id',            q.id,
                   'question',      q.question,
                   'description',   q.description,
                   'question_type', q.question_type,
                   'options',       q.options,
                   'is_required',   q.is_required,
                   'position',      q.position
                 )
                 ORDER BY q.position, q.id
               )
          FROM public.public_form_questions q
         WHERE q.form_id = v_form.id
      ), '[]'::jsonb)
    ),
    'company_settings', (
      SELECT jsonb_build_object(
        -- Identidade visual do dono do link. E TUDO que a pagina publica le:
        --   PublicLeadCapture.tsx  brandName  = cs.name        (alt da <img>)
        --   PublicLeadCapture.tsx  brandLogo  = (white_label_enabled && white_label_logo_url) || logo_url
        --   PublicLeadCapture.tsx  white_label_enabled
        --   PublicLeadCapture.tsx  white_label_primary_color   (hexToHsl -> --primary)
        'name',                      cs.name,
        'logo_url',                  cs.logo_url,
        'white_label_enabled',       cs.white_label_enabled,
        'white_label_primary_color', cs.white_label_primary_color,
        'white_label_logo_url',      cs.white_label_logo_url,
        'white_label_icon_url',      cs.white_label_icon_url,
        -- Locale. `language` alimenta normalizeLang() e escolhe o dicionario UI.
        'language', COALESCE(cs.language, 'pt-br'),
        'currency', COALESCE(cs.currency, 'BRL'),
        'timezone', COALESCE(cs.timezone, 'America/Sao_Paulo')
      )
      FROM company_settings cs WHERE cs.company_id = v_form.company_id
    )
  );
END;
$function$
;
CREATE OR REPLACE FUNCTION public.validate_public_form_answers(p_form_id uuid,p_answers jsonb)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE a jsonb; p jsonb;
BEGIN
 a:=public.forms_validate_answers(public.forms_questions(p_form_id),p_answers,p_form_id);
 SELECT presentation INTO p FROM public.lead_capture_forms WHERE id=p_form_id;
 PERFORM public.forms_assert_answer_formats(p,a);
 RETURN a;
END $$;
COMMIT;
