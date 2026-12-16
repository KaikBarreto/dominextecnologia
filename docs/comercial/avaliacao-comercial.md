# Avaliação comercial Dominex

Prova em português com 28 questões contextualizadas de dificuldade média. As alternativas incorretas trabalham confusões comuns de demonstração e implantação. A prova v1 recebe entregas até 16/12/2026 às 23h59, horário de Brasília (America/Sao_Paulo, UTC−3). Não há nota de corte automática: a coordenação analisa o aproveitamento e as respostas.

## Uso

Em **Admin → Equipe → Visão geral → Avaliação comercial**, copiar o link, conferir questões/gabarito, consultar entregas ou pausar o recebimento. É necessário acesso master ou as três permissões `admin_vendedores`, `admin_vendedores_ver_todos` e `admin_vendedores_gerenciar`, também verificadas no servidor.

O participante informa nome e e-mail e toma ciência da finalidade dos dados. Responde uma questão por etapa, pode voltar para corrigir escolhas e revisa antes da entrega. O servidor calcula a nota e só então disponibiliza cada resposta correta, a escolha do participante, a justificativa e a indicação do conteúdo para revisão. A identificação é autodeclarada; não comprova vínculo com uma conta de vendedor.

O rascunho fica na mesma aba do navegador. A tentativa e o resultado são recuperáveis pelo token individual salvo nessa aba. Cada nova tentativa conta separadamente no histórico; são permitidos até cinco inícios por e-mail em 24 horas. Pausar bloqueia novos inícios e entregas, preservando o que já foi registrado. Resultados concluídos continuam acessíveis ao próprio participante.

## Prazo de entrega

A migration `20261216165000_sales_knowledge_deadline.sql` configura o corte exclusivo em 17/12/2026 às 00h00 de Brasília (03h00 UTC), incluindo todo o minuto 23h59 de 16/12. A faixa no topo mostra dias, horas, minutos e segundos no início, nas questões e na revisão. O contador usa o horário retornado pelo servidor e tempo monotônico do navegador; ao voltar à aba, a consulta é atualizada.

Depois do prazo, novos inícios e entregas são recusados pelas RPCs, inclusive em abas antigas ou chamadas diretas. Não há entrega automática de rascunho. Resultados já entregues continuam acessíveis e reenvios idempotentes recuperam o resultado original. O admin mostra o prazo e o estado encerrado; o botão de pausa/reabertura não estende o prazo. As colunas de prazo não concedem nova permissão de edição a usuários autenticados. Avaliações sem `closes_at` preservam o funcionamento anterior.

Validação adicional: `src/hooks/useSalesKnowledgeDeadline.test.ts` testa o relógio independente do dispositivo; `supabase/tests/sales_knowledge_deadline.sql` testa bloqueio, resultado preservado, ACL e corte por relógio real dentro de transação. Rollback operacional do prazo: a coordenação técnica pode atualizar `closes_at` ou defini-lo como NULL, preservando tentativas e resultados.

## Fontes e curadoria

Revisão editorial: Tech Lead, 15/12/2026. Fontes efetivamente consultadas:

- Roteiro oficial `docs/domiflix/trilha-de-tutoriais.md`, com capítulos, condições e limites das aulas T0 a T22. Não foi feita transcrição ou revisão audiovisual nesta entrega.
- Catálogo publicado de aulas na migration `20261106153000_import_domiflix_tutorials_2026_11.sql`.
- Conteúdo do site em `src/components/landing/SegmentsSection.tsx` e `src/pages/segmentos/segmentsData.ts`, especialmente Limpeza e Conservação e as condições do teste gratuito.

As perguntas incluem públicos atendidos, interpretação do caso de limpeza de piscinas, qualificação comercial, papel da Dominex, teste gratuito, módulos/permissões, cadastros, OS/agenda/checklists, rastreamento, conexão, estoque/PDV, orçamento/aceite, CRM, contratos/PMOC, portal, financeiro/DRE, Asaas, pré-requisitos fiscais, RH e WhatsApp. As questões fiscais tratam de pré-requisitos do produto, sem formular parecer jurídico ou prometer conformidade automática.

O catálogo com gabarito é versionado exclusivamente na migration `20261216090000_sales_knowledge_assessment.sql`. Mudanças de produto exigem revisar a prova e criar nova versão, preservando os snapshots das tentativas anteriores. Particularmente, revisar conexão, estoque, emissão fiscal e recursos liberados do WhatsApp quando esses contratos mudarem.

## Persistência e segurança

Duas tabelas internas com RLS, sem vínculo com dados de empresas clientes. O catálogo completo só é consultável pela coordenação autorizada. As RPCs públicas usam projeção explícita de campos e não devolvem gabarito, fontes ou explicações antes da entrega. O token individual tem entropia de UUID v4, atua como credencial e não é enumerado pela API.

O início registra no servidor uma cópia das questões em ordem sorteada. O envio exige todas as respostas válidas, bloqueia escrita direta de nota e usa lock de linha para tornar o reenvio idempotente. O resultado guarda o enunciado, alternativas, escolha, gabarito, justificativa e fonte da versão respondida. Sem alterações na API pública v1, formulários dos clientes, fluxos financeiros ou autenticação existentes.

## Verificação e publicação

- Teste SQL transacional: `supabase/tests/sales_knowledge_assessment.sql`, para banco local migrado. Cobre ACL/RLS, gabarito oculto, token inexistente, entradas inválidas, pausa, snapshot, nota total/parcial, reenvio e recuperação.
- Testes de interface e rascunho: `src/pages/SalesKnowledgePublic.test.tsx` e `src/lib/salesKnowledgeAssessment.test.ts`.
- QA no navegador com respostas fictícias e PostgreSQL isolado: fluxo público completo, falha/reenvio, recarga, 28 explicações, consulta administrativa, pausa/reabertura e viewports 1440 e 390 px. Não equivale a homologação no Supabase publicado.

Em 15/12/2026, após autorização do CEO, a migration `20261216090000` foi aplicada isoladamente em produção e registrada no histórico na mesma transação. O teste SQL passou com rollback integral, sem deixar participantes fictícios. A API pública confirmou a prova ativa com 28 questões e gabarito oculto; a leitura anônima direta das duas tabelas foi bloqueada.

Os tipos do schema remoto foram regenerados para conferência dos novos contratos. O arquivo global gerado apresenta divergências anteriores extensas; o hook mantém seu contrato aditivo local sem incorporar alterações de outros módulos. O TypeScript continua com os mesmos 79 erros previamente identificados; os 26 testes relacionados, ESLint focado e auditoria de RLS passaram. A publicação do frontend segue o push na `main` e o build do Cloudflare Pages. Esta é uma ferramenta interna de treinamento, sem mudança de versão ou changelog dos clientes.

Não executar um push indiscriminado de migrations pendentes: o workflow de Supabase já apresentava divergência de histórico antes desta entrega. Para suspender o uso, pausar a avaliação; para rollback de código, retirar a entrada de UI e revogar as RPCs, preservando o histórico de respostas.
