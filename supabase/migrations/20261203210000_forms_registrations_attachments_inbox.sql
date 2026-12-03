BEGIN;
SET LOCAL lock_timeout='10s';
-- Respostas operacionais: leitura pessoal independente de status e correções auditadas.
ALTER TABLE public.lead_capture_forms ADD COLUMN IF NOT EXISTS deleted_submission_count integer NOT NULL DEFAULT 0, ADD COLUMN IF NOT EXISTS registration_mode text NOT NULL DEFAULT 'none' CHECK (registration_mode IN ('none','supplier')), ADD COLUMN IF NOT EXISTS registration_mapping jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.public_form_submissions ADD COLUMN IF NOT EXISTS source_request_id uuid,ADD COLUMN IF NOT EXISTS source_request_hash text,ADD COLUMN IF NOT EXISTS workflow_status text NOT NULL DEFAULT 'open' CHECK (workflow_status IN ('open','review','done','archived')),
 ADD COLUMN IF NOT EXISTS response_revision integer NOT NULL DEFAULT 1,
 ADD COLUMN IF NOT EXISTS edit_history jsonb NOT NULL DEFAULT '[]'::jsonb,
 ADD COLUMN IF NOT EXISTS generated_records jsonb NOT NULL DEFAULT '[]'::jsonb;
