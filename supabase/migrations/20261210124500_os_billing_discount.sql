-- Desconto no "Faturar OS": o desconto vira o ajuste comercial canônico da OS
-- (`commercial_adjustment`), o mesmo que relatório, recibo e Financeiro já
-- leem como "Ajustes e descontos". Assim o valor faturado continua sendo
-- exatamente `service_orders.total_value`, sem segunda fonte de total.
--
-- Regras (todas no servidor):
--  * mesma permissão de faturar a OS + permissão de alterar preços;
--  * só antes do primeiro faturamento/cobrança (depois, correção é no Financeiro);
--  * revisão otimista do orçamento (outro aparelho pode ter mudado os itens);
--  * o desconto substitui o ajuste existente; acréscimo vindo do orçamento
--    (ajuste positivo) não é apagado silenciosamente;
--  * o total final continua positivo.
BEGIN;

CREATE OR REPLACE FUNCTION public.set_os_billing_discount(
 p_os_id uuid,
 p_revision bigint,
 p_discount numeric
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
 v_so public.service_orders%ROWTYPE;
 v_discount numeric(14,2);
 v_base numeric(14,2);
BEGIN
 IF auth.uid() IS NULL OR NOT public.can_work_os_commercial(p_os_id) OR NOT (
  public.is_super_admin(auth.uid()) OR public.is_admin_or_gestor(auth.uid()) OR EXISTS(
   SELECT 1 FROM public.user_permissions WHERE user_id=auth.uid() AND is_active
    AND (permissions ? '*' OR permissions ? 'fn:os_finish_revenue'))
 ) THEN
  RAISE EXCEPTION 'Sem permissão para faturar a OS.' USING ERRCODE='42501';
 END IF;
 IF NOT public.can_price_os(auth.uid()) THEN
  RAISE EXCEPTION 'Você não tem permissão para alterar preços.' USING ERRCODE='42501';
 END IF;
 IF p_discount IS NULL OR p_discount::text IN ('NaN','Infinity','-Infinity') OR p_discount<0
  OR p_discount<>round(p_discount,2) THEN
  RAISE EXCEPTION 'Confira o valor do desconto.' USING ERRCODE='OSC03';
 END IF;
 v_discount:=p_discount;

 PERFORM public._lock_os_commercial(p_os_id);
 SELECT * INTO v_so FROM public.service_orders WHERE id=p_os_id FOR UPDATE;

 -- Reenvio após timeout: o mesmo desconto já está gravado, nada a alterar.
 IF COALESCE(v_so.commercial_adjustment,0)=-v_discount THEN
  RETURN public.get_os_field_budget(p_os_id);
 END IF;

 IF v_so.status='cancelada' THEN
  RAISE EXCEPTION 'Esta OS foi cancelada.' USING ERRCODE='OSC02';
 END IF;
 IF EXISTS(SELECT 1 FROM public._os_financial_roots(p_os_id)) OR public._os_charge_pending(p_os_id)
  OR EXISTS(SELECT 1 FROM public._os_related_charges(p_os_id)
   WHERE upper(btrim(status)) NOT IN ('CANCELLED','CANCELED','REFUNDED','CHARGEBACK')) THEN
  RAISE EXCEPTION 'Esta OS já foi faturada. Ajuste o financeiro antes de alterar os valores.' USING ERRCODE='OSC02';
 END IF;
 IF v_so.commercial_revision<>p_revision THEN
  RAISE EXCEPTION 'O orçamento mudou em outro dispositivo. Confira a versão atual.' USING ERRCODE='OSC01';
 END IF;
 IF COALESCE(v_so.commercial_adjustment,0)>0 THEN
  RAISE EXCEPTION 'Esta OS tem acréscimo vindo do orçamento. Ajuste os valores na edição da OS.' USING ERRCODE='OSC03';
 END IF;

 -- Base = itens (com BDI/deslocamento já calculados) sem o ajuste atual.
 v_base:=COALESCE(v_so.total_value,0)-COALESCE(v_so.commercial_adjustment,0);
 IF v_base<=0 THEN
  RAISE EXCEPTION 'Lance os serviços e produtos antes de aplicar desconto.' USING ERRCODE='OSC03';
 END IF;
 IF v_discount>=v_base THEN
  RAISE EXCEPTION 'O desconto precisa ser menor que o valor da OS.' USING ERRCODE='OSC03';
 END IF;

 -- A trigger `stamp_os_commercial_revision` incrementa a revisão.
 UPDATE public.service_orders
  SET commercial_adjustment=-v_discount,
      total_value=round(v_base-v_discount,2)
  WHERE id=p_os_id;

 RETURN public.get_os_field_budget(p_os_id);
END;
$$;
REVOKE ALL ON FUNCTION public.set_os_billing_discount(uuid,bigint,numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_os_billing_discount(uuid,bigint,numeric) TO authenticated;

COMMENT ON FUNCTION public.set_os_billing_discount(uuid,bigint,numeric) IS
 'Grava o desconto do faturamento da OS no ajuste comercial canônico, antes do primeiro faturamento.';

COMMIT;
