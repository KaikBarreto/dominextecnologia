-- Altera somente o nome padrão de novos caixas físicos provisionados pelo PDV.
-- A função foi evoluída por migrations que preservam sessões abertas, assinatura,
-- estoque da loja e terminais; por isso a definição vigente é mantida integralmente.
BEGIN;
SET LOCAL lock_timeout = '10s';
SET LOCAL statement_timeout = '120s';

DO $rename_default_cash_account$
DECLARE
  definition text;
  old_name text := '''Caixa Geral''';
  new_name text := '''Dinheiro em espécie''';
  occurrences integer;
BEGIN
  SELECT pg_get_functiondef('public.pdv_bootstrap_company(uuid)'::regprocedure)
    INTO definition;

  occurrences := (
    length(definition) - length(replace(definition, old_name, ''))
  ) / length(old_name);

  IF occurrences <> 1
     OR position('pdv_company_access_entitled_internal' IN definition) = 0
     OR position('company_has_module' IN definition) = 0
     OR position('PDV_BOOTSTRAP_RETAIL_STOCK_V1' IN definition) = 0
     OR position('pdv_default_stock_id' IN definition) = 0
     OR position('stock_binding_mode' IN definition) = 0 THEN
    RAISE EXCEPTION
      'O bootstrap do PDV mudou; revise a nomenclatura sem substituir suas proteções';
  END IF;

  EXECUTE replace(definition, old_name, new_name);
END
$rename_default_cash_account$;

COMMENT ON FUNCTION public.pdv_bootstrap_company(uuid) IS
  'Provisiona de forma idempotente dinheiro em espécie e primeiro terminal sobre estoque geral válido; preserva a conta configurada durante sessão aberta e, quando falta estoque, retorna needs_stock sem criar terminal inválido.';

COMMIT;
