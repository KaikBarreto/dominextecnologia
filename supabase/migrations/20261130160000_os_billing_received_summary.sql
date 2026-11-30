BEGIN;

-- Completa o estado financeiro da OS com recebido e saldo pendente.
-- Os dois novos valores são sensíveis: a RPC continua servindo ao fluxo de
-- faturamento, mas só os revela para quem pode abrir a tela Financeiro.
CREATE OR REPLACE FUNCTION public.os_billing_state(_service_order_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_so public.service_orders%ROWTYPE;
  v_count integer;
  v_total numeric;
  v_received numeric;
  v_charge public.tenant_charges%ROWTYPE;
  v_can_see_finance boolean;
BEGIN
  IF NOT public.can_work_os_commercial(_service_order_id) THEN
    RAISE EXCEPTION 'Sem acesso à ordem de serviço.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_so
  FROM public.service_orders
  WHERE id = _service_order_id;

  SELECT
    count(*)::integer,
    COALESCE(sum(amount), 0),
    COALESCE(sum(CASE WHEN is_paid THEN amount ELSE COALESCE(amount_received, 0) END), 0)
  INTO v_count, v_total, v_received
  FROM public._os_financial_roots(v_so.id);

  SELECT * INTO v_charge
  FROM public._os_related_charges(v_so.id)
  WHERE upper(btrim(status)) NOT IN ('REFUNDED', 'CANCELLED', 'CANCELED', 'CHARGEBACK')
  ORDER BY created_at DESC
  LIMIT 1;

  v_can_see_finance := public.user_has_permission(auth.uid(), 'screen:finance');

  RETURN jsonb_build_object(
    'service_order_id', v_so.id,
    'has_revenue', v_count > 0,
    'revenue_total', v_total,
    'received_total', CASE WHEN v_can_see_finance THEN v_received ELSE NULL END,
    'outstanding_total', CASE WHEN v_can_see_finance THEN GREATEST(v_total - v_received, 0) ELSE NULL END,
    'revenue_count', v_count,
    'has_charge', v_charge.id IS NOT NULL,
    'charge_id', v_charge.id,
    'charge_status', v_charge.status,
    'charge_value', v_charge.value,
    'charge_due_date', v_charge.due_date
  );
END;
$$;

REVOKE ALL ON FUNCTION public.os_billing_state(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.os_billing_state(uuid) TO authenticated;

COMMENT ON FUNCTION public.os_billing_state(uuid) IS
  'Estado de faturamento da OS; recebido e pendente são retornados apenas a usuários com screen:finance.';

NOTIFY pgrst, 'reload schema';

COMMIT;
