-- Requer PostgreSQL isolado com schema Dominex e fixtures fictícias. Tudo reverte.
BEGIN;
INSERT INTO public.companies(id,cnpj) VALUES ('11111111-1111-4111-8111-111111111111','11222333000181'),('22222222-2222-4222-8222-222222222222','22333444000182');
INSERT INTO public.company_fiscal_settings(id,company_id,cnpj,is_default) VALUES
 ('11111111-1111-4111-8111-111111111112','11111111-1111-4111-8111-111111111111',null,true),
 ('22222222-2222-4222-8222-222222222223','22222222-2222-4222-8222-222222222222',null,true);
INSERT INTO public.stocks VALUES ('11111111-1111-4111-8111-111111111113','11111111-1111-4111-8111-111111111111',null);
INSERT INTO public.inventory VALUES ('11111111-1111-4111-8111-111111111114','11111111-1111-4111-8111-111111111111',null,10);
DO $$
DECLARE i integer; a jsonb; stock uuid:='11111111-1111-4111-8111-111111111113'; company uuid:='11111111-1111-4111-8111-111111111111'; doc uuid;
BEGIN
 FOR i IN 1..6 LOOP
  a:=CASE i WHEN 1 THEN '{}'::jsonb WHEN 2 THEN '{"adjustment":{"purpose":5,"type":"04"}}' WHEN 3 THEN '{"adjustment":{"purpose":6,"type":"04"}}' WHEN 4 THEN '{"adjustment":{"purpose":5,"type":"03"}}' WHEN 5 THEN '{"adjustment":{"purpose":5,"type":"06"}}' ELSE '{"adjustment":{"purpose":6,"type":"09"}}' END;
  doc:=('33333333-3333-4333-8333-'||lpad(i::text,12,'0'))::uuid;
  INSERT INTO public.nfe_documents(id,company_id,status,stock_id,direction,draft_payload) VALUES(doc,company,'draft',stock,CASE WHEN i IN (4,5) THEN 'entrada' ELSE 'saida' END,a||'{"items":[{"id":"x","inventoryId":"11111111-1111-4111-8111-111111111114","quantity":2}]}');
  UPDATE public.nfe_documents SET status='authorized' WHERE id=doc;
  UPDATE public.nfe_documents SET status='authorized' WHERE id=doc;
  IF (SELECT count(*) FROM public.fiscal_inventory_movements WHERE document_id=doc) <> (CASE WHEN i IN (2,3) THEN 0 ELSE 1 END) THEN RAISE EXCEPTION 'Estoque indevido ou duplicado: %',i; END IF;
  IF i IN (4,5) AND (SELECT sum(quantity) FROM public.fiscal_inventory_movements WHERE document_id=doc)<>2 THEN RAISE EXCEPTION 'Retorno não repôs o material'; END IF;
  UPDATE public.nfe_documents SET status='cancelled' WHERE id=doc;
  UPDATE public.nfe_documents SET status='cancelled' WHERE id=doc;
  IF (SELECT coalesce(sum(quantity),0) FROM public.fiscal_inventory_movements WHERE document_id=doc)<>0 THEN RAISE EXCEPTION 'Estorno incorreto: %',i; END IF;
 END LOOP;
END $$;

-- XML sintético, sem assinatura e sem valor fiscal. Testa extração, não SEFAZ.
CREATE TEMP TABLE test_xml(xml text, facts jsonb);
INSERT INTO test_xml(xml) VALUES('<nfeProc xmlns="http://www.portalfiscal.inf.br/nfe"><NFe><infNFe Id="NFe33270111222333000181550010000000011000000010"><ide><dhEmi>2027-01-31T23:59:59-03:00</dhEmi><finNFe>1</finNFe><tpNF>1</tpNF><tpAmb>1</tpAmb></ide><emit><CNPJ>11222333000181</CNPJ></emit><dest><CNPJ>22333444000182</CNPJ></dest><total><IBSCBSTot><gIBS><vIBS>1.00</vIBS></gIBS><gCBS><vCBS>105.00</vCBS></gCBS><gTribSN><vIBSSN>0.00</vIBSSN><vCBSSN>1.50</vCBSSN></gTribSN></IBSCBSTot></total></infNFe></NFe><protNFe><infProt><chNFe>33270111222333000181550010000000011000000010</chNFe><cStat>100</cStat></infProt></protNFe></nfeProc>');
UPDATE test_xml SET facts=public.fiscal_goods_rtc_xml(xml);
DO $$ DECLARE x text; f jsonb; BEGIN
 SELECT xml,facts INTO x,f FROM test_xml;
 IF f->>'valid'<>'true' OR (f->>'ibs')::numeric<>1 OR (f->>'cbs')::numeric<>105 OR (f->>'cbsSn')::numeric<>1.5 THEN RAISE EXCEPTION 'Extração incorreta: %',f; END IF;
 IF public.fiscal_goods_rtc_xml(replace(x,'<cStat>100','<cStat>101')) IS NOT NULL OR public.fiscal_goods_rtc_xml('<broken') IS NOT NULL OR public.fiscal_goods_rtc_xml('<!DOCTYPE x><x/>') IS NOT NULL THEN RAISE EXCEPTION 'Aceitou XML inválido'; END IF;
