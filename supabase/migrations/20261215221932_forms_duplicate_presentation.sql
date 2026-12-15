-- Cópias preservam etapas e formatos, remapeando as novas perguntas.
BEGIN;
CREATE OR REPLACE FUNCTION public.duplicate_lead_capture_form(p_source_id uuid, p_base_name text, p_copy_count integer DEFAULT 1)
 RETURNS TABLE(id uuid, title text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id      uuid := auth.uid();
  v_user_company uuid;
  v_snapshot     record;
  v_source       public.lead_capture_forms%ROWTYPE;
  v_questions    public.public_form_questions[];
  v_question public.public_form_questions;
  v_question_id uuid;
  v_mapping jsonb;
  v_idmap jsonb;
  v_index        integer;
  v_new_id       uuid;
  v_new_name     text;
  v_clean_name   text := regexp_replace(
    p_base_name,
    '^[[:space:]]+|[[:space:]]+$',
    '',
    'g'
  );
  v_max_suffix   text;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Autenticação necessária' USING ERRCODE = '42501';
  END IF;

  IF p_source_id IS NULL THEN
    RAISE EXCEPTION 'Formulário de origem inválido' USING ERRCODE = '22023';
  END IF;

  IF v_clean_name IS NULL OR char_length(v_clean_name) NOT BETWEEN 1 AND 200 THEN
    RAISE EXCEPTION 'Informe um nome com até 200 caracteres' USING ERRCODE = '22023';
  END IF;

  IF p_copy_count IS NULL OR p_copy_count NOT BETWEEN 1 AND 20 THEN
    RAISE EXCEPTION 'A quantidade deve ficar entre 1 e 20' USING ERRCODE = '22023';
  END IF;

  v_max_suffix := CASE
    WHEN p_copy_count = 1 THEN ''
    ELSE format(' (%s)', p_copy_count)
  END;

  IF char_length(v_clean_name) + char_length(v_max_suffix) > 200 THEN
    RAISE EXCEPTION 'Reduza o nome para que a numeração das cópias caiba em 200 caracteres'
      USING ERRCODE = '22023';
  END IF;

  v_user_company := public.get_user_company_id(v_user_id);

  -- Pai e filhos saem do mesmo snapshot. ARRAY(...) materializa as perguntas
  -- antes de qualquer escrita e garante que todas as cópias do lote sejam
  -- idênticas, mesmo se a origem for editada em outra sessão.
  SELECT
    f AS source_row,
    ARRAY(
      SELECT q
        FROM public.public_form_questions q
       WHERE q.form_id = f.id
       ORDER BY q.position, q.created_at, q.id
    ) AS questions
    INTO v_snapshot
    FROM public.lead_capture_forms f
   WHERE f.id = p_source_id
     AND (
       f.company_id = v_user_company
       OR public.is_super_admin(v_user_id)
     );

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Formulário não encontrado ou acesso negado'
      USING ERRCODE = '42501';
  END IF;

  v_source := v_snapshot.source_row;
  v_questions := v_snapshot.questions;

  FOR v_index IN 1..p_copy_count LOOP
    v_new_name := CASE
      WHEN p_copy_count = 1 THEN v_clean_name
      ELSE format('%s (%s)', v_clean_name, v_index)
    END;

    INSERT INTO public.lead_capture_forms (
      company_id,
      title,
      description,
      field_config,
      is_active,
      expires_at,
      require_consent,
      consent_text,
      submission_count,
      max_submissions,
      created_by,
      purpose,
      show_in_customer_portal,
      success_message, customer_id, supplier_id
    ) VALUES (
      v_source.company_id,
      v_new_name,
      v_source.description,
      v_source.field_config,
      false,
      NULL,
      v_source.require_consent,
      v_source.consent_text,
      0,
      v_source.max_submissions,
      v_user_id,
      v_source.purpose,
      false,
      v_source.success_message, v_source.customer_id, v_source.supplier_id
    )
    RETURNING lead_capture_forms.id INTO v_new_id;

    v_mapping:='{}'::jsonb; v_idmap:='{}'::jsonb;
    FOREACH v_question IN ARRAY v_questions LOOP
      INSERT INTO public.public_form_questions(company_id,form_id,question,description,question_type,options,is_required,position)
      VALUES(v_source.company_id,v_new_id,v_question.question,v_question.description,v_question.question_type,v_question.options,v_question.is_required,v_question.position) RETURNING public_form_questions.id INTO v_question_id;
      v_idmap:=v_idmap||jsonb_build_object(v_question.id::text,v_question_id::text);
      v_mapping:=v_mapping||COALESCE((SELECT jsonb_object_agg(key,to_jsonb(v_question_id::text)) FROM jsonb_each_text(v_source.registration_mapping) WHERE value=v_question.id::text),'{}'::jsonb);
    END LOOP;
    UPDATE public.lead_capture_forms SET registration_mode=v_source.registration_mode,registration_mapping=v_mapping, presentation=jsonb_build_object(
      'mode',v_source.presentation->'mode',
      'sections',COALESCE((SELECT jsonb_agg(jsonb_set(section,'{questionIds}',COALESCE((SELECT jsonb_agg(COALESCE(v_idmap->>item.value,item.value)) FROM jsonb_array_elements_text(section->'questionIds') item(value)),'[]'::jsonb))) FROM jsonb_array_elements(v_source.presentation->'sections') section),'[]'::jsonb),
      'formats',COALESCE((SELECT jsonb_object_agg(COALESCE(v_idmap->>key,key),value) FROM jsonb_each(v_source.presentation->'formats')),'{}'::jsonb)) WHERE lead_capture_forms.id=v_new_id;

    id := v_new_id;
    title := v_new_name;
    RETURN NEXT;
  END LOOP;
END;
$function$
;
COMMIT;
