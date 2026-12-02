-- Permite arquivar material com saldo diferente de zero somente quando o
-- cliente envia uma confirmacao explicita. As demais travas operacionais
-- continuam obrigatorias para preservar reservas, pre-vendas e compras.
CREATE OR REPLACE FUNCTION public.inventory_set_archived_v4(
  p_inventory_id uuid,
  p_archived boolean,
  p_allow_nonzero_balance boolean DEFAULT false
)
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=pg_catalog,public
AS $fn$
DECLARE
  v_user uuid:=auth.uid();
  v_company uuid;
  v_item public.inventory%ROWTYPE;
  v_archived_at timestamptz;
BEGIN
  IF v_user IS NULL OR public.inventory_user_can_manage_v3(v_user) IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'Você não tem permissão para arquivar materiais.'
      USING ERRCODE='42501',DETAIL='code=inventory_archive_denied';
  END IF;

  v_company:=public.get_user_company_id(v_user);
  SELECT * INTO v_item FROM public.inventory inventory
   WHERE inventory.id=p_inventory_id AND inventory.company_id=v_company
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Material não encontrado.'
      USING ERRCODE='P0002',DETAIL='code=inventory_not_found';
  END IF;

  IF p_archived IS TRUE THEN
    IF p_allow_nonzero_balance IS DISTINCT FROM TRUE
       AND EXISTS(
         SELECT 1 FROM public.inventory_stock_levels level
          WHERE level.inventory_id=p_inventory_id AND level.quantity<>0
       ) THEN
      RAISE EXCEPTION 'Confirme o saldo diferente de zero antes de arquivar este material.'
        USING ERRCODE='23514',DETAIL='code=inventory_archive_has_balance';
    END IF;

    IF EXISTS(
      SELECT 1 FROM public.pdv_stock_reservation_items reservation
       WHERE reservation.inventory_id=p_inventory_id
         AND reservation.state IN('guaranteed','conflict')
    ) THEN
      RAISE EXCEPTION 'Este material possui uma reserva ativa e não pode ser arquivado.'
        USING ERRCODE='23514',DETAIL='code=inventory_archive_has_reservation';
    END IF;

    IF EXISTS(
      SELECT 1 FROM public.pdv_preorder_items item
      JOIN public.pdv_preorders preorder ON preorder.id=item.preorder_id
       WHERE item.inventory_id=p_inventory_id
         AND preorder.status IN('edicao','encaminhado')
    ) THEN
      RAISE EXCEPTION 'Este material está em um orçamento ativo e não pode ser arquivado.'
        USING ERRCODE='23514',DETAIL='code=inventory_archive_has_preorder';
    END IF;

    IF EXISTS(
      SELECT 1 FROM public.compra_ordem_itens item
      JOIN public.compra_ordens purchase_order ON purchase_order.id=item.ordem_id
       WHERE item.inventory_id=p_inventory_id
         AND purchase_order.status IN('rascunho','enviada','recebida_parcial')
         AND item.quantity_received<item.quantity_ordered
    ) THEN
      RAISE EXCEPTION 'Este material possui recebimento de compra pendente.'
        USING ERRCODE='23514',DETAIL='code=inventory_archive_has_purchase';
    END IF;

    v_archived_at:=COALESCE(v_item.archived_at,now());
  ELSE
    v_archived_at:=NULL;
  END IF;

  UPDATE public.inventory SET archived_at=v_archived_at WHERE id=p_inventory_id;
  RETURN v_archived_at;
END
$fn$;

REVOKE ALL ON FUNCTION public.inventory_set_archived_v4(uuid,boolean,boolean)
  FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.inventory_set_archived_v4(uuid,boolean,boolean)
  TO authenticated,service_role;
