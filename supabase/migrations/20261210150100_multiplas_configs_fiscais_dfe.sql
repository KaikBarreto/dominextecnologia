-- Múltiplas configurações fiscais — DF-e (notas recebidas) POR EMITENTE.
--
-- Plano: docs/planos/2026-12-10-multiplas-configuracoes-fiscais.md
-- Depende de: 20261210150000 (M1: fiscal_config_id em dfe_sync_state/inbound_*,
--             resolve_fiscal_config_id). Tem de entrar ANTES da M2
--             (20261210160000), cuja guarda recusa função com
--             `ON CONFLICT (company_id, tipo)` em dfe_sync_state.
--
-- O QUE MUDA
--   * dfe_sync_claim / dfe_sync_concluir / dfe_sync_falhar: o cursor NSU e a
--     janela anti-656 passam a ser por (empresa, EMITENTE, tipo) — na SEFAZ e
--     no ADN o bloqueio é por CNPJ. Novo parâmetro `p_fiscal_config_id uuid
--     DEFAULT NULL` (NULL = principal, via resolve_fiscal_config_id; de outra
--     empresa = erro 23514).
--   * dfe_upsert_inbound_nfe / dfe_upsert_inbound_nfse: carimbam o emitente que
--     recebeu a nota. Em conflito, a nota mantém o primeiro emitente.
--   * INSERT em dfe_sync_state usa `ON CONFLICT DO NOTHING` SEM ALVO (precedido
--     de NOT EXISTS pelo filtro novo): funciona com a unicidade por empresa
--     (antes da M2) e com a por emitente (depois).
--
-- COMPATIBILIDADE: o parâmetro novo tem DEFAULT e fica no fim. Edge antiga
-- (sem o parâmetro) e edge nova sem o parâmetro (emitente principal) chamam a
-- mesma função e obtêm o comportamento de sempre. Assinatura muda → DROP da
-- antiga + CREATE da nova, com os mesmos GRANTs (só service_role).
--
-- ROLLBACK: recriar as funções a partir de 20260924170000/20260924191000
-- (DROP das assinaturas novas antes). Dados não são tocados.

BEGIN;

SET LOCAL lock_timeout = '15s';

DROP FUNCTION IF EXISTS public.dfe_sync_claim(uuid, text, integer);
DROP FUNCTION IF EXISTS public.dfe_sync_concluir(uuid, text, text, text, text, integer, integer, integer, integer);
DROP FUNCTION IF EXISTS public.dfe_sync_falhar(uuid, text, text, text, text, integer);
DROP FUNCTION IF EXISTS public.dfe_upsert_inbound_nfe(uuid, jsonb);
DROP FUNCTION IF EXISTS public.dfe_upsert_inbound_nfse(uuid, jsonb, jsonb);

