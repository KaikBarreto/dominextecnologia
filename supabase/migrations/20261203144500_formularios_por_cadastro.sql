BEGIN;
SET LOCAL lock_timeout = '10s';

ALTER TABLE public.lead_capture_forms
  ADD COLUMN IF NOT EXISTS customer_id uuid REFERENCES public.customers(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS supplier_id uuid REFERENCES public.suppliers(id) ON DELETE RESTRICT;
ALTER TABLE public.lead_capture_forms DROP CONSTRAINT IF EXISTS lead_capture_forms_target_check;
ALTER TABLE public.lead_capture_forms ADD CONSTRAINT lead_capture_forms_target_check CHECK (
  (customer_id IS NULL AND supplier_id IS NULL)
  OR ((customer_id IS NULL OR supplier_id IS NULL) AND purpose='generic' AND NOT show_in_customer_portal)
);
CREATE INDEX IF NOT EXISTS lead_capture_forms_customer_idx ON public.lead_capture_forms(customer_id) WHERE customer_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS lead_capture_forms_supplier_idx ON public.lead_capture_forms(supplier_id) WHERE supplier_id IS NOT NULL;
ALTER TABLE public.public_form_submissions
  ADD COLUMN IF NOT EXISTS supplier_id uuid REFERENCES public.suppliers(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS questions_snapshot jsonb;
CREATE INDEX IF NOT EXISTS public_form_submissions_supplier_idx ON public.public_form_submissions(supplier_id,submitted_at DESC) WHERE supplier_id IS NOT NULL;

-- Evita cruzar empresas mesmo em gravação privilegiada. Um vínculo nunca muda
-- depois da criação: mover o formulário moveria silenciosamente seu histórico.
CREATE OR REPLACE FUNCTION public.guard_lead_capture_form_target()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF TG_OP='UPDATE' AND (NEW.company_id IS DISTINCT FROM OLD.company_id
    OR NEW.customer_id IS DISTINCT FROM OLD.customer_id OR NEW.supplier_id IS DISTINCT FROM OLD.supplier_id)
    THEN RAISE EXCEPTION 'O vínculo deste formulário não pode ser alterado'; END IF;
  IF (NEW.customer_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.customers WHERE id=NEW.customer_id AND company_id=NEW.company_id))
    OR (NEW.supplier_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.suppliers WHERE id=NEW.supplier_id AND company_id=NEW.company_id))
    THEN RAISE EXCEPTION 'Cadastro indisponível' USING ERRCODE='42501'; END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_lead_capture_form_target() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS trg_lead_capture_form_target ON public.lead_capture_forms;
CREATE TRIGGER trg_lead_capture_form_target BEFORE INSERT OR UPDATE ON public.lead_capture_forms
  FOR EACH ROW EXECUTE FUNCTION public.guard_lead_capture_form_target();