REVOKE INSERT, UPDATE, DELETE ON public.public_form_submissions FROM authenticated,anon;
CREATE UNIQUE INDEX public_form_request_id_unique ON public.public_form_submissions(form_id,source_request_id) WHERE source_request_id IS NOT NULL;
CREATE TABLE public.form_response_reads (
 submission_id uuid NOT NULL REFERENCES public.public_form_submissions(id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 seen_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(submission_id,user_id));
ALTER TABLE public.form_response_reads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.form_response_reads FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.form_response_reads TO authenticated;
GRANT ALL ON public.form_response_reads TO service_role;
CREATE POLICY form_response_reads_self ON public.form_response_reads FOR SELECT TO authenticated USING(user_id=(SELECT auth.uid()));
CREATE INDEX ON public.form_response_reads(user_id,submission_id);
CREATE OR REPLACE FUNCTION public.forms_can_access(p_form uuid,p_write boolean DEFAULT false)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT auth.uid() IS NOT NULL AND EXISTS(SELECT 1 FROM public.lead_capture_forms f WHERE f.id=p_form AND (f.company_id=public.get_user_company_id(auth.uid())) AND (NOT p_write OR (public.user_has_permission(auth.uid(),'fn:edit_customer') OR public.has_role(auth.uid(),'admin'::public.app_role) OR public.has_role(auth.uid(),'gestor'::public.app_role) OR public.has_role(auth.uid(),'super_admin'::public.app_role))));
$$;
REVOKE ALL ON FUNCTION public.forms_can_access(uuid,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.forms_can_access(uuid,boolean) TO authenticated,service_role;
CREATE TABLE public.form_attachments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
 form_id uuid NOT NULL REFERENCES public.lead_capture_forms(id) ON DELETE CASCADE, question_id uuid NOT NULL,
 submission_id uuid REFERENCES public.public_form_submissions(id) ON DELETE CASCADE,
 name text NOT NULL CHECK(length(name) BETWEEN 1 AND 150), mime text NOT NULL CHECK(mime IN ('image/jpeg','image/png','image/webp','application/pdf')),
 size integer NOT NULL CHECK(size BETWEEN 1 AND 5242880), storage_path text NOT NULL UNIQUE, ip_hash text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX ON public.form_attachments(form_id,question_id);
CREATE INDEX ON public.form_attachments(ip_hash,created_at);
ALTER TABLE public.form_attachments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.form_attachments FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.form_attachments TO authenticated;
GRANT ALL ON public.form_attachments TO service_role;
CREATE POLICY form_attachments_read ON public.form_attachments FOR SELECT TO authenticated USING(submission_id IS NOT NULL AND public.forms_can_access(form_id));
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types) VALUES('form-attachments','form-attachments',false,5242880,ARRAY['image/jpeg','image/png','image/webp','application/pdf']) ON CONFLICT(id) DO NOTHING;
CREATE POLICY form_attachments_private_read ON storage.objects FOR SELECT TO authenticated USING(bucket_id='form-attachments' AND EXISTS(SELECT 1 FROM public.form_attachments a WHERE a.storage_path=storage.objects.name AND a.submission_id IS NOT NULL AND public.forms_can_access(a.form_id)));
CREATE OR REPLACE FUNCTION public.forms_questions(p_form uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT COALESCE(jsonb_agg(jsonb_build_object('id',id,'label',question,'description',COALESCE(description,''),'type',question_type,'required',is_required,'options',options) ORDER BY position,id),'[]'::jsonb) FROM public.public_form_questions WHERE form_id=p_form; $$;
REVOKE ALL ON FUNCTION public.forms_questions(uuid) FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.forms_validate_answers(p_questions jsonb,p_answers jsonb,p_form uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE q jsonb; a jsonb; k text; t text; txt text; clean jsonb:='{}';
BEGIN
 IF jsonb_typeof(p_answers) IS DISTINCT FROM 'object' OR octet_length(p_answers::text)>65536 THEN RAISE EXCEPTION 'Respostas inválidas'; END IF;
 FOR k IN SELECT jsonb_object_keys(p_answers) LOOP
  IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_questions) x WHERE x->>'id'=k) THEN RAISE EXCEPTION 'O formulário mudou. Atualize a página.'; END IF;
 END LOOP;
 FOR q IN SELECT value FROM jsonb_array_elements(p_questions) LOOP
  a:=p_answers->(q->>'id'); t:=q->>'type'; txt:=a#>>'{}';
  IF a IS NULL OR a='null'::jsonb OR a='""'::jsonb OR a='[]'::jsonb OR (jsonb_typeof(a)='string' AND btrim(txt)='') THEN
   IF (q->>'required')::boolean THEN RAISE EXCEPTION 'Responda todas as perguntas obrigatórias'; END IF; CONTINUE;
  END IF;
  IF t IN ('photo','file','signature') THEN
   IF jsonb_typeof(a)<>'string' THEN RAISE EXCEPTION 'Reenvie o anexo'; END IF;
   IF txt ~ '^form-file:[0-9a-f-]{36}$' THEN
    IF NOT EXISTS(SELECT 1 FROM public.form_attachments u WHERE u.id=substring(txt from 11)::uuid AND u.form_id=p_form AND u.question_id=(q->>'id')::uuid AND (t<>'photo' OR u.mime LIKE 'image/%')) THEN RAISE EXCEPTION 'Reenvie o anexo desta pergunta'; END IF;
   ELSIF t IN ('photo','signature') AND txt ~ '^https://byqldosixshhuiuarszp[.]supabase[.]co/storage/v1/object/public/[A-Za-z0-9/_.-]+$' AND length(txt)<=600 AND txt NOT LIKE '%..%' THEN NULL;
   ELSE RAISE EXCEPTION 'Reenvie o anexo'; END IF;
  ELSIF t IN ('text','textarea','phone','email','date','select') THEN
   IF jsonb_typeof(a)<>'string' OR length(txt)>4000 THEN RAISE EXCEPTION 'Revise as respostas de texto'; END IF;
   IF t='email' AND txt !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' THEN RAISE EXCEPTION 'Informe um e-mail válido'; END IF;
   IF t='date' THEN
    IF txt !~ '^\d{4}-\d{2}-\d{2}$' THEN RAISE EXCEPTION 'Informe uma data válida'; END IF;
    BEGIN PERFORM txt::date; EXCEPTION WHEN OTHERS THEN RAISE EXCEPTION 'Informe uma data válida'; END;
   END IF;
   IF t='select' AND NOT (q->'options' @> jsonb_build_array(a)) THEN RAISE EXCEPTION 'Escolha uma opção da lista'; END IF;
  ELSIF t IN ('number','rating') THEN
   IF jsonb_typeof(a)<>'number' OR abs(txt::numeric)>1000000000000 THEN RAISE EXCEPTION 'Informe um número válido'; END IF;
   IF t='rating' AND (txt::numeric NOT BETWEEN 0 AND 10 OR trunc(txt::numeric)<>txt::numeric) THEN RAISE EXCEPTION 'Escolha uma nota de 0 a 10'; END IF;
  ELSIF t='boolean' THEN
   IF jsonb_typeof(a)<>'boolean' THEN RAISE EXCEPTION 'Escolha Sim ou Não'; END IF;
  ELSIF t='multiselect' THEN
   IF jsonb_typeof(a)<>'array' THEN RAISE EXCEPTION 'Escolha opções da lista'; END IF;
   IF jsonb_array_length(a)>200 OR NOT(q->'options' @> a) THEN RAISE EXCEPTION 'Escolha opções da lista'; END IF;
  ELSE RAISE EXCEPTION 'Tipo de resposta indisponível'; END IF;
  clean:=clean||jsonb_build_object(q->>'id',a);
 END LOOP;
 RETURN clean;
END; $$;
REVOKE ALL ON FUNCTION public.forms_validate_answers(jsonb,jsonb,uuid) FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.forms_reserve_attachment(p_token text,p_question uuid,p_name text,p_mime text,p_size integer,p_ip_hash text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE f public.lead_capture_forms; v_id uuid:=gen_random_uuid(); v_path text; q jsonb;
BEGIN
 IF p_ip_hash !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'Envio indisponível'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('form-upload:'||p_ip_hash,0));
 SELECT * INTO f FROM public.lead_capture_forms WHERE short_code=p_token FOR UPDATE;
 IF NOT FOUND OR NOT f.is_active OR (f.expires_at IS NOT NULL AND f.expires_at<=now()) OR (f.max_submissions IS NOT NULL AND f.submission_count>=f.max_submissions) THEN RAISE EXCEPTION 'Formulário indisponível'; END IF;
 SELECT x INTO q FROM jsonb_array_elements(public.forms_questions(f.id)) x WHERE x->>'id'=p_question::text AND x->>'type' IN ('photo','file');
 IF q IS NULL OR (q->>'type'='photo' AND p_mime NOT LIKE 'image/%') THEN RAISE EXCEPTION 'Anexo indisponível para esta pergunta'; END IF;
 IF (SELECT count(*) FROM public.form_attachments WHERE ip_hash=p_ip_hash AND created_at>now()-interval '1 hour')>=20
 OR (SELECT count(*) FROM public.form_attachments WHERE company_id=f.company_id AND created_at>now()-interval '1 day')>=1000 THEN RAISE EXCEPTION 'Limite de anexos atingido. Tente mais tarde.'; END IF;
 v_path:=f.company_id::text||'/'||f.id::text||'/'||v_id::text;
 INSERT INTO public.form_attachments(id,company_id,form_id,question_id,name,mime,size,storage_path,ip_hash) VALUES(v_id,f.company_id,f.id,p_question,left(p_name,150),p_mime,p_size,v_path,p_ip_hash);
 RETURN jsonb_build_object('id',v_id,'path',v_path);
END; $$;
REVOKE ALL ON FUNCTION public.forms_reserve_attachment(text,uuid,text,text,integer,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.forms_reserve_attachment(text,uuid,text,text,integer,text) TO service_role;
ALTER TABLE public.public_form_questions DROP CONSTRAINT IF EXISTS public_form_questions_type_check;
ALTER TABLE public.public_form_questions DROP CONSTRAINT IF EXISTS public_form_questions_question_type_check;
ALTER TABLE public.public_form_questions ADD CONSTRAINT public_form_questions_question_type_check CHECK(question_type IN ('text','textarea','number','boolean','select','multiselect','date','photo','signature','rating','file'));
CREATE OR REPLACE FUNCTION public.validate_public_form_answers(p_form_id uuid,p_answers jsonb) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.forms_validate_answers(public.forms_questions(p_form_id),p_answers,p_form_id); $$;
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
      success_message=p_form->>'success_message',registration_mode=COALESCE(p_form->>'registration_mode','none'),registration_mapping=COALESCE(p_form->'registration_mapping','{}'::jsonb),updated_at=clock_timestamp()
    WHERE id=p_form_id RETURNING * INTO f;
  ELSE
    IF p_expected_updated_at IS NOT NULL THEN RAISE EXCEPTION 'Formulário indisponível'; END IF;
    INSERT INTO public.lead_capture_forms(id,company_id,created_by,title,description,field_config,is_active,expires_at,
      max_submissions,require_consent,consent_text,purpose,show_in_customer_portal,success_message,customer_id,supplier_id,registration_mode,registration_mapping)
    VALUES(p_form_id,c,auth.uid(),btrim(p_form->>'title'),p_form->>'description',p_form->'field_config',(p_form->>'is_active')::boolean,
      (p_form->>'expires_at')::timestamptz,(p_form->>'max_submissions')::integer,(p_form->>'require_consent')::boolean,
      p_form->>'consent_text',p_form->>'purpose',(p_form->>'show_in_customer_portal')::boolean,p_form->>'success_message',
      (p_form->>'customer_id')::uuid,(p_form->>'supplier_id')::uuid,COALESCE(p_form->>'registration_mode','none'),COALESCE(p_form->'registration_mapping','{}'::jsonb)) RETURNING * INTO f;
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
$function$;
CREATE OR REPLACE FUNCTION public.public_form_submissions_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
    IF NEW.questions_snapshot IS DISTINCT FROM OLD.questions_snapshot OR (NEW.answers IS DISTINCT FROM OLD.answers AND current_setting('forms.editing',true) IS DISTINCT FROM 'yes')
      OR (NEW.fields IS DISTINCT FROM OLD.fields AND current_setting('forms.editing',true) IS DISTINCT FROM 'yes') OR NEW.form_id IS DISTINCT FROM OLD.form_id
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
$function$;
CREATE OR REPLACE FUNCTION public.forms_valid_document(p_text text) RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path=public AS $$
DECLARE d text:=regexp_replace(COALESCE(p_text,''),'\D','','g'); n integer:=length(d); i integer; j integer; w integer; s integer; v integer;
BEGIN
 IF n NOT IN (11,14) OR d=repeat(left(d,1),n) THEN RETURN false; END IF;
 FOR j IN (n-1)..n LOOP
  s:=0;
  FOR i IN 1..(j-1) LOOP
   w:=CASE WHEN n=11 THEN j+1-i ELSE 2+((j-1-i)%8) END;
   s:=s+substring(d,i,1)::integer*w;
  END LOOP;
  v:=11-(s%11); IF v>=10 THEN v:=0; END IF;
  IF v<>substring(d,j,1)::integer THEN RETURN false; END IF;
 END LOOP;
 RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.forms_valid_document(text) FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.forms_validate_mapping(p_mode text,p_mapping jsonb,p_questions jsonb) RETURNS void LANGUAGE plpgsql SET search_path=public AS $$
DECLARE k text; v text; required_keys text[]; prefix text;
BEGIN
 IF jsonb_typeof(p_mapping) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Revise o vínculo das perguntas'; END IF;
 IF p_mode='none' THEN RETURN; END IF;
 required_keys:=CASE p_mode WHEN 'driver' THEN ARRAY['driver.name','driver.document'] WHEN 'vehicle' THEN ARRAY['vehicle.plate'] WHEN 'transport' THEN ARRAY['driver.name','driver.document','vehicle.plate'] WHEN 'carrier' THEN ARRAY['carrier.razao_social','carrier.cpf_cnpj'] ELSE ARRAY['partner.name','partner.document'] END;
 FOR k,v IN SELECT * FROM jsonb_each_text(p_mapping) LOOP
 IF k NOT IN ('partner.name','partner.document','partner.phone','partner.email','partner.address') THEN RAISE EXCEPTION 'Campo de cadastro indisponível'; END IF;
 prefix:=split_part(k,'.',1);
 IF NOT ((p_mode IN ('customer','supplier') AND prefix='partner') OR (p_mode='transport' AND prefix IN ('driver','vehicle')) OR p_mode=prefix) THEN RAISE EXCEPTION 'Campo incompatível com o cadastro escolhido'; END IF;
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_questions) q WHERE q->>'id'=v AND q->>'type' IN ('text','textarea','phone','email','date','select','number')) THEN RAISE EXCEPTION 'Vincule o campo a uma pergunta compatível'; END IF;
 END LOOP;
 FOREACH k IN ARRAY required_keys LOOP
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_questions) q WHERE q->>'id'=p_mapping->>k AND (q->>'required')::boolean) THEN RAISE EXCEPTION 'Vincule e torne obrigatórios o nome e documento ou a placa do cadastro'; END IF;
 END LOOP;
 IF (SELECT count(*) FROM jsonb_each_text(p_mapping))<>(SELECT count(DISTINCT value) FROM jsonb_each_text(p_mapping)) THEN RAISE EXCEPTION 'Cada campo precisa de uma pergunta diferente'; END IF;
