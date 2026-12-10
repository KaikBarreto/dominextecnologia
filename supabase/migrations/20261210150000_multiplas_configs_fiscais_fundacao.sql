-- Múltiplas configurações fiscais (emitir por mais de um CNPJ) — M1: fundação.
--
-- Plano: docs/planos/2026-12-10-multiplas-configuracoes-fiscais.md
--
-- POR QUE
-- -------
-- Há clientes com mais de um CNPJ na mesma operação (ex.: um Simples e um Lucro
-- Presumido, ou matriz e filial). Hoje `company_fiscal_settings` é 1:1 com
-- `companies` e toda numeração fiscal (DPS, séries de NF-e, NFC-e) é por
-- empresa. Na SEFAZ/Sefin a sequência é POR CNPJ: dois CNPJs dividindo contador
-- geram número errado sem erro na hora.
--
-- Esta migration é 100% ADITIVA e não muda comportamento visível:
--   * `UNIQUE (company_id)` de `company_fiscal_settings` e as PKs por empresa de
--     `company_nfe_settings`/`company_nfce_settings` CONTINUAM (caem na M2,
--     depois de edges e front migrados). Toda empresa segue com 1 config.
--   * Toda config existente vira a PRINCIPAL (`is_default = true`).
--   * Todo documento/série/estado existente é carimbado com a config da empresa.
--   * Quem não informar `fiscal_config_id` cai na principal (gatilhos de carimbo).
--   * Assinaturas antigas de numeração continuam existindo e delegam para a
--     principal.
--
-- IDENTIDADE: a config PRINCIPAL usa a identidade canônica da empresa
-- (`companies`/`company_settings`). As ADICIONAIS guardam CNPJ, razão social e
-- endereço próprios nas colunas novas. Por isso a principal não troca: mudar o
-- CNPJ principal é mudar o cadastro da empresa.
--
-- RLS: as linhas novas são MAIS LINHAS das mesmas tabelas, com as mesmas
-- políticas por company_id.

BEGIN;

SET LOCAL lock_timeout = '15s';

-- ---------------------------------------------------------------------------
-- 0) Diagnóstico PRE
-- ---------------------------------------------------------------------------
DO $diag$
DECLARE
  v_configs int; v_multi int; v_nfse int; v_nfe int; v_nfce int;
BEGIN
  SELECT COUNT(*) INTO v_configs FROM public.company_fiscal_settings;
  SELECT COUNT(*) INTO v_multi FROM (
    SELECT company_id FROM public.company_fiscal_settings GROUP BY 1 HAVING COUNT(*) > 1
  ) x;
  SELECT COUNT(*) INTO v_nfse FROM public.nfse_emissions;
  SELECT COUNT(*) INTO v_nfe FROM public.nfe_documents;
  SELECT COUNT(*) INTO v_nfce FROM public.nfce_documents;
  RAISE NOTICE '[PRE] configs=% (empresas com >1=%) | nfse=% | nfe=% | nfce=%',
    v_configs, v_multi, v_nfse, v_nfe, v_nfce;
END
$diag$;

-- ---------------------------------------------------------------------------
-- 1) company_fiscal_settings passa a representar um EMITENTE
-- ---------------------------------------------------------------------------
ALTER TABLE public.company_fiscal_settings
  ADD COLUMN IF NOT EXISTS apelido       text,
  ADD COLUMN IF NOT EXISTS is_default    boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS ativo         boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS cnpj          text,
  ADD COLUMN IF NOT EXISTS razao_social  text,
  ADD COLUMN IF NOT EXISTS nome_fantasia text,
  ADD COLUMN IF NOT EXISTS telefone      text,
  ADD COLUMN IF NOT EXISTS email         text,
  ADD COLUMN IF NOT EXISTS cep           text,
  ADD COLUMN IF NOT EXISTS logradouro    text,
  ADD COLUMN IF NOT EXISTS numero        text,
  ADD COLUMN IF NOT EXISTS complemento   text,
  ADD COLUMN IF NOT EXISTS bairro        text,
  ADD COLUMN IF NOT EXISTS cidade        text,
  ADD COLUMN IF NOT EXISTS uf            text;

DO $chk$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'company_fiscal_settings_cnpj_digits') THEN
    ALTER TABLE public.company_fiscal_settings
      ADD CONSTRAINT company_fiscal_settings_cnpj_digits
      CHECK (cnpj IS NULL OR cnpj ~ '^[0-9]{14}$');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'company_fiscal_settings_uf_format') THEN
    ALTER TABLE public.company_fiscal_settings
      ADD CONSTRAINT company_fiscal_settings_uf_format
      CHECK (uf IS NULL OR uf ~ '^[A-Z]{2}$');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'company_fiscal_settings_apelido_len') THEN
    ALTER TABLE public.company_fiscal_settings
      ADD CONSTRAINT company_fiscal_settings_apelido_len
      CHECK (apelido IS NULL OR char_length(apelido) <= 40);
  END IF;
  -- A principal nunca fica inativa (é o fallback de toda leitura sem emitente).
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'company_fiscal_settings_default_ativa') THEN
    ALTER TABLE public.company_fiscal_settings
      ADD CONSTRAINT company_fiscal_settings_default_ativa
      CHECK (NOT is_default OR ativo);
  END IF;
END
$chk$;

COMMENT ON COLUMN public.company_fiscal_settings.apelido IS
  'Rótulo curto do emitente no seletor (ex.: "Simples", "Filial"). NULL = usa nome/CNPJ.';
COMMENT ON COLUMN public.company_fiscal_settings.is_default IS
  'Configuração PRINCIPAL: identidade vem de companies. Exatamente 1 por empresa com config.';
COMMENT ON COLUMN public.company_fiscal_settings.ativo IS
  'Disponível para emitir. Desativar preserva o histórico; a principal não pode ser desativada.';
COMMENT ON COLUMN public.company_fiscal_settings.cnpj IS
  'CNPJ do emitente ADICIONAL. NULL na principal (identidade em companies).';

-- Backfill: toda config existente é a principal da sua empresa (únicas hoje).
UPDATE public.company_fiscal_settings
   SET is_default = true, ativo = true
 WHERE is_default IS DISTINCT FROM true;

