-- Conflito de agenda passa a ser LIBERADO por padrao (com aviso e registro de
-- auditoria a cada sobreposicao). O bloqueio vira opt-in: a empresa liga
-- "Bloquear agendamentos conflitantes" nas Configuracoes, o que grava
-- allow_schedule_conflicts = false.
--
-- Por que: empresas de campo sobrepoem horario de proposito (servico de varios
-- dias, visita rapida no meio de outro atendimento). Com o bloqueio padrao, 95
-- de 97 empresas nao conseguiam marcar e o erro parecia defeito.
--
-- Todas as empresas passam a liberar: a opcao nasceu em 23/11 com default false
-- e so 2 empresas a ligaram; nao ha como distinguir quem desligou de proposito
-- de quem nunca mexeu. A API Publica continua sem override (shim inalterado).
-- Rollback: UPDATE ... SET allow_schedule_conflicts = false e DEFAULT false.

ALTER TABLE public.company_settings
  ALTER COLUMN allow_schedule_conflicts SET DEFAULT true;

UPDATE public.company_settings
   SET allow_schedule_conflicts = true
 WHERE allow_schedule_conflicts IS DISTINCT FROM true;

COMMENT ON COLUMN public.company_settings.allow_schedule_conflicts IS
  'true (padrao): usuarios aptos a criar/editar OS podem confirmar sobreposicao de agenda apos aviso; cada confirmacao fica auditada em schedule_conflict_overrides. false: empresa optou por bloquear conflitos. A API Publica permanece sem override.';
