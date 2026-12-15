-- Avaliação interna da equipe. Nenhuma tabela de clientes é alterada.
-- O catálogo completo e o snapshot com gabarito nunca têm leitura pública.
BEGIN;

CREATE OR REPLACE FUNCTION public.can_manage_sales_assessments()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
  SELECT public.has_role(auth.uid(), 'super_admin'::public.app_role)
    OR (public.has_admin_permission(auth.uid(), 'admin_vendedores')
      AND public.has_admin_permission(auth.uid(), 'admin_vendedores_ver_todos')
      AND public.has_admin_permission(auth.uid(), 'admin_vendedores_gerenciar'));
$$;
REVOKE ALL ON FUNCTION public.can_manage_sales_assessments() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_manage_sales_assessments() TO authenticated, service_role;

CREATE TABLE IF NOT EXISTS public.sales_knowledge_assessments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  version integer NOT NULL UNIQUE,
  title text NOT NULL,
  questions jsonb NOT NULL CHECK (jsonb_typeof(questions) = 'array' AND jsonb_array_length(questions) BETWEEN 20 AND 30),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.sales_knowledge_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id uuid NOT NULL REFERENCES public.sales_knowledge_assessments(id),
  participant_name text NOT NULL CHECK (length(btrim(participant_name)) BETWEEN 2 AND 100),
  participant_email text NOT NULL CHECK (length(participant_email) BETWEEN 5 AND 254),
  questions_snapshot jsonb NOT NULL,
  answers jsonb,
  result jsonb,
  started_at timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz,
  CHECK ((submitted_at IS NULL AND result IS NULL AND answers IS NULL)
    OR (submitted_at IS NOT NULL AND result IS NOT NULL AND answers IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS sales_knowledge_attempts_feed
  ON public.sales_knowledge_attempts(assessment_id, submitted_at DESC, id) WHERE submitted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS sales_knowledge_attempts_email
  ON public.sales_knowledge_attempts(assessment_id, participant_email, started_at DESC);

ALTER TABLE public.sales_knowledge_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_knowledge_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sales_knowledge_assessments, public.sales_knowledge_attempts FROM anon, authenticated;
GRANT SELECT ON public.sales_knowledge_assessments, public.sales_knowledge_attempts TO authenticated;
GRANT UPDATE (is_active) ON public.sales_knowledge_assessments TO authenticated;
GRANT ALL ON public.sales_knowledge_assessments, public.sales_knowledge_attempts TO service_role;
DROP POLICY IF EXISTS sales_knowledge_catalog_read ON public.sales_knowledge_assessments;
CREATE POLICY sales_knowledge_catalog_read ON public.sales_knowledge_assessments FOR SELECT TO authenticated
  USING ((SELECT public.can_manage_sales_assessments()));
DROP POLICY IF EXISTS sales_knowledge_catalog_pause ON public.sales_knowledge_assessments;
CREATE POLICY sales_knowledge_catalog_pause ON public.sales_knowledge_assessments FOR UPDATE TO authenticated
  USING ((SELECT public.can_manage_sales_assessments())) WITH CHECK ((SELECT public.can_manage_sales_assessments()));
DROP POLICY IF EXISTS sales_knowledge_attempts_read ON public.sales_knowledge_attempts;
CREATE POLICY sales_knowledge_attempts_read ON public.sales_knowledge_attempts FOR SELECT TO authenticated
  USING ((SELECT public.can_manage_sales_assessments()));

-- Projeção por allowlist. Não devolver q - 'correct': um campo novo poderia vazar.
CREATE OR REPLACE FUNCTION public.sales_knowledge_public_questions(p_questions jsonb)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(jsonb_agg(jsonb_build_object('id', q->>'id', 'category', q->>'category',
    'question', q->>'question', 'options', q->'options') ORDER BY ord), '[]'::jsonb)
  FROM jsonb_array_elements(p_questions) WITH ORDINALITY AS items(q, ord);
$$;
REVOKE ALL ON FUNCTION public.sales_knowledge_public_questions(jsonb) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_sales_knowledge_assessment(p_code uuid, p_attempt_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
DECLARE f public.sales_knowledge_assessments%ROWTYPE; a public.sales_knowledge_attempts%ROWTYPE; payload jsonb;
BEGIN
  SELECT * INTO f FROM public.sales_knowledge_assessments WHERE code = p_code;
  IF NOT FOUND THEN RETURN NULL; END IF;
  payload := jsonb_build_object('title', f.title, 'version', f.version, 'is_active', f.is_active,
    'question_count', jsonb_array_length(f.questions));
  IF p_attempt_id IS NULL THEN RETURN payload; END IF;
  SELECT * INTO a FROM public.sales_knowledge_attempts WHERE id = p_attempt_id AND assessment_id = f.id;
  IF NOT FOUND THEN RETURN NULL; END IF;
  -- O token de tentativa é uma credencial aleatória individual, nunca enumerada pela RPC.
  IF a.submitted_at IS NOT NULL THEN
    RETURN payload || jsonb_build_object('attempt_id', a.id, 'result', a.result);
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
  q jsonb; review jsonb := '[]'::jsonb; hits integer := 0; choice integer; total integer; finished timestamptz := clock_timestamp();
BEGIN
  SELECT * INTO f FROM public.sales_knowledge_assessments WHERE code = p_code;
  IF NOT FOUND THEN RAISE EXCEPTION 'Esta avaliação está indisponível.' USING ERRCODE = '22023'; END IF;
  SELECT * INTO a FROM public.sales_knowledge_attempts WHERE id = p_attempt_id AND assessment_id = f.id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Retome a avaliação pelo link recebido.' USING ERRCODE = '22023'; END IF;
  -- Reenvio após timeout devolve a entrega original, nunca recalcula ou cria outra.
  IF a.submitted_at IS NOT NULL THEN RETURN a.result; END IF;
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

-- Catálogo imutável v1. A ordem é sorteada por tentativa; fontes e justificativas
-- ficam no servidor até a entrega. Alterações futuras devem criar outra versão.
INSERT INTO public.sales_knowledge_assessments(version, title, questions)
VALUES (1, 'Avaliação comercial Dominex', $questions$[
  {
    "id": "publicos",
    "category": "Empresa e mercado",
    "question": "Um possível cliente pergunta se o Dominex serve apenas para empresas de ar-condicionado. O que você responde?",
    "options": [
      "O sistema atende outros segmentos somente para consultar relatórios, mantendo a execução das OS exclusiva da climatização.",
      "O Dominex atende vários serviços em campo, como elétrica, energia solar, limpeza e assistência técnica, além de climatização.",
      "O sistema atende manutenção em geral, mas os cadastros e as OS exigem sempre equipamentos de climatização.",
      "O sistema atende qualquer operação comercial e substitui automaticamente todos os programas que o cliente já utiliza."
    ],
    "correct": 1,
    "explanation": "O site mostra empresas de vários ramos que usam serviços em campo. O vendedor deve entender a rotina do cliente e conferir quais recursos atendem a essa rotina.",
    "source": "Site: seção Segmentos atendidos e páginas de segmentos"
  },
  {
    "id": "piscinas",
    "category": "Empresa e mercado",
    "question": "Uma empresa limpa piscinas toda semana, organiza equipes e precisa mostrar fotos do serviço. O Dominex pode ser útil para ela?",
    "options": [
      "Sim, pode ajudar com agenda, visitas recorrentes e checklists. É preciso conferir se atende às outras necessidades da empresa.",
      "Enquadrar como climatização, pois a existência de bombas e motores torna obrigatório o uso de um contrato PMOC.",
      "Descartar por não existir uma página chamada sistema para piscinas, mesmo que a operação seja de serviços em campo.",
      "Confirmar a venda como solução completa para dosagem química automática, usando as fotos como comprovação dessa integração."
    ],
    "correct": 0,
    "explanation": "O site de Limpeza e Conservação apresenta rotinas parecidas: visitas, equipes e fotos do serviço. Por isso, vale avaliar esse cliente. Isso não significa prometer recursos específicos de tratamento de água, como dosagem automática de produtos.",
    "source": "Site: Limpeza e Conservação; DomiFlix T4 e T5"
  },
  {
    "id": "qualificacao",
    "category": "Empresa e mercado",
    "question": "Um possível cliente perde informações entre a conversa no WhatsApp, a visita e a cobrança. Como conduzir a demonstração?",
    "options": [
      "Começar pelas cores e pela logomarca, deixando o processo operacional para depois da contratação.",
      "Apresentar apenas o mapa, pois a localização do técnico substitui os registros do atendimento e da cobrança.",
      "Exibir todas as telas em sequência, sem relacioná-las ao processo descrito, para o possível cliente escolher sozinho.",
      "Entender onde as informações se perdem e mostrar o caminho do atendimento, da ordem de serviço até o controle financeiro."
    ],
    "correct": 3,
    "explanation": "A demonstração deve partir do problema do cliente e mostrar como as etapas se conectam. Mostrar apenas uma lista de funções não explica como o sistema pode ajudar na rotina.",
    "source": "Site: páginas de segmentos; DomiFlix T0, T5 e T13"
  },
  {
    "id": "marca",
    "category": "Empresa e mercado",
    "question": "Uma pessoa procura a Dominex para contratar uma limpeza ou manutenção no imóvel. Como explicar o que a empresa oferece?",
    "options": [
      "A assinatura da Dominex inclui a execução das visitas, ficando a empresa contratante responsável apenas por repassar os endereços.",
      "A Dominex assume a responsabilidade técnica pelos serviços cadastrados, substituindo o prestador no atendimento ao cliente final.",
      "A Dominex fornece o sistema de gestão. Quem faz a limpeza ou a manutenção é a equipe da empresa prestadora do serviço.",
      "A Dominex funciona como um marketplace de técnicos e envia automaticamente um profissional sempre que o cliente abre um chamado."
    ],
    "correct": 2,
    "explanation": "O site apresenta um sistema para organizar empresas de serviços. A Dominex oferece a ferramenta de gestão; ela não envia profissionais para fazer as visitas nem assume o trabalho técnico da empresa cliente.",
    "source": "Site: apresentação do sistema e páginas dos segmentos atendidos"
  },
  {
    "id": "teste",
    "category": "Empresa e mercado",
    "question": "Um possível cliente quer testar o sistema, mas não quer cadastrar um cartão. O que o site oferece?",
    "options": [
      "Acesso definitivo gratuito às OS, cobrando apenas se o cliente usar o financeiro.",
      "Teste grátis de 7 dias, sem cartão de crédito.",
      "Demonstração gravada de 7 dias, com contratação necessária para cadastrar o primeiro cliente.",
      "Teste grátis de 30 dias, com cobrança anual automática ao encerrar o período."
    ],
    "correct": 1,
    "explanation": "As páginas do site oferecem 7 dias grátis, sem cartão. O vendedor deve informar essa condição, sem inventar outro prazo, gratuidade permanente ou cobrança automática.",
    "source": "Site: chamadas e perguntas frequentes das páginas de segmentos"
  },
  {
    "id": "menu",
    "category": "Acesso e cadastros",
    "question": "Um usuário não encontra a tela de CRM que viu na demonstração. O que você deve conferir primeiro?",
    "options": [
      "Se o plano da empresa inclui o CRM e se o usuário tem permissão para acessar essa tela.",
      "Conferir apenas o cargo, porque a contratação do módulo não interfere na disponibilidade da tela para a empresa.",
      "Conferir apenas o plano, porque todos os usuários de uma empresa recebem sempre o mesmo conjunto de acessos.",
      "Cadastrar primeiro uma oportunidade pelo orçamento, pois o CRM só aparece depois da primeira negociação registrada."
    ],
    "correct": 0,
    "explanation": "As telas disponíveis dependem dos módulos contratados e das permissões de cada usuário. É preciso conferir os dois pontos antes de dizer que existe um erro no sistema.",
    "source": "DomiFlix T0: menu, plano e cargo; T2: permissões; T10: CRM"
  },
  {
    "id": "permissoes",
    "category": "Acesso e cadastros",
    "question": "O dono quer que o técnico faça os atendimentos sem ver o financeiro da empresa. Como configurar o acesso?",
    "options": [
      "Compartilhar a conta do dono e pedir ao técnico que não abra as telas financeiras.",
      "Desativar o financeiro para toda a empresa para restringir somente aquele técnico.",
      "Enviar o link público do cliente ao técnico e usá-lo como acesso de edição dos atendimentos.",
      "Criar um usuário para o técnico e liberar apenas as telas e ações de que ele precisa."
    ],
    "correct": 3,
    "explanation": "As permissões definem o que cada pessoa pode ver e fazer. O técnico pode ter seu próprio acesso sem usar a senha do dono nem retirar o financeiro de toda a empresa.",
    "source": "DomiFlix T2: Usuários, cargos e permissões"
  },
  {
    "id": "equipamento",
    "category": "Acesso e cadastros",
    "question": "Uma assistência cuida de vários aparelhos do mesmo cliente. Como consultar o que já foi feito em cada aparelho?",
    "options": [
      "Manter os aparelhos nas observações do cliente e consultar o histórico geral, sem precisar diferenciá-los no cadastro de equipamentos.",
      "Criar um novo cadastro do cliente para cada aparelho, usando o nome da pessoa para separar os históricos de atendimento.",
      "Cadastrar cada equipamento e consultar seu histórico de ordens de serviço.",
      "Usar somente o número das OS como identificação dos aparelhos, dispensando o vínculo com o equipamento atendido."
    ],
    "correct": 2,
    "explanation": "Cada equipamento pode ter seu próprio histórico de atendimentos. Se vários aparelhos forem tratados como um só, os registros ficam misturados.",
    "source": "DomiFlix T3: Clientes, fornecedores e equipamentos"
  },
  {
    "id": "servico",
    "category": "Operação em campo",
    "question": "Uma empresa faz limpeza de ambientes e manutenção de máquinas. Toda ordem de serviço precisa ter um equipamento?",
    "options": [
      "Sim. Qualquer serviço precisa de um equipamento cadastrado, mesmo que seja apenas uma limpeza de ambiente.",
      "Não. O tipo de serviço pode ser configurado para exigir equipamento apenas quando ele for necessário.",
      "Não. Os equipamentos só podem ser informados nos contratos, nunca nas ordens de serviço avulsas.",
      "A empresa escolhe uma única regra de equipamento para todos os serviços, sem poder mudar por tipo de serviço."
    ],
    "correct": 1,
    "explanation": "O tipo de serviço define se a ordem precisa de um equipamento. Assim, a empresa não precisa inventar um aparelho para registrar um serviço de limpeza.",
    "source": "DomiFlix T4: Tipos de serviço e exigência de equipamento"
  },
  {
    "id": "checklist",
    "category": "Operação em campo",
    "question": "O gestor quer que todos sigam os mesmos passos em uma visita e registrem fotos da inspeção. O que você mostra?",
    "options": [
      "Um checklist do serviço com as perguntas e as fotos que o técnico deve registrar.",
      "Escrever uma orientação livre na descrição e deixar cada técnico decidir quais itens e fotos registrar a cada visita.",
      "Pedir que as fotos sejam enviadas separadamente pelo WhatsApp, usando apenas o texto da OS como padrão de inspeção.",
      "Registrar uma única foto no cadastro do equipamento e reutilizá-la como evidência das inspeções seguintes."
    ],
    "correct": 0,
    "explanation": "O checklist reúne os itens que precisam ser conferidos e as fotos do atendimento. Isso ajuda os técnicos a seguir o mesmo padrão e deixa o registro ligado ao serviço feito.",
    "source": "DomiFlix T4: Serviços, tarefas e checklists; T7: técnico em campo"
  },
  {
    "id": "agenda",
    "category": "Operação em campo",
    "question": "Você cria na agenda uma tarefa para ligar a um cliente. Ela também deve aparecer na lista de ordens de serviço?",
    "options": [
      "A tarefa passa a ser uma OS quando é marcada como concluída, sem precisar registrar um atendimento separado.",
      "Toda tarefa é uma OS; a diferença entre as duas telas existe somente por causa do filtro de período.",
      "É preciso usar uma OS para qualquer compromisso da agenda, inclusive retornos comerciais que não envolvem visita.",
      "Não. Uma tarefa da agenda é diferente de uma ordem de serviço; a ligação pode ser só um compromisso comercial."
    ],
    "correct": 3,
    "explanation": "A agenda reúne compromissos, mas uma tarefa não vira uma ordem de serviço automaticamente. Uma ligação comercial pode ser registrada sem criar um atendimento em campo.",
    "source": "DomiFlix T5: Ordens de Serviço e Agenda"
  },
  {
    "id": "mapa",
    "category": "Operação em campo",
    "question": "O gestor diz que um técnico não aparece no mapa. O que você deve conferir?",
    "options": [
      "O técnico continua sendo localizado em segundo plano o dia inteiro depois do primeiro login, mesmo sem uma OS ativa.",
      "O primeiro check-in é suficiente para atualizar a localização durante todo o dia, sem depender de novos envios do celular.",
      "Se o celular permite o uso da localização e se o técnico está no atendimento, com envio de sua posição.",
      "A permissão de localização deixa de ser necessária depois de cadastrar o endereço de trabalho e vincular o técnico à equipe."
    ],
    "correct": 2,
    "explanation": "O cadastro do técnico não permite rastrear seu celular o tempo todo. O mapa depende da permissão de localização e do envio de posição durante o atendimento, como a caminho ou em andamento.",
    "source": "DomiFlix T5: Mapa ao Vivo; T7: técnico em campo"
  },
  {
    "id": "conexao",
    "category": "Operação em campo",
    "question": "Um técnico vai trabalhar em um local sem sinal. Ele pode salvar checklist, fotos e check-in sem internet e enviar tudo depois?",
    "options": [
      "Sim. O rascunho garante o envio de fotos, checklists e check-in assim que a internet voltar.",
      "Não se deve prometer isso. O salvamento precisa de internet; a proteção de rascunho não garante o envio de tudo depois.",
      "Sim, desde que o técnico tenha aberto a ordem de serviço enquanto ainda estava conectado.",
      "Apenas as fotos precisam de internet; checklist e check-in sempre podem ser salvos sem sinal."
    ],
    "correct": 1,
    "explanation": "O tutorial T7 explica que guardar um rascunho é diferente de ter uma fila que envia tudo quando a internet volta. Checklist, fotos e check-in precisam de conexão para gravar. O vendedor deve explicar esse limite antes da contratação.",
    "source": "DomiFlix T7: conexão e limites do salvamento em campo"
  },
  {
    "id": "estoque",
    "category": "Estoque e vendas",
    "question": "O cliente terminou uma ordem de serviço, mas a quantidade de material no estoque não mudou. O que você confere?",
    "options": [
      "Se o consumo de estoque na OS está ligado e se os materiais usados foram registrados e confirmados ao finalizar.",
      "Se o material foi vinculado ao tipo de serviço, pois esse vínculo sozinho deveria baixar todas as peças previstas em qualquer OS.",
      "Se o custo do material foi lançado no financeiro, pois o lançamento de despesa é o que confirma o consumo físico na OS.",
      "Se houve orçamento aprovado antes da visita, porque somente OS originadas de orçamento permitem registrar consumo de material."
    ],
    "correct": 0,
    "explanation": "Finalizar a ordem nem sempre muda o estoque. A opção Consumo de estoque na OS precisa estar ligada, e o técnico deve registrar e confirmar os materiais usados.",
    "source": "DomiFlix T5, T7 e T8: consumo de estoque na OS"
  },
  {
    "id": "minimo",
    "category": "Estoque e vendas",
    "question": "Uma empresa só percebe que uma peça acabou quando precisa usá-la. Qual configuração ajuda a evitar essa surpresa?",
    "options": [
      "Cadastrar um fornecedor preferencial e aguardar a compra automática, pois o cadastro do fornecedor já ativa a reposição.",
      "Consultar somente o valor total dos materiais, pois o saldo financeiro do estoque indica quais itens precisam ser repostos.",
      "Ajustar a quantidade apenas depois de cada compra, sem definir mínimo, porque o sistema prevê sozinho a demanda futura.",
      "Definir o estoque mínimo da peça e acompanhar os alertas de estoque baixo."
    ],
    "correct": 3,
    "explanation": "O alerta depende da quantidade mínima informada no cadastro do material. Ele ajuda a perceber a necessidade de compra antes de a peça acabar.",
    "source": "DomiFlix T8: Estoque, compras e inventário"
  },
  {
    "id": "precificacao",
    "category": "Estoque e vendas",
    "question": "Um instalador cobra o valor da peça, mas esquece a mão de obra e o deslocamento. O que você mostra no sistema?",
    "options": [
      "Cadastrar o preço padrão do serviço e assumir que ele inclui automaticamente todos os custos específicos de qualquer instalação.",
      "Comparar apenas o preço de compra e de venda da peça, tratando a diferença como margem final do serviço completo.",
      "Como montar o preço no orçamento, considerando os custos e os recursos disponíveis no plano.",
      "Controlar os custos somente depois de executar a OS, mantendo a proposta inicial com o valor da peça como preço do serviço."
    ],
    "correct": 2,
    "explanation": "O orçamento ajuda a considerar os custos antes de definir o preço. O valor da peça não é o custo completo do serviço, e a diferença entre compra e venda não é sempre o lucro final. Os recursos avançados dependem do plano.",
    "source": "DomiFlix T9: Orçamentos, precificação e proposta"
  },
  {
    "id": "proposta",
    "category": "Estoque e vendas",
    "question": "O cliente aprovou uma proposta pelo link. Isso significa que ele assinou eletronicamente um contrato pelo sistema?",
    "options": [
      "Informar que o orçamento aprovado se transforma automaticamente em contrato assinado com renovação mensal.",
      "Não. Aprovar a proposta pelo link é diferente de assinar eletronicamente um contrato.",
      "Confirmar que todo aceite em link inclui certificado digital do cliente, mesmo sem qualquer etapa de assinatura.",
      "Orientar que abrir o link já assina formalmente o contrato, mesmo que a proposta não seja aprovada."
    ],
    "correct": 1,
    "explanation": "O tutorial diferencia a aprovação da proposta de uma assinatura eletrônica de contrato. O orçamento também não vira um contrato automaticamente. O vendedor precisa explicar o que esse clique faz de verdade.",
    "source": "DomiFlix T9: proposta e aprovação; T11: contratos"
  },
  {
    "id": "crm",
    "category": "Relacionamento e contratos",
    "question": "O vendedor esquece de retornar aos clientes porque não sabe em que etapa está cada negociação. Como o CRM ajuda?",
    "options": [
      "Organiza as negociações por etapa, com responsáveis e próximos passos.",
      "Cadastrar todos os contatos diretamente como clientes e usar apenas o histórico de serviços concluídos para decidir os próximos retornos.",
      "Abrir uma OS para cada negociação em andamento e tratar os status operacionais como as etapas comerciais do funil.",
      "Criar apenas o orçamento e aguardar a resposta do possível cliente, sem definir responsável nem próxima ação da negociação."
    ],
    "correct": 0,
    "explanation": "O CRM ajuda a acompanhar as negociações antes de o serviço ser executado. Assim, a equipe não depende apenas da memória ou de mensagens espalhadas no WhatsApp.",
    "source": "DomiFlix T10: CRM, funil, leads e captação"
  },
  {
    "id": "contrato",
    "category": "Relacionamento e contratos",
    "question": "Uma empresa cria um contrato de manutenção com várias visitas previstas. Quando essas visitas são geradas?",
    "options": [
      "As visitas são criadas uma a uma no dia de cada vencimento, sem que o período do contrato gere a programação antecipada.",
      "As visitas só aparecem após a confirmação de todas as parcelas, mesmo quando o contrato já foi criado e está ativo.",
      "É necessário lançar cada visita manualmente depois de criar o contrato, pois a recorrência controla somente as cobranças.",
      "Ao criar ou renovar o contrato, seguindo o período e as datas configurados."
    ],
    "correct": 3,
    "explanation": "O tutorial mostra que as visitas são geradas em conjunto para o período escolhido ao criar ou renovar o contrato. Não é um robô que espera chegar cada dia para criar a próxima visita.",
    "source": "DomiFlix T11: Contratos e PMOC"
  },
  {
    "id": "pmoc",
    "category": "Relacionamento e contratos",
    "question": "Uma empresa de ar-condicionado pergunta se o Dominex dispensa o responsável técnico e o cadastro dos equipamentos no PMOC. O que você responde?",
    "options": [
      "O modelo pronto do documento supre os cadastros técnicos, bastando o nome da empresa para gerar um PMOC completo.",
      "O responsável técnico só precisa ser informado quando houver manutenção corretiva; as preventivas dispensam essa identificação.",
      "Não. O sistema organiza o trabalho e os documentos, mas os dados e o responsável técnico continuam sendo necessários.",
      "O contrato mensal substitui a identificação dos equipamentos, pois a recorrência é a informação usada para preencher os documentos."
    ],
    "correct": 2,
    "explanation": "Os documentos dependem dos dados da empresa, do cliente, dos equipamentos e do responsável técnico. Contratar o sistema não substitui esses cadastros nem o trabalho do profissional responsável.",
    "source": "DomiFlix T11: dados e documentos de Contratos e PMOC"
  },
  {
    "id": "portal",
    "category": "Relacionamento e contratos",
    "question": "O cliente final quer acompanhar documentos e chamados sem usar a conta do gestor. O que você apresenta?",
    "options": [
      "Criar um usuário comum para cada cliente final e liberar as telas operacionais, porque todo acompanhamento exige login no aplicativo.",
      "O Portal do Cliente por link, com o acesso público ativado e apenas as informações liberadas para ele.",
      "Enviar o link do portal e assumir que ele funcionará mesmo com a publicação desativada, pois o token ignora essa configuração.",
      "Enviar apenas o PDF de uma OS e apresentá-lo como portal completo, incluindo abertura de chamados e acompanhamento contínuo."
    ],
    "correct": 1,
    "explanation": "O portal permite acompanhar as informações pelo link próprio. Ele precisa estar liberado para acesso público. Não é necessário compartilhar a conta ou a senha do gestor.",
    "source": "DomiFlix T12: Portal do Cliente e Portal do Contrato"
  },
  {
    "id": "financeiro",
    "category": "Gestão financeira",
    "question": "O dono transferiu dinheiro entre duas contas da própria empresa. Isso aumenta as vendas ou o resultado mostrado na DRE?",
    "options": [
      "Não. O dinheiro só mudou de conta; essa transferência não é uma nova receita da empresa.",
      "A entrada na conta de destino é nova receita e a saída da conta de origem fica fora do resultado, para não reduzir o faturamento.",
      "A transferência aumenta o faturamento no regime de Caixa e só é considerada interna quando o relatório usa Competência.",
      "A transferência é receita quando as contas têm nomes diferentes, mesmo que as duas pertençam à própria empresa."
    ],
    "correct": 0,
    "explanation": "Transferir dinheiro entre contas da própria empresa muda os saldos, mas não gera uma venda nem uma nova receita. Contar essa entrada como faturamento duplicaria os valores.",
    "source": "DomiFlix T13: Financeiro; T20: Relatório Financeiro e DRE"
  },
  {
    "id": "asaas",
    "category": "Gestão financeira",
    "question": "O cliente mostrou uma tela de pagamento concluído no Asaas, mas o sistema ainda não confirmou o recebimento. O que você faz?",
    "options": [
      "Considerar a baixa concluída assim que o link de pagamento for aberto, sem aguardar atualização de status pela integração.",
      "Registrar outra baixa manual antes de conferir o retorno da integração, para garantir o recebimento que ainda pode ser confirmado automaticamente.",
      "Recriar a cobrança quando o status demorar a mudar, sem conferir se o pagamento original já está sendo processado.",
      "Confere se a confirmação do pagamento chegou ao sistema antes de considerar a cobrança quitada."
    ],
    "correct": 3,
    "explanation": "O pagamento precisa ser confirmado pela integração com o Asaas e registrado no sistema. A tela mostrada pelo pagador, sozinha, não confirma que a cobrança já foi quitada no Dominex.",
    "source": "DomiFlix T19: integração com Asaas, assinaturas e cobranças"
  },
  {
    "id": "fiscal",
    "category": "Gestão financeira",
    "question": "Um possível cliente quer começar a emitir notas fiscais de serviço, as NFS-e. O que você verifica antes de prometer que ele poderá emitir?",
    "options": [
      "Validar apenas o certificado digital, porque ele garante sozinho a emissão de NFS-e em qualquer município e regime tributário.",
      "Confirmar os dados cadastrais do cliente e usar a proposta aprovada como garantia de que a configuração fiscal está pronta.",
      "A configuração fiscal, os dados da empresa e do serviço e se a emissão atende ao município do cliente.",
      "Garantir a emissão imediata após contratar o módulo e deixar a validação de município e dados fiscais para depois da venda."
    ],
    "correct": 2,
    "explanation": "Emitir a nota depende de configurações, dados e atendimento ao município. Contratar o sistema ou ter um certificado não garante, sozinho, que a emissão esteja pronta.",
    "source": "DomiFlix T14: Notas Fiscais; T4: dados fiscais dos serviços"
  },
  {
    "id": "pdv",
    "category": "Estoque e vendas",
    "question": "Uma assistência vende peças no balcão e também usa peças nos serviços. Toda saída de peça do estoque deve contar como venda?",
    "options": [
      "Toda saída por consumo de material deve ser contada como venda no caixa, mesmo sem um pagamento ou operação de venda registrada.",
      "Não. Usar ou movimentar uma peça não é o mesmo que vender. A venda precisa ser registrada no PDV.",
      "Transferências entre depósitos devem compor o faturamento, porque movimentam peças que possuem preço de venda cadastrado.",
      "O valor de um orçamento enviado já pode ser tratado como recebido no caixa, mesmo antes da conclusão da venda."
    ],
    "correct": 1,
    "explanation": "O estoque registra entradas, saídas, transferências e consumo. Esses movimentos não são sempre vendas. O relatório de vendas deve considerar as vendas reais registradas no PDV, o ponto de venda.",
    "source": "DomiFlix T8: Estoque, compras e inventário, relatório de vendas do PDV"
  },
  {
    "id": "regime",
    "category": "Gestão financeira",
    "question": "Um serviço foi feito em novembro e pago em dezembro. Como ele aparece nos relatórios de Caixa e de Competência?",
    "options": [
      "No Caixa, o recebimento entra em dezembro. Na Competência, o serviço entra em novembro, quando foi feito.",
      "Nos dois, o valor entra em dezembro, pois um serviço só conta depois que o cliente paga.",
      "Nos dois, o valor entra em novembro, pois a data da ordem de serviço define o mês de qualquer relatório.",
      "No Caixa, entra em novembro, quando o serviço foi feito. Na Competência, entra em dezembro, quando foi pago."
    ],
    "correct": 0,
    "explanation": "O relatório de Caixa considera quando o dinheiro entra ou sai. O de Competência considera quando o serviço ou a despesa aconteceu, mesmo que o pagamento seja em outro mês. Por isso, os meses podem ser diferentes.",
    "source": "DomiFlix T20: Relatório Financeiro e DRE"
  },
  {
    "id": "rh",
    "category": "Pessoas e integrações",
    "question": "O gestor quer organizar as funções da equipe e conhecer melhor o perfil de cada pessoa. Quais ferramentas você pode mostrar?",
    "options": [
      "Aplicar o DISC no CRM a todos os prospects e usá-lo como etapa obrigatória de qualificação antes de apresentar o sistema.",
      "Usar o organograma como substituto da configuração de permissões, pois desenhar uma função já define os acessos do usuário.",
      "Apresentar o ponto eletrônico como avaliação comportamental, pois os horários registrados substituem o questionário DISC.",
      "As ferramentas de RH disponíveis no plano, como o DISC e o organograma."
    ],
    "correct": 3,
    "explanation": "O DISC ajuda a conhecer perfis de comportamento. O organograma mostra as funções e a estrutura da equipe. Eles fazem parte das ferramentas de RH e não são uma classificação obrigatória dos clientes no CRM.",
    "source": "DomiFlix T15: Funcionários; T22: DISC, organograma e fluxograma"
  },
  {
    "id": "whatsapp",
    "category": "Pessoas e integrações",
    "question": "Um possível cliente viu as mensagens automáticas e pergunta se também terá uma central de atendimento e campanhas no WhatsApp. O que você faz?",
    "options": [
      "Incluir atendimento e campanhas no escopo da contratação ao encontrar suas telas de prévia, mesmo que ainda apareçam bloqueadas.",
      "Garantir automações de envio mesmo quando o número estiver desconectado, pois as regras salvas mantêm a comunicação funcionando.",
      "Mostra o que já está liberado e explica quais funções ainda aparecem só como prévia ou estão bloqueadas.",
      "Tratar qualquer integração por QR Code como uma central completa de atendimento, sem validar os recursos liberados na conta."
    ],
    "correct": 2,
    "explanation": "O tutorial diferencia as funções disponíveis das prévias de atendimento e campanhas. O vendedor deve mostrar o que a conta permite usar hoje, sem prometer como pronto um recurso que ainda não foi liberado.",
    "source": "DomiFlix T21: Integração com WhatsApp"
  }
]$questions$::jsonb)
ON CONFLICT (version) DO NOTHING;

COMMIT;