-- O mesmo CNPJ não pode ser dois emitentes da mesma empresa.
CREATE UNIQUE INDEX IF NOT EXISTS uq_company_fiscal_settings_company_cnpj
  ON public.company_fiscal_settings (company_id, cnpj)
  WHERE cnpj IS NOT NULL;

-- Leitura por empresa ordenada (principal primeiro).
CREATE INDEX IF NOT EXISTS idx_company_fiscal_settings_company_default
  ON public.company_fiscal_settings (company_id, is_default DESC, created_at);

-- Tenant edita apelido e identidade do adicional. is_default/ativo/cnpj passam
-- pelas RPCs abaixo (regras de limite, principal e CNPJ duplicado).
GRANT UPDATE (
  apelido, razao_social, nome_fantasia, telefone, email,
  cep, logradouro, numero, complemento, bairro, cidade, uf
) ON public.company_fiscal_settings TO authenticated;

-- ---------------------------------------------------------------------------
-- 2) Helper: a config principal da empresa
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_default_fiscal_config_id(p_company_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id
    FROM public.company_fiscal_settings
   WHERE company_id = p_company_id
   ORDER BY is_default DESC, ativo DESC, created_at ASC, id ASC
   LIMIT 1;
$$;

COMMENT ON FUNCTION public.get_default_fiscal_config_id(uuid) IS
  'Config fiscal principal da empresa (fallback: a mais antiga ativa). NULL se a empresa não tem config.';

REVOKE ALL ON FUNCTION public.get_default_fiscal_config_id(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_default_fiscal_config_id(uuid) TO authenticated, service_role;

-- Resolve o emitente pedido: NULL = principal; de outra empresa = erro.
CREATE OR REPLACE FUNCTION public.resolve_fiscal_config_id(p_company_id uuid, p_fiscal_config_id uuid)
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_fiscal_config_id IS NULL THEN
    RETURN public.get_default_fiscal_config_id(p_company_id);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.company_fiscal_settings
     WHERE id = p_fiscal_config_id AND company_id = p_company_id
  ) THEN
    RAISE EXCEPTION 'Configuração fiscal não pertence a esta empresa.'
      USING ERRCODE = '23514';
  END IF;
  RETURN p_fiscal_config_id;
END;
$$;

REVOKE ALL ON FUNCTION public.resolve_fiscal_config_id(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_fiscal_config_id(uuid, uuid) TO service_role;

-- ---------------------------------------------------------------------------
-- 3) companies: espaços de configuração fiscal (espelha extra_users)
-- ---------------------------------------------------------------------------
ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS max_fiscal_configs         smallint NOT NULL DEFAULT 2,
  ADD COLUMN IF NOT EXISTS extra_fiscal_configs       integer  NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS extra_fiscal_configs_price numeric(10,2) NOT NULL DEFAULT 100;

DO $chk2$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'companies_fiscal_configs_non_negative') THEN
    ALTER TABLE public.companies
      ADD CONSTRAINT companies_fiscal_configs_non_negative
      CHECK (max_fiscal_configs >= 1 AND extra_fiscal_configs >= 0 AND extra_fiscal_configs_price >= 0);
  END IF;
END
$chk2$;

COMMENT ON COLUMN public.companies.max_fiscal_configs IS
  'Configurações fiscais (CNPJs emitentes) inclusas no plano. Padrão 2.';
COMMENT ON COLUMN public.companies.extra_fiscal_configs IS
  'Configurações fiscais contratadas além de max_fiscal_configs, cobradas a extra_fiscal_configs_price cada.';
COMMENT ON COLUMN public.companies.extra_fiscal_configs_price IS
  'Preço mensal de cada configuração fiscal adicional (padrão R$ 100).';

-- ---------------------------------------------------------------------------
-- 4) Guardas de principal e de limite
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.company_fiscal_settings_default_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_outras int;
  v_ativas int;
  v_limite int;
BEGIN
  IF NEW.company_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    SELECT COUNT(*) INTO v_outras
      FROM public.company_fiscal_settings
     WHERE company_id = NEW.company_id AND id <> NEW.id;

    IF v_outras = 0 THEN
      -- Primeira config: é a principal, custe o que o caller mandou.
      NEW.is_default := true;
      NEW.ativo := true;
    ELSE
      -- A principal não troca por INSERT (identidade dela vem de companies).
      NEW.is_default := false;
    END IF;
  ELSIF NEW.is_default IS DISTINCT FROM OLD.is_default THEN
    RAISE EXCEPTION 'A configuração fiscal principal não pode ser trocada.'
      USING ERRCODE = '23514';
  END IF;

  -- Limite de configs ATIVAS: na criação de uma ativa e na reativação.
  IF COALESCE(NEW.ativo, true)
     AND (TG_OP = 'INSERT' OR OLD.ativo IS DISTINCT FROM true)
     AND NOT NEW.is_default THEN
    SELECT COALESCE(c.max_fiscal_configs, 2) + COALESCE(c.extra_fiscal_configs, 0)
      INTO v_limite
      FROM public.companies c
     WHERE c.id = NEW.company_id;

    SELECT COUNT(*) INTO v_ativas
      FROM public.company_fiscal_settings
     WHERE company_id = NEW.company_id AND ativo AND id <> NEW.id;

    IF v_limite IS NOT NULL AND v_ativas + 1 > v_limite THEN
      RAISE EXCEPTION 'Limite de configurações fiscais atingido (% em uso, limite %). Contrate uma configuração adicional.',
        v_ativas, v_limite
        USING ERRCODE = '23514', HINT = 'fiscal_config_limit';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_company_fiscal_settings_default_guard ON public.company_fiscal_settings;
CREATE TRIGGER trg_company_fiscal_settings_default_guard
  BEFORE INSERT OR UPDATE OF is_default, ativo, company_id ON public.company_fiscal_settings
  FOR EACH ROW EXECUTE FUNCTION public.company_fiscal_settings_default_guard();

-- Exatamente 1 principal por empresa com config, conferido no COMMIT.
CREATE OR REPLACE FUNCTION public.assert_company_fiscal_settings_single_default()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_company uuid;
  v_total int;
  v_defaults int;
