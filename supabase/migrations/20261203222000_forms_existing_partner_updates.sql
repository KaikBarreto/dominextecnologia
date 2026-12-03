BEGIN;
SET LOCAL lock_timeout='5s';
ALTER TABLE public.lead_capture_forms DROP CONSTRAINT lead_capture_forms_registration_mode_check;
ALTER TABLE public.lead_capture_forms ADD CONSTRAINT lead_capture_forms_registration_mode_check CHECK(registration_mode IN ('none','customer','supplier','update_customer','update_supplier'));
CREATE OR REPLACE FUNCTION public.forms_validate_mapping(p_mode text,p_mapping jsonb,p_questions jsonb) RETURNS void LANGUAGE plpgsql SET search_path=public AS $$
DECLARE k text; v text; required_keys text[]; prefix text;
BEGIN
 IF jsonb_typeof(p_mapping) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Revise o vínculo das perguntas'; END IF;
 IF p_mode='none' THEN RETURN; END IF;
 IF p_mode IN ('update_customer','update_supplier') THEN
  IF p_mapping='{}'::jsonb THEN RAISE EXCEPTION 'Escolha pelo menos um campo para atualizar'; END IF;
  FOR k,v IN SELECT * FROM jsonb_each_text(p_mapping) LOOP
   IF k NOT IN ('partner.name','partner.document','partner.phone','partner.email','partner.address') THEN RAISE EXCEPTION 'Campo de atualização indisponível'; END IF;
   IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_questions) q WHERE q->>'id'=v AND q->>'type' IN ('text','textarea','phone','email','select')) THEN RAISE EXCEPTION 'Vincule o campo a uma pergunta de texto'; END IF;
  END LOOP;
  IF (SELECT count(*) FROM jsonb_each_text(p_mapping))<>(SELECT count(DISTINCT value) FROM jsonb_each_text(p_mapping)) THEN RAISE EXCEPTION 'Cada campo precisa de uma pergunta diferente'; END IF;
  RETURN;
 END IF;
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

-- O envio público nunca escolhe o destino. Somente o vínculo já autorizado do formulário.
CREATE OR REPLACE FUNCTION public.forms_check_update_target() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.registration_mode IN ('update_customer','update_supplier') AND NEW.purpose IS DISTINCT FROM 'generic' THEN RAISE EXCEPTION 'Use um formulário de atualização cadastral'; END IF;
 IF NEW.registration_mode='update_customer' AND (NEW.customer_id IS NULL OR NEW.supplier_id IS NOT NULL OR NOT EXISTS(SELECT 1 FROM public.customers WHERE id=NEW.customer_id AND company_id=NEW.company_id))
 OR NEW.registration_mode='update_supplier' AND (NEW.supplier_id IS NULL OR NEW.customer_id IS NOT NULL OR NOT EXISTS(SELECT 1 FROM public.suppliers WHERE id=NEW.supplier_id AND company_id=NEW.company_id)) THEN
  RAISE EXCEPTION 'Vincule este formulário ao cadastro que será atualizado' USING ERRCODE='42501';
 END IF;
 RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.forms_check_update_target() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER forms_check_update_target BEFORE INSERT OR UPDATE OF registration_mode,customer_id,supplier_id,company_id,purpose ON public.lead_capture_forms FOR EACH ROW EXECUTE FUNCTION public.forms_check_update_target();