CREATE OR REPLACE FUNCTION public.public_form_submissions_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE f public.lead_capture_forms;
BEGIN
  SELECT * INTO f FROM public.lead_capture_forms WHERE id=NEW.form_id FOR UPDATE;
  IF NOT FOUND OR NEW.company_id IS DISTINCT FROM f.company_id THEN
    RAISE EXCEPTION 'Formulário indisponível' USING ERRCODE='42501'; END IF;
  IF TG_OP='INSERT' THEN
    IF NOT f.is_active OR (f.expires_at IS NOT NULL AND f.expires_at<=now())
      OR (f.max_submissions IS NOT NULL AND f.submission_count>=f.max_submissions)
      THEN RAISE EXCEPTION 'Formulário indisponível'; END IF;
    NEW.answers:=public.validate_public_form_answers(f.id,NEW.answers);
    -- Nunca recebe o cadastro do respondente pelo payload público.
    IF f.customer_id IS NOT NULL THEN NEW.customer_id:=f.customer_id; END IF;
    NEW.supplier_id:=f.supplier_id;
    SELECT COALESCE(jsonb_agg(jsonb_build_object('id',q.id,'question',q.question,'description',q.description,
      'question_type',q.question_type,'options',q.options,'is_required',q.is_required,'position',q.position) ORDER BY q.position,q.id),'[]'::jsonb)
      INTO NEW.questions_snapshot FROM public.public_form_questions q WHERE q.form_id=f.id;
  ELSE
    IF NEW.questions_snapshot IS DISTINCT FROM OLD.questions_snapshot OR NEW.answers IS DISTINCT FROM OLD.answers
      OR NEW.fields IS DISTINCT FROM OLD.fields OR NEW.form_id IS DISTINCT FROM OLD.form_id
      -- Preserva ON DELETE SET NULL dos cadastros legados: só permite soltar
      -- o vínculo quando o cadastro já foi excluído pela operação da FK.
      OR (NEW.customer_id IS DISTINCT FROM OLD.customer_id AND NOT (NEW.customer_id IS NULL
        AND NOT EXISTS(SELECT 1 FROM public.customers WHERE id=OLD.customer_id)))
      OR (NEW.supplier_id IS DISTINCT FROM OLD.supplier_id AND NOT (NEW.supplier_id IS NULL
        AND NOT EXISTS(SELECT 1 FROM public.suppliers WHERE id=OLD.supplier_id)))
      THEN RAISE EXCEPTION 'O conteúdo de uma resposta enviada não pode ser alterado'; END IF;
  END IF;
  IF (NEW.customer_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.customers WHERE id=NEW.customer_id AND company_id=f.company_id))
    OR (NEW.supplier_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.suppliers WHERE id=NEW.supplier_id AND company_id=f.company_id))
    THEN RAISE EXCEPTION 'Formulário indisponível' USING ERRCODE='42501'; END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.public_form_submissions_guard() FROM PUBLIC,anon,authenticated;

-- SECURITY INVOKER conserva RLS e permissões das tabelas. Cabeçalho e perguntas
-- são uma transação: nenhuma falha pode deixar um formulário parcialmente salvo.
CREATE OR REPLACE FUNCTION public.save_lead_capture_form_atomic(
  p_form_id uuid, p_form jsonb, p_questions jsonb, p_expected_updated_at timestamptz DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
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
      success_message=p_form->>'success_message',updated_at=clock_timestamp()
    WHERE id=p_form_id RETURNING * INTO f;
  ELSE
    IF p_expected_updated_at IS NOT NULL THEN RAISE EXCEPTION 'Formulário indisponível'; END IF;
    INSERT INTO public.lead_capture_forms(id,company_id,created_by,title,description,field_config,is_active,expires_at,
      max_submissions,require_consent,consent_text,purpose,show_in_customer_portal,success_message,customer_id,supplier_id)
    VALUES(p_form_id,c,auth.uid(),btrim(p_form->>'title'),p_form->>'description',p_form->'field_config',(p_form->>'is_active')::boolean,
      (p_form->>'expires_at')::timestamptz,(p_form->>'max_submissions')::integer,(p_form->>'require_consent')::boolean,
      p_form->>'consent_text',p_form->>'purpose',(p_form->>'show_in_customer_portal')::boolean,p_form->>'success_message',
      (p_form->>'customer_id')::uuid,(p_form->>'supplier_id')::uuid) RETURNING * INTO f;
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
$$;
REVOKE ALL ON FUNCTION public.save_lead_capture_form_atomic(uuid,jsonb,jsonb,timestamptz) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_lead_capture_form_atomic(uuid,jsonb,jsonb,timestamptz) TO authenticated;
CREATE OR REPLACE FUNCTION public.duplicate_lead_capture_form(
  p_source_id uuid,
  p_base_name text,
  p_copy_count integer DEFAULT 1
)
RETURNS TABLE(id uuid, title text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id      uuid := auth.uid();
  v_user_company uuid;
  v_snapshot     record;
  v_source       public.lead_capture_forms%ROWTYPE;
  v_questions    public.public_form_questions[];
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

    INSERT INTO public.public_form_questions (
      company_id,
      form_id,
      question,
      description,
      question_type,
      options,
      is_required,
      position
    )
    SELECT
      v_source.company_id,
      v_new_id,
      q.question,
      q.description,
      q.question_type,
      q.options,
      q.is_required,
      q.position
    FROM unnest(v_questions) AS q;

    id := v_new_id;
    title := v_new_name;
    RETURN NEXT;
  END LOOP;
END;
$$;
NOTIFY pgrst,'reload schema';
COMMIT;