BEGIN
  v_company := CASE WHEN TG_OP = 'DELETE' THEN OLD.company_id ELSE NEW.company_id END;
  IF v_company IS NULL OR NOT EXISTS (SELECT 1 FROM public.companies WHERE id = v_company) THEN
    RETURN NULL;
  END IF;

  SELECT COUNT(*), COUNT(*) FILTER (WHERE is_default)
    INTO v_total, v_defaults
    FROM public.company_fiscal_settings
   WHERE company_id = v_company;

  IF v_total = 0 THEN
    RETURN NULL;
  END IF;

  IF v_defaults <> 1 THEN
    RAISE EXCEPTION 'A empresa precisa de exatamente 1 configuração fiscal principal (encontradas % em % configurações).',
      v_defaults, v_total
      USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_company_fiscal_settings_single_default ON public.company_fiscal_settings;
CREATE CONSTRAINT TRIGGER trg_company_fiscal_settings_single_default
  AFTER INSERT OR UPDATE OR DELETE ON public.company_fiscal_settings
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.assert_company_fiscal_settings_single_default();

-- Não reduzir o espaço contratado abaixo do que está em uso.
CREATE OR REPLACE FUNCTION public.assert_fiscal_config_limit_not_below_usage()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_em_uso int;
  v_limite int;
BEGIN
  SELECT COUNT(*) INTO v_em_uso
    FROM public.company_fiscal_settings
   WHERE company_id = NEW.id AND ativo;

  v_limite := COALESCE(NEW.max_fiscal_configs, 0) + COALESCE(NEW.extra_fiscal_configs, 0);

  IF v_em_uso > v_limite THEN
    RAISE EXCEPTION 'A empresa usa % configurações fiscais ativas; o limite não pode cair para %. Desative uma configuração antes.',
      v_em_uso, v_limite
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_companies_fiscal_config_limit ON public.companies;
CREATE TRIGGER trg_companies_fiscal_config_limit
  BEFORE UPDATE OF max_fiscal_configs, extra_fiscal_configs ON public.companies
  FOR EACH ROW
  WHEN (NEW.max_fiscal_configs IS DISTINCT FROM OLD.max_fiscal_configs
        OR NEW.extra_fiscal_configs IS DISTINCT FROM OLD.extra_fiscal_configs)
  EXECUTE FUNCTION public.assert_fiscal_config_limit_not_below_usage();

-- ---------------------------------------------------------------------------
-- 5) fiscal_config_id nos documentos, séries, configurações e estado DF-e
-- ---------------------------------------------------------------------------
DO $cols$
DECLARE
  v_table text;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'nfse_emissions', 'nfe_documents', 'nfce_documents', 'nfe_series',
    'company_nfe_settings', 'company_nfce_settings',
    'inbound_nfe', 'inbound_nfse', 'dfe_sync_state', 'fiscal_certificate_audit'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS fiscal_config_id uuid', v_table);

    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
       WHERE conrelid = format('public.%I', v_table)::regclass
         AND conname = v_table || '_fiscal_config_id_fkey'
    ) THEN
      -- SET NULL (e não RESTRICT): a exclusão de empresa apaga a config antes
      -- de alguns documentos. Config com histórico nunca é excluída pelo app
      -- (fiscal_config_delete recusa); só desativada.
      EXECUTE format(
        'ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (fiscal_config_id) '
        'REFERENCES public.company_fiscal_settings(id) ON DELETE SET NULL',
        v_table, v_table || '_fiscal_config_id_fkey'
      );
    END IF;

    EXECUTE format(
      'CREATE INDEX IF NOT EXISTS %I ON public.%I (company_id, fiscal_config_id)',
      'idx_' || v_table || '_fiscal_config', v_table
    );

    EXECUTE format(
      'COMMENT ON COLUMN public.%I.fiscal_config_id IS %L',
      v_table,
      'Emitente (company_fiscal_settings). NULL = config principal da empresa (ou empresa sem config).'
    );
  END LOOP;
END
$cols$;

-- Backfill sem mexer em updated_at (só os gatilhos de carimbo de data).
ALTER TABLE public.nfse_emissions DISABLE TRIGGER set_updated_at_nfse_emissions;
ALTER TABLE public.nfe_documents DISABLE TRIGGER set_updated_at_nfe_documents;
ALTER TABLE public.nfce_documents DISABLE TRIGGER set_updated_at_nfce_documents;
ALTER TABLE public.nfe_series DISABLE TRIGGER set_updated_at_nfe_series;
ALTER TABLE public.company_nfe_settings DISABLE TRIGGER set_updated_at_company_nfe_settings;
ALTER TABLE public.company_nfce_settings DISABLE TRIGGER set_updated_at_company_nfce_settings;
ALTER TABLE public.inbound_nfe DISABLE TRIGGER set_inbound_nfe_updated_at;
ALTER TABLE public.inbound_nfse DISABLE TRIGGER set_inbound_nfse_updated_at;
ALTER TABLE public.dfe_sync_state DISABLE TRIGGER set_dfe_sync_state_updated_at;

DO $bf$
DECLARE
  v_table text;
  v_rows int;
  v_orfas int;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'nfse_emissions', 'nfe_documents', 'nfce_documents', 'nfe_series',
    'company_nfe_settings', 'company_nfce_settings',
    'inbound_nfe', 'inbound_nfse', 'dfe_sync_state', 'fiscal_certificate_audit'
  ] LOOP
    EXECUTE format(
      'UPDATE public.%I t SET fiscal_config_id = c.id '
      'FROM public.company_fiscal_settings c '
      'WHERE c.company_id = t.company_id AND c.is_default AND t.fiscal_config_id IS NULL',
      v_table
    );
    GET DIAGNOSTICS v_rows = ROW_COUNT;

    EXECUTE format(
      'SELECT COUNT(*) FROM public.%I t WHERE t.fiscal_config_id IS NULL '
      'AND EXISTS (SELECT 1 FROM public.company_fiscal_settings c WHERE c.company_id = t.company_id)',
      v_table
    ) INTO v_orfas;

    RAISE NOTICE '[BACKFILL %] carimbadas=% | sem carimbo com config na empresa=%', v_table, v_rows, v_orfas;
    IF v_orfas <> 0 THEN
      RAISE EXCEPTION 'Backfill de % incompleto: % linhas sem fiscal_config_id tendo config na empresa', v_table, v_orfas;
    END IF;
  END LOOP;
