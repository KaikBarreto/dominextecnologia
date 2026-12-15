BEGIN;
SET LOCAL lock_timeout='10s';
-- Reforma Tributária (2027): Simples Nacional na nota de mercadoria da Dominex.
--
-- Pela lei (LC 214/2025, art. 41, §§ 2º a 4º; LC 123/2006, art. 13, §§ 9º e 10), a
-- empresa do Simples paga IBS e CBS DENTRO do DAS sem precisar fazer nada. Pagar por
-- fora (regime regular) é uma opção feita no Portal do Simples Nacional, por semestre.
-- Não existe consulta oficial dessa opção: quem informa é a empresa.
--
--   ibscbs_regime_regular_inicio        primeiro dia COM a opção (01/01 ou 01/07)
--   ibscbs_regime_regular_renuncia      primeiro dia SEM a opção, quando houver
--   ibscbs_regime_regular_resposta      resposta à pergunta feita uma vez em 2027:
--                                       'sim' | 'nao' | 'nao_sei' (nulo = não respondeu)
--   ibscbs_regime_regular_respondido_em quando respondeu
--   cativ_sn                            código de atividade do Simples no item (cAtivSN)
--   simples_cbs_percentual              alíquota efetiva da CBS no DAS, em %
--   simples_ibs_percentual              alíquota efetiva do IBS no DAS, em %
--
-- Tudo nulo por padrão: nenhuma empresa muda de comportamento. As mesmas colunas e
-- regras existem no EcoSistema (os dois produtos emitem pelo mesmo motor fiscal).

ALTER TABLE public.company_fiscal_settings
  ADD COLUMN IF NOT EXISTS ibscbs_regime_regular_inicio date,
  ADD COLUMN IF NOT EXISTS ibscbs_regime_regular_renuncia date,
  ADD COLUMN IF NOT EXISTS ibscbs_regime_regular_resposta text,
  ADD COLUMN IF NOT EXISTS ibscbs_regime_regular_respondido_em timestamptz,
  ADD COLUMN IF NOT EXISTS cativ_sn text,
  ADD COLUMN IF NOT EXISTS simples_cbs_percentual numeric(7,4),
  ADD COLUMN IF NOT EXISTS simples_ibs_percentual numeric(7,4);

ALTER TABLE public.company_fiscal_settings DROP CONSTRAINT IF EXISTS company_fiscal_settings_reforma_simples_check;
ALTER TABLE public.company_fiscal_settings
  ADD CONSTRAINT company_fiscal_settings_reforma_simples_check CHECK (
    (ibscbs_regime_regular_inicio IS NULL
      OR (ibscbs_regime_regular_inicio >= DATE '2027-01-01' AND to_char(ibscbs_regime_regular_inicio, 'MM-DD') IN ('01-01', '07-01')))
    AND (ibscbs_regime_regular_renuncia IS NULL OR (
      ibscbs_regime_regular_inicio IS NOT NULL
      AND ibscbs_regime_regular_renuncia > ibscbs_regime_regular_inicio
      AND to_char(ibscbs_regime_regular_renuncia, 'MM-DD') IN ('01-01', '07-01')
    ))
    AND (ibscbs_regime_regular_resposta IS NULL
      OR ibscbs_regime_regular_resposta IN ('sim', 'nao', 'nao_sei'))
    AND (cativ_sn IS NULL OR cativ_sn IN ('01', '02', '03', '04', '90'))
    AND (simples_cbs_percentual IS NULL
      OR (simples_cbs_percentual >= 0 AND simples_cbs_percentual <= 100))
    AND (simples_ibs_percentual IS NULL
      OR (simples_ibs_percentual >= 0 AND simples_ibs_percentual <= 100))
  );

COMMENT ON COLUMN public.company_fiscal_settings.ibscbs_regime_regular_inicio IS
  'Simples que optou por pagar IBS/CBS por fora do DAS: primeiro dia com a opção (01/01 ou 01/07). Nulo = padrão, dentro do DAS.';
COMMENT ON COLUMN public.company_fiscal_settings.ibscbs_regime_regular_resposta IS
  'Resposta da empresa do Simples à pergunta "optou por pagar IBS e CBS fora do DAS?": sim, nao ou nao_sei. Nulo = não respondeu (vale o padrão).';
COMMENT ON COLUMN public.company_fiscal_settings.simples_cbs_percentual IS
  'Simples: alíquota efetiva da CBS dentro do DAS, em %. Vai no grupo próprio do Simples da NF-e (NT 2026.005). Nulo = não informado.';

-- Preserva as policies de tenant e não concede escrita no estado protegido do motor.
GRANT INSERT (ibscbs_regime_regular_inicio, ibscbs_regime_regular_renuncia, ibscbs_regime_regular_resposta, ibscbs_regime_regular_respondido_em, cativ_sn, simples_cbs_percentual, simples_ibs_percentual)
  ON public.company_fiscal_settings TO authenticated;
GRANT UPDATE (ibscbs_regime_regular_inicio, ibscbs_regime_regular_renuncia, ibscbs_regime_regular_resposta, ibscbs_regime_regular_respondido_em, cativ_sn, simples_cbs_percentual, simples_ibs_percentual)
  ON public.company_fiscal_settings TO authenticated;

COMMIT;
