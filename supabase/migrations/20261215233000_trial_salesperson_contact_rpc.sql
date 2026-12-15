-- Contato do vendedor atribuído ao TESTE, lido pela própria empresa.
--
-- Por quê (decisão comercial de 15/12/2026): durante o teste, o cliente vê no
-- sistema o WhatsApp do vendedor dono daquele teste (botão flutuante e aviso
-- diário "Fulano está ao seu dispor").
--
-- `salespeople` só é legível por admin e pelo próprio vendedor (RLS) e guarda
-- salário, metas e comissão: o tenant NÃO ganha SELECT na tabela. Esta função
-- devolve somente nome, telefone e foto de UM vendedor, o da empresa de quem
-- está logado.
--
-- Segurança:
--   - Não recebe parâmetro. A empresa sai de `get_user_company_id(auth.uid())`,
--     então não existe id vindo do cliente para forjar (sem IDOR).
--   - Só responde enquanto a empresa está em teste vigente (`testing` e não
--     vencido). Cliente pagante, ex-cliente e teste vencido recebem zero linhas.
--   - Só vendedor ativo, que recebe vendas e com telefone utilizável.
--   - Somente leitura. Zero linhas é resposta normal, não erro.
BEGIN;

CREATE OR REPLACE FUNCTION public.get_my_trial_salesperson_contact()
 RETURNS TABLE(name text, phone text, photo_url text, company_name text)
 LANGUAGE plpgsql
 STABLE
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id        uuid := auth.uid();
  v_company_id     uuid;
  v_status         text;
  v_expires_at     timestamptz;
  v_salesperson_id uuid;
  v_company_name   text;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN;
  END IF;

  v_company_id := public.get_user_company_id(v_user_id);
  IF v_company_id IS NULL THEN
    RETURN;
  END IF;

  SELECT c.subscription_status, c.subscription_expires_at, c.salesperson_id, c.name
    INTO v_status, v_expires_at, v_salesperson_id, v_company_name
    FROM public.companies c
   WHERE c.id = v_company_id;

  IF NOT FOUND
     OR v_salesperson_id IS NULL
     OR v_status IS DISTINCT FROM 'testing' THEN
    RETURN;
  END IF;

  -- Mesmo dia civil (UTC) que o aviso "Seu teste termina hoje" usa na tela.
  IF v_expires_at IS NOT NULL
     AND (v_expires_at AT TIME ZONE 'UTC')::date < (now() AT TIME ZONE 'UTC')::date THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT s.name::text, s.phone::text, s.photo_url::text, v_company_name
    FROM public.salespeople s
   WHERE s.id = v_salesperson_id
     AND s.is_active IS TRUE
     AND s.can_receive_sales IS TRUE
     AND length(regexp_replace(COALESCE(s.phone, ''), '\D', '', 'g')) BETWEEN 10 AND 13;
END;
$function$
;

COMMENT ON FUNCTION public.get_my_trial_salesperson_contact() IS
  'Nome, telefone e foto do vendedor atribuído à empresa do usuário logado, somente durante o teste. Zero linhas = sem vendedor exibível.';

REVOKE ALL ON FUNCTION public.get_my_trial_salesperson_contact() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_trial_salesperson_contact() TO authenticated, service_role;

COMMIT;