END; $$;
REVOKE ALL ON FUNCTION public.forms_validate_mapping(text,jsonb,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.forms_validate_mapping(text,jsonb,jsonb) TO authenticated;
CREATE OR REPLACE FUNCTION public.forms_prepare_response() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE f public.lead_capture_forms; vals jsonb:='{}'; k text; v text; doc text; v_id uuid; outcome text; label text; u public.form_attachments; a jsonb;
BEGIN
 SELECT * INTO f FROM public.lead_capture_forms WHERE id=NEW.form_id AND company_id=NEW.company_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Formulário indisponível'; END IF;
 PERFORM public.forms_validate_mapping(f.registration_mode,f.registration_mapping,public.forms_questions(f.id));
 NEW.source_request_id:=NULLIF(current_setting('forms.request_id',true),'')::uuid;NEW.source_request_hash:=NULLIF(current_setting('forms.request_hash',true),'');
 NEW.generated_records:=CASE WHEN f.purpose='lead' AND NEW.customer_id IS NOT NULL THEN jsonb_build_array(jsonb_build_object('type','customer','id',NEW.customer_id,'outcome','created','label','Cliente')) ELSE '[]'::jsonb END; NEW.edit_history:='[]'; NEW.workflow_status:='open'; NEW.response_revision:=1;
 FOR k,v IN SELECT * FROM jsonb_each_text(f.registration_mapping) LOOP vals:=vals||jsonb_build_object(k,NULLIF(btrim(NEW.answers->>v),'')); END LOOP;
 IF f.registration_mode IN ('customer','supplier') THEN
  doc:=regexp_replace(COALESCE(vals->>'partner.document',''),'\D','','g');
  IF NOT public.forms_valid_document(doc) OR length(COALESCE(vals->>'partner.name','')) NOT BETWEEN 2 AND 200 THEN RAISE EXCEPTION 'Informe o nome e um CPF/CNPJ válido'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(f.company_id::text||':'||f.registration_mode||':'||doc,0));
  outcome:='existing';
   SELECT id INTO v_id FROM public.suppliers WHERE company_id=f.company_id AND regexp_replace(cpf_cnpj,'\D','','g')=doc ORDER BY created_at,id LIMIT 1;
   IF v_id IS NULL THEN INSERT INTO public.suppliers(company_id,created_by,name,cpf_cnpj,phone,email,address) VALUES(f.company_id,f.created_by,vals->>'partner.name',doc,vals->>'partner.phone',vals->>'partner.email',vals->>'partner.address') RETURNING id INTO v_id; outcome:='created'; END IF;
 NEW.generated_records:=NEW.generated_records||jsonb_build_array(jsonb_build_object('type',f.registration_mode,'id',v_id,'outcome',outcome,'label',CASE WHEN f.registration_mode='customer' THEN 'Cliente' ELSE 'Fornecedor' END));
 END IF;
 -- O anexo só pode ser reivindicado por uma resposta do seu próprio formulário/pergunta.
 FOR k,a IN SELECT * FROM jsonb_each(NEW.answers) LOOP
  IF jsonb_typeof(a)='string' AND (a#>>'{}') LIKE 'form-file:%' THEN
   SELECT * INTO u FROM public.form_attachments WHERE id=substring(a#>>'{}' from 11)::uuid AND form_id=f.id AND question_id=k::uuid FOR UPDATE;
   IF NOT FOUND OR u.submission_id IS NOT NULL THEN RAISE EXCEPTION 'Reenvie o anexo antes de continuar'; END IF;
  END IF;
 END LOOP;
 RETURN NEW;
EXCEPTION WHEN invalid_text_representation OR datetime_field_overflow OR numeric_value_out_of_range THEN RAISE EXCEPTION 'Revise os dados do cadastro';
END; $$;
REVOKE ALL ON FUNCTION public.forms_prepare_response() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER zz_forms_prepare_response BEFORE INSERT ON public.public_form_submissions FOR EACH ROW EXECUTE FUNCTION public.forms_prepare_response();
CREATE OR REPLACE FUNCTION public.forms_finish_response() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE k text; a jsonb;
BEGIN
 FOR k,a IN SELECT * FROM jsonb_each(NEW.answers) LOOP
  IF jsonb_typeof(a)='string' AND (a#>>'{}') LIKE 'form-file:%' THEN UPDATE public.form_attachments SET submission_id=NEW.id WHERE id=substring(a#>>'{}' from 11)::uuid AND form_id=NEW.form_id AND question_id=k::uuid; END IF;
 END LOOP;
 RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.forms_finish_response() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER zz_forms_finish_response AFTER INSERT ON public.public_form_submissions FOR EACH ROW EXECUTE FUNCTION public.forms_finish_response();
CREATE OR REPLACE FUNCTION public.forms_list_responses(p_form uuid,p_search text DEFAULT '',p_status text DEFAULT '',p_unread boolean DEFAULT false,p_offset integer DEFAULT 0,p_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb;
BEGIN
 IF NOT public.forms_can_access(p_form) THEN RAISE EXCEPTION 'Sem acesso a este formulário' USING ERRCODE='42501'; END IF;
 WITH filtered AS (
  SELECT s.id,s.submitted_at,s.answers,(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',q->>'id','label',q->>'question','description',q->>'description','type',q->>'question_type','required',q->'is_required','options',q->'options')),'[]'::jsonb) FROM jsonb_array_elements(COALESCE(s.questions_snapshot,'[]'::jsonb)) q) AS questions,s.workflow_status,s.response_revision,s.edit_history,s.generated_records,s.fields AS fields,
   NOT EXISTS(SELECT 1 FROM public.form_response_reads r WHERE r.submission_id=s.id AND r.user_id=auth.uid()) AS unread
  FROM public.public_form_submissions s WHERE s.form_id=p_form AND (p_id IS NULL OR s.id=p_id)
   AND (COALESCE(p_status,'')='' OR s.workflow_status=p_status)
   AND (COALESCE(p_search,'')='' OR position(lower(left(p_search,200)) in lower(s.answers::text||s.fields::text))>0)
 ), page AS (SELECT * FROM filtered WHERE NOT p_unread OR unread ORDER BY submitted_at DESC,id LIMIT 20 OFFSET greatest(0,least(p_offset,1000000)))
 SELECT jsonb_build_object('rows',COALESCE((SELECT jsonb_agg(to_jsonb(page)) FROM page),'[]'::jsonb),'total',(SELECT count(*) FROM filtered WHERE NOT p_unread OR unread)) INTO result;
 RETURN result;
END; $$;
REVOKE ALL ON FUNCTION public.forms_list_responses(uuid,text,text,boolean,integer,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.forms_list_responses(uuid,text,text,boolean,integer,uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.forms_unread_counts() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT COALESCE(jsonb_object_agg(form_id,n),'{}'::jsonb) FROM (
  SELECT s.form_id,count(*) n FROM public.public_form_submissions s JOIN public.lead_capture_forms f ON f.id=s.form_id
  WHERE f.company_id=(SELECT public.get_user_company_id(auth.uid())) AND public.forms_can_access(f.id)
   AND NOT EXISTS(SELECT 1 FROM public.form_response_reads r WHERE r.submission_id=s.id AND r.user_id=auth.uid()) GROUP BY s.form_id) c;
$$;
REVOKE ALL ON FUNCTION public.forms_unread_counts() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.forms_unread_counts() TO authenticated;
CREATE OR REPLACE FUNCTION public.forms_manage_response(p_id uuid,p_action text,p_payload jsonb DEFAULT '{}',p_revision integer DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_response public.public_form_submissions; clean jsonb; clean_fields jsonb; questions jsonb; k text; a jsonb;
BEGIN
 SELECT * INTO v_response FROM public.public_form_submissions WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR NOT public.forms_can_access(v_response.form_id,p_action<>'read') THEN RAISE EXCEPTION 'Resposta indisponível' USING ERRCODE='42501'; END IF;
 IF p_action='read' THEN
  INSERT INTO public.form_response_reads(submission_id,user_id) VALUES(v_response.id,auth.uid()) ON CONFLICT DO NOTHING;
  UPDATE public.user_notifications SET read_at=COALESCE(read_at,now()) WHERE user_id=auth.uid() AND action_url LIKE '%'||v_response.id::text||'%'; RETURN;
 END IF;
 IF v_response.response_revision IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'Esta resposta mudou. Atualize antes de continuar.' USING ERRCODE='40001'; END IF;
 IF p_action='status' THEN
  IF COALESCE(p_payload->>'status','') NOT IN ('open','review','done','archived') THEN RAISE EXCEPTION 'Status inválido'; END IF;
  UPDATE public.public_form_submissions SET workflow_status=p_payload->>'status',response_revision=response_revision+1 WHERE id=p_id;
 ELSIF p_action='edit' THEN
  IF length(btrim(COALESCE(p_payload->>'reason',''))) NOT BETWEEN 3 AND 500 THEN RAISE EXCEPTION 'Descreva o motivo da correção'; END IF;
  SELECT x.questions INTO questions FROM (SELECT (SELECT COALESCE(jsonb_agg(jsonb_build_object('id',q->>'id','label',q->>'question','description',q->>'description','type',q->>'question_type','required',q->'is_required','options',q->'options')),'[]'::jsonb) FROM jsonb_array_elements(COALESCE(s.questions_snapshot,'[]'::jsonb)) q) AS questions FROM public.public_form_submissions s WHERE s.id=p_id) x;
  clean:=public.forms_validate_answers(questions,p_payload->'answers',v_response.form_id);
  FOR k,a IN SELECT * FROM jsonb_each(clean) LOOP
   IF (a#>>'{}') LIKE 'form-file:%' AND a IS DISTINCT FROM v_response.answers->k THEN RAISE EXCEPTION 'Os anexos originais não podem ser substituídos na correção'; END IF;
  END LOOP;
  clean_fields:=COALESCE(p_payload->'fields',v_response.fields);
  IF jsonb_typeof(clean_fields) IS DISTINCT FROM 'object' OR octet_length(clean_fields::text)>65536 THEN RAISE EXCEPTION 'Revise os dados da resposta'; END IF;
  IF (SELECT array_agg(key ORDER BY key) FROM jsonb_object_keys(clean_fields) key) IS DISTINCT FROM (SELECT array_agg(key ORDER BY key) FROM jsonb_object_keys(v_response.fields) key) THEN RAISE EXCEPTION 'Preserve os campos do envio original'; END IF;
  FOR k,a IN SELECT * FROM jsonb_each(clean_fields) LOOP
   IF a IS DISTINCT FROM v_response.fields->k THEN
    IF k='photo_url' OR jsonb_typeof(a)<>'string' OR length(a#>>'{}')>4000 THEN RAISE EXCEPTION 'Revise os campos da resposta'; END IF;
    IF k='document' AND NULLIF(a#>>'{}','') IS NOT NULL AND NOT public.forms_valid_document(a#>>'{}') THEN RAISE EXCEPTION 'Informe um CPF/CNPJ válido'; END IF;
    IF k='email' AND NULLIF(a#>>'{}','') IS NOT NULL AND (a#>>'{}') !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' THEN RAISE EXCEPTION 'Informe um e-mail válido'; END IF;
   END IF;
  END LOOP;
  PERFORM set_config('forms.editing','yes',true);
  UPDATE public.public_form_submissions SET answers=clean,fields=clean_fields,response_revision=response_revision+1,
   edit_history=edit_history||jsonb_build_array(jsonb_build_object('at',now(),'by',auth.uid(),'by_name',(SELECT full_name FROM public.profiles WHERE user_id=auth.uid() LIMIT 1),'reason',btrim(p_payload->>'reason'),'before',answers,'after',clean,'before_fields',fields,'after_fields',clean_fields)) WHERE id=p_id;
 ELSIF p_action='delete' THEN
  DELETE FROM public.public_form_submissions WHERE id=p_id;
  -- Limite conta envios recebidos, inclusive os excluídos, para não reabrir o link sem intenção.
 ELSE RAISE EXCEPTION 'Ação indisponível'; END IF;
END; $$;
REVOKE ALL ON FUNCTION public.forms_manage_response(uuid,text,jsonb,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.forms_manage_response(uuid,text,jsonb,integer) TO authenticated;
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
    IF v_recent >= 5 THEN
      RAISE EXCEPTION 'Muitas tentativas. Tente novamente mais tarde.';
    END IF;

    SELECT count(*) INTO v_daily
    FROM public.lead_capture_submissions_log
    WHERE ip_hash = p_ip_hash
      AND created_at > now() - interval '1 day';
    IF v_daily >= 30 THEN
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
CREATE OR REPLACE FUNCTION public.forms_guard_registration() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.registration_mode<>'none' AND NEW.purpose<>'generic' THEN RAISE EXCEPTION 'Use perguntas personalizadas para cadastrar fornecedores'; END IF;
 IF auth.role()<>'service_role' AND (NEW.registration_mode<>'none' OR NEW.registration_mapping<>'{}'::jsonb) AND NOT (public.user_has_permission(auth.uid(),'fn:edit_customer') OR public.has_role(auth.uid(),'admin'::public.app_role) OR public.has_role(auth.uid(),'gestor'::public.app_role) OR public.has_role(auth.uid(),'super_admin'::public.app_role)) THEN RAISE EXCEPTION 'Sem permissão para configurar cadastros' USING ERRCODE='42501'; END IF;
 RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.forms_guard_registration() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER forms_guard_registration BEFORE INSERT OR UPDATE ON public.lead_capture_forms FOR EACH ROW EXECUTE FUNCTION public.forms_guard_registration();

-- Exclusão transacional agenda a remoção física; Storage e Postgres não compartilham commit.
CREATE TABLE public.form_attachment_cleanup(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),company_id uuid NOT NULL,storage_path text NOT NULL UNIQUE,created_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE public.form_attachment_cleanup ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.form_attachment_cleanup FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.form_attachment_cleanup TO service_role;
CREATE OR REPLACE FUNCTION public.queue_form_attachment_cleanup() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN INSERT INTO public.form_attachment_cleanup(company_id,storage_path) VALUES(OLD.company_id,OLD.storage_path) ON CONFLICT(storage_path) DO NOTHING;RETURN OLD;END; $$;
REVOKE ALL ON FUNCTION public.queue_form_attachment_cleanup() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER form_attachment_cleanup_queue BEFORE DELETE ON public.form_attachments FOR EACH ROW EXECUTE FUNCTION public.queue_form_attachment_cleanup();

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

    v_mapping:='{}'::jsonb;
    FOREACH v_question IN ARRAY v_questions LOOP
      INSERT INTO public.public_form_questions(company_id,form_id,question,description,question_type,options,is_required,position)
      VALUES(v_source.company_id,v_new_id,v_question.question,v_question.description,v_question.question_type,v_question.options,v_question.is_required,v_question.position) RETURNING public_form_questions.id INTO v_question_id;
      v_mapping:=v_mapping||COALESCE((SELECT jsonb_object_agg(key,to_jsonb(v_question_id::text)) FROM jsonb_each_text(v_source.registration_mapping) WHERE value=v_question.id::text),'{}'::jsonb);
    END LOOP;
    UPDATE public.lead_capture_forms SET registration_mode=v_source.registration_mode,registration_mapping=v_mapping WHERE lead_capture_forms.id=v_new_id;

    id := v_new_id;
    title := v_new_name;
    RETURN NEXT;
  END LOOP;
END;
$function$;
-- Repetir o mesmo envio após perda de conexão não cria cadastro/resposta duplicados.
CREATE OR REPLACE FUNCTION public.submit_lead_capture_form_v2(p_short_code text,p_fields jsonb,p_consent boolean,p_ip_hash text,p_answers jsonb,p_request_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE f public.lead_capture_forms; previous public.public_form_submissions; fingerprint text;
BEGIN
 IF p_request_id IS NULL THEN RAISE EXCEPTION 'Reabra o formulário para enviar'; END IF;
 SELECT * INTO f FROM public.lead_capture_forms WHERE short_code=p_short_code;
 IF NOT FOUND THEN RAISE EXCEPTION 'Formulário indisponível'; END IF;
 fingerprint:=md5(COALESCE(p_fields,'{}'::jsonb)::text||COALESCE(p_answers,'{}'::jsonb)::text||COALESCE(p_consent::text,''));
 PERFORM pg_advisory_xact_lock(hashtextextended(f.id::text||p_request_id::text,2));
 SELECT * INTO previous FROM public.public_form_submissions WHERE form_id=f.id AND source_request_id=p_request_id;
 IF FOUND THEN
  IF previous.source_request_hash IS DISTINCT FROM fingerprint THEN RAISE EXCEPTION 'Este envio já foi recebido. Reabra o formulário para enviar outra resposta.'; END IF;
  RETURN jsonb_build_object('success',true);
 END IF;
 PERFORM set_config('forms.request_id',p_request_id::text,true);PERFORM set_config('forms.request_hash',fingerprint,true);
 RETURN public.submit_lead_capture_form(p_short_code,p_fields,p_consent,p_ip_hash,p_answers);
END; $$;
REVOKE ALL ON FUNCTION public.submit_lead_capture_form_v2(text,jsonb,boolean,text,jsonb,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.submit_lead_capture_form_v2(text,jsonb,boolean,text,jsonb,uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.forms_count_deleted_response() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN UPDATE public.lead_capture_forms SET deleted_submission_count=deleted_submission_count+1 WHERE id=OLD.form_id;RETURN OLD;END; $$;
REVOKE ALL ON FUNCTION public.forms_count_deleted_response() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER forms_count_deleted_response BEFORE DELETE ON public.public_form_submissions FOR EACH ROW EXECUTE FUNCTION public.forms_count_deleted_response();

NOTIFY pgrst,'reload schema';
COMMIT;