END
$bf$;

ALTER TABLE public.nfse_emissions ENABLE TRIGGER set_updated_at_nfse_emissions;
ALTER TABLE public.nfe_documents ENABLE TRIGGER set_updated_at_nfe_documents;
ALTER TABLE public.nfce_documents ENABLE TRIGGER set_updated_at_nfce_documents;
ALTER TABLE public.nfe_series ENABLE TRIGGER set_updated_at_nfe_series;
ALTER TABLE public.company_nfe_settings ENABLE TRIGGER set_updated_at_company_nfe_settings;
ALTER TABLE public.company_nfce_settings ENABLE TRIGGER set_updated_at_company_nfce_settings;
ALTER TABLE public.inbound_nfe ENABLE TRIGGER set_inbound_nfe_updated_at;
ALTER TABLE public.inbound_nfse ENABLE TRIGGER set_inbound_nfse_updated_at;
ALTER TABLE public.dfe_sync_state ENABLE TRIGGER set_dfe_sync_state_updated_at;

-- Carimbo forward-only: INSERT sem emitente cai na principal; emitente de outra
-- empresa é recusado. Só INSERT carimba: o ON DELETE SET NULL da FK precisa
-- conseguir zerar a coluna sem ser recarimbado.
CREATE OR REPLACE FUNCTION public.stamp_fiscal_config_id()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.fiscal_config_id IS NULL THEN
    IF TG_OP = 'INSERT' THEN
      NEW.fiscal_config_id := public.get_default_fiscal_config_id(NEW.company_id);
    END IF;
  ELSIF NOT EXISTS (
    SELECT 1 FROM public.company_fiscal_settings c
     WHERE c.id = NEW.fiscal_config_id AND c.company_id = NEW.company_id
  ) THEN
    RAISE EXCEPTION 'Configuração fiscal não pertence a esta empresa.'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.stamp_fiscal_config_id() FROM PUBLIC, anon, authenticated;

DO $stamp$
DECLARE
  v_table text;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'nfse_emissions', 'nfe_documents', 'nfce_documents', 'nfe_series',
    'company_nfe_settings', 'company_nfce_settings',
    'inbound_nfe', 'inbound_nfse', 'dfe_sync_state', 'fiscal_certificate_audit'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_stamp_fiscal_config_id ON public.%I', v_table);
    EXECUTE format(
      'CREATE TRIGGER trg_stamp_fiscal_config_id BEFORE INSERT OR UPDATE OF fiscal_config_id, company_id '
      'ON public.%I FOR EACH ROW EXECUTE FUNCTION public.stamp_fiscal_config_id()',
      v_table
    );
  END LOOP;
END
$stamp$;

-- Config principal criada DEPOIS de documentos/séries/estado (empresa que
-- emitia NF-e antes de salvar a config de NFS-e) adota as linhas órfãs.
CREATE OR REPLACE FUNCTION public.adopt_orphans_on_default_fiscal_config()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_table text;
BEGIN
  IF NOT NEW.is_default THEN
    RETURN NULL;
  END IF;
  FOREACH v_table IN ARRAY ARRAY[
    'nfse_emissions', 'nfe_documents', 'nfce_documents', 'nfe_series',
    'company_nfe_settings', 'company_nfce_settings',
    'inbound_nfe', 'inbound_nfse', 'dfe_sync_state', 'fiscal_certificate_audit'
  ] LOOP
    EXECUTE format(
      'UPDATE public.%I SET fiscal_config_id = $1 WHERE company_id = $2 AND fiscal_config_id IS NULL',
      v_table
    ) USING NEW.id, NEW.company_id;
  END LOOP;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.adopt_orphans_on_default_fiscal_config() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_adopt_orphans_on_default_fiscal_config ON public.company_fiscal_settings;
CREATE TRIGGER trg_adopt_orphans_on_default_fiscal_config
  AFTER INSERT ON public.company_fiscal_settings
  FOR EACH ROW EXECUTE FUNCTION public.adopt_orphans_on_default_fiscal_config();

-- ---------------------------------------------------------------------------
-- 6) Numeração por emitente
-- ---------------------------------------------------------------------------

-- 6a) DPS (NFS-e): o contador mora na própria linha da config.
CREATE OR REPLACE FUNCTION public.nfse_next_dps_number(p_company_id uuid, p_fiscal_config_id uuid)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_config uuid;
  v_num bigint;
BEGIN
  v_config := public.resolve_fiscal_config_id(p_company_id, p_fiscal_config_id);

  UPDATE public.company_fiscal_settings
     SET ultimo_numero_dps = ultimo_numero_dps + 1
   WHERE id = v_config
     AND company_id = p_company_id
   RETURNING ultimo_numero_dps INTO v_num;

  IF v_num IS NULL THEN
    RAISE EXCEPTION 'Configuracao fiscal nao encontrada.';
  END IF;
  RETURN v_num;
END;
$$;

COMMENT ON FUNCTION public.nfse_next_dps_number(uuid, uuid) IS
  'Reserva atômica do próximo número de DPS de UM emitente. NULL = principal. Uso exclusivo das edges (service_role).';

