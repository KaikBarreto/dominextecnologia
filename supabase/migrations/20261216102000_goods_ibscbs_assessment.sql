BEGIN;
SET LOCAL lock_timeout='10s';
-- Fatos do XML autorizado. Somente o backend grava nas tabelas de documentos.
ALTER TABLE public.nfe_documents ADD COLUMN IF NOT EXISTS ibscbs_facts jsonb;
ALTER TABLE public.nfce_documents ADD COLUMN IF NOT EXISTS ibscbs_facts jsonb;

CREATE OR REPLACE FUNCTION public.fiscal_goods_rtc_xml(p_xml text) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE PARALLEL SAFE SECURITY INVOKER SET search_path='' AS $$
DECLARE doc xml; inf text := '/*[local-name()="nfeProc"]/*[local-name()="NFe"]/*[local-name()="infNFe"]';
 prot text := '/*[local-name()="nfeProc"]/*[local-name()="protNFe"]/*[local-name()="infProt"]';
 total text; chave text; status text; ibs numeric; cbs numeric; emitted_at timestamptz;
BEGIN
 IF p_xml IS NULL OR length(p_xml)>2000000 OR p_xml ~* '<!(DOCTYPE|ENTITY)' OR NOT xml_is_well_formed_document(p_xml) THEN RETURN NULL; END IF;
 doc:=xmlparse(document p_xml);
 chave:=(xpath('string('||prot||'/*[local-name()="chNFe"])',doc))[1]::text;
 status:=(xpath('string('||prot||'/*[local-name()="cStat"])',doc))[1]::text;
 IF status<>'100' OR chave !~ '^[0-9]{44}$' OR (xpath('string('||inf||'/@Id)',doc))[1]::text<>'NFe'||chave THEN RETURN NULL; END IF;
 emitted_at:=nullif((xpath('string('||inf||'/*[local-name()="ide"]/*[local-name()="dhEmi"])',doc))[1]::text,'')::timestamptz;
 IF emitted_at IS NULL THEN RETURN NULL; END IF;
 IF substring(chave from 7 for 14) IS DISTINCT FROM (xpath('string('||inf||'/*[local-name()="emit"]/*[local-name()="CNPJ"])',doc))[1]::text THEN RETURN NULL; END IF;
 total:=inf||'/*[local-name()="total"]/*[local-name()="IBSCBSTot"]';
 ibs:=coalesce(nullif((xpath('string('||total||'/*[local-name()="gIBS"]/*[local-name()="vIBS"])',doc))[1]::text,'')::numeric,0);
 cbs:=coalesce(nullif((xpath('string('||total||'/*[local-name()="gCBS"]/*[local-name()="vCBS"])',doc))[1]::text,'')::numeric,0);
 RETURN jsonb_build_object(
  'key',chave,'valid',true,
  'hasGroup',cardinality(xpath(total,doc))>0,
  'issuedAt',(xpath('string('||inf||'/*[local-name()="ide"]/*[local-name()="dhEmi"])',doc))[1]::text,
  'purpose',nullif((xpath('string('||inf||'/*[local-name()="ide"]/*[local-name()="finNFe"])',doc))[1]::text,'')::integer,
  'direction',(xpath('string('||inf||'/*[local-name()="ide"]/*[local-name()="tpNF"])',doc))[1]::text,
  'creditType',(xpath('string('||inf||'/*[local-name()="ide"]/*[local-name()="tpNFCredito"])',doc))[1]::text,
  'debitType',(xpath('string('||inf||'/*[local-name()="ide"]/*[local-name()="tpNFDebito"])',doc))[1]::text,
  'environment',nullif((xpath('string('||inf||'/*[local-name()="ide"]/*[local-name()="tpAmb"])',doc))[1]::text,'')::integer,
  'ibs',ibs,'cbs',cbs,
  'ibsSn',coalesce(nullif((xpath('string('||total||'/*[local-name()="gTribSN"]/*[local-name()="vIBSSN"])',doc))[1]::text,'')::numeric,0),
  'cbsSn',coalesce(nullif((xpath('string('||total||'/*[local-name()="gTribSN"]/*[local-name()="vCBSSN"])',doc))[1]::text,'')::numeric,0),
  'issuer',(xpath('string('||inf||'/*[local-name()="emit"]/*[local-name()="CNPJ"])',doc))[1]::text,
  'recipient',(xpath('string('||inf||'/*[local-name()="dest"]/*[local-name()="CNPJ"])',doc))[1]::text
 );
