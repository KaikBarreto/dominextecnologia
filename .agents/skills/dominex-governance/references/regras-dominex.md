# Contratos do Dominex — consultar por tarefa

Regras de domínio preservadas da main em 29/11/2026. Processo e modelos seguem o AGENTS.md atual.


## Higiene de Disco no Conductor

- `.context/` serve para anexos, screenshots, logs pequenos e handoffs. Nunca criar dentro dela copia do repositorio, `git worktree`, `node_modules`, `dist`, cache de build ou ambiente virtual.
- Preferir trabalhar no workspace atual. Se um worktree temporario for realmente necessario para integrar ou liberar codigo, cria-lo com `mktemp -d` sob `/private/tmp`, nunca dentro do workspace.
- Nao instalar dependencias novamente em varios worktrees temporarios sem necessidade. Quando o lockfile for identico, reutilizar as dependencias do workspace de forma segura ou rodar apenas a verificacao indispensavel.
- Ao concluir, remover worktrees temporarios apenas depois de confirmar que estao limpos e que todo commit necessario foi preservado. Nunca remover worktree de outra sessao ou agente.
- Artefatos grandes e regeneraveis de QA ficam em `/private/tmp`; copiar para `.context/` somente a evidencia final que o CEO precisa receber.
- Antes de criar artefato potencialmente grande, verificar `df -h` e `du -sh .context`. Com menos de 15 GB livres, evitar builds/copias paralelas e avisar o CEO.


## DomiLink e EcoTray

- Antes de alterar drivers de impressora, balanca ou leitor do DomiLink, e ao atualizar o checkout local do EcoSistema, executar `python3 scripts/domilink/check_ecotray.py` (usar `--source /caminho/EcoSistemaSaaS/ecotray` quando necessario).
- Revisar mudancas de origem e destino, testar as adaptacoes e so entao atualizar `docs/integrations/domilink-ecotray-sync.json` com `--accept --reviewed`. Ver `docs/integrations/domilink-ecotray.md`. Nao copiar automaticamente configuracao real, transporte inseguro nem alterar o repositorio vizinho sem escopo autorizado.
- Testes virtuais nao homologam hardware fisico. Separar implementacao, teste com doubles/virtual e validacao com equipamento real ao relatar compatibilidade.


## Regras Duraveis Importadas do CLAUDE.md

- RLS e seguranca; filtro client e UX. Sempre avaliar os dois.
- White-label e multi-tenant nao podem vazar dados entre empresas/tenants.
- Copy de UI, erro e email para usuario final deve ser PT-BR.
- Artigo vertical ou regulatorio deve responder a intencao logo no inicio, usar exemplo/checklist original, citar fontes primarias, conectar links internos e CTA coerente; video so entra quando acrescentar explicacao ou demonstracao e nunca substitui a resposta textual. Em norma, lei ou obrigacao, registrar data e responsavel pela revisao.
- Conteudo que explica lei, norma tecnica, obrigatoriedade ou responsabilidade profissional deve registrar data de revisao, citar fonte oficial vigente e passar por revisao periodica com responsavel tecnico/editorial identificado antes de publicacao ou republicacao.
- Codigos internos de backend, RPC, SQLSTATE, nomes de tabela, constraint ou detalhes tecnicos nunca devem aparecer em toast, email ou copy para usuario final; mapear o erro de dominio para uma orientacao clara em PT-BR antes do fallback generico e cobrir a familia de codigos com teste quando aplicavel.
- Hook e a fronteira do Supabase: componente nao deve chamar `supabase.from(...)` direto sem motivo claro.
- Intervalos escolhidos em calendario devem comparar por dia civil inclusivo; horario em `from`/`to` nao pode excluir o primeiro ou o ultimo dia selecionado.
- Cache React Query derivado deve compartilhar a raiz da entidade ou ser invalidado na mutation canonica junto com todas as leituras afetadas; nao depender apenas do callback do componente chamador.
- Conceito financeiro deve ter uma fonte canonica explicita e consistente entre UI, persistencia, relatorios, cobranca e conversoes; metricas auxiliares precisam de nome distinto.
- Toda mudanca de schema exige nova migration e revisao dos tipos gerados quando aplicavel.
- Toda mudanca na API Publica (rotas, schemas, scopes, autenticacao, rate limits, erros, idempotencia, disponibilidade ou ciclo de chaves) exige, na mesma entrega, revisar e atualizar quando necessario `docs/api/openapi.v1.yaml`, a experiencia `/docs` em `src/pages/docs/**`, os Markdown publicos em `public/docs/**`, `public/docs/llms.txt` e os testes de contrato/exemplos. Mesmo quando nao houver alteracao textual, registrar que a consistencia foi verificada. Exemplos devem usar somente dados ficticios e nunca conter segredos reais.
- Edge function privilegiada deve validar `Authorization` e permissao/role antes de agir.
- PWA/offline e contrato: mutacoes precisam ser idempotentes, com retry seguro e IDs client-side quando necessario.
- Vigencia de assinatura deve ser aplicada no gate visual e tambem no servidor/RLS dos dados criticos; indisponibilidade ou estado desconhecido falha fechado.
- Valor, ciclo e periodo de assinatura devem ser reconciliados no servidor a partir do pagamento persistido, nunca confiados ao payload do cliente ou a snapshot desatualizado da empresa.
- Checkout so pode anunciar liberacao depois que o webhook de pagamento persistir o novo status/vencimento; confirmacao visual do gateway, sozinha, nao concede acesso.
- Nao escrever em `src/TMP/`; e area gitignored de migracao antiga.
- Nao bumpar versao nem alterar changelog de cliente sem fluxo de Release Manager.
- Aplicacao de migration/deploy de edge function e trabalho tecnico, nao handoff manual para o CEO sem necessidade real.
- Mudanca interna de agentes, skills, docs, Codex, Claude ou Conductor nao muda `APP_VERSION` e nao entra no changelog de cliente.