CREATE FUNCTION public.dfe_sync_claim(
  p_company_id     uuid,
  p_tipo           text,
  p_espera_minutos integer DEFAULT 65,
  p_fiscal_config_id uuid  DEFAULT NULL
)
RETURNS TABLE (
  claimed              boolean,
  ultimo_nsu           text,
  max_nsu              text,
  proxima_consulta_em  timestamptz,
  ciclos_sem_documento integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_espera integer := GREATEST(COALESCE(p_espera_minutos, 65), 1);
  v_config uuid;
BEGIN
  IF p_company_id IS NULL OR p_tipo IS NULL THEN
    RAISE EXCEPTION 'dfe_sync_claim: empresa e tipo sao obrigatorios'
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  -- Emitente: NULL = principal; de outra empresa = erro (23514).
  v_config := public.resolve_fiscal_config_id(p_company_id, p_fiscal_config_id);

  -- A linha nasce LIBERADA (proxima_consulta_em DEFAULT now()): empresa que
  -- acabou de ligar o opt-in sincroniza na hora, sem esperar uma janela.
  -- ON CONFLICT SEM ALVO: vale com a unicidade antiga (company_id, tipo) e
  -- com a nova (company_id, fiscal_config_id, tipo) da M2.
  IF NOT EXISTS (
    SELECT 1 FROM public.dfe_sync_state s
     WHERE s.company_id = p_company_id
       AND s.fiscal_config_id IS NOT DISTINCT FROM v_config
       AND s.tipo = p_tipo
  ) THEN
    INSERT INTO public.dfe_sync_state (company_id, fiscal_config_id, tipo)
    VALUES (p_company_id, v_config, p_tipo)
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN QUERY
  WITH tomada AS (
    UPDATE public.dfe_sync_state s
       SET ultima_consulta_em  = now(),
           proxima_consulta_em = now() + make_interval(mins => v_espera),
           updated_at          = now()
     WHERE s.company_id = p_company_id
       AND s.fiscal_config_id IS NOT DISTINCT FROM v_config
       AND s.tipo       = p_tipo
       AND s.proxima_consulta_em <= now()
    RETURNING s.ultimo_nsu, s.max_nsu, s.proxima_consulta_em, s.ciclos_sem_documento
  )
  SELECT true, t.ultimo_nsu, t.max_nsu, t.proxima_consulta_em, t.ciclos_sem_documento
    FROM tomada t
  UNION ALL
  -- Não deu pra tomar: devolve o estado atual pra tela poder dizer QUANDO volta.
  SELECT false, s.ultimo_nsu, s.max_nsu, s.proxima_consulta_em, s.ciclos_sem_documento
    FROM public.dfe_sync_state s
   WHERE s.company_id = p_company_id
     AND s.fiscal_config_id IS NOT DISTINCT FROM v_config
     AND s.tipo       = p_tipo
     AND NOT EXISTS (SELECT 1 FROM tomada);
END;
$fn$;

CREATE FUNCTION public.dfe_sync_concluir(
  p_company_id            uuid,
  p_tipo                  text,
  p_ult_nsu               text,
  p_max_nsu               text,
  p_cstat                 text,
  p_documentos            integer,
  p_espera_minutos        integer DEFAULT 65,
  p_ciclos_ate_ocioso     integer DEFAULT 24,
  p_espera_ociosa_minutos integer DEFAULT 240,
  p_fiscal_config_id      uuid    DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_config uuid := public.resolve_fiscal_config_id(p_company_id, p_fiscal_config_id);
BEGIN
  UPDATE public.dfe_sync_state s
     SET ultimo_nsu = CASE
           WHEN p_ult_nsu ~ '^[0-9]{1,15}$'
                AND (s.ultimo_nsu IS NULL OR p_ult_nsu::bigint > s.ultimo_nsu::bigint)
             THEN lpad(p_ult_nsu, 15, '0')
           ELSE s.ultimo_nsu
         END,
         max_nsu = CASE
           WHEN p_max_nsu ~ '^[0-9]{1,15}$' THEN lpad(p_max_nsu, 15, '0')
           ELSE s.max_nsu
         END,
         ultimo_cstat           = COALESCE(NULLIF(btrim(p_cstat), ''), s.ultimo_cstat),
         documentos_ultimo_lote = COALESCE(p_documentos, 0),
         ciclos_sem_documento   = CASE
           WHEN COALESCE(p_documentos, 0) > 0 THEN 0
           ELSE s.ciclos_sem_documento + 1
         END,
         -- Ciclo que deu certo limpa o erro anterior: erro velho na tela depois
         -- de a coisa voltar a funcionar é pior que nenhum erro.
         ultimo_erro    = NULL,
         ultimo_erro_em = NULL,
         proxima_consulta_em = now() + make_interval(mins => CASE
           -- Fila passiva e vazia há muito tempo (~26h): alarga a espera em vez
           -- de bater de hora em hora à toa. Nota nova reseta o contador.
           WHEN COALESCE(p_documentos, 0) = 0
                AND s.ciclos_sem_documento + 1 >= GREATEST(COALESCE(p_ciclos_ate_ocioso, 24), 1)
             THEN GREATEST(COALESCE(p_espera_ociosa_minutos, 240), COALESCE(p_espera_minutos, 65))
           ELSE GREATEST(COALESCE(p_espera_minutos, 65), 1)
         END),
         updated_at = now()
   WHERE s.company_id = p_company_id
     AND s.fiscal_config_id IS NOT DISTINCT FROM v_config
     AND s.tipo       = p_tipo;
END;
$fn$;

CREATE FUNCTION public.dfe_sync_falhar(
  p_company_id     uuid,
  p_tipo           text,
  p_cstat          text,
  p_erro           text,
  p_max_nsu        text    DEFAULT NULL,
  p_espera_minutos integer DEFAULT 65,
  p_fiscal_config_id uuid  DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_config uuid := public.resolve_fiscal_config_id(p_company_id, p_fiscal_config_id);
BEGIN
  -- A linha pode não existir se a falha veio antes do claim (config incompleta).
  -- ON CONFLICT SEM ALVO: vale antes e depois da M2.
  IF NOT EXISTS (
    SELECT 1 FROM public.dfe_sync_state s
     WHERE s.company_id = p_company_id
       AND s.fiscal_config_id IS NOT DISTINCT FROM v_config
       AND s.tipo = p_tipo
  ) THEN
    INSERT INTO public.dfe_sync_state (company_id, fiscal_config_id, tipo)
    VALUES (p_company_id, v_config, p_tipo)
    ON CONFLICT DO NOTHING;
  END IF;

  UPDATE public.dfe_sync_state s
     SET ultimo_erro    = left(COALESCE(NULLIF(btrim(p_erro), ''), 'falha nao identificada'), 500),
         ultimo_erro_em = now(),
         ultimo_cstat   = COALESCE(NULLIF(btrim(p_cstat), ''), s.ultimo_cstat),
         -- maxNsu do 656 é DIAGNÓSTICO (mede o quanto a fila anda), nunca
         -- cursor. Ver o porquê em dfe-sync-core.ts#tratarFalha.
         max_nsu = CASE
           WHEN p_max_nsu ~ '^[0-9]{1,15}$' THEN lpad(p_max_nsu, 15, '0')
           ELSE s.max_nsu
         END,
         proxima_consulta_em = GREATEST(
           s.proxima_consulta_em,
           now() + make_interval(mins => GREATEST(COALESCE(p_espera_minutos, 65), 1))
         ),
         updated_at = now()
   WHERE s.company_id = p_company_id
     AND s.fiscal_config_id IS NOT DISTINCT FROM v_config
     AND s.tipo       = p_tipo;
END;
$fn$;

CREATE FUNCTION public.dfe_upsert_inbound_nfe(
  p_company_id       uuid,
  p_documentos       jsonb,
  p_fiscal_config_id uuid DEFAULT NULL
)
RETURNS TABLE (novas integer, total integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_novas  integer := 0;
  v_total  integer := 0;
  v_config uuid;
BEGIN
  IF p_company_id IS NULL
     OR p_documentos IS NULL
     OR jsonb_typeof(p_documentos) <> 'array' THEN
    novas := 0; total := 0;
    RETURN NEXT;
    RETURN;
  END IF;

  -- Emitente (destinatário) que recebeu as notas. NULL = principal.
  v_config := public.resolve_fiscal_config_id(p_company_id, p_fiscal_config_id);

  WITH entrada AS (
    SELECT * FROM jsonb_to_recordset(p_documentos) AS d(
      chave          text,
      origem         text,
      nsu            text,
      numero         integer,
      serie          integer,
      emitente_cnpj  text,
      emitente_nome  text,
      valor          numeric,
      data_emissao   timestamptz,
      natureza       text,
      cfop_principal text,
      fin_nfe        smallint,
      ref_nfe_key    text,
      situacao_sefaz text,
      xml_content    text,
      resumo         boolean
    )
  ),
  -- Deduplicar DENTRO do lote: ON CONFLICT DO UPDATE não tolera a mesma chave
  -- duas vezes no mesmo comando ("cannot affect row a second time"). Entre
  -- duplicatas, fica a que tem XML — a mais completa.
  unicos AS (
    SELECT DISTINCT ON (e.chave) e.*
      FROM entrada e
     WHERE e.chave ~ '^[0-9]{44}$'
     ORDER BY e.chave, (e.xml_content IS NOT NULL) DESC, e.nsu DESC NULLS LAST
  ),
  gravados AS (
    INSERT INTO public.inbound_nfe AS t (
      company_id, fiscal_config_id, chave, origem, nsu, numero, serie,
      emitente_cnpj, emitente_nome, valor, data_emissao, natureza,
      cfop_principal, fin_nfe, ref_nfe_key, situacao_sefaz, xml_content, resumo
    )
    SELECT
      p_company_id,
      v_config,
      u.chave,
      COALESCE(NULLIF(btrim(u.origem), ''), 'dfe'),
      u.nsu, u.numero, u.serie,
      u.emitente_cnpj, u.emitente_nome, u.valor, u.data_emissao, u.natureza,
      u.cfop_principal, u.fin_nfe, u.ref_nfe_key, u.situacao_sefaz,
      u.xml_content,
      COALESCE(u.resumo, u.xml_content IS NULL)
      FROM unicos u
    ON CONFLICT (company_id, chave) DO UPDATE SET
      -- A nota fica com o PRIMEIRO emitente que a recebeu (a manifestação usa
      -- o certificado dele). Só adota o emitente quando a linha não tinha.
      fiscal_config_id = COALESCE(t.fiscal_config_id, EXCLUDED.fiscal_config_id),
      nsu            = COALESCE(EXCLUDED.nsu,            t.nsu),
      numero         = COALESCE(EXCLUDED.numero,         t.numero),
      serie          = COALESCE(EXCLUDED.serie,          t.serie),
      emitente_cnpj  = COALESCE(EXCLUDED.emitente_cnpj,  t.emitente_cnpj),
      emitente_nome  = COALESCE(EXCLUDED.emitente_nome,  t.emitente_nome),
      valor          = COALESCE(EXCLUDED.valor,          t.valor),
      data_emissao   = COALESCE(EXCLUDED.data_emissao,   t.data_emissao),
      natureza       = COALESCE(EXCLUDED.natureza,       t.natureza),
      cfop_principal = COALESCE(EXCLUDED.cfop_principal, t.cfop_principal),
      fin_nfe        = COALESCE(EXCLUDED.fin_nfe,        t.fin_nfe),
      ref_nfe_key    = COALESCE(EXCLUDED.ref_nfe_key,    t.ref_nfe_key),
      situacao_sefaz = COALESCE(EXCLUDED.situacao_sefaz, t.situacao_sefaz),
      xml_content    = COALESCE(EXCLUDED.xml_content,    t.xml_content),
      resumo         = (COALESCE(EXCLUDED.xml_content, t.xml_content) IS NULL),
      updated_at     = now()
    -- xmax = 0 no RETURNING distingue INSERT de UPDATE. É o que faz o "N notas
    -- novas" da tela ser verdade em vez de contar o lote inteiro.
    RETURNING (xmax = 0) AS inserida
  )
  SELECT COALESCE(count(*) FILTER (WHERE g.inserida), 0)::integer,
         COALESCE(count(*), 0)::integer
    INTO v_novas, v_total
    FROM gravados g;

  novas := COALESCE(v_novas, 0);
  total := COALESCE(v_total, 0);
  RETURN NEXT;
END;
$fn$;

CREATE FUNCTION public.dfe_upsert_inbound_nfse(
  p_company_id uuid,
  p_documentos jsonb,
  p_eventos    jsonb DEFAULT '[]'::jsonb,
  p_fiscal_config_id uuid DEFAULT NULL
)
RETURNS TABLE (
  novas             integer,
  total             integer,
  eventos_aplicados integer,
  eventos_ignorados integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_novas    integer := 0;
  v_total    integer := 0;
  v_ev_ok    integer := 0;
  v_ev_total integer := 0;
  v_config   uuid;
BEGIN
  IF p_company_id IS NULL THEN
    novas := 0; total := 0; eventos_aplicados := 0; eventos_ignorados := 0;
    RETURN NEXT;
    RETURN;
  END IF;

  -- Emitente (tomador) que recebeu as notas. NULL = principal.
  v_config := public.resolve_fiscal_config_id(p_company_id, p_fiscal_config_id);

  -- ---- Documentos ---------------------------------------------------------
  IF p_documentos IS NOT NULL AND jsonb_typeof(p_documentos) = 'array' THEN
    WITH entrada AS (
      SELECT * FROM jsonb_to_recordset(p_documentos) AS d(
        chave_acesso                text,
        numero                      text,
        serie                       text,
        codigo_verificacao          text,
        municipio_incidencia_ibge   text,
        -- ⚠️ DATAS ENTRAM COMO TEXTO, DE PROPÓSITO. Declarar `timestamptz` aqui
        -- faria o CAST acontecer na varredura do jsonb, e um único valor
        -- malformado vindo do XML do governo abortaria o lote INTEIRO. Como a
        -- RPC falhando impede o cursor de avançar, a rodada seguinte pediria a
        -- MESMA página e falharia igual: pílula envenenada, de hora em hora,
        -- para sempre. Com texto + regex, o valor ruim vira NULL e as outras
        -- notas do lote entram.
        data_emissao                text,
        competencia                 text,
        valor_servico               numeric,
        valor_liquido               numeric,
        valor_iss                   numeric,
        iss_retido                  boolean,
        prestador_documento         text,
        prestador_nome              text,
        prestador_im                text,
        prestador_municipio_ibge    text,
        tomador_documento           text,
        tomador_nome                text,
        codigo_tributacao_nacional  text,
        codigo_tributacao_municipal text,
        discriminacao               text,
        situacao                    text,
        xml_content                 text,
        resumo                      boolean,
        origem_ref                  text,
        nsu                         text
      )
    ),
    -- Saneamento ANTES do INSERT. Uma CHECK violada aqui abortaria o lote
    -- INTEIRO depois de o cursor já ter andado do lado do governo — e a rodada
    -- seguinte não traria esses NSU de volta. Documento malformado é
    -- DESCARTADO (uma linha), nunca derruba os outros.
    saneado AS (
      SELECT
        CASE WHEN e.chave_acesso ~ '^[0-9]{50}$' THEN e.chave_acesso END AS chave_acesso,
        NULLIF(btrim(e.numero), '')                     AS numero,
        NULLIF(btrim(e.serie), '')                      AS serie,
        NULLIF(btrim(e.codigo_verificacao), '')         AS codigo_verificacao,
        NULLIF(btrim(e.municipio_incidencia_ibge), '')  AS municipio_incidencia_ibge,
        -- Só o que TEM FORMA de data ISO é convertido; o resto vira NULL
        -- ("não sabemos quando"), que é honesto e não derruba o lote.
        CASE
          WHEN e.data_emissao ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}([T ][0-9]{2}:[0-9]{2}.*)?$'
            THEN e.data_emissao::timestamptz
        END AS data_emissao,
        CASE
          WHEN e.competencia ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN e.competencia::date
          -- dCompet as vezes chega so com ano-mes. Primeiro dia do mes e a
          -- leitura certa: competencia e MES, nao dia.
          WHEN e.competencia ~ '^[0-9]{4}-[0-9]{2}$' THEN (e.competencia || '-01')::date
        END AS competencia,
        e.valor_servico, e.valor_liquido, e.valor_iss,
        e.iss_retido,
        NULLIF(btrim(e.prestador_documento), '')        AS prestador_documento,
        NULLIF(btrim(e.prestador_nome), '')             AS prestador_nome,
        NULLIF(btrim(e.prestador_im), '')               AS prestador_im,
        NULLIF(btrim(e.prestador_municipio_ibge), '')   AS prestador_municipio_ibge,
        NULLIF(btrim(e.tomador_documento), '')          AS tomador_documento,
        NULLIF(btrim(e.tomador_nome), '')               AS tomador_nome,
        NULLIF(btrim(e.codigo_tributacao_nacional), '') AS codigo_tributacao_nacional,
        NULLIF(btrim(e.codigo_tributacao_municipal), '') AS codigo_tributacao_municipal,
        NULLIF(btrim(e.discriminacao), '')              AS discriminacao,
        CASE
          WHEN btrim(lower(e.situacao)) IN ('autorizada', 'cancelada', 'substituida')
            THEN btrim(lower(e.situacao))
          ELSE 'autorizada'
        END                                             AS situacao,
        NULLIF(btrim(e.xml_content), '')                AS xml_content,
        NULLIF(btrim(e.origem_ref), '')                 AS origem_ref,
        CASE WHEN e.nsu ~ '^[0-9]{1,15}$' THEN e.nsu END AS nsu
        FROM entrada e
    ),
    -- ⚠️ ESPELHO DA COLUNA GERADA `inbound_nfse.chave_natural`. Se aquela
    -- expressão mudar, ESTA TEM QUE MUDAR JUNTO — senão a deduplicação do lote
    -- deixa de casar com o alvo do ON CONFLICT e o comando estoura com
    -- "cannot affect row a second time".
    identificado AS (
      SELECT s.*,
             COALESCE(
               NULLIF(btrim(s.chave_acesso), ''),
               'MUN:' || COALESCE(NULLIF(btrim(s.municipio_incidencia_ibge), ''), '?') ||
               '|PRE:' || COALESCE(NULLIF(btrim(s.prestador_documento), ''), '?') ||
               '|SER:' || COALESCE(NULLIF(btrim(s.serie), ''), '?') ||
               '|NUM:' || COALESCE(NULLIF(btrim(s.numero), ''), '?')
             ) AS chave_natural
        FROM saneado s
       -- Mesma condição da CONSTRAINT inbound_nfse_identidade_check: sem
       -- identidade, duas notas diferentes virariam a MESMA chave_natural
       -- ('MUN:?|PRE:?|SER:?|NUM:?') e uma sobrescreveria a outra.
       WHERE s.chave_acesso IS NOT NULL
          OR (s.prestador_documento IS NOT NULL AND s.numero IS NOT NULL)
    ),
    -- Entre duplicatas do MESMO lote fica a mais completa (a que tem XML).
    unicos AS (
      SELECT DISTINCT ON (i.chave_natural) i.*
        FROM identificado i
       ORDER BY i.chave_natural, (i.xml_content IS NOT NULL) DESC, i.nsu DESC NULLS LAST
    ),
    gravados AS (
      INSERT INTO public.inbound_nfse AS t (
        company_id, fiscal_config_id, origem, origem_ref, nsu,
        chave_acesso, numero, serie, codigo_verificacao, municipio_incidencia_ibge,
        data_emissao, competencia, valor_servico, valor_liquido, valor_iss, iss_retido,
        prestador_documento, prestador_nome, prestador_im, prestador_municipio_ibge,
        tomador_documento, tomador_nome,
        codigo_tributacao_nacional, codigo_tributacao_municipal, discriminacao,
        situacao, xml_content, resumo
      )
      SELECT
        p_company_id, v_config, 'dfe', u.origem_ref, u.nsu,
        u.chave_acesso, u.numero, u.serie, u.codigo_verificacao, u.municipio_incidencia_ibge,
        u.data_emissao, u.competencia, u.valor_servico, u.valor_liquido, u.valor_iss,
        -- Tri-estado preservado: NULL entra como NULL ("não informado").
        u.iss_retido,
        u.prestador_documento, u.prestador_nome, u.prestador_im, u.prestador_municipio_ibge,
        u.tomador_documento, u.tomador_nome,
        u.codigo_tributacao_nacional, u.codigo_tributacao_municipal, u.discriminacao,
        u.situacao, u.xml_content,
        -- `resumo` é DERIVADO, nunca copiado do fio: se o XML veio, não é resumo.
        COALESCE(u.resumo, u.xml_content IS NULL)
        FROM unicos u
      ON CONFLICT (company_id, chave_natural) DO UPDATE SET
        fiscal_config_id            = COALESCE(t.fiscal_config_id,            EXCLUDED.fiscal_config_id),
        origem_ref                  = COALESCE(EXCLUDED.origem_ref,                  t.origem_ref),
        nsu                         = COALESCE(EXCLUDED.nsu,                         t.nsu),
        chave_acesso                = COALESCE(EXCLUDED.chave_acesso,                t.chave_acesso),
        numero                      = COALESCE(EXCLUDED.numero,                      t.numero),
        serie                       = COALESCE(EXCLUDED.serie,                       t.serie),
        codigo_verificacao          = COALESCE(EXCLUDED.codigo_verificacao,          t.codigo_verificacao),
        municipio_incidencia_ibge   = COALESCE(EXCLUDED.municipio_incidencia_ibge,   t.municipio_incidencia_ibge),
        data_emissao                = COALESCE(EXCLUDED.data_emissao,                t.data_emissao),
        competencia                 = COALESCE(EXCLUDED.competencia,                 t.competencia),
        valor_servico               = COALESCE(EXCLUDED.valor_servico,               t.valor_servico),
        valor_liquido               = COALESCE(EXCLUDED.valor_liquido,               t.valor_liquido),
        valor_iss                   = COALESCE(EXCLUDED.valor_iss,                   t.valor_iss),
        -- ⚠️ NÃO é `EXCLUDED.iss_retido` puro: um lote posterior sem o campo
        -- apagaria a retenção já conhecida e o cliente pagaria o prestador a
        -- mais. "Não informado" nunca sobrescreve "informado".
        iss_retido                  = COALESCE(EXCLUDED.iss_retido,                  t.iss_retido),
        prestador_documento         = COALESCE(EXCLUDED.prestador_documento,         t.prestador_documento),
        prestador_nome              = COALESCE(EXCLUDED.prestador_nome,              t.prestador_nome),
        prestador_im                = COALESCE(EXCLUDED.prestador_im,                t.prestador_im),
        prestador_municipio_ibge    = COALESCE(EXCLUDED.prestador_municipio_ibge,    t.prestador_municipio_ibge),
        tomador_documento           = COALESCE(EXCLUDED.tomador_documento,           t.tomador_documento),
        tomador_nome                = COALESCE(EXCLUDED.tomador_nome,                t.tomador_nome),
        codigo_tributacao_nacional  = COALESCE(EXCLUDED.codigo_tributacao_nacional,  t.codigo_tributacao_nacional),
        codigo_tributacao_municipal = COALESCE(EXCLUDED.codigo_tributacao_municipal, t.codigo_tributacao_municipal),
        discriminacao               = COALESCE(EXCLUDED.discriminacao,               t.discriminacao),
        -- Cancelada/substituída são TERMINAIS. O feed reapresenta a nota como
        -- 'autorizada' (é o default da coluna, e o documento original não muda),
        -- e aceitar isso RESSUSCITARIA uma nota que o governo já derrubou.
        situacao                    = CASE
          WHEN t.situacao IN ('cancelada', 'substituida') THEN t.situacao
          ELSE EXCLUDED.situacao
        END,
        xml_content                 = COALESCE(EXCLUDED.xml_content,                 t.xml_content),
        resumo                      = (COALESCE(EXCLUDED.xml_content, t.xml_content) IS NULL),
        updated_at                  = now()
      -- xmax = 0 distingue INSERT de UPDATE: é o que faz o "N notas novas" da
      -- tela ser verdade em vez de contar o lote inteiro.
      RETURNING (xmax = 0) AS inserida
    )
    SELECT COALESCE(count(*) FILTER (WHERE g.inserida), 0)::integer,
           COALESCE(count(*), 0)::integer
      INTO v_novas, v_total
      FROM gravados g;
  END IF;

  -- ---- Eventos (cancelamento / substituição) ------------------------------
  -- ⚠️ UPDATE PURO, SEM INSERT. Ver o motivo 1 do cabeçalho: evento cuja nota
  -- não está no acervo é IGNORADO EM SILÊNCIO. Não é erro, não é aviso — é o
  -- caso normal de quem ligou o opt-in depois da nota ter circulado.
  IF p_eventos IS NOT NULL AND jsonb_typeof(p_eventos) = 'array' THEN
    v_ev_total := jsonb_array_length(p_eventos);

    WITH entrada AS (
      SELECT * FROM jsonb_to_recordset(p_eventos) AS e(
        chave_acesso      text,
        situacao          text,
        -- Texto pelo mesmo motivo das datas do documento: data malformada num
        -- evento não pode derrubar o cancelamento dos outros.
        data_cancelamento text,
        chave_substituta  text
      )
    ),
    valido AS (
      SELECT DISTINCT ON (e.chave_acesso)
             e.chave_acesso,
             btrim(lower(e.situacao)) AS situacao,
             CASE
               WHEN e.data_cancelamento ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}([T ][0-9]{2}:[0-9]{2}.*)?$'
                 THEN e.data_cancelamento::timestamptz
             END AS data_cancelamento,
             CASE WHEN e.chave_substituta ~ '^[0-9]{50}$' THEN e.chave_substituta END AS chave_substituta
        FROM entrada e
       WHERE e.chave_acesso ~ '^[0-9]{50}$'
         -- Só evento que MUDA A SITUAÇÃO entra. Qualquer outro tipo que o feed
         -- traga é ruído pra esta tabela.
         AND btrim(lower(e.situacao)) IN ('cancelada', 'substituida')
       ORDER BY e.chave_acesso, e.data_cancelamento DESC NULLS LAST
    ),
    aplicados AS (
      UPDATE public.inbound_nfse t
         SET situacao          = v.situacao,
             data_cancelamento = COALESCE(v.data_cancelamento, t.data_cancelamento, now()),
             chave_substituta  = COALESCE(v.chave_substituta, t.chave_substituta),
             updated_at        = now()
        FROM valido v
       WHERE t.company_id    = p_company_id
         -- Casa por `chave_natural` (e não por `chave_acesso`) porque é ela que
         -- tem o índice único de (company_id, chave_natural) — e quando a nota
         -- veio do ADN as duas são o mesmo valor por construção.
         AND t.chave_natural = v.chave_acesso
      RETURNING 1
    )
    SELECT COALESCE(count(*), 0)::integer INTO v_ev_ok FROM aplicados;
  END IF;

  novas             := COALESCE(v_novas, 0);
  total             := COALESCE(v_total, 0);
  eventos_aplicados := COALESCE(v_ev_ok, 0);
  eventos_ignorados := GREATEST(COALESCE(v_ev_total, 0) - COALESCE(v_ev_ok, 0), 0);
  RETURN NEXT;
END;
$fn$;

COMMENT ON FUNCTION public.dfe_sync_claim(uuid, text, integer, uuid) IS
  'Reivindica UMA rodada de consulta de notas destinadas de UM emitente (p_fiscal_config_id; NULL = principal). Cria a linha de dfe_sync_state se faltar (ON CONFLICT sem alvo) e faz um UPDATE condicional atomico que marca ultima_consulta_em E JA PAGA a janela anti-656 inteira. Devolve claimed=false quando a janela ainda nao venceu. So quem RECEBEU resposta pode encurtar a janela (dfe_sync_concluir).';
COMMENT ON FUNCTION public.dfe_sync_concluir(uuid, text, text, text, text, integer, integer, integer, integer, uuid) IS
  'Fecha uma rodada BEM-SUCEDIDA de consulta de notas destinadas de UM emitente: grava o cursor (ultimo_nsu) INCLUSIVE quando a rodada foi parcial. Cursor CLAMPADO (nunca regride). Encurtar a janela so e permitido aqui.';
COMMENT ON FUNCTION public.dfe_sync_falhar(uuid, text, text, text, text, integer, uuid) IS
  'Registra a falha de uma rodada de consulta de notas destinadas de UM emitente. NUNCA encurta proxima_consulta_em e NUNCA avanca ultimo_nsu.';
COMMENT ON FUNCTION public.dfe_upsert_inbound_nfe(uuid, jsonb, uuid) IS
  'Ingestao idempotente de NF-e destinadas: upsert por (company_id, chave), merge por coluna (COALESCE). Carimba o emitente que recebeu (p_fiscal_config_id; NULL = principal); em conflito mantem o primeiro emitente. Devolve (novas, total).';
COMMENT ON FUNCTION public.dfe_upsert_inbound_nfse(uuid, jsonb, jsonb, uuid) IS
  'Ingestao idempotente de NFS-e RECEBIDAS por (company_id, chave_natural) + eventos na MESMA transacao. Evento sem nota nunca cria linha; iss_retido tri-estado; cancelada/substituida terminal. Carimba o emitente que recebeu (p_fiscal_config_id; NULL = principal).';

-- Privilégios: mesma régua de 20260924170000 §9 — só service_role.
DO $privilegios$
DECLARE
  v_fn text;
  v_fns text[] := ARRAY[
    'public.dfe_sync_claim(uuid, text, integer, uuid)',
    'public.dfe_sync_concluir(uuid, text, text, text, text, integer, integer, integer, integer, uuid)',
    'public.dfe_sync_falhar(uuid, text, text, text, text, integer, uuid)',
    'public.dfe_upsert_inbound_nfe(uuid, jsonb, uuid)',
    'public.dfe_upsert_inbound_nfse(uuid, jsonb, jsonb, uuid)'
  ];
BEGIN
  FOREACH v_fn IN ARRAY v_fns LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', v_fn);
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM anon, authenticated', v_fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', v_fn);
  END LOOP;
END
$privilegios$;

-- Guarda: uma versão de cada, nenhuma executável pelo cliente, e nenhuma com
-- alvo de conflito por empresa em dfe_sync_state.
DO $guard$
DECLARE
  v_nome text;
  v_qtd  integer;
BEGIN
  FOREACH v_nome IN ARRAY ARRAY[
    'dfe_sync_claim', 'dfe_sync_concluir', 'dfe_sync_falhar',
    'dfe_upsert_inbound_nfe', 'dfe_upsert_inbound_nfse'
  ] LOOP
    SELECT count(*) INTO v_qtd
      FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = v_nome;
    IF v_qtd <> 1 THEN
      RAISE EXCEPTION '% deveria ter 1 versao (encontradas %).', v_nome, v_qtd;
    END IF;

    SELECT count(*) INTO v_qtd
      FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = v_nome
       AND (has_function_privilege('anon', p.oid, 'EXECUTE')
            OR has_function_privilege('authenticated', p.oid, 'EXECUTE')
            OR pg_get_functiondef(p.oid) ~* 'ON CONFLICT \(company_id, ?tipo\)');
    IF v_qtd <> 0 THEN
      RAISE EXCEPTION '% exposta ao cliente ou ainda com alvo de conflito por empresa.', v_nome;
    END IF;
  END LOOP;
END
$guard$;

COMMIT;
