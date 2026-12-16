-- Prazo opcional preserva avaliações sem encerramento e os resultados já entregues.
ALTER TABLE public.sales_knowledge_assessments
  ADD COLUMN IF NOT EXISTS closes_at timestamptz,
  ADD COLUMN IF NOT EXISTS closes_timezone text NOT NULL DEFAULT 'UTC';
-- Não amplia UPDATE de authenticated: coordenação continua alterando só is_active.

CREATE OR REPLACE FUNCTION public.get_sales_knowledge_assessment(p_code uuid, p_attempt_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
DECLARE f public.sales_knowledge_assessments%ROWTYPE; a public.sales_knowledge_attempts%ROWTYPE; payload jsonb; current_time_at_server timestamptz;
BEGIN
  SELECT * INTO f FROM public.sales_knowledge_assessments WHERE code = p_code;
  IF NOT FOUND THEN RETURN NULL; END IF;
  current_time_at_server := clock_timestamp();
  payload := jsonb_build_object('title', f.title, 'version', f.version, 'is_active', f.is_active,
    'question_count', jsonb_array_length(f.questions), 'closes_at', f.closes_at,
    'closes_timezone', f.closes_timezone, 'server_now', current_time_at_server,
    'is_closed', COALESCE(current_time_at_server >= f.closes_at, false));
  IF p_attempt_id IS NULL THEN RETURN payload; END IF;
  SELECT * INTO a FROM public.sales_knowledge_attempts WHERE id = p_attempt_id AND assessment_id = f.id;
  IF NOT FOUND THEN RETURN NULL; END IF;
  -- O token de tentativa é uma credencial aleatória individual, nunca enumerada pela RPC.
  IF a.submitted_at IS NOT NULL THEN
    RETURN payload || jsonb_build_object('attempt_id', a.id, 'result', a.result);
  END IF;
  IF (payload->>'is_closed')::boolean THEN
    RETURN payload || jsonb_build_object('attempt_id', a.id);
  END IF;
  RETURN payload || jsonb_build_object('attempt_id', a.id, 'participant_name', a.participant_name,
    'questions', public.sales_knowledge_public_questions(a.questions_snapshot));
END;
$$;
REVOKE ALL ON FUNCTION public.get_sales_knowledge_assessment(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_sales_knowledge_assessment(uuid, uuid) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.start_sales_knowledge_attempt(p_code uuid, p_attempt_id uuid, p_name text, p_email text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
AS $$
DECLARE f public.sales_knowledge_assessments%ROWTYPE; a public.sales_knowledge_attempts%ROWTYPE; snapshot jsonb;
BEGIN
  IF p_attempt_id IS NULL OR p_name IS NULL OR p_email IS NULL
    OR length(btrim(p_name)) NOT BETWEEN 2 AND 100 OR length(btrim(p_email)) NOT BETWEEN 5 AND 254
    OR btrim(p_email) !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN
    RAISE EXCEPTION 'Confira seu nome e e-mail para começar.' USING ERRCODE = '22023';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_attempt_id::text, 0));
  SELECT * INTO f FROM public.sales_knowledge_assessments WHERE code = p_code;
  IF NOT FOUND THEN RAISE EXCEPTION 'Esta avaliação está indisponível.' USING ERRCODE = '22023'; END IF;
  SELECT * INTO a FROM public.sales_knowledge_attempts WHERE id = p_attempt_id;
  IF FOUND THEN
    IF a.assessment_id <> f.id OR a.participant_email <> lower(btrim(p_email)) OR a.participant_name <> btrim(p_name) THEN
      RAISE EXCEPTION 'Não foi possível retomar. Abra o link da avaliação novamente.' USING ERRCODE = '22023';
    END IF;
    RETURN public.get_sales_knowledge_assessment(p_code, p_attempt_id);
  END IF;
  IF NOT f.is_active THEN RAISE EXCEPTION 'Esta avaliação está pausada.' USING ERRCODE = '22023'; END IF;
  -- Serializa o limite por e-mail inclusive entre abas/dispositivos.
  PERFORM pg_advisory_xact_lock(hashtextextended(f.id::text || lower(btrim(p_email)), 1));
  IF (SELECT count(*) FROM public.sales_knowledge_attempts WHERE assessment_id = f.id
      AND participant_email = lower(btrim(p_email)) AND started_at > now() - interval '24 hours') >= 5 THEN
    RAISE EXCEPTION 'Você já iniciou cinco tentativas hoje. Fale com a coordenação.' USING ERRCODE = '22023';
  END IF;
  -- Releitura e relógio real após os locks: uma chamada antiga não estende o prazo.
  SELECT * INTO f FROM public.sales_knowledge_assessments WHERE id = f.id;
  IF f.closes_at IS NOT NULL AND clock_timestamp() >= f.closes_at THEN
    RAISE EXCEPTION 'O prazo desta avaliação terminou.' USING ERRCODE = '22023';
  END IF;
  IF NOT f.is_active THEN RAISE EXCEPTION 'Esta avaliação está pausada.' USING ERRCODE = '22023'; END IF;
  SELECT jsonb_agg(q ORDER BY random()) INTO snapshot FROM jsonb_array_elements(f.questions) q;
  INSERT INTO public.sales_knowledge_attempts(id, assessment_id, participant_name, participant_email, questions_snapshot)
    VALUES (p_attempt_id, f.id, btrim(p_name), lower(btrim(p_email)), snapshot);
  RETURN public.get_sales_knowledge_assessment(p_code, p_attempt_id);
END;
$$;
REVOKE ALL ON FUNCTION public.start_sales_knowledge_attempt(uuid, uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.start_sales_knowledge_attempt(uuid, uuid, text, text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.submit_sales_knowledge_attempt(p_code uuid, p_attempt_id uuid, p_answers jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
AS $$
DECLARE f public.sales_knowledge_assessments%ROWTYPE; a public.sales_knowledge_attempts%ROWTYPE;
  q jsonb; review jsonb := '[]'::jsonb; hits integer := 0; choice integer; total integer; finished timestamptz;
BEGIN
  SELECT * INTO f FROM public.sales_knowledge_assessments WHERE code = p_code;
  IF NOT FOUND THEN RAISE EXCEPTION 'Esta avaliação está indisponível.' USING ERRCODE = '22023'; END IF;
  SELECT * INTO a FROM public.sales_knowledge_attempts WHERE id = p_attempt_id AND assessment_id = f.id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Retome a avaliação pelo link recebido.' USING ERRCODE = '22023'; END IF;
  -- Reenvio após timeout devolve a entrega original, nunca recalcula ou cria outra.
  IF a.submitted_at IS NOT NULL THEN RETURN a.result; END IF;
  SELECT * INTO f FROM public.sales_knowledge_assessments WHERE id = f.id;
  IF f.closes_at IS NOT NULL AND clock_timestamp() >= f.closes_at THEN
    RAISE EXCEPTION 'O prazo desta avaliação terminou.' USING ERRCODE = '22023';
  END IF;
  IF NOT f.is_active THEN RAISE EXCEPTION 'Esta avaliação está pausada. Fale com a coordenação.' USING ERRCODE = '22023'; END IF;
  total := jsonb_array_length(a.questions_snapshot);
  IF p_answers IS NULL OR jsonb_typeof(p_answers) <> 'object' THEN
    RAISE EXCEPTION 'Responda todas as questões antes de entregar.' USING ERRCODE = '22023';
  END IF;
  IF (SELECT count(*) FROM jsonb_object_keys(p_answers)) <> total THEN
    RAISE EXCEPTION 'Responda todas as questões antes de entregar.' USING ERRCODE = '22023';
  END IF;
  FOR q IN SELECT value FROM jsonb_array_elements(a.questions_snapshot) LOOP
    IF NOT (p_answers ? (q->>'id')) OR jsonb_typeof(p_answers->(q->>'id')) <> 'number'
      OR (p_answers->>(q->>'id')) !~ '^[0-3]$' THEN
      RAISE EXCEPTION 'Confira as alternativas marcadas antes de entregar.' USING ERRCODE = '22023';
    END IF;
    choice := (p_answers->>(q->>'id'))::integer;
    IF choice = (q->>'correct')::integer THEN hits := hits + 1; END IF;
    review := review || jsonb_build_array(q || jsonb_build_object('selected', choice, 'is_correct', choice = (q->>'correct')::integer));
  END LOOP;
  finished := clock_timestamp();
  IF f.closes_at IS NOT NULL AND finished >= f.closes_at THEN
    RAISE EXCEPTION 'O prazo desta avaliação terminou.' USING ERRCODE = '22023';
  END IF;
  UPDATE public.sales_knowledge_attempts SET answers = p_answers, submitted_at = finished,
    result = jsonb_build_object('participant_name', a.participant_name, 'title', f.title, 'version', f.version,
      'correct_count', hits, 'total', total, 'percentage', round(100.0 * hits / total),
      'submitted_at', finished, 'questions', review)
    WHERE id = a.id RETURNING * INTO a;
  RETURN a.result;
END;
$$;
REVOKE ALL ON FUNCTION public.submit_sales_knowledge_attempt(uuid, uuid, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_sales_knowledge_attempt(uuid, uuid, jsonb) TO anon, authenticated, service_role;

-- Pedido da coordenação: fim do dia 16/12/2026 no fuso padrão da operação.
-- Corte exclusivo em 17/12 00h00 inclui todo o minuto 23h59 de 16/12.
UPDATE public.sales_knowledge_assessments
SET closes_at = TIMESTAMP '2026-12-17 00:00:00' AT TIME ZONE 'America/Sao_Paulo',
    closes_timezone = 'America/Sao_Paulo'
WHERE code = 'd8b4e560-bbf7-4b3a-8565-e3fbefa3c21e'::uuid AND version = 1;