## Padrao de UI para Listagens e Gestao

- Quando a tarefa principal for selecionar uma entidade e trabalhar no seu contexto, preferir lista compacta + detalhe contextual, com empty state antes da selecao e transicao lista→detalhe no mobile.
- A coluna de lista concentra busca, um unico botao `Filtros`, um unico botao `Ordenar` e paginacao; controles e o texto `Mostrando X de Y itens` devem refluir sem truncar.
- Em clientes/fornecedores, usar somente lista + detalhes. Em funcionarios, preservar Lista/Grade, abrir em lista + detalhes por padrao e manter o toggle junto das acoes de criacao.
- Subnavegacoes curtas de telas de gestao usam abas horizontais underline com rolagem no mobile; evitar sidebar local e cabecalhos que repetem o titulo da aba ativa.
- Abas horizontais extensas reutilizam `src/components/ui/HorizontalTabBar.tsx` (diretamente ou via MobilePillTabs/TabsList underline): setas clicaveis fora dos rotulos no desktop e celular, limites desabilitados, toque/teclado e selecao ativa revelada. Nao duplicar fades/setas decorativas locais. Na Area do Tecnico, texto, icone e underline ativos usam a cor canonica saturada da ferramenta.
- Edicoes frequentes pertencem ao detalhe e devem acontecer inline quando couber; evitar modal ou rota adicional que apenas replique os mesmos campos.
- Acoes secundarias como relatorio/exportacao usam botao neutro; criacao continua primaria. Badges semanticos usam cor saturada e texto branco, nunca fundo pastel com texto saturado.
- Cabecalhos list-detail alinham ajuda, navegacao e acoes na mesma faixa quando houver espaco, evitando linhas vazias. Acoes frequentes da entidade aparecem antes dos dados secundarios.
- Telas homologas nos produtos Dominex e EcoSistema compartilham estrutura, densidade e comportamento responsivo, preservando apenas campos e acoes proprios de cada produto.
- Dashboards usam hierarquia, tipografia e respiro para agrupar informacao; evitar borda, fundo branco e sombra em toda secao. Reservar superficies fortes para o resumo ou a acao principal.
- Cabeçalhos Kanban reutilizam `src/components/ui/KanbanColumnHeader.tsx`: fundo saturado da cor canonica da etapa/status, titulo/icone brancos, contador branco sobre `bg-white/20` e acoes acessiveis. Valores opcionais usam o slot children, sem ellipsis. Na busca, mostrar somente colunas com resultados; sem busca, preservar as colunas vazias de operacao. Nao copiar o JSX de uma tela para criar variacoes locais no PDV ou outros dominios.
- Valores monetarios operacionais nunca usam ellipsis: o container deve refluir, crescer ou adotar apresentacao compacta preservando o numero completo.
- Graficos de pizza destacam a fatia em hover/foco e atenuam as demais; tooltip e legenda acompanham o destaque, permanecem legiveis e sem clipping, e a geometria final deve renderizar sem animacao inicial enganosa.
- Fluxos longos em tela cheia reutilizam `src/components/ui/FullscreenWizard.tsx`: Sair com icone de saida no topo esquerdo (encerra o fluxo); Voltar fica reservado ao retorno de etapa no rodape, etapas no corpo, uma unica rolagem vertical, tipografia maior e acoes fixas no rodape com `FullscreenWizardAction` (52 px no celular, 56 px no desktop, texto negrito). Resumo contextual fica a direita no desktop e compacto no celular.
- Campos homologos nos wizards fullscreen reutilizam o mesmo componente e variante: cliente usa `CustomerSelectField variant="large"` (foto, busca e cadastro no mesmo campo) em orcamentos, contratos e OS; inputs e selects comuns seguem o tamanho de 48 px e texto de 16 px definido em `FullscreenWizard`, sem overrides locais que criem variacoes visuais. Preservar diferencas funcionais necessarias, como selecao multipla de servicos na OS.
- Titulos de criacao devem explicitar a acao com verbo no infinitivo + entidade, como `Criar orçamento` e `Adicionar serviço`; evitar o artigo quando nao acrescenta clareza e prejudica a leitura no celular. O acompanhamento de rascunho automatico fica no canto superior direito do cabecalho e informa salvando, destino real do salvamento ou falha. So anunciar salvo na conta depois da confirmacao do servidor; em falha de rede, identificar o backup local e oferecer nova tentativa.
- O rascunho automatico de criacao de orcamento e pessoal por usuario e empresa, expira 30 dias desde a ultima edicao e nao cria um orcamento comercial nem altera o catalogo. Salvar rascunho na lista e uma acao explicita separada, sem essa expiracao; editar outro orcamento existente deve preservar o rascunho pessoal de criacao. A numeracao definitiva e reservada no servidor ao abrir a criacao e acompanha o rascunho entre dispositivos; nao prever MAX+1 no cliente nem reciclar numeros abandonados. A reserva nao cria orcamento na listagem.
- Documentos numerados em fullscreen exibem a identificacao no topo pelo componente `DocumentNumberStatus`. Nova OS reserva o numero real no servidor e usa o UUID da reserva como id ao criar, sem criar registro vazio na listagem; na recorrencia, o numero exibido e o da primeira OS. Retomar rascunho preserva a reserva pessoal; descartar exige novo UUID. Nunca estimar MAX+1 nem reciclar numeros abandonados.
- Rascunhos simultaneos do PDV preservam versoes divergentes e excedentes recuperados sem truncar conteudo. Exclusao exige intencao explicita, nunca ausencia em snapshot; CAS usa a base confirmada do conteudo, nao o relogio local. Ao trocar empresa/usuario/caixa, mascarar imediatamente tambem conflitos e resolucoes antigas, descartando respostas atrasadas.
- Nesse padrao fullscreen, avisos secundarios como recuperacao de rascunho usam `FullscreenWizardNotice`/`DraftResumeNotice` no slot `floatingNotice`: centralizados horizontalmente acima da altura REAL do rodape, sem backdrop, sem capturar foco nem abrir modal sobre modal; animacao de entrada curta respeita movimento reduzido.
- Cancelar, Sair, Voltar, Fechar e acoes destrutivas/negativas usam vermelho saturado com texto e icone brancos no hover; acoes primarias e estados selecionados usam os tokens `primary`/`primary-foreground`: preto com conteudo branco no tema claro, branco com conteudo escuro no tema escuro. Nao fixar `bg-zinc-950 text-white` em controles que precisam acompanhar o tema. Verde fica reservado ao destaque e identidade da entidade.


