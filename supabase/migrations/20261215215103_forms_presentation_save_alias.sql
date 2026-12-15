-- Evita conflito com q, variável PL/pgSQL do save atômico.
BEGIN;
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
  PERFORM public.validate_form_presentation(p_form->'presentation', ARRAY(SELECT entry.value->>'id' FROM jsonb_array_elements(p_questions) entry(value)) || ARRAY(SELECT key FROM jsonb_each(COALESCE(p_form->'field_config','{}'::jsonb)) WHERE value->>'enabled'='true'));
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

COMMIT;
