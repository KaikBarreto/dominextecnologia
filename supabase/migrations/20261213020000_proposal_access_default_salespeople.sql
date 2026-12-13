-- Vendedor ativo recebe o acesso ao simulador de propostas por padrão:
-- backfill dos vendedores ativos e trigger que concede ao criar ou reativar
-- um vendedor. O master segue podendo revogar individualmente; a revogação
-- vale até o vendedor ser reativado.

CREATE OR REPLACE FUNCTION public.grant_proposal_access_to_salesperson()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.is_active IS TRUE AND NEW.user_id IS NOT NULL
     AND (TG_OP = 'INSERT' OR OLD.is_active IS DISTINCT FROM NEW.is_active) THEN
    INSERT INTO public.proposal_access_grants (user_id) VALUES (NEW.user_id)
    ON CONFLICT (user_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_salespeople_proposal_access ON public.salespeople;
CREATE TRIGGER trg_salespeople_proposal_access
AFTER INSERT OR UPDATE OF is_active ON public.salespeople
FOR EACH ROW EXECUTE FUNCTION public.grant_proposal_access_to_salesperson();

INSERT INTO public.proposal_access_grants (user_id)
SELECT s.user_id FROM public.salespeople s
WHERE s.is_active IS TRUE AND s.user_id IS NOT NULL
ON CONFLICT (user_id) DO NOTHING;