## Seguranca e Segredos

- Nunca copiar, expor ou versionar `.env`, tokens, certificados, credenciais, dumps com dados de cliente ou arquivos LGPD sensiveis.
- `.env*`, `src/TMP/`, `public/TMP/`, `tools/maps-lead-scraper/` e midias pesadas gitignored devem ser tratados como locais/sensiveis.
- Em Supabase, revisar RLS, policies, roles e edge functions com rigor extra.
- Ao usar web, docs ou MCP, nao enviar segredos nem dados reais de cliente.
- Codex no Conductor deve usar o mesmo arquivo local de secrets do Claude Code quando existir: `.claude/secrets.local.env`.
- Nunca imprimir, resumir, colar em resposta, salvar em docs versionados ou incluir em diff qualquer valor vindo de `.env`, `.env.*` ou `.claude/secrets.local.env`.
- Para comandos que precisam de banco/API, carregar secrets apenas no processo do comando, em subshell, por exemplo: `(set -a; source .claude/secrets.local.env >/dev/null 2>&1; set +a; <comando>)`.
- Nunca criar arquivos derivados com segredo expandido, logs com env completo, snapshots de terminal com tokens ou artefatos que contenham credenciais.
- `.worktreeinclude` pode listar `.claude/secrets.local.env` como pattern local gitignored para novos workspaces, mas o arquivo em si nunca deve ser commitado.


## Code Review Rules

- Priorizar bugs, regressao de comportamento, seguranca, multi-tenant/RLS, dados financeiros/fiscais, offline/PWA e falta de teste relevante.
- Evitar comentarios de estilo se lint/format ja cobrem ou se nao houver risco real.
- Toda finding precisa citar arquivo/linha e explicar impacto pratico.