REVOKE ALL ON FUNCTION public.nfse_next_dps_number(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nfse_next_dps_number(uuid, uuid) TO service_role;

-- Assinatura antiga: mesma resposta de sempre (principal).
CREATE OR REPLACE FUNCTION public.nfse_next_dps_number(p_company_id uuid)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN public.nfse_next_dps_number(p_company_id, NULL::uuid);
END;
$$;

REVOKE ALL ON FUNCTION public.nfse_next_dps_number(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nfse_next_dps_number(uuid) TO service_role;

-- 6b) NF-e / NFC-e: séries e contadores por emitente. Os INSERTs usam
-- ON CONFLICT sem alvo para valer antes e depois da M2 (troca de unicidade).
DROP FUNCTION IF EXISTS public.reserve_goods_fiscal_number(uuid, integer, uuid, text);

CREATE FUNCTION public.reserve_goods_fiscal_number(
  p_company_id uuid,
  p_model integer,
  p_series_id uuid DEFAULT NULL,
  p_direction text DEFAULT 'saida',
  p_fiscal_config_id uuid DEFAULT NULL
) RETURNS TABLE(series integer, number bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_config uuid;
  v_direction text;
  v_selected uuid;
  v_legacy_series integer;
  v_legacy_next_number bigint;
BEGIN
  IF p_direction NOT IN ('entrada', 'saida') THEN
    RAISE EXCEPTION 'Direção fiscal inválida.' USING ERRCODE = '22023';
  END IF;

  v_config := public.resolve_fiscal_config_id(p_company_id, p_fiscal_config_id);

  IF p_model = 55 THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.company_nfe_settings s
       WHERE s.company_id = p_company_id
         AND s.fiscal_config_id IS NOT DISTINCT FROM v_config
    ) THEN
      INSERT INTO public.company_nfe_settings(company_id, fiscal_config_id)
      VALUES (p_company_id, v_config)
      ON CONFLICT DO NOTHING;
    END IF;

    SELECT
      settings.series,
      settings.next_number,
      CASE
        WHEN p_direction = 'entrada' THEN settings.default_entry_series_id
        ELSE settings.default_exit_series_id
      END
    INTO v_legacy_series, v_legacy_next_number, v_selected
    FROM public.company_nfe_settings AS settings
    WHERE settings.company_id = p_company_id
      AND settings.fiscal_config_id IS NOT DISTINCT FROM v_config
    FOR UPDATE;

    IF v_legacy_series IS NULL THEN
      RAISE EXCEPTION 'Configuração de NF-e deste emitente não encontrada.' USING ERRCODE = '23514';
    END IF;

    IF p_series_id IS NOT NULL THEN
      v_selected := p_series_id;
    END IF;

    IF v_selected IS NULL THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.nfe_series s
         WHERE s.company_id = p_company_id
           AND s.fiscal_config_id IS NOT DISTINCT FROM v_config
           AND s.series = v_legacy_series
      ) THEN
        INSERT INTO public.nfe_series(
          company_id, fiscal_config_id, label, series, next_number, direction, active
        )
        VALUES (
          p_company_id, v_config, 'Série ' || v_legacy_series::text,
          v_legacy_series, v_legacy_next_number, 'ambos', true
        )
        ON CONFLICT DO NOTHING;
      END IF;

      SELECT configured_series.id
      INTO v_selected
      FROM public.nfe_series AS configured_series
      WHERE configured_series.company_id = p_company_id
        AND configured_series.fiscal_config_id IS NOT DISTINCT FROM v_config
        AND configured_series.series = v_legacy_series
      FOR UPDATE;

      IF p_direction = 'entrada' THEN
        UPDATE public.company_nfe_settings AS settings
        SET default_entry_series_id = v_selected
        WHERE settings.company_id = p_company_id
          AND settings.fiscal_config_id IS NOT DISTINCT FROM v_config
          AND settings.default_entry_series_id IS NULL;
      ELSE
        UPDATE public.company_nfe_settings AS settings
        SET default_exit_series_id = v_selected
        WHERE settings.company_id = p_company_id
          AND settings.fiscal_config_id IS NOT DISTINCT FROM v_config
          AND settings.default_exit_series_id IS NULL;
      END IF;
    END IF;

    -- A série escolhida tem de ser DESTE emitente: série é numeração por CNPJ.
    SELECT configured_series.direction
    INTO v_direction
    FROM public.nfe_series AS configured_series
    WHERE configured_series.id = v_selected
      AND configured_series.company_id = p_company_id
      AND configured_series.fiscal_config_id IS NOT DISTINCT FROM v_config
      AND configured_series.active
    FOR UPDATE;

    IF v_direction IS NULL OR
      (p_direction = 'entrada' AND v_direction NOT IN ('entrada', 'ambos')) OR
      (p_direction = 'saida' AND v_direction NOT IN ('saida', 'ambos')) THEN
      RAISE EXCEPTION 'Série de NF-e inválida para este emitente.' USING ERRCODE = '23514';
    END IF;

    RETURN QUERY
    UPDATE public.nfe_series AS configured_series
    SET next_number = configured_series.next_number + 1
    WHERE configured_series.id = v_selected
      AND configured_series.company_id = p_company_id
    RETURNING configured_series.series, configured_series.next_number - 1;
  ELSIF p_model = 65 THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.company_nfce_settings s
       WHERE s.company_id = p_company_id
         AND s.fiscal_config_id IS NOT DISTINCT FROM v_config
    ) THEN
      INSERT INTO public.company_nfce_settings(company_id, fiscal_config_id)
      VALUES (p_company_id, v_config)
      ON CONFLICT DO NOTHING;
    END IF;

    RETURN QUERY
    UPDATE public.company_nfce_settings AS settings
    SET next_number = settings.next_number + 1
    WHERE settings.company_id = p_company_id
      AND settings.fiscal_config_id IS NOT DISTINCT FROM v_config
    RETURNING settings.series, settings.next_number - 1;
  ELSE
    RAISE EXCEPTION 'Modelo fiscal inválido.' USING ERRCODE = '22023';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_goods_fiscal_number(uuid, integer, uuid, text, uuid)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_goods_fiscal_number(uuid, integer, uuid, text, uuid)
TO service_role;

-- 6c) Série padrão da config de NF-e tem de ser do MESMO emitente.
CREATE OR REPLACE FUNCTION public.validate_company_nfe_default_series()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_series public.nfe_series%ROWTYPE;
BEGIN
  IF NEW.default_exit_series_id IS NOT NULL THEN
    SELECT * INTO v_series FROM public.nfe_series WHERE id = NEW.default_exit_series_id;
    IF v_series.id IS NULL OR v_series.company_id <> NEW.company_id
      OR v_series.fiscal_config_id IS DISTINCT FROM NEW.fiscal_config_id
      OR NOT v_series.active
      OR v_series.direction NOT IN ('saida', 'ambos') THEN
      RAISE EXCEPTION 'A série padrão de saída não pertence a este emitente ou não está ativa para saída.' USING ERRCODE = '23514';
    END IF;
  END IF;
  IF NEW.default_entry_series_id IS NOT NULL THEN
    SELECT * INTO v_series FROM public.nfe_series WHERE id = NEW.default_entry_series_id;
    IF v_series.id IS NULL OR v_series.company_id <> NEW.company_id
      OR v_series.fiscal_config_id IS DISTINCT FROM NEW.fiscal_config_id
      OR NOT v_series.active
      OR v_series.direction NOT IN ('entrada', 'ambos') THEN
      RAISE EXCEPTION 'A série padrão de entrada não pertence a este emitente ou não está ativa para entrada.' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS validate_company_nfe_default_series ON public.company_nfe_settings;
