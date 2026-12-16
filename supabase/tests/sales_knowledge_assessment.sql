-- Teste transacional, sem dados de clientes. Rodar em banco local com migration aplicada.
BEGIN;
DO $test$
DECLARE f public.sales_knowledge_assessments%ROWTYPE; other_code uuid := gen_random_uuid();
  token uuid := gen_random_uuid(); payload jsonb; result1 jsonb; result2 jsonb; answers jsonb; q jsonb;
  blocked boolean; expected_hits integer := 0; n integer := 0;
BEGIN
  SELECT * INTO STRICT f FROM public.sales_knowledge_assessments WHERE version = 1;
  UPDATE public.sales_knowledge_assessments SET closes_at=NULL WHERE id=f.id;
  IF jsonb_array_length(f.questions) <> 28 THEN RAISE EXCEPTION 'catálogo incompleto'; END IF;
  IF has_table_privilege('anon','public.sales_knowledge_assessments','SELECT')
    OR has_table_privilege('anon','public.sales_knowledge_attempts','SELECT')
    OR has_table_privilege('authenticated','public.sales_knowledge_attempts','INSERT')
    OR has_table_privilege('authenticated','public.sales_knowledge_attempts','UPDATE')
    OR has_column_privilege('authenticated','public.sales_knowledge_assessments','questions','UPDATE')
  THEN RAISE EXCEPTION 'escrita ou leitura direta indevida'; END IF;
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid='public.sales_knowledge_attempts'::regclass)
    OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid='public.sales_knowledge_assessments'::regclass)
  THEN RAISE EXCEPTION 'RLS desativada'; END IF;
  IF has_function_privilege('anon','public.can_manage_sales_assessments()','EXECUTE')
    OR has_function_privilege('anon','public.sales_knowledge_public_questions(jsonb)','EXECUTE')
  THEN RAISE EXCEPTION 'helper privado exposto'; END IF;

  payload := public.get_sales_knowledge_assessment(f.code);
  IF payload ?| ARRAY['questions','correct','explanation','answers','result'] THEN RAISE EXCEPTION 'metadata vaza conteúdo privado'; END IF;
  IF public.get_sales_knowledge_assessment(other_code) IS NOT NULL THEN RAISE EXCEPTION 'código inválido retornou dados'; END IF;
  payload := public.start_sales_knowledge_attempt(f.code, token, 'Pessoa Exemplo', 'pessoa@example.com');
  FOR q IN SELECT value FROM jsonb_array_elements(payload->'questions') LOOP
    IF q ?| ARRAY['correct','explanation','source','selected','is_correct'] THEN RAISE EXCEPTION 'gabarito vazou antes de entregar'; END IF;
  END LOOP;
  IF public.get_sales_knowledge_assessment(f.code, gen_random_uuid()) IS NOT NULL THEN RAISE EXCEPTION 'token alheio expôs tentativa'; END IF;
  PERFORM public.start_sales_knowledge_attempt(f.code, token, 'Pessoa Exemplo', 'pessoa@example.com');
  IF (SELECT count(*) FROM public.sales_knowledge_attempts WHERE id=token) <> 1 THEN RAISE EXCEPTION 'início duplicado'; END IF;

  blocked := false;
  BEGIN PERFORM public.submit_sales_knowledge_attempt(f.code, token, '{}'::jsonb);
  EXCEPTION WHEN invalid_parameter_value THEN blocked := true; END;
  IF NOT blocked THEN RAISE EXCEPTION 'entrega incompleta aceita'; END IF;
  IF (SELECT submitted_at FROM public.sales_knowledge_attempts WHERE id=token) IS NOT NULL THEN RAISE EXCEPTION 'entrega inválida alterou tentativa'; END IF;

  SELECT jsonb_object_agg(value->>'id',value->'correct') INTO answers FROM jsonb_array_elements(f.questions);
  blocked := false;
  BEGIN PERFORM public.submit_sales_knowledge_attempt(f.code, token, answers || '{"publicos": 99}');
  EXCEPTION WHEN invalid_parameter_value THEN blocked := true; END;
  IF NOT blocked THEN RAISE EXCEPTION 'alternativa inválida aceita'; END IF;
  blocked := false;
  BEGIN PERFORM public.submit_sales_knowledge_attempt(f.code, token, answers || '{"publicos": "1"}');
  EXCEPTION WHEN invalid_parameter_value THEN blocked := true; END;
  IF NOT blocked THEN RAISE EXCEPTION 'alternativa textual aceita'; END IF;

  UPDATE public.sales_knowledge_assessments SET is_active=false WHERE id=f.id;
  blocked := false;
  BEGIN PERFORM public.submit_sales_knowledge_attempt(f.code, token, answers);
  EXCEPTION WHEN invalid_parameter_value THEN blocked := true; END;
  IF NOT blocked THEN RAISE EXCEPTION 'pausa não bloqueou entrega'; END IF;
  UPDATE public.sales_knowledge_assessments SET is_active=true WHERE id=f.id;

  -- Snapshot preserva o enunciado/gabarito da tentativa se o catálogo mudar.
  UPDATE public.sales_knowledge_assessments SET questions=jsonb_set(questions,'{0,correct}',to_jsonb(((questions->0->>'correct')::integer+1)%4)) WHERE id=f.id;
  result1 := public.submit_sales_knowledge_attempt(f.code, token, answers);
  IF (result1->>'correct_count')::integer <> 28 OR (result1->>'percentage')::integer <> 100 THEN RAISE EXCEPTION 'correção não usa snapshot'; END IF;
  FOR q IN SELECT value FROM jsonb_array_elements(result1->'questions') LOOP
    IF NOT (q ?& ARRAY['selected','correct','is_correct','explanation','source']) THEN RAISE EXCEPTION 'resultado sem explicação'; END IF;
  END LOOP;
  result2 := public.submit_sales_knowledge_attempt(f.code, token, '{}'::jsonb);
  IF result2 <> result1 THEN RAISE EXCEPTION 'reenvio alterou entrega'; END IF;
  IF public.get_sales_knowledge_assessment(f.code, token)->'result' <> result1 THEN RAISE EXCEPTION 'retomada perdeu resultado'; END IF;

  UPDATE public.sales_knowledge_assessments SET questions=f.questions WHERE id=f.id;
  token := gen_random_uuid();
  PERFORM public.start_sales_knowledge_attempt(f.code, token, 'Outra Pessoa', 'outra@example.com');
  answers := '{}'::jsonb;
  FOR q IN SELECT value FROM jsonb_array_elements(f.questions) LOOP
    n := n+1;
    answers := answers || jsonb_build_object(q->>'id', CASE WHEN n <= 18 THEN (q->>'correct')::integer ELSE ((q->>'correct')::integer+1)%4 END);
  END LOOP;
  result2 := public.submit_sales_knowledge_attempt(f.code, token, answers);
  IF (result2->>'correct_count')::integer <> 18 OR (result2->>'percentage')::integer <> 64 THEN RAISE EXCEPTION 'nota parcial calculada incorretamente'; END IF;
END;
$test$;

-- Um usuário comum não ganha acesso ao catálogo ou às respostas pelo REST.
SET LOCAL request.jwt.claim.sub = '';
SET LOCAL request.jwt.claims = '{}';
SET LOCAL ROLE authenticated;
DO $test$
DECLARE blocked boolean := false;
BEGIN
  IF EXISTS (SELECT 1 FROM public.sales_knowledge_assessments)
    OR EXISTS (SELECT 1 FROM public.sales_knowledge_attempts) THEN
    RAISE EXCEPTION 'RLS expôs avaliação interna ao usuário comum';
  END IF;
  UPDATE public.sales_knowledge_assessments SET is_active=false WHERE version=1;
  IF FOUND THEN RAISE EXCEPTION 'usuário comum pausou avaliação'; END IF;
  BEGIN UPDATE public.sales_knowledge_attempts SET result='{}'::jsonb;
  EXCEPTION WHEN insufficient_privilege THEN blocked := true; END;
  IF NOT blocked THEN RAISE EXCEPTION 'escrita direta de nota permitida'; END IF;
END;
$test$;
RESET ROLE;
ROLLBACK;