END $$;
INSERT INTO public.nfe_documents(id,company_id,fiscal_config_id,status,official_status,environment,access_key,ibscbs_facts,snapshot) SELECT
 '44444444-4444-4444-8444-444444444441','11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111112','authorized','autorizada',1,facts->>'key',facts,'{}' FROM test_xml;
-- Outra empresa com o mesmo período; RLS não pode deixá-la entrar no agregado.
INSERT INTO public.nfe_documents(id,company_id,fiscal_config_id,status,official_status,environment,access_key,ibscbs_facts,snapshot) SELECT
 '44444444-4444-4444-8444-444444444442','22222222-2222-4222-8222-222222222222','22222222-2222-4222-8222-222222222223','authorized','autorizada',1,facts->>'key',facts,'{}' FROM test_xml;
-- Compra recebida: destinatário e ambiente corretos, manifestação nula permitida.
INSERT INTO public.inbound_nfe(id,company_id,fiscal_config_id,situacao_sefaz,manifestacao,xml_content,data_emissao,chave)
 SELECT '55555555-5555-4555-8555-555555555551','11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111112','autorizada',null,
 replace(replace(replace(xml,'<emit><CNPJ>11222333000181','<emit><CNPJ>22333444000182'),'<dest><CNPJ>22333444000182','<dest><CNPJ>11222333000181'),'33270111222333000181550010000000011000000010','33270122333444000182550010000000011000000010'),
 '2027-01-31T23:59:59-03:00','33270122333444000182550010000000011000000010' FROM test_xml;
INSERT INTO public.inbound_nfe SELECT '55555555-5555-4555-8555-555555555552',company_id,fiscal_config_id,situacao_sefaz,'desconhecimento',xml_content,data_emissao,chave FROM public.inbound_nfe;
DO $$ BEGIN IF has_function_privilege('anon','public.fiscal_goods_assessment(date,integer,uuid)','execute') THEN RAISE EXCEPTION 'RPC aberta a anônimo'; END IF; END $$;
SELECT set_config('test.company','11111111-1111-4111-8111-111111111111',true),set_config('test.user','11111111-1111-4111-8111-111111111115',true),set_config('test.allowed','true',true);
SET LOCAL ROLE authenticated;
DO $$ DECLARE r jsonb; BEGIN
 r:=public.fiscal_goods_assessment('2027-01-01',1,'11111111-1111-4111-8111-111111111112');
 IF jsonb_array_length(r->'groups')<>2 OR (SELECT sum((v->>'quantity')::integer) FROM jsonb_array_elements(r->'groups') v)<>2 OR (SELECT sum((v->>'cbs')::numeric) FROM jsonb_array_elements(r->'groups') v)<>210 THEN RAISE EXCEPTION 'Agregado/tenant incorreto: %',r; END IF;
 IF jsonb_array_length(public.fiscal_goods_assessment('2027-02-01',1)->'groups')<>0 OR jsonb_array_length(public.fiscal_goods_assessment('2027-01-01',2)->'groups')<>0 THEN RAISE EXCEPTION 'Vazamento de mês/ambiente'; END IF;
 PERFORM set_config('test.allowed','false',true);
 BEGIN PERFORM public.fiscal_goods_assessment('2027-01-01',1); RAISE EXCEPTION 'Permissão fiscal ignorada'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
ROLLBACK;