CREATE TRIGGER validate_company_nfe_default_series
BEFORE INSERT OR UPDATE OF company_id, fiscal_config_id, default_exit_series_id, default_entry_series_id
ON public.company_nfe_settings FOR EACH ROW EXECUTE FUNCTION public.validate_company_nfe_default_series();

-- 6d) Série com nota numerada não muda/exclui — olhando as notas DO EMITENTE.
CREATE OR REPLACE FUNCTION public.protect_nfe_series()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.company_id <> OLD.company_id OR NEW.next_number < OLD.next_number THEN
      RAISE EXCEPTION 'Empresa e próximo número da série fiscal não podem retroceder.' USING ERRCODE = '23514';
    END IF;
    IF OLD.fiscal_config_id IS NOT NULL
       AND NEW.fiscal_config_id IS DISTINCT FROM OLD.fiscal_config_id
       AND NEW.fiscal_config_id IS NOT NULL THEN
      RAISE EXCEPTION 'A série pertence a outro emitente e não pode ser transferida.' USING ERRCODE = '23514';
    END IF;
    IF NEW.series <> OLD.series AND EXISTS (
      SELECT 1 FROM public.nfe_documents
      WHERE company_id = OLD.company_id
        AND fiscal_config_id IS NOT DISTINCT FROM OLD.fiscal_config_id
        AND series = OLD.series AND number IS NOT NULL
    ) THEN
      RAISE EXCEPTION 'A série já possui NF-e numerada e não pode ser renumerada.' USING ERRCODE = '23514';
    END IF;
  ELSIF EXISTS (
    SELECT 1 FROM public.nfe_documents
    WHERE company_id = OLD.company_id
      AND fiscal_config_id IS NOT DISTINCT FROM OLD.fiscal_config_id
      AND series = OLD.series AND number IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'A série já possui NF-e numerada e não pode ser excluída.' USING ERRCODE = '23503';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- 7) RPCs de gestão das configurações (gestor fiscal da própria empresa)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._assert_fiscal_config_manager()
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_company uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sessão expirada. Faça login novamente.' USING ERRCODE = '28000';
  END IF;
  v_company := public.get_user_company_id(v_uid);
  IF v_company IS NULL THEN
    RAISE EXCEPTION 'Sua conta não está vinculada a uma empresa.' USING ERRCODE = '42501';
  END IF;
  IF public.can_manage_system(v_uid) IS NOT TRUE THEN
    RAISE EXCEPTION 'Você não tem permissão para configurar a emissão de notas fiscais.' USING ERRCODE = '42501';
  END IF;
  IF public.company_has_module(v_company, 'nfe') IS NOT TRUE THEN
    RAISE EXCEPTION 'O módulo de Notas Fiscais não está ativo no seu plano.' USING ERRCODE = '42501';
  END IF;
  RETURN v_company;
END;
$$;

REVOKE ALL ON FUNCTION public._assert_fiscal_config_manager() FROM PUBLIC, anon, authenticated;

