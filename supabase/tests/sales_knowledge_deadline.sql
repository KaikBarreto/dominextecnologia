BEGIN;
DO $test$
DECLARE f public.sales_knowledge_assessments%ROWTYPE; token uuid := gen_random_uuid();
  second_token uuid := gen_random_uuid(); answers jsonb; saved jsonb; payload jsonb;
BEGIN
  SELECT * INTO STRICT f FROM public.sales_knowledge_assessments WHERE version=1;
  IF has_column_privilege('authenticated', 'public.sales_knowledge_assessments', 'closes_at', 'UPDATE')
    OR has_column_privilege('authenticated', 'public.sales_knowledge_assessments', 'closes_timezone', 'UPDATE') THEN
    RAISE EXCEPTION 'prazo editável sem autorização';
  END IF;
  UPDATE public.sales_knowledge_assessments SET is_active=true, closes_at=clock_timestamp()+interval '1 hour' WHERE id=f.id;
  payload := public.start_sales_knowledge_attempt(f.code, token, 'Pessoa Exemplo', 'prazo@example.com');
  IF (payload->>'is_closed')::boolean OR NOT (payload ?& ARRAY['server_now','closes_at','closes_timezone','questions']) THEN
    RAISE EXCEPTION 'prazo futuro impede início ou falta metadata';
  END IF;
  SELECT jsonb_object_agg(value->>'id',value->'correct') INTO answers FROM jsonb_array_elements(f.questions);
  saved := public.submit_sales_knowledge_attempt(f.code, token, answers);
  PERFORM public.start_sales_knowledge_attempt(f.code, second_token, 'Pessoa Exemplo', 'prazo2@example.com');
  -- now() continua no início da transação. Só clock_timestamp() reconhece este corte.
  UPDATE public.sales_knowledge_assessments SET closes_at=clock_timestamp() WHERE id=f.id;
  payload := public.get_sales_knowledge_assessment(f.code,second_token);
  IF NOT (payload->>'is_closed')::boolean OR payload ? 'questions' THEN RAISE EXCEPTION 'prova encerrada continua aberta'; END IF;
  BEGIN
    PERFORM public.start_sales_knowledge_attempt(f.code,gen_random_uuid(),'Pessoa Exemplo','prazo3@example.com');
    RAISE EXCEPTION 'início após corte permitido';
  EXCEPTION WHEN invalid_parameter_value THEN
    IF SQLERRM <> 'O prazo desta avaliação terminou.' THEN RAISE; END IF;
  END;
  BEGIN
    PERFORM public.submit_sales_knowledge_attempt(f.code,second_token,answers);
    RAISE EXCEPTION 'entrega após corte permitida';
  EXCEPTION WHEN invalid_parameter_value THEN
    IF SQLERRM <> 'O prazo desta avaliação terminou.' THEN RAISE; END IF;
  END;
  IF (SELECT submitted_at FROM public.sales_knowledge_attempts WHERE id=second_token) IS NOT NULL THEN
    RAISE EXCEPTION 'recusa gravou nota';
  END IF;
  IF public.submit_sales_knowledge_attempt(f.code,token,'{}'::jsonb) <> saved
    OR public.get_sales_knowledge_assessment(f.code,token)->'result' <> saved THEN
    RAISE EXCEPTION 'prazo perdeu resultado já entregue';
  END IF;
  payload := public.start_sales_knowledge_attempt(f.code,second_token,'Pessoa Exemplo','prazo2@example.com');
  IF NOT (payload->>'is_closed')::boolean THEN RAISE EXCEPTION 'retomada ignorou prazo'; END IF;
  UPDATE public.sales_knowledge_assessments SET closes_at=NULL WHERE id=f.id;
  IF (public.get_sales_knowledge_assessment(f.code)->>'is_closed')::boolean THEN RAISE EXCEPTION 'legado sem prazo bloqueado'; END IF;
END;
$test$;
ROLLBACK;
