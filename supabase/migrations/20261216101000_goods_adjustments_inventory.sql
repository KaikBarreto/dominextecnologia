-- Ajustes monetários não devolvem mercadoria. Recusa total/parcial conserva o
-- movimento fiscal e seu estorno de cancelamento; o estoque físico não muda.
BEGIN;
SET LOCAL lock_timeout='10s';
DO $fix$
DECLARE definition text; old_guard text := 'IF NEW.status = ''authorized'' THEN';
 new_guard text := $new$IF NEW.status = 'authorized' AND (
   NOT (NEW.draft_payload ? 'adjustment') OR
   (NEW.draft_payload #>> '{adjustment,purpose}' = '5' AND NEW.draft_payload #>> '{adjustment,type}' IN ('03','06')) OR
   (NEW.draft_payload #>> '{adjustment,purpose}' = '6' AND NEW.draft_payload #>> '{adjustment,type}' = '09')
 ) THEN$new$;
BEGIN
 SELECT pg_get_functiondef('public.fiscal_inventory_document_status_trigger()'::regprocedure) INTO definition;
 IF position(new_guard IN definition)>0 THEN RETURN; END IF;
 IF (length(definition)-length(replace(definition,old_guard,'')))/length(old_guard)<>1 THEN RAISE EXCEPTION 'Revisar gatilho fiscal antes de aplicar.'; END IF;
 EXECUTE replace(definition,old_guard,new_guard);
END $fix$;
COMMIT;