CREATE OR REPLACE FUNCTION public.forms_apply_partner_update(p_company uuid,p_mode text,p_target uuid,p_values jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_table text; v_document text; v_before jsonb; v_after jsonb; v_patch jsonb:='{}'; v_changes jsonb:='{}'; k text; v text; column_name text; doc text;
BEGIN
 IF p_mode NOT IN ('update_customer','update_supplier') OR p_target IS NULL THEN RAISE EXCEPTION 'Cadastro indisponível' USING ERRCODE='42501'; END IF;
 v_table:=CASE p_mode WHEN 'update_customer' THEN 'customers' ELSE 'suppliers' END;
 v_document:=CASE p_mode WHEN 'update_customer' THEN 'document' ELSE 'cpf_cnpj' END;
 doc:=regexp_replace(COALESCE(p_values->>'partner.document',''),'\D','','g');
 IF COALESCE(p_values->>'partner.document','')<>'' THEN
  IF NOT public.forms_valid_document(doc) THEN RAISE EXCEPTION 'Informe um CPF/CNPJ válido'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_company::text||':'||substring(p_mode from 8)||':'||doc,0));
  EXECUTE format('SELECT to_jsonb(p) FROM public.%I p WHERE company_id=$1 AND id<>$2 AND regexp_replace(%I,''\D'','''',''g'')=$3 LIMIT 1',v_table,v_document) INTO v_before USING p_company,p_target,doc;
  IF v_before IS NOT NULL THEN RAISE EXCEPTION 'Este documento já pertence a outro cadastro'; END IF;
 END IF;
 EXECUTE format('SELECT to_jsonb(p) FROM public.%I p WHERE id=$1 AND company_id=$2 FOR UPDATE',v_table) INTO v_before USING p_target,p_company;
 IF v_before IS NULL THEN RAISE EXCEPTION 'Cadastro indisponível' USING ERRCODE='42501'; END IF;
 FOR k,v IN SELECT * FROM jsonb_each_text(p_values) LOOP
  IF k NOT IN ('partner.name','partner.document','partner.phone','partner.email','partner.address') THEN RAISE EXCEPTION 'Campo de atualização indisponível'; END IF;
  v:=NULLIF(btrim(v),''); IF v IS NULL THEN CONTINUE; END IF;
  IF length(v)>(CASE WHEN k='partner.address' THEN 1000 WHEN k='partner.phone' THEN 40 ELSE 200 END) THEN RAISE EXCEPTION 'Reduza o tamanho dos dados cadastrais'; END IF;
  IF k='partner.name' AND length(v)<2 THEN RAISE EXCEPTION 'Informe o nome completo'; END IF;
  IF k='partner.email' AND v !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN RAISE EXCEPTION 'Informe um e-mail válido'; END IF;
  column_name:=CASE k WHEN 'partner.document' THEN v_document ELSE split_part(k,'.',2) END;
  IF k='partner.document' THEN v:=doc; END IF;
  v_patch:=v_patch||jsonb_build_object(column_name,v);
 END LOOP;
 IF v_patch='{}'::jsonb THEN RAISE EXCEPTION 'Preencha pelo menos um dos campos de atualização'; END IF;
 -- Whitelist explícita: jamais aplica company_id, saldo, permissões ou campos enviados fora do vínculo.
 EXECUTE format('UPDATE public.%I SET name=COALESCE($3->>''name'',name),%I=COALESCE($3->>%L,%I),phone=COALESCE($3->>''phone'',phone),email=COALESCE($3->>''email'',email),address=COALESCE($3->>''address'',address) WHERE id=$1 AND company_id=$2 RETURNING to_jsonb(%I)',v_table,v_document,v_document,v_document,v_table) INTO v_after USING p_target,p_company,v_patch;
 FOR k,v IN SELECT * FROM jsonb_each_text(v_patch) LOOP
  IF v_before->k IS DISTINCT FROM v_after->k THEN v_changes:=v_changes||jsonb_build_object(k,jsonb_build_object('before',v_before->k,'after',v_after->k)); END IF;
 END LOOP;
 RETURN jsonb_build_object('type',substring(p_mode from 8),'id',p_target,'outcome',CASE WHEN v_changes='{}'::jsonb THEN 'unchanged' ELSE 'updated' END,'label',CASE p_mode WHEN 'update_customer' THEN 'Cliente' ELSE 'Fornecedor' END,'changes',v_changes);
END; $$;
REVOKE ALL ON FUNCTION public.forms_apply_partner_update(uuid,text,uuid,jsonb) FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.forms_prepare_response() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE f public.lead_capture_forms; vals jsonb:='{}'; k text; v text; doc text; v_id uuid; outcome text; label text; u public.form_attachments; a jsonb;
BEGIN
 SELECT * INTO f FROM public.lead_capture_forms WHERE id=NEW.form_id AND company_id=NEW.company_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Formulário indisponível'; END IF;
 PERFORM public.forms_validate_mapping(f.registration_mode,f.registration_mapping,public.forms_questions(f.id));
 NEW.source_request_id:=NULLIF(current_setting('forms.request_id',true),'')::uuid;NEW.source_request_hash:=NULLIF(current_setting('forms.request_hash',true),'');
 NEW.generated_records:=CASE WHEN f.purpose='lead' AND NEW.customer_id IS NOT NULL THEN jsonb_build_array(jsonb_build_object('type','customer','id',NEW.customer_id,'outcome','created','label','Cliente')) ELSE '[]'::jsonb END; NEW.edit_history:='[]'; NEW.workflow_status:='open'; NEW.response_revision:=1;
 FOR k,v IN SELECT * FROM jsonb_each_text(f.registration_mapping) LOOP vals:=vals||jsonb_build_object(k,NULLIF(btrim(NEW.answers->>v),'')); END LOOP;
 IF f.registration_mode IN ('update_customer','update_supplier') THEN
  IF public.get_user_company_id(f.created_by) IS DISTINCT FROM f.company_id OR NOT (public.user_has_permission(f.created_by,'fn:edit_customer') OR public.has_role(f.created_by,'admin'::public.app_role) OR public.has_role(f.created_by,'gestor'::public.app_role) OR public.has_role(f.created_by,'super_admin'::public.app_role)) THEN
   RAISE EXCEPTION 'Este formulário precisa ser revisado pelo responsável' USING ERRCODE='42501';
  END IF;
  NEW.generated_records:=jsonb_build_array(public.forms_apply_partner_update(f.company_id,f.registration_mode,CASE WHEN f.registration_mode='update_customer' THEN f.customer_id ELSE f.supplier_id END,vals));
 END IF;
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
CREATE OR REPLACE FUNCTION public.forms_search_responses(p_form uuid,p_search text DEFAULT '',p_status text DEFAULT '',p_unread boolean DEFAULT false,p_offset integer DEFAULT 0,p_id uuid DEFAULT NULL,p_sort text DEFAULT 'newest',p_edited boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb;
BEGIN
 IF NOT public.forms_can_access(p_form) THEN RAISE EXCEPTION 'Sem acesso a este formulário' USING ERRCODE='42501'; END IF;
 WITH filtered AS (
  SELECT s.id,s.submitted_at,s.answers,(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',q->>'id','label',q->>'question','description',q->>'description','type',q->>'question_type','required',q->'is_required','options',q->'options')),'[]'::jsonb) FROM jsonb_array_elements(COALESCE(s.questions_snapshot,'[]'::jsonb)) q) AS questions,s.workflow_status,s.response_revision,s.edit_history,s.generated_records,s.fields AS fields,
   NOT EXISTS(SELECT 1 FROM public.form_response_reads r WHERE r.submission_id=s.id AND r.user_id=auth.uid()) AS unread
  FROM public.public_form_submissions s WHERE s.form_id=p_form AND (p_id IS NULL OR s.id=p_id)
   AND (NOT p_edited OR jsonb_array_length(s.edit_history)>0)
   AND (COALESCE(p_status,'')='' OR s.workflow_status=p_status)
   AND (COALESCE(p_search,'')='' OR position(lower(left(p_search,200)) in lower(s.answers::text||s.fields::text))>0)
 ), page AS (SELECT * FROM filtered WHERE NOT p_unread OR unread ORDER BY CASE WHEN p_sort='oldest' THEN submitted_at END ASC, CASE WHEN p_sort='edited' THEN COALESCE((edit_history->-1->>'at')::timestamptz,submitted_at) END DESC, CASE WHEN p_sort<>'oldest' THEN submitted_at END DESC,id LIMIT 20 OFFSET greatest(0,least(p_offset,1000000)))
 SELECT jsonb_build_object('rows',COALESCE((SELECT jsonb_agg(to_jsonb(page)) FROM page),'[]'::jsonb),'total',(SELECT count(*) FROM filtered WHERE NOT p_unread OR unread)) INTO result;
 RETURN result;
END; $$;
REVOKE ALL ON FUNCTION public.forms_search_responses(uuid,text,text,boolean,integer,uuid,text,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.forms_search_responses(uuid,text,text,boolean,integer,uuid,text,boolean) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