EXCEPTION WHEN OTHERS THEN RETURN NULL; -- XML inválido vira pendência, nunca crédito zero presumido.
END $$;
REVOKE ALL ON FUNCTION public.fiscal_goods_rtc_xml(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fiscal_goods_rtc_xml(text) TO authenticated,service_role;

-- Somente leitura, sem SECURITY DEFINER. RLS de todas as fontes permanece ativa.
CREATE OR REPLACE FUNCTION public.fiscal_goods_assessment(p_month date,p_environment integer DEFAULT 1,p_fiscal_config_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE company uuid:=public.get_user_company_id((SELECT auth.uid())); issuer uuid; cnpj text; result jsonb;
BEGIN
 IF company IS NULL OR public.fiscal_can_emit_goods() IS DISTINCT FROM true THEN RAISE EXCEPTION 'Acesso fiscal não autorizado.' USING ERRCODE='42501'; END IF;
 IF p_month IS NULL OR p_environment IS NULL OR p_environment NOT IN (1,2) THEN RAISE EXCEPTION 'Informe mês e ambiente válidos.'; END IF;
 SELECT f.id,regexp_replace(coalesce(CASE WHEN f.is_default THEN c.cnpj ELSE f.cnpj END,''),'[^0-9]','','g') INTO issuer,cnpj
 FROM public.company_fiscal_settings f JOIN public.companies c ON c.id=f.company_id
 WHERE f.company_id=company AND (p_fiscal_config_id IS NULL OR f.id=p_fiscal_config_id)
 ORDER BY f.is_default DESC,f.created_at,f.id LIMIT 1;
 IF issuer IS NULL THEN RETURN jsonb_build_object('groups','[]'::jsonb); END IF;
 WITH documents AS (
  SELECT 'emitida'::text origin, CASE WHEN d.ibscbs_facts->>'key'=d.access_key AND d.ibscbs_facts->>'issuer'=cnpj AND (d.ibscbs_facts->>'environment')::integer=p_environment THEN d.ibscbs_facts ELSE NULL END facts
  FROM public.nfe_documents d WHERE d.company_id=company AND d.fiscal_config_id=issuer AND d.status='authorized' AND d.official_status='autorizada' AND d.environment=p_environment
   AND coalesce(nullif(d.ibscbs_facts->>'issuedAt','')::timestamptz,nullif(d.snapshot#>>'{invoice,issue_date}','')::timestamptz,d.authorized_at,d.created_at) >= date_trunc('month',p_month::timestamp) AT TIME ZONE 'America/Sao_Paulo'
   AND coalesce(nullif(d.ibscbs_facts->>'issuedAt','')::timestamptz,nullif(d.snapshot#>>'{invoice,issue_date}','')::timestamptz,d.authorized_at,d.created_at) < (date_trunc('month',p_month::timestamp)+interval '1 month') AT TIME ZONE 'America/Sao_Paulo'
  UNION ALL
  SELECT 'emitida',CASE WHEN d.ibscbs_facts->>'key'=d.access_key AND d.ibscbs_facts->>'issuer'=cnpj AND (d.ibscbs_facts->>'environment')::integer=p_environment THEN d.ibscbs_facts ELSE NULL END FROM public.nfce_documents d WHERE d.company_id=company AND d.fiscal_config_id=issuer AND d.status='authorized' AND d.official_status='autorizada' AND d.environment=p_environment
   AND coalesce(nullif(d.ibscbs_facts->>'issuedAt','')::timestamptz,nullif(d.snapshot#>>'{invoice,issue_date}','')::timestamptz,d.authorized_at,d.created_at) >= date_trunc('month',p_month::timestamp) AT TIME ZONE 'America/Sao_Paulo'
   AND coalesce(nullif(d.ibscbs_facts->>'issuedAt','')::timestamptz,nullif(d.snapshot#>>'{invoice,issue_date}','')::timestamptz,d.authorized_at,d.created_at) < (date_trunc('month',p_month::timestamp)+interval '1 month') AT TIME ZONE 'America/Sao_Paulo'
  UNION ALL
  SELECT 'recebida',public.fiscal_goods_rtc_xml(d.xml_content) FROM public.inbound_nfe d
  WHERE d.company_id=company AND d.fiscal_config_id=issuer AND d.situacao_sefaz='autorizada' AND d.manifestacao IS DISTINCT FROM 'desconhecimento' AND d.manifestacao IS DISTINCT FROM 'nao_realizada'
   AND d.data_emissao >= date_trunc('month',p_month::timestamp) AT TIME ZONE 'America/Sao_Paulo'
   AND d.data_emissao < (date_trunc('month',p_month::timestamp)+interval '1 month') AT TIME ZONE 'America/Sao_Paulo'
   AND NOT EXISTS(SELECT 1 FROM public.nfe_documents n WHERE n.company_id=company AND n.fiscal_config_id=issuer AND n.access_key=d.chave)
 ), filtered AS (
  SELECT origin,CASE WHEN origin='recebida' AND (facts->>'recipient' IS DISTINCT FROM cnpj OR (facts->>'environment')::integer IS DISTINCT FROM p_environment) THEN NULL ELSE facts END facts FROM documents WHERE origin='emitida' OR facts IS NULL OR (facts->>'environment')::integer=p_environment
 ), groups AS (
  SELECT origin,facts->>'valid' valid,facts->>'hasGroup' has_group,facts->>'purpose' purpose,facts->>'direction' direction,facts->>'creditType' credit_type,facts->>'debitType' debit_type,
   count(*) quantity,sum(coalesce((facts->>'ibs')::numeric,0)) ibs,sum(coalesce((facts->>'cbs')::numeric,0)) cbs,sum(coalesce((facts->>'ibsSn')::numeric,0)) ibs_sn,sum(coalesce((facts->>'cbsSn')::numeric,0)) cbs_sn
  FROM filtered GROUP BY 1,2,3,4,5,6,7
 ) SELECT jsonb_build_object('issuer',issuer,'groups',coalesce(jsonb_agg(to_jsonb(groups)),'[]'::jsonb)) INTO result FROM groups;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.fiscal_goods_assessment(date,integer,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fiscal_goods_assessment(date,integer,uuid) TO authenticated;

COMMIT;
