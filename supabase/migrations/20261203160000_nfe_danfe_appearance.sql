-- Aparência do DANFE da NF-e (modelo 55): 'padrao' (títulos de seção em faixa preta)
-- ou 'clara' (sem as faixas). Estética apenas; o motor fiscal só recebe o campo
-- quando a escolha é 'clara'. Coluna com default constante: não reescreve a tabela.
-- Leitura pelo próprio tenant segue a política/grant de SELECT já existentes na tabela;
-- escrita continua exclusiva da edge fiscal-goods-settings (service_role).
ALTER TABLE public.company_nfe_settings
  ADD COLUMN IF NOT EXISTS danfe_appearance text NOT NULL DEFAULT 'padrao';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.company_nfe_settings'::regclass
      AND conname = 'company_nfe_settings_danfe_appearance_check'
  ) THEN
    ALTER TABLE public.company_nfe_settings
      ADD CONSTRAINT company_nfe_settings_danfe_appearance_check
      CHECK (danfe_appearance IN ('padrao', 'clara'));
  END IF;
END $$;

COMMENT ON COLUMN public.company_nfe_settings.danfe_appearance IS
  'Aparência do DANFE da NF-e 55: padrao (faixas pretas) ou clara. Só estética.';