-- Resumo de espaços (tela de Configurações fiscais e oferta de contratação).
CREATE OR REPLACE FUNCTION public.fiscal_config_slots()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_company uuid;
  v_row record;
  v_ativas int;
  v_total int;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sessão expirada. Faça login novamente.' USING ERRCODE = '28000';
  END IF;
  v_company := public.get_user_company_id(v_uid);
  IF v_company IS NULL THEN
    RAISE EXCEPTION 'Sua conta não está vinculada a uma empresa.' USING ERRCODE = '42501';
  END IF;

  SELECT max_fiscal_configs, extra_fiscal_configs, extra_fiscal_configs_price
    INTO v_row
    FROM public.companies WHERE id = v_company;

  SELECT COUNT(*) FILTER (WHERE ativo), COUNT(*)
    INTO v_ativas, v_total
    FROM public.company_fiscal_settings WHERE company_id = v_company;

  RETURN jsonb_build_object(
    'included', COALESCE(v_row.max_fiscal_configs, 2),
    'extra', COALESCE(v_row.extra_fiscal_configs, 0),
    'limit', COALESCE(v_row.max_fiscal_configs, 2) + COALESCE(v_row.extra_fiscal_configs, 0),
    'extra_price', COALESCE(v_row.extra_fiscal_configs_price, 100),
    'active', COALESCE(v_ativas, 0),
    'total', COALESCE(v_total, 0)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.fiscal_config_slots() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fiscal_config_slots() TO authenticated;

-- Cria um emitente ADICIONAL. A principal nasce pela tela (primeiro save).
CREATE OR REPLACE FUNCTION public.fiscal_config_create(
  p_cnpj text,
  p_razao_social text,
  p_apelido text DEFAULT NULL,
  p_nome_fantasia text DEFAULT NULL,
  p_regime_tributario text DEFAULT NULL,
  p_inscricao_estadual text DEFAULT NULL,
  p_inscricao_municipal text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_company uuid;
  v_cnpj text := regexp_replace(COALESCE(p_cnpj, ''), '\D', '', 'g');
  v_razao text := btrim(COALESCE(p_razao_social, ''));
  v_company_cnpj text;
  v_default record;
  v_id uuid;
BEGIN
  v_company := public._assert_fiscal_config_manager();

  IF char_length(v_cnpj) <> 14 THEN
    RAISE EXCEPTION 'Informe um CNPJ válido com 14 dígitos.' USING ERRCODE = '22023';
  END IF;
  IF v_razao = '' THEN
    RAISE EXCEPTION 'Informe a razão social do emitente.' USING ERRCODE = '22023';
  END IF;

  SELECT regexp_replace(COALESCE(cnpj, ''), '\D', '', 'g') INTO v_company_cnpj
    FROM public.companies WHERE id = v_company;
  IF v_company_cnpj = v_cnpj THEN
    RAISE EXCEPTION 'Este CNPJ já é o da configuração principal (cadastro da empresa).' USING ERRCODE = '23505';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.company_fiscal_settings
     WHERE company_id = v_company AND cnpj = v_cnpj
  ) THEN
    RAISE EXCEPTION 'Este CNPJ já tem uma configuração fiscal nesta empresa.' USING ERRCODE = '23505';
  END IF;

  SELECT * INTO v_default
    FROM public.company_fiscal_settings
   WHERE id = public.get_default_fiscal_config_id(v_company);
  IF v_default.id IS NULL THEN
    RAISE EXCEPTION 'Salve a configuração fiscal principal antes de adicionar outro CNPJ.' USING ERRCODE = '22023';
  END IF;

  -- Nasce com o ambiente da principal; regime/IE/IM informados ou herdados.
  -- Certificado, cobertura e numeração começam zerados (estado do backend).
  INSERT INTO public.company_fiscal_settings (
    company_id, is_default, ativo, apelido, cnpj, razao_social, nome_fantasia,
    regime_tributario, inscricao_estadual, inscricao_municipal,
    fiscal_ambiente, reg_ap_trib_sn
  ) VALUES (
    v_company, false, true,
    NULLIF(btrim(COALESCE(p_apelido, '')), ''),
    v_cnpj, v_razao,
    NULLIF(btrim(COALESCE(p_nome_fantasia, '')), ''),
    COALESCE(NULLIF(btrim(COALESCE(p_regime_tributario, '')), ''), v_default.regime_tributario),
    NULLIF(btrim(COALESCE(p_inscricao_estadual, '')), ''),
    NULLIF(btrim(COALESCE(p_inscricao_municipal, '')), ''),
    v_default.fiscal_ambiente,
    v_default.reg_ap_trib_sn
  )
  RETURNING id INTO v_id;

  -- NF-e/NFC-e do emitente novo herdam a liberação da empresa (o rollout é
  -- por empresa), com numeração própria começando em 1.
  INSERT INTO public.company_nfe_settings (
    company_id, fiscal_config_id, enabled, homologation_approved, production_approved,
    default_operation_nature, danfe_appearance
  )
  SELECT v_company, v_id, s.enabled, s.homologation_approved, s.production_approved,
         s.default_operation_nature, s.danfe_appearance
    FROM public.company_nfe_settings s
   WHERE s.company_id = v_company AND s.fiscal_config_id = v_default.id
  ON CONFLICT DO NOTHING;

  INSERT INTO public.company_nfce_settings (
    company_id, fiscal_config_id, enabled, homologation_approved, production_approved,
    uf, qr_base_url_homologation, access_url_homologation,
    qr_base_url_production, access_url_production, approved_at, approved_by,
    after_payment_mode, default_operation_nature, include_identified_consumer,
    open_danfce_after_authorization, automatic_canary_approved
  )
  SELECT v_company, v_id, s.enabled, s.homologation_approved, s.production_approved,
         s.uf, s.qr_base_url_homologation, s.access_url_homologation,
         s.qr_base_url_production, s.access_url_production, s.approved_at, s.approved_by,
         s.after_payment_mode, s.default_operation_nature, s.include_identified_consumer,
         s.open_danfce_after_authorization, s.automatic_canary_approved
    FROM public.company_nfce_settings s
   WHERE s.company_id = v_company AND s.fiscal_config_id = v_default.id
  ON CONFLICT DO NOTHING;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.fiscal_config_create(text, text, text, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fiscal_config_create(text, text, text, text, text, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.fiscal_config_set_active(p_fiscal_config_id uuid, p_ativo boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_company uuid;
  v_is_default boolean;
BEGIN
  v_company := public._assert_fiscal_config_manager();

  SELECT is_default INTO v_is_default
    FROM public.company_fiscal_settings
   WHERE id = p_fiscal_config_id AND company_id = v_company
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Configuração fiscal não encontrada.' USING ERRCODE = '02000';
  END IF;
  IF v_is_default AND NOT COALESCE(p_ativo, true) THEN
    RAISE EXCEPTION 'A configuração principal não pode ser desativada.' USING ERRCODE = '23514';
  END IF;

  -- O gatilho de guarda confere o limite na reativação.
  UPDATE public.company_fiscal_settings
     SET ativo = COALESCE(p_ativo, true)
   WHERE id = p_fiscal_config_id AND company_id = v_company;
END;
$$;

REVOKE ALL ON FUNCTION public.fiscal_config_set_active(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fiscal_config_set_active(uuid, boolean) TO authenticated;

-- Troca o CNPJ de um adicional SEM histórico (erro de digitação na criação).
-- Com certificado ou documento, o CNPJ é fato fiscal: crie outra configuração.
CREATE OR REPLACE FUNCTION public.fiscal_config_update_cnpj(p_fiscal_config_id uuid, p_cnpj text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_company uuid;
  v_cfg record;
  v_cnpj text := regexp_replace(COALESCE(p_cnpj, ''), '\D', '', 'g');
BEGIN
  v_company := public._assert_fiscal_config_manager();

  SELECT * INTO v_cfg FROM public.company_fiscal_settings
   WHERE id = p_fiscal_config_id AND company_id = v_company FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Configuração fiscal não encontrada.' USING ERRCODE = '02000';
  END IF;
  IF v_cfg.is_default THEN
    RAISE EXCEPTION 'O CNPJ da configuração principal é o do cadastro da empresa.' USING ERRCODE = '23514';
  END IF;
  IF char_length(v_cnpj) <> 14 THEN
    RAISE EXCEPTION 'Informe um CNPJ válido com 14 dígitos.' USING ERRCODE = '22023';
  END IF;
  IF v_cfg.cnpj = v_cnpj THEN
    RETURN;
  END IF;
  IF v_cfg.certificado_ref IS NOT NULL
     OR EXISTS (SELECT 1 FROM public.nfse_emissions WHERE fiscal_config_id = v_cfg.id)
     OR EXISTS (SELECT 1 FROM public.nfe_documents WHERE fiscal_config_id = v_cfg.id)
     OR EXISTS (SELECT 1 FROM public.nfce_documents WHERE fiscal_config_id = v_cfg.id) THEN
    RAISE EXCEPTION 'Este emitente já tem certificado ou notas. Para outro CNPJ, crie uma nova configuração.' USING ERRCODE = '23514';
  END IF;
  IF EXISTS (SELECT 1 FROM public.companies WHERE id = v_company
              AND regexp_replace(COALESCE(cnpj, ''), '\D', '', 'g') = v_cnpj)
     OR EXISTS (SELECT 1 FROM public.company_fiscal_settings
                 WHERE company_id = v_company AND cnpj = v_cnpj AND id <> v_cfg.id) THEN
    RAISE EXCEPTION 'Este CNPJ já tem uma configuração fiscal nesta empresa.' USING ERRCODE = '23505';
  END IF;

  UPDATE public.company_fiscal_settings SET cnpj = v_cnpj, pode_emitir = false
   WHERE id = v_cfg.id;
END;
$$;

REVOKE ALL ON FUNCTION public.fiscal_config_update_cnpj(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fiscal_config_update_cnpj(uuid, text) TO authenticated;

-- Exclui só adicional sem histórico. Com histórico: desative.
CREATE OR REPLACE FUNCTION public.fiscal_config_delete(p_fiscal_config_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_company uuid;
  v_cfg record;
BEGIN
  v_company := public._assert_fiscal_config_manager();

  SELECT * INTO v_cfg FROM public.company_fiscal_settings
   WHERE id = p_fiscal_config_id AND company_id = v_company FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Configuração fiscal não encontrada.' USING ERRCODE = '02000';
  END IF;
  IF v_cfg.is_default THEN
    RAISE EXCEPTION 'A configuração principal não pode ser excluída.' USING ERRCODE = '23514';
  END IF;
  IF v_cfg.certificado_ref IS NOT NULL
     OR EXISTS (SELECT 1 FROM public.nfse_emissions WHERE fiscal_config_id = v_cfg.id)
     OR EXISTS (SELECT 1 FROM public.nfe_documents WHERE fiscal_config_id = v_cfg.id)
     OR EXISTS (SELECT 1 FROM public.nfce_documents WHERE fiscal_config_id = v_cfg.id)
     OR EXISTS (SELECT 1 FROM public.inbound_nfe WHERE fiscal_config_id = v_cfg.id)
     OR EXISTS (SELECT 1 FROM public.inbound_nfse WHERE fiscal_config_id = v_cfg.id) THEN
    RAISE EXCEPTION 'Esta configuração já tem certificado ou notas e não pode ser excluída. Desative-a.' USING ERRCODE = '23503';
  END IF;

  DELETE FROM public.nfe_series WHERE fiscal_config_id = v_cfg.id;
  DELETE FROM public.company_nfe_settings WHERE fiscal_config_id = v_cfg.id;
  DELETE FROM public.company_nfce_settings WHERE fiscal_config_id = v_cfg.id;
  DELETE FROM public.dfe_sync_state WHERE fiscal_config_id = v_cfg.id;
  DELETE FROM public.company_fiscal_settings WHERE id = v_cfg.id;
END;
$$;

REVOKE ALL ON FUNCTION public.fiscal_config_delete(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fiscal_config_delete(uuid) TO authenticated;

-- ---------------------------------------------------------------------------
-- 8) Cobrança da configuração adicional (cotação proporcional + pagamento)
-- ---------------------------------------------------------------------------
ALTER TABLE public.subscription_change_requests
  ADD COLUMN IF NOT EXISTS source_extra_fiscal_configs integer,
  ADD COLUMN IF NOT EXISTS target_extra_fiscal_configs integer;

COMMENT ON COLUMN public.subscription_change_requests.target_extra_fiscal_configs IS
  'Configurações fiscais adicionais contratadas por esta cotação. Aplicadas só quando a cotação vira applied (pagamento confirmado).';

-- O motor contábil (apply_subscription_upgrade_payment) já marca a cotação
-- como applied SOMENTE após o pagamento confirmado e a conferência da
-- assinatura de origem. O espaço fiscal entra na mesma transação.
CREATE OR REPLACE FUNCTION public.apply_fiscal_config_slots_on_upgrade()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.companies
     SET extra_fiscal_configs = GREATEST(COALESCE(extra_fiscal_configs, 0), NEW.target_extra_fiscal_configs)
   WHERE id = NEW.company_id;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.apply_fiscal_config_slots_on_upgrade() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_apply_fiscal_config_slots_on_upgrade ON public.subscription_change_requests;
CREATE TRIGGER trg_apply_fiscal_config_slots_on_upgrade
  AFTER UPDATE OF status ON public.subscription_change_requests
  FOR EACH ROW
  WHEN (NEW.status = 'applied'
        AND OLD.status IS DISTINCT FROM 'applied'
        AND NEW.target_extra_fiscal_configs IS NOT NULL)
  EXECUTE FUNCTION public.apply_fiscal_config_slots_on_upgrade();

-- ---------------------------------------------------------------------------
-- 9) Diagnóstico PÓS
-- ---------------------------------------------------------------------------
DO $pos$
DECLARE
  v_configs int; v_defaults int; v_sem_default int; v_multi_default int;
BEGIN
  SELECT COUNT(*), COUNT(*) FILTER (WHERE is_default) INTO v_configs, v_defaults
    FROM public.company_fiscal_settings;
  SELECT COUNT(*) INTO v_sem_default FROM (
    SELECT company_id FROM public.company_fiscal_settings
     GROUP BY 1 HAVING COUNT(*) FILTER (WHERE is_default) = 0
  ) a;
  SELECT COUNT(*) INTO v_multi_default FROM (
    SELECT company_id FROM public.company_fiscal_settings
     GROUP BY 1 HAVING COUNT(*) FILTER (WHERE is_default) > 1
  ) b;
  RAISE NOTICE '[POS] configs=% | principais=% | empresas sem principal=% | com >1 principal=%',
    v_configs, v_defaults, v_sem_default, v_multi_default;
  IF v_sem_default <> 0 OR v_multi_default <> 0 THEN
    RAISE EXCEPTION 'Estado de principal inconsistente após a migration.';
  END IF;
END
$pos$;

COMMIT;
