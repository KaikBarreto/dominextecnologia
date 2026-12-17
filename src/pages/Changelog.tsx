import { useState, useMemo } from 'react';
import { Search, History, Sparkles, Wrench, Bug, Shield, ChevronDown, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { APP_VERSION } from '@/config/version';
import { cn, fuzzyIncludesAny } from '@/lib/utils';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';

export type ChangeCategory = 'recurso' | 'melhoria' | 'correcao' | 'seguranca';

export interface Change {
  title: string;
  description: string;
  category: ChangeCategory;
}

export interface ChangelogEntry {
  version: string;
  date: string;
  type: 'major' | 'minor' | 'patch';
  changes: Change[];
}

const CATEGORY_ICONS: Record<ChangeCategory, LucideIcon> = {
  recurso: Sparkles,
  melhoria: Wrench,
  correcao: Bug,
  seguranca: Shield,
};

export const changelog: ChangelogEntry[] = [
  {
    version: '1.45.17',
    date: '17 de dezembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Assinatura do cliente por link',
        category: 'recurso',
        description: 'Quando o responsável não estiver no local na hora do serviço, toque em Enviar link para assinar na assinatura do cliente ou numa pergunta de assinatura do checklist. O link vai pelo WhatsApp, a pessoa abre no celular, confere a OS, digita o nome e assina. A assinatura entra sozinha na OS, mesmo depois de finalizada, e o link vale por 7 dias e só pode ser usado uma vez. Com o link enviado, dá para finalizar a OS mesmo com a assinatura obrigatória ainda pendente.',
      },
      {
        title: 'Assinatura no local ou à distância',
        category: 'melhoria',
        description: 'No relatório e no PDF da OS, cada assinatura mostra um selo: Assinada no local, com data, hora e endereço, ou Assinada à distância, com o nome de quem assinou, data e hora. Assinaturas que ainda aguardam o link aparecem como pendentes.',
      },
    ],
  },
  {
    version: '1.45.16',
    date: '17 de dezembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Troca de e-mail de acesso mais segura',
        category: 'seguranca',
        description: 'Ao editar o e-mail de acesso de um usuário em Usuários, a troca só é aceita para pessoas da sua própria empresa. Se o novo e-mail já pertencer a outra conta, o sistema avisa com uma mensagem clara.',
      },
    ],
  },
  {
    version: '1.45.15',
    date: '17 de dezembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Indique e Ganhe',
        category: 'recurso',
        description: 'No menu da sua foto de perfil, a nova tela Indique e Ganhe traz o seu link de indicação, com botão para enviar no WhatsApp. A empresa que se cadastrar pelo link ganha 30% de desconto na primeira mensalidade ou 10% na primeira anuidade, e você ganha o mesmo valor em crédito para a sua assinatura, liberado 14 dias depois do pagamento dela. O crédito abate até metade de cada renovação, o que sobrar fica guardado, e a tela mostra o saldo, cada indicação e o extrato.',
      },
    ],
  },
  {
    version: '1.45.14',
    date: '16 de dezembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Kardex do estoque abre normalmente no iPhone',
        category: 'correcao',
        description: 'O Kardex voltou a abrir em versões antigas do Safari e também continua disponível quando o navegador bloqueia o armazenamento temporário da sessão.',
      },
    ],
  },
  {
    version: '1.45.13',
    date: '15 de dezembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Preparação para a Reforma Tributária de 2027',
        category: 'melhoria',
        description: 'As notas passam a considerar as regras de IBS e CBS pela data da operação. No Simples Nacional, o padrão é manter esses impostos dentro do DAS, com opção para informar a escolha de pagar por fora.',
      },
      {
        title: 'Notas de crédito e débito de mercadorias',
        category: 'recurso',
        description: 'A partir de uma nota autorizada, registre descontos, recusa total ou parcial de mercadoria e multa ou juros. Os ajustes preservam o vínculo com a nota original; estoque físico e financeiro continuam sob seu controle.',
      },
      {
        title: 'Conferência mensal de IBS e CBS com gráficos',
        category: 'recurso',
        description: 'A Apuração assistida reúne as notas de mercadorias por mês e emitente, com gráficos de CBS e IBS e evolução dos últimos seis meses. Compras aparecem como créditos potenciais a apropriar, separados das pendências de conferência.',
      },
    ],
  },
  {
    version: '1.45.12',
    date: '14 de dezembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Retomada de notas preparadas em versões anteriores',
        category: 'correcao',
        description: 'Notas fiscais de produto preparadas em versões anteriores agora também podem continuar com segurança, preservando a mesma numeração, chave e dados da emissão.',
      },
    ],
  },
  {
    version: '1.45.11',
    date: '14 de dezembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Retomada segura de notas fiscais pendentes',
        category: 'correcao',
        description: 'Notas fiscais de produto que já estavam preparadas e ficaram pendentes agora podem continuar com a mesma numeração e os mesmos dados, sem iniciar uma nova emissão.',
      },
    ],
  },
  {
    version: '1.45.10',
    date: '13 de dezembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Aviso da próxima nota automática mostra a parcela certa',
        category: 'correcao',
        description: 'No contrato, o aviso da nota fiscal automática agora considera a opção escolhida em Quando a nota sai e mostra a parcela que realmente será faturada, com o dia em que a nota sai. Antes ele podia apontar uma parcela do mês que não seria mais faturada, com o valor antigo depois de um reajuste.',
      },
      {
        title: 'Proteção contra nota em duplicidade na emissão automática',
        category: 'seguranca',
        description: 'Se o mês já tiver uma nota emitida manualmente para o mesmo cliente e com o mesmo valor, a emissão automática para e pede a sua confirmação antes de emitir outra.',
      },
    ],
  },
  {
    version: '1.45.9',
    date: '12 de dezembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Exportação contábil das notas fiscais',
        category: 'recurso',
        description: 'Em Notas Fiscais, o botão Ações agora traz a Exportação contábil. Escolha o período, os tipos de nota e a situação, e baixe em um só pacote os XMLs, os PDFs e uma planilha com a relação de tudo, pronto para enviar ao contador.',
      },
      {
        title: 'Configurações fiscais dentro do botão Ações',
        category: 'melhoria',
        description: 'O acesso às Configurações fiscais saiu do topo da tela de Notas Fiscais e passou a ficar no botão Ações, junto da exportação contábil.',
      },
      {
        title: 'Baixar XML em todas as notas de serviço',
        category: 'correcao',
        description: 'A opção Baixar XML agora aparece em todas as notas de serviço autorizadas ou canceladas, tanto na lista quanto nos detalhes da nota.',
      },
    ],
  },
  {
    version: '1.45.8',
    date: '12 de dezembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Avisos de mensalidade pagos somem automaticamente',
        category: 'correcao',
        description: 'Depois da confirmação do pagamento, avisos antigos de vencimento ou mensalidade pendente deixam de aparecer na central de notificações.',
      },
    ],
  },
  {
    version: '1.45.7',
    date: '10 de dezembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Horários sobrepostos liberados, com aviso',
        category: 'melhoria',
        description: 'Ao marcar uma OS num horário em que o técnico já tem atendimento, o sistema mostra qual OS está no caminho e deixa você confirmar com "Marcar mesmo assim". A justificativa agora é opcional, e fica registrado quem confirmou.',
      },
      {
        title: 'Opção para bloquear horários sobrepostos',
        category: 'melhoria',
        description: 'Quem prefere impedir dois atendimentos no mesmo horário para o mesmo técnico liga "Bloquear agendamentos conflitantes" em Configurações, aba Usabilidade, na parte Agenda.',
      },
    ],
  },
  {
    version: '1.45.6',
    date: '10 de dezembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Aviso de conflito de agenda diz quem está ocupado',
        category: 'correcao',
        description: 'Ao criar uma OS num horário em que um dos técnicos marcados já tem atendimento, o aviso agora mostra o nome do técnico, a OS e o horário dela. Assim fica fácil perceber quando o técnico anterior continuou marcado junto com o novo e desmarcá-lo.',
      },
      {
        title: 'OS não fica mais sem responsável',
        category: 'correcao',
        description: 'Quando um técnico adicional da OS já estava ocupado no horário, a OS era criada sem nenhum responsável. Agora o sistema avisa antes de criar, para você ajustar o horário ou os técnicos.',
      },
    ],
  },
  {
    version: '1.45.5',
    date: '10 de dezembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Notas fiscais por mais de um CNPJ',
        category: 'recurso',
        description: 'Agora a empresa pode emitir NFS-e, NF-e e NFC-e por mais de um CNPJ. Em Configurações fiscais, use "Adicionar CNPJ": cada CNPJ tem seu próprio certificado digital, impostos, endereço e numeração. Duas configurações fiscais estão inclusas no plano e cada adicional custa R$ 100 por mês.',
      },
      {
        title: 'Escolha do CNPJ na hora de emitir',
        category: 'melhoria',
        description: 'Quem tem mais de um CNPJ escolhe por qual deles a nota sai, vê o CNPJ escolhido no topo da nota e confirma antes de enviar. O sistema lembra a última escolha de cada usuário. As listas mostram de qual CNPJ cada nota saiu e dá para filtrar por CNPJ, inclusive nas notas recebidas. Quem tem um CNPJ só não vê diferença.',
      },
    ],
  },
  {
    version: '1.45.4',
    date: '10 de dezembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Aulas da Domiflix sem travar no celular',
        category: 'correcao',
        description: 'No celular, algumas aulas paravam no meio e travavam ao tentar voltar o vídeo. Agora o vídeo carrega direto, mostra quando está carregando e, se a internet cair, volta sozinho do mesmo ponto. Também dá para arrastar a barra do vídeo com o dedo.',
      },
      {
        title: 'Tela de pausa cabe no celular',
        category: 'melhoria',
        description: 'O aviso "Você está assistindo", que aparece com a aula pausada, ficava grande demais no celular e saía da tela. Agora ele se ajusta ao tamanho do vídeo.',
      },
    ],
  },
  {
    version: '1.45.3',
    date: '10 de dezembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Desconto na hora de faturar a OS',
        category: 'recurso',
        description: 'No Faturar OS, logo acima do total, toque em Adicionar desconto, escolha se é em reais ou em porcentagem e confira o novo total antes de confirmar. Vale em todas as telas onde você fatura a OS: lista de OS, agenda, relatório do serviço e detalhe da OS. O valor com desconto é o mesmo no recibo, no relatório e no Financeiro. Dá para alterar ou remover o desconto até o primeiro recebimento; depois disso, o ajuste é feito pelo Financeiro.',
      },
      {
        title: 'Barra de rolagem não cobre mais os valores',
        category: 'melhoria',
        description: 'Nas janelas do sistema no computador, a barra de rolagem ficava colada nos valores alinhados à direita. Agora ela fica afastada do conteúdo.',
      },
    ],
  },
  {
    version: '1.45.2',
    date: '10 de dezembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Aviso de OS reagendada no WhatsApp',
        category: 'recurso',
        description: 'Quando a data ou o horário de uma visita muda, o cliente recebe uma mensagem com a nova data, poucos minutos depois da alteração. O aviso só vai para quem já recebeu alguma mensagem sobre aquela OS e, se você mudar de novo logo em seguida, só a última data é enviada. Para ligar, acesse Configurações, WhatsApp, Automações e ative OS reagendada.',
      },
      {
        title: 'Lembrete de visita não se perde mais',
        category: 'correcao',
        description: 'Quando a OS era marcada ou adiada para o dia seguinte depois do horário de envio de lembretes, o lembrete da véspera não chegava. Agora ele sai na manhã da visita, assim que o horário de envio abre, desde que a visita ainda não tenha acontecido. Quem já recebeu na véspera não recebe de novo.',
      },
    ],
  },
  {
    version: '1.45.1',
    date: '9 de dezembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Trabalho em feriado e folga vira hora extra',
        category: 'correcao',
        description: 'Quando o funcionário bate ponto em um feriado ou em um dia de folga da jornada dele, todas as horas trabalhadas contam como hora extra. Antes, o sistema descontava a jornada normal e meio período nesse dia podia até gerar saldo negativo. No Histórico, o dia aparece com o selo Feriado trabalhado ou Folga trabalhada.',
      },
    ],
  },
  {
    version: '1.45.0',
    date: '9 de dezembro de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Feriados da empresa no Controle de Ponto',
        category: 'recurso',
        description: 'Agora dá para cadastrar os feriados da cidade, do estado e os pontos facultativos em Funcionários, Controle de Ponto, Config. Nesses dias ninguém fica com falta, e o feriado também aparece na Agenda. O feriado pode valer só para um ano ou repetir todo ano.',
      },
      {
        title: 'Abono de dia no ponto',
        category: 'recurso',
        description: 'No Histórico do ponto, ao abrir um dia, quem gerencia o ponto pode usar Abonar dia e informar o motivo. O dia deixa de contar como falta; se houver batidas, só as horas que faltaram são perdoadas. O abono pode ser removido com justificativa e fica registrado para conferência.',
      },
      {
        title: 'Consciência Negra considerada como feriado',
        category: 'correcao',
        description: 'O dia 20 de novembro, feriado nacional, deixou de aparecer como falta no Controle de Ponto.',
      },
      {
        title: 'Feriados nacionais protegidos',
        category: 'seguranca',
        description: 'Os feriados nacionais agora são somente leitura, e cada empresa vê e altera apenas os feriados que ela mesma cadastrou.',
      },
    ],
  },
  {
    version: '1.44.3',
    date: '8 de dezembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Horário da OS sem duração de 24 horas por engano',
        category: 'correcao',
        description: 'Ao mudar o horário de início de uma OS, o término agora acompanha a mudança e a duração continua a mesma. Antes, um início igual ou depois do término podia transformar a visita em 24 horas sem aviso e ocupar o técnico o dia todo. Quando a jornada realmente termina no dia seguinte, a tela mostra um aviso com a duração total.',
      },
    ],
  },
  {
    version: '1.44.2',
    date: '7 de dezembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Faltas identificadas nos dias sem batida',
        category: 'correcao',
        description: 'O Controle de Ponto agora marca como falta os dias úteis passados em que o funcionário não registrou nenhuma batida. A identificação respeita a jornada individual, a jornada padrão da empresa, a data de admissão e os feriados, e atualiza o saldo do Histórico, do Relatório e do arquivo CSV.',
      },
    ],
  },
  {
    version: '1.44.1',
    date: '7 de dezembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Configurações fiscais mais organizadas',
        category: 'melhoria',
        description: 'A configuração fiscal agora ocupa uma tela completa, com áreas separadas para dados da empresa, impostos, cenários fiscais e documentos. As abas e subabas deixam cada grupo mais fácil de localizar e revisar.',
      },
      {
        title: 'Numeração de NF-e e NFS-e em um só lugar',
        category: 'recurso',
        description: 'A nova área de numeração permite configurar as séries e os últimos números usados na NF-e e na NFS-e. A tela explica a diferença entre o sequencial enviado pelo sistema e o número oficial atribuído pelo órgão fiscal.',
      },
      {
        title: 'Operação fiscal com orientações e avisos',
        category: 'melhoria',
        description: 'O módulo de notas fiscais ganhou orientações expansíveis para as principais rotinas e um aviso mais claro quando o certificado digital estiver próximo do vencimento.',
      },
      {
        title: 'Recebimento e estoque fiscal mais claros',
        category: 'melhoria',
        description: 'As telas de notas recebidas e estoque fiscal agora mostram contadores, filtros mais claros, estados vazios explicativos e uma navegação mais consistente no computador e no celular.',
      },
    ],
  },
  {
    version: '1.44.0',
    date: '5 de dezembro de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Histórico do ponto com lançamentos e correções',
        category: 'recurso',
        description: 'Quem tem permissão para gerenciar funcionários agora pode lançar batidas em dias sem registro, corrigir data, horário e tipo, e excluir lançamentos com uma justificativa. Todas as alterações permanecem disponíveis para conferência no histórico.',
      },
    ],
  },
  {
    version: '1.43.11',
    date: '5 de dezembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Orçamento protegido pelas permissões da OS',
        category: 'seguranca',
        description: 'A área de orçamento da ordem de serviço agora só é exibida e carregada para quem tem permissão de alterar preços.',
      },
      {
        title: 'Edição da OS sem reagendamento indevido',
        category: 'correcao',
        description: 'Editar descrição, observações ou outros dados da ordem de serviço não tenta mais alterar a agenda quando data, horário e responsáveis permanecem iguais.',
      },
    ],
  },
  {
    version: '1.43.10',
    date: '4 de dezembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Horários de execução no histórico do equipamento',
        category: 'correcao',
        description: 'Ao abrir o relatório pelo histórico de um equipamento, agora são exibidos os horários de início e fim da execução do serviço. Quando a equipe registrou check-in e check-out, esses horários aparecem com os respectivos dados do atendimento.',
      },
    ],
  },
  {
    version: '1.43.9',
    date: '4 de dezembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Dossiê e Planilha do PMOC com dados colados de planilha',
        category: 'correcao',
        description: 'Quando o nome ou o local de um equipamento era colado de uma planilha, o texto podia trazer uma tabulação invisível e o Dossiê e a Planilha do PMOC não eram gerados. Agora os documentos saem normalmente, e o mesmo vale para quebras de linha e símbolos especiais em qualquer dado do cadastro.',
      },
    ],
  },
  {
    version: '1.43.8',
    date: '3 de dezembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'DANFE da NF-e sem as faixas pretas',
        category: 'recurso',
        description: 'Em Notas Fiscais > Configurações > NF-e e NFC-e, agora existe a opção “Aparência do DANFE”. Escolha “Padrão”, com os títulos em faixa preta, ou “Clara”, sem as faixas, que gasta menos tinta na impressão. A escolha vale também para as notas já emitidas: basta abrir o PDF de novo.',
      },
      {
        title: 'Emissão de NF-e mais rápida',
        category: 'melhoria',
        description: 'A nota nova agora vai direto para a SEFAZ, sem uma consulta extra antes do envio. A emissão fica mais rápida e diminui o risco de a SEFAZ bloquear o CNPJ por excesso de consultas. Se a SEFAZ do estado estiver fora do ar, o sistema avisa na hora e a nota fica salva para você continuar a emissão depois.',
      },
      {
        title: 'Manifestação de notas recebidas voltou a ser aceita',
        category: 'correcao',
        description: 'Dar ciência ou confirmar a operação de uma NF-e recebida voltou a funcionar normalmente depois de uma mudança no ambiente nacional da SEFAZ.',
      },
    ],
  },
  {
    version: '1.43.7',
    date: '3 de dezembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Renovação de contrato sem alteração parcial',
        category: 'correcao',
        description: 'Ao renovar um contrato, o novo prazo e as novas visitas agora são salvos juntos. Se houver conflito de agenda ou outra falha, nada é alterado. Quando a empresa permite conflitos, a tela oferece a autorização com justificativa registrada.',
      },
      {
        title: 'Orçamento aprovado com acesso direto à ordem de serviço',
        category: 'melhoria',
        description: 'A ação “Gerar OS” agora aparece diretamente no orçamento aprovado. Depois da conversão, a mesma área mostra “Abrir OS”, reduzindo cliques e deixando claro o próximo passo.',
      },
    ],
  },
  {
    version: '1.43.6',
    date: '3 de dezembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Documentos do PMOC atualizados com os dados salvos',
        category: 'correcao',
        description: 'Depois de alterar e salvar um contrato, o dossiê e os demais documentos do PMOC agora podem ser gerados novamente com as informações mais recentes. A tela também explica o que ainda precisa ser preenchido sem bloquear a emissão por dados que são apenas recomendados.',
      },
    ],
  },
  {
    version: '1.43.5',
    date: '2 de dezembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Venda do PDV abre mais rápido',
        category: 'melhoria',
        description: 'Em lojas com muitos produtos, a tela de venda do PDV carrega o catálogo em uma fração do tempo anterior. As telas de estoque e de ordens de serviço também ficaram mais rápidas.',
      },
    ],
  },
  {
    version: '1.43.4',
    date: '2 de dezembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Estoque e ordens de serviço mais rápidos',
        category: 'melhoria',
        description: 'As telas de estoque, ordens de serviço e orçamentos carregam mais rápido, principalmente em empresas com muitos registros. O financeiro também passa a carregar os lançamentos de forma mais eficiente conforme o volume cresce.',
      },
    ],
  },
  {
    version: '1.43.3',
    date: '2 de dezembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Financeiro mais rápido com muitos lançamentos',
        category: 'melhoria',
        description: 'Em empresas com milhares de lançamentos, salvar uma conta, dar baixa e abrir as telas do financeiro ficou muito mais rápido. Antes, cada gravação podia deixar a tela aguardando por vários segundos.',
      },
    ],
  },
  {
    version: '1.43.2',
    date: '2 de dezembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Exclusão de material com saldo mediante confirmação',
        category: 'melhoria',
        description: 'Ao excluir um material que ainda possui saldo, o estoque agora mostra a quantidade consolidada e permite continuar com uma confirmação explícita. O cadastro, o histórico e as quantidades registradas continuam preservados para consulta ou restauração.',
      },
    ],
  },
  {
    version: '1.43.1',
    date: '1 de dezembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Dinheiro em espécie separado das contas bancárias',
        category: 'melhoria',
        description: 'O financeiro e o PDV agora identificam separadamente o dinheiro físico guardado no caixa ou cofre, as contas bancárias e os cartões. O cadastro de contas também conclui mais rapidamente e a tela de contas permanece estável durante o carregamento.',
      },
    ],
  },
  {
    version: '1.43.0',
    date: '1 de dezembro de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Exportação do estoque com colunas personalizadas',
        category: 'recurso',
        description: 'Ao exportar o estoque em PDF ou Excel, agora é possível escolher os materiais e as informações do arquivo, incluindo nome, descrição, SKU, NCM, categoria, quantidades, unidade e valores.',
      },
      {
        title: 'Exclusão recuperável de materiais em qualquer estoque',
        category: 'melhoria',
        description: 'A ação "Excluir material" agora aparece tanto no estoque geral quanto em um local específico. O material sai das operações de todos os locais, mas seu cadastro e histórico continuam preservados para restauração. Em um local específico, a opção de remover somente daquele local continua disponível.',
      },
    ],
  },
  {
    version: '1.42.12',
    date: '30 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Resumo financeiro completo dentro da ordem de serviço',
        category: 'melhoria',
        description: 'Nos detalhes da OS, tanto em Ordens de Serviço quanto na Agenda, agora aparecem separadamente o valor faturado, o valor já recebido e o saldo pendente. Assim, fica mais fácil acompanhar o pagamento sem sair da ordem de serviço.',
      },
    ],
  },
  {
    version: '1.42.11',
    date: '30 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Opção de anexar fotos mais fácil de encontrar no checklist',
        category: 'melhoria',
        description: 'Ao configurar uma pergunta com foto, a opção para permitir imagens da galeria agora aparece logo abaixo do tipo de resposta. O técnico pode tirar uma foto na hora ou escolher uma imagem salva, conforme a configuração do checklist.',
      },
    ],
  },
  {
    version: '1.42.10',
    date: '30 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Valor da conta pode ser corrigido ao receber',
        category: 'melhoria',
        description: 'Ao receber uma conta manual simples, agora é possível ajustar o valor total combinado com o cliente e informar quanto foi recebido na mesma confirmação. Contas ligadas a vendas ou outros registros continuam protegidas contra alteração.',
      },
    ],
  },
  {
    version: '1.42.9',
    date: '29 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Destinatários de cobrança por e-mail voltam a carregar',
        category: 'correcao',
        description: 'Se a configuração do canal ou dos destinatários não carregar, a tela informa o que aconteceu e o botão "Tentar novamente" atualiza tudo o que é necessário, sem presumir envios por segurança.',
      },
    ],
  },
  {
    version: '1.42.8',
    date: '28 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Telas voltam a abrir depois de uma atualização do sistema',
        category: 'correcao',
        description: 'Quando saía uma atualização, algumas telas podiam ficar presas no aviso "Vamos retomar daqui" até a página ser recarregada à mão. Agora o sistema se atualiza sozinho e o botão "Tentar novamente" abre a tela de verdade.',
      },
    ],
  },
  {
    version: '1.42.7',
    date: '28 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Aula inicial da Domiflix pode ser pulada',
        category: 'melhoria',
        description: 'No primeiro acesso, a aula de boas-vindas passa a ser recomendada: você pode assistir na hora ou tocar em "Pular e começar a usar". O ponto assistido fica salvo e o sistema continua lembrando até você concluir.',
      },
      {
        title: 'Dá para voltar o vídeo na aula inicial',
        category: 'melhoria',
        description: 'Na aula de boas-vindas agora é possível voltar 10 segundos ou clicar na barra para rever um trecho que você já assistiu.',
      },
    ],
  },
  {
    version: '1.42.6',
    date: '27 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Sidebar recolhida sem botão extra no cabeçalho',
        category: 'melhoria',
        description: 'A sidebar continua recolhida por padrão e abre temporariamente ao passar o mouse. Para mantê-la sempre aberta, ative a opção em Configurações → Aparência.',
      },
    ],
  },
  {
    version: '1.42.5',
    date: '27 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Nomes dos materiais mais legíveis no estoque',
        category: 'melhoria',
        description: 'Nomes longos ocupam até duas linhas antes das reticências, e o nome completo aparece ao lado ao passar o mouse ou navegar pelo teclado. A estrela do estoque principal fica junto do nome, inclusive quando ele quebra de linha.',
      },
    ],
  },
  {
    version: '1.42.4',
    date: '27 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Altere a quantidade do material sem sair da edição',
        category: 'correcao',
        description: 'Ao editar pela visão geral do estoque, escolha o local e informe a quantidade final desejada. A diferença fica registrada no histórico, e alterar somente cadastro ou preço mantém o saldo. O menu de três pontos permanece visível mesmo quando a tabela exige rolagem lateral.',
      },
    ],
  },
  {
    version: '1.42.3',
    date: '26 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Importe notas recebidas pelo XML',
        category: 'recurso',
        description: 'Em Notas Recebidas, use Importar XML para trazer uma NF-e ou NFS-e emitida para a sua empresa. O sistema confere o destinatário e a autorização da nota antes de salvar, mostra os dados fiscais e permite baixar o XML ou abrir a DANFE.',
      },
      {
        title: 'Aproveite a NF-e na compra e no estoque sem duplicar',
        category: 'melhoria',
        description: 'Depois de importar uma NF-e, lance a compra, vincule ou cadastre os materiais e registre a entrada no estoque. A mesma nota não gera a compra nem o movimento de estoque duas vezes, e o financeiro usa o valor total autorizado da nota.',
      },
    ],
  },
  {
    version: '1.42.2',
    date: '26 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Receba o saldo da OS em quantos pagamentos precisar',
        category: 'correcao',
        description: 'Uma conta de R$ 700 pode receber R$ 300, depois R$ 300 e por fim R$ 100. A OS e Contas a Receber usam a mesma conta, mantêm somente o restante em aberto e atualizam os resumos sem somar pagamentos duas vezes. Cada recebimento mantém seu recibo, com proteção contra confirmações repetidas.',
      },
    ],
  },
  {
    version: '1.42.1',
    date: '26 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Fature a diferença de uma OS com recebimento anterior',
        category: 'correcao',
        description: 'Se um lançamento antigo já foi quitado por um valor menor que o total da OS, a tela identifica a diferença e permite lançar somente o que falta a receber. O pagamento anterior fica preservado, com proteção contra complementos repetidos.',
      },
      {
        title: 'Recibo e histórico acessíveis no faturamento',
        category: 'melhoria',
        description: 'Consulte os recibos dos pagamentos confirmados e abra o Financeiro mesmo quando as contas existentes já estão quitadas. Internamente, o recibo também pode ser emitido antes da conclusão do atendimento.',
      },
    ],
  },
  {
    version: '1.42.0',
    date: '26 de novembro de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Valores e itens no relatório da OS',
        category: 'recurso',
        description: 'Escolha em cada OS se o cliente pode ver serviços, produtos, quantidades, preços e total no relatório, no PDF e no link do atendimento. A exibição dos valores começa desligada.',
      },
      {
        title: 'Receba a OS em partes e acompanhe o saldo',
        category: 'recurso',
        description: 'Ao faturar, aproveite o orçamento da OS ou informe seus itens e valores. Registre o total ou apenas uma parte recebida e acompanhe o restante na mesma conta, evitando faturar a mesma OS duas vezes.',
      },
      {
        title: 'Recibos de cada pagamento para sua empresa e seu cliente',
        category: 'recurso',
        description: 'Gere um recibo dos valores confirmados, com identificação de pagamentos parciais e detalhes da contratação. O recibo fica disponível no relatório da OS, nos recebimentos do Financeiro, na ficha e no portal autorizado do cliente.',
      },
      {
        title: 'Orçamento em campo e execução independente',
        category: 'melhoria',
        description: 'Ajuste serviços, produtos e quantidades durante o atendimento; mudar preço exige permissão. Ao gerar a OS de um orçamento, escolha se deseja preparar equipamentos e checklists naquele momento: os serviços definem o preço e os checklists definem a execução.',
      },
      {
        title: 'Modais mais legíveis no celular',
        category: 'melhoria',
        description: 'Títulos e orientações aproveitam melhor a largura da tela, com o botão Fechar separado para evitar que o texto fique espremido.',
      },
    ],
  },
  {
    version: '1.41.90',
    date: '26 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Destaques visuais no padrão da plataforma',
        category: 'correcao',
        description: 'Botões, seleções e indicadores nas configurações do WhatsApp e nas prévias de e-mail agora usam o padrão preto com texto e ícones brancos no tema claro, mantendo o contraste correto no tema escuro.',
      },
    ],
  },
  {
    version: '1.41.89',
    date: '26 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Conheça as áreas do WhatsApp antes de conectar',
        category: 'melhoria',
        description: 'A aba Conexão agora aparece primeiro, seguida de Automações, Atendimento, Modelos, Campanhas e Histórico. Você pode navegar por todas elas antes de conectar o número; enquanto estiver desconectado, a tela avisa que configurações, salvamentos e envios continuam desativados.',
      },
      {
        title: 'Logo da Dominex nas prévias de e-mail',
        category: 'correcao',
        description: 'As prévias ampliadas dos modelos de e-mail voltam a mostrar o logo oficial da Dominex no rodapé, com contraste correto sobre o fundo escuro.',
      },
      {
        title: 'Janelas de edição sem contorno indevido',
        category: 'correcao',
        description: 'Ao abrir uma aba dentro de uma janela de edição, o conteúdo não recebe mais uma borda preta ao redor de toda a área. O destaque de foco continua nos controles de navegação e nos campos.',
      },
    ],
  },
  {
    version: '1.41.88',
    date: '26 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Venda cancelada no PDV não aparece mais como conta a receber',
        category: 'correcao',
        description: 'Quando uma venda no fiado era cancelada no PDV, as contas dela continuavam aparecendo em Contas a Receber como pendentes ou vencidas. Agora elas saem da lista, dos totais, da busca e do calendário.',
      },
      {
        title: 'Baixa de fiado do PDV pelo Financeiro',
        category: 'correcao',
        description: 'Ao marcar como recebida uma conta de fiado que veio do PDV, o Financeiro mostrava "Registro não encontrado". Agora ele abre a conta do cliente, onde você informa como recebeu e o saldo dele é atualizado. Editar essas contas continua sendo feito pela venda, e o menu passa a explicar isso.',
      },
    ],
  },
  {
    version: '1.41.87',
    date: '26 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Edição de materiais no Estoque geral',
        category: 'correcao',
        description: 'Ao usar a visão Estoque geral, a ação Editar volta a abrir normalmente o cadastro do material. A quantidade de cada item continua sendo controlada separadamente em cada local de estoque.',
      },
    ],
  },
  {
    version: '1.41.86',
    date: '26 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Nome da sua empresa na aba do navegador',
        category: 'correcao',
        description: 'Nos links públicos da sua empresa, como cobrança, orçamento, portal do cliente, contrato, formulário de cadastro, ponto e ordem de serviço, o título da aba do navegador passa a mostrar o tipo do link e o nome da empresa. Antes, depois que a página carregava, o título voltava a citar a plataforma.',
      },
    ],
  },
  {
    version: '1.41.85',
    date: '26 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Venda recusada no PDV pode ser corrigida e finalizada',
        category: 'correcao',
        description: 'Quando o sistema recusava uma venda, por exemplo por limite de fiado insuficiente ou falta de permissão, o atendimento ficava preso e pedia conferência em Pedidos ao trocar a forma de pagamento ou ajustar os itens. Agora basta corrigir o que foi apontado e finalizar de novo. A conferência em Pedidos continua sendo pedida somente quando o envio fica sem resposta, para evitar venda em duplicidade.',
      },
    ],
  },
  {
    version: '1.41.84',
    date: '26 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cliente escolhe as parcelas no link de pagamento',
        category: 'recurso',
        description: 'Ao gerar uma cobrança no cartão, você pode marcar "Cliente escolhe" e definir só o máximo de parcelas, por exemplo até 10x. No link de pagamento, o cliente vê as opções e escolhe em quantas vezes quer pagar. Quando a taxa do cartão fica por conta da sua empresa, as opções aparecem como sem juros; quando a taxa é repassada ao cliente, cada opção mostra o total a pagar. O resumo do recebimento mostra quanto você recebe se o cliente pagar à vista e se usar o máximo de parcelas.',
      },
      {
        title: 'Atualização de pagamentos em vendas parceladas no cartão',
        category: 'correcao',
        description: 'Em vendas parceladas no cartão, o aviso de crédito de uma parcela que já estava lançada podia ser recusado, o que interrompia a atualização automática dos pagamentos da empresa. Agora esse aviso é reconhecido e os pagamentos voltam a ser atualizados normalmente.',
      },
    ],
  },
  {
    version: '1.41.83',
    date: '26 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Venda do PDV não trava mais ao sair e voltar para a tela',
        category: 'correcao',
        description: 'Em alguns casos, ao sair da tela de venda e voltar, ou ao recarregar a página, o PDV avisava que havia versões diferentes do mesmo atendimento e não deixava finalizar. Isso foi corrigido: a venda continua de onde parou e pode ser finalizada normalmente. Atendimentos que ficaram bloqueados por esse aviso voltam a funcionar sozinhos ao abrir o PDV.',
      },
      {
        title: 'Preço por unidade com desconto no carrinho do PDV',
        category: 'melhoria',
        description: 'Ao dar desconto em um item, o preço original por unidade, quilo ou metro aparece riscado e, ao lado, o valor realmente cobrado. Assim fica claro quanto o cliente está pagando em cada unidade.',
      },
    ],
  },
  {
    version: '1.41.82',
    date: '26 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Links compartilhados com o nome e a arte da sua empresa',
        category: 'melhoria',
        description: 'Ao enviar pelo WhatsApp um link de cobrança, assinatura, orçamento, proposta, portal do cliente, contrato, formulário de cadastro, ponto ou avaliação, a prévia passa a mostrar o nome da sua empresa. Com o White Label ativo, a prévia usa também a sua imagem de compartilhamento, que antes valia só para o link da ordem de serviço. Essa imagem é configurada em Configurações, na identidade visual, agora com o nome "Imagem ao compartilhar links". Links já enviados podem levar um tempo para atualizar a prévia.',
      },
    ],
  },
  {
    version: '1.41.81',
    date: '25 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Notas e documentos reunidos na ficha do cliente',
        category: 'recurso',
        description: 'A aba Documentos da ficha do cliente passa a mostrar sozinha as notas emitidas para ele (NF-e, NFC-e e NFS-e), os anexos e documentos dos contratos e atalhos para orçamentos, ordens de serviço e contratos, com busca, filtro e menu de ações em cada linha.',
      },
      {
        title: 'Notas de produto no portal do cliente',
        category: 'recurso',
        description: 'As NF-e e NFC-e autorizadas aparecem no portal do cliente junto das notas de serviço, com PDF e XML para baixar, busca e filtro por tipo. Elas seguem a mesma liberação da seção de notas fiscais do portal.',
      },
      {
        title: 'Notas fiscais na ficha do fornecedor',
        category: 'recurso',
        description: 'A ficha do fornecedor ganhou uma seção com as notas de entrada emitidas para ele e as notas recebidas dele.',
      },
    ],
  },
  {
    version: '1.41.80',
    date: '25 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Logomarca da empresa no DANFE',
        category: 'correcao',
        description: 'O DANFE da NF-e agora sai com a logomarca cadastrada nas configurações da empresa. Para atualizar o PDF de uma nota já autorizada, use "Consultar SEFAZ" na própria nota.',
      },
      {
        title: 'DANFE com títulos em destaque',
        category: 'melhoria',
        description: 'Os títulos das seções do DANFE passam a aparecer em faixa escura com texto branco, o que facilita a leitura do documento impresso.',
      },
    ],
  },
  {
    version: '1.41.79',
    date: '25 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Reenvio de nota que não chegou à SEFAZ',
        category: 'correcao',
        description: 'Quando a SEFAZ confirma que não recebeu uma NF-e ou NFC-e, a nota passa a aparecer como "Envio pendente" e pode ser reenviada com o mesmo número, em vez de ficar aguardando indefinidamente.',
      },
    ],
  },
  {
    version: '1.41.78',
    date: '25 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Nota recusada por número já utilizado',
        category: 'correcao',
        description: 'Quando a SEFAZ recusa uma NF-e ou NFC-e porque o número já foi usado em outra nota da empresa, ela agora aparece como rejeitada, com o motivo explicado e o caminho para corrigir. Antes, a nota ficava aguardando uma confirmação que nunca chegava.',
      },
      {
        title: 'Numeração de série pode ser avançada',
        category: 'melhoria',
        description: 'Quem já emitia notas em outro sistema pode informar o último número utilizado ao editar uma série, para continuar a sequência de onde parou. A numeração só avança, nunca volta.',
      },
      {
        title: 'Tela de NF-e e NFC-e reorganizada',
        category: 'melhoria',
        description: 'A lista de notas de produto ganhou busca, filtros por situação e tipo, ordenação, detalhes ao clicar na nota e um menu de ações para consultar, baixar o DANFE e o XML ou cancelar. No celular, as notas aparecem em cartões.',
      },
    ],
  },
  {
    version: '1.41.77',
    date: '25 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Recuperação de telas sem avisos prematuros',
        category: 'correcao',
        description: 'Falhas transitórias durante a abertura de uma tela agora são recuperadas automaticamente. O aviso para tentar novamente só aparece quando a falha realmente persiste.',
      },
    ],
  },
  {
    version: '1.41.76',
    date: '25 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Município fiscal preenchido automaticamente',
        category: 'correcao',
        description: 'Ao salvar um cliente com CEP válido, o sistema completa o código do município necessário para a emissão de notas. Se o CEP não corresponder à cidade ou ao estado informado, o cadastro orienta a correção antes de salvar.',
      },
    ],
  },
  {
    version: '1.41.75',
    date: '25 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Finalização da ordem de serviço corrigida',
        category: 'correcao',
        description: 'A ordem de serviço agora reconhece corretamente os campos obrigatórios preenchidos, incluindo a assinatura do técnico, permitindo concluir o atendimento sem bloqueios indevidos.',
      },
      {
        title: 'Dashboard completo no celular',
        category: 'correcao',
        description: 'O final do dashboard agora pode ser visualizado normalmente acima do menu inferior, sem ficar cortado.',
      },
    ],
  },
  {
    version: '1.41.74',
    date: '25 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Recuperação da sincronização ao finalizar a venda',
        category: 'correcao',
        description: 'Se a sincronização inicial do atendimento falhar, finalizar a venda tenta recuperá-la e aguarda a confirmação antes de enviar. Versões diferentes do atendimento e mudanças de caixa passam a exibir orientações específicas.',
      },
    ],
  },
  {
    version: '1.41.73',
    date: '25 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Novas vendas somente pela versão atual do PDV',
        category: 'seguranca',
        description: 'Uma nova venda só pode começar com a versão atual confirmada. O caminho antigo de criação foi desativado para evitar pedidos incompletos em caso de interrupção, preservando o histórico e as operações dos pedidos já existentes.',
      },
    ],
  },
  {
    version: '1.41.72',
    date: '25 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Conferência financeira do PDV corrigida',
        category: 'correcao',
        description: 'Corrigida uma falha que impedia carregar os movimentos e seus detalhes ou exportar a conferência financeira do PDV. As verificações de acesso e período continuam sendo aplicadas.',
      },
      {
        title: 'Confirmação do pós-venda sem espera por relatórios',
        category: 'correcao',
        description: 'Ao destinar um valor liberado para saldo, voucher ou reembolso, a confirmação já recebida deixa de aguardar os relatórios. Uma falha ao atualizar as leituras também deixa de apresentar a operação salva como incerta.',
      },
    ],
  },
  {
    version: '1.41.71',
    date: '25 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Salvamento e movimentação de materiais corrigidos',
        category: 'correcao',
        description: 'Corrigida uma falha que podia impedir o cadastro com saldo inicial, o ajuste de quantidade, as entradas e saídas, o arquivamento e a remoção de materiais de um local.',
      },
      {
        title: 'Recebimento de compras e consulta da agenda corrigidos',
        category: 'correcao',
        description: 'O recebimento de compras volta a enviar a entrada de materiais para o estoque. A agenda também volta a usar sua consulta principal, mantendo a consulta alternativa quando necessária.',
      },
    ],
  },
  {
    version: '1.41.70',
    date: '25 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Mensagem de aniversário pelo WhatsApp',
        category: 'recurso',
        description: 'Cadastre a data de nascimento de clientes e contatos, personalize a mensagem e ative o envio automático no dia do aniversário pela conexão via QR Code.',
      },
      {
        title: 'Ativação opcional e segura',
        category: 'melhoria',
        description: 'A nova automação começa desligada para todas as empresas. Nenhuma mensagem de aniversário é enviada até que a função seja ativada nas configurações do WhatsApp.',
      },
    ],
  },
  {
    version: '1.41.69',
    date: '25 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Formulários reunidos em um só lugar',
        category: 'recurso',
        description: 'Clientes e Fornecedores agora possui uma aba Formulários com as áreas Gerenciar e Respostas. É possível criar formulários para cadastro, pesquisa, checklist ou outras coletas, sem limitar o uso à captação de clientes.',
      },
      {
        title: 'Respostas centralizadas e fáceis de consultar',
        category: 'recurso',
        description: 'As respostas recebidas aparecem em um feed geral, com filtro por formulário, origem, cliente e data. Cada item pode ser aberto para conferir todas as respostas, inclusive a partir de uma notificação.',
      },
      {
        title: 'Visual consistente nos formulários',
        category: 'melhoria',
        description: 'Formulários públicos e do Portal do Cliente usam o padrão preto e branco do sistema quando a empresa não possui uma cor personalizada de marca.',
      },
    ],
  },
  {
    version: '1.41.68',
    date: '24 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'PDV atualizado entre as telas',
        category: 'correcao',
        description: 'Compras, recebimentos, entregas, devoluções e estornos atualizam os dados relacionados em Pedidos, Venda, Balcão, Caixa e relatórios, sem precisar recarregar a página.',
      },
      {
        title: 'Relatórios conferidos ao retornar',
        category: 'melhoria',
        description: 'Ao abrir os relatórios ou voltar para a janela, os dados são consultados novamente. Uma consulta antiga interrompida pela navegação também deixa de substituir os valores de uma operação já confirmada.',
      },
    ],
  },
  {
    version: '1.41.67',
    date: '24 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Caixa autorizado também no pós-venda e no fiado',
        category: 'correcao',
        description: 'Quem tem permissão para operar o caixa de outra pessoa pode selecioná-lo no pós-venda, realizar reembolsos, receber diferenças de troca e baixar ou estornar o fiado, respeitando as permissões de cada ação.',
      },
      {
        title: 'Dados atualizados ao trocar de acesso',
        category: 'seguranca',
        description: 'Cartões, fila do balcão, configurações e dados do caixa são carregados novamente ao trocar empresa, usuário ou permissões. Uma resposta atrasada de configuração não substitui a informação da outra empresa.',
      },
      {
        title: 'Criação de NFC-e corrigida',
        category: 'correcao',
        description: 'Corrigido um bloqueio que impedia criar a NFC-e da venda. A autorização e o cancelamento preservam a movimentação do estoque fiscal sem duplicar registros.',
      },
    ],
  },
  {
    version: '1.41.66',
    date: '24 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Recebimento em caixa com operador autorizado',
        category: 'correcao',
        description: 'Quem já tem permissão para operar o caixa de outra pessoa consegue concluir vendas e receber pedidos nesse caixa. A abertura continua vinculada ao responsável original e cada recebimento mantém a identificação de quem realizou a operação.',
      },
    ],
  },
  {
    version: '1.41.65',
    date: '24 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Tarefas do cliente mais confiáveis',
        category: 'correcao',
        description: 'Ao criar ou editar uma tarefa, uma falha não fecha mais o formulário nem apaga o que foi preenchido, permitindo tentar novamente. A ficha do cliente também diferencia carregamento, ausência de tarefas e falha de consulta, com opção de recarregar.',
      },
    ],
  },
  {
    version: '1.41.64',
    date: '24 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Quantidade inteira à vista no PDV',
        category: 'correcao',
        description: 'O campo de quantidade acompanha o tamanho do número, inclusive durante a edição de valores maiores ou fracionados. Em telas estreitas, as ações se reorganizam para preservar a leitura e os botões de aumentar e diminuir.',
      },
    ],
  },
  {
    version: '1.41.63',
    date: '24 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'PDV adaptado ao espaço da tela',
        category: 'melhoria',
        description: 'O catálogo ajusta as colunas ao espaço disponível, inclusive com o menu aberto. Em telas menores, os detalhes de valores, descontos e créditos podem ser abertos quando necessário, deixando mais espaço para os materiais e mantendo o valor a receber junto do botão.',
      },
    ],
  },
  {
    version: '1.41.62',
    date: '24 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Mais espaço para vender no notebook',
        category: 'melhoria',
        description: 'A tela de venda aproveita melhor a altura disponível e reduz espaços entre as informações em telas baixas. Assim, mais produtos e itens do pedido ficam à vista, mantendo os valores legíveis e o botão de receber acessível.',
      },
    ],
  },
  {
    version: '1.41.61',
    date: '24 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Recebimento acessível em telas menores',
        category: 'correcao',
        description: 'As ações do pedido permanecem visíveis na tela de venda, mesmo em janelas baixas ou com descontos e créditos expandidos. O conteúdo pode ser rolado para conferir materiais e valores sem perder o botão de receber.',
      },
    ],
  },
  {
    version: '1.41.60',
    date: '24 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Totais corretos após cancelar uma venda',
        category: 'correcao',
        description: 'Vendas desfeitas deixam de somar receita e custo no painel e nos relatórios da loja, inclusive no período original da venda. Entregas mantidas em cancelamentos parciais, devoluções e seus estornos continuam aparecendo nas datas corretas.',
      },
    ],
  },
  {
    version: '1.41.59',
    date: '24 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Acesso normal para usuários internos',
        category: 'correcao',
        description: 'Usuários internos com perfil e permissões ativas agora conseguem entrar normalmente, mesmo quando não possuem um papel administrativo. Contas inativas ou sem vínculo válido continuam protegidas.',
      },
      {
        title: 'Recuperação mais clara em falhas inesperadas',
        category: 'melhoria',
        description: 'Quando uma tela não puder ser aberta, o sistema informa claramente que algo deu errado e oferece uma atualização completa do aplicativo para tentar novamente.',
      },
    ],
  },
  {
    version: '1.41.58',
    date: '24 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cadastro e saldo separados por local',
        category: 'correcao',
        description: 'Editar o nome ou o preço de um produto não altera mais sua quantidade. O saldo exibido acompanha o local selecionado, as movimentações na visão geral pedem um local e é possível remover um produto sem saldo de apenas um local, preservando os demais.',
      },
      {
        title: 'Primeira abertura de caixa mais clara',
        category: 'melhoria',
        description: 'No primeiro uso, quem tem permissão pode informar o dinheiro físico já existente na empresa e separar o troco da gaveta na mesma abertura. O restante fica disponível no cofre, sem contar o saldo inicial como venda.',
      },
      {
        title: 'Tutorial do módulo na hora certa',
        category: 'melhoria',
        description: 'Quando há uma aula publicada, a tela do módulo oferece um atalho para aprender a usá-lo. Depois da ativação confirmada, você também pode abrir diretamente a próxima aula sem perder seu progresso.',
      },
    ],
  },
  {
    version: '1.41.57',
    date: '23 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Visitas do contrato salvas por completo',
        category: 'correcao',
        description: 'A criação e a atualização de contratos agora confirmam todas as visitas previstas de uma só vez. Se alguma visita não puder ser salva, nenhuma parte do lote é mantida, evitando diferenças entre a prévia e a agenda e preservando as datas do cronograma.',
      },
    ],
  },
  {
    version: '1.41.56',
    date: '23 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Finalidade correta na NF-e',
        category: 'correcao',
        description: 'Ao emitir para um cliente sem inscrição estadual, o sistema agora identifica automaticamente a operação como consumidor final. Para clientes com inscrição estadual, você escolhe entre uso próprio e revenda ou industrialização antes da emissão.',
      },
      {
        title: 'Correção segura de notas rejeitadas',
        category: 'seguranca',
        description: 'Uma NF-e ou NFC-e rejeitada permanece preservada no histórico. A ação Corrigir e reemitir abre uma nova emissão com nova numeração, sem alterar nem reutilizar o documento rejeitado.',
      },
    ],
  },
  {
    version: '1.41.55',
    date: '23 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Downloads do PMOC restaurados',
        category: 'correcao',
        description: 'Os documentos do dossiê e as versões anteriores do PMOC voltaram a ficar disponíveis para baixar e imprimir com segurança.',
      },
      {
        title: 'Endereço completo reconhecido',
        category: 'correcao',
        description: 'O dossiê agora identifica corretamente o endereço completo quando ele já está preenchido no cadastro do cliente.',
      },
    ],
  },
  {
    version: '1.41.54',
    date: '23 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Agendamentos conflitantes configuráveis',
        category: 'recurso',
        description: 'Em Configurações > Usabilidade > Agenda, a empresa agora pode permitir atendimentos no mesmo horário. Quando a opção está desligada, os conflitos continuam bloqueados normalmente.',
      },
      {
        title: 'Confirmação com justificativa',
        category: 'seguranca',
        description: 'Quando a opção está ligada, o sistema avisa sobre a sobreposição e exige uma justificativa antes de confirmar, mantendo a decisão registrada para consulta.',
      },
    ],
  },
  {
    version: '1.41.53',
    date: '23 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Acompanhamento de e-mail e WhatsApp',
        category: 'recurso',
        description: 'O administrador master ganhou uma área de Comunicações em Estatísticas para acompanhar envios, falhas, filas, empresas e a situação das conexões de WhatsApp em um único lugar.',
      },
      {
        title: 'Limites de e-mail visíveis',
        category: 'melhoria',
        description: 'O painel também mostra o consumo diário e mensal da conta de e-mail, o ritmo máximo de envio e a franquia usada por empresa, facilitando a identificação de limites antes que afetem os clientes.',
      },
    ],
  },
  {
    version: '1.41.52',
    date: '23 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Vídeos carregam somente quando necessário',
        category: 'melhoria',
        description: 'O Domiflix agora prepara o vídeo sem baixar o conteúdo inteiro antes da reprodução. As miniaturas da linha do tempo também são carregadas somente durante a interação, reduzindo consumo de dados e acessos desnecessários.',
      },
      {
        title: 'Novos arquivos aproveitam melhor o cache',
        category: 'melhoria',
        description: 'Novas imagens, documentos e mídias do catálogo passam a aproveitar cache prolongado quando possuem endereço versionado, deixando acessos repetidos mais leves sem prender versões antigas dos arquivos.',
      },
    ],
  },
  {
    version: '1.41.51',
    date: '23 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Destinatários de cobrança por cliente',
        category: 'recurso',
        description: 'Na ficha do cliente, agora você pode ativar ou desativar os avisos por e-mail, escolher o e-mail principal ou contatos adicionais e definir quais eventos cada endereço recebe.',
      },
      {
        title: 'Configuração simples e segura',
        category: 'seguranca',
        description: 'Clientes sem personalização continuam recebendo no e-mail principal. Alterações no canal, nos eventos ou nos destinatários também interrompem mensagens que ainda estavam aguardando envio.',
      },
    ],
  },
  {
    version: '1.41.50',
    date: '23 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Indisponibilidade comunicada com clareza',
        category: 'correcao',
        description: 'Quando o servidor não responder, a entrada e a validação de acesso agora informam claramente o que aconteceu, preservam a segurança dos dados e oferecem uma nova tentativa sem expor detalhes técnicos.',
      },
      {
        title: 'Entrada organizada no celular',
        category: 'melhoria',
        description: 'Os controles de idioma e tema ganharam um espaço próprio no topo da tela de entrada e não ficam mais sobre a marca em telas menores.',
      },
    ],
  },
  {
    version: '1.41.49',
    date: '23 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cadastro de contato não fica mais preso',
        category: 'correcao',
        description: 'Se a conexão demorar ao adicionar, editar ou excluir um contato, o sistema devolve o controle rapidamente. No cadastro, os campos continuam preenchidos para você tentar novamente sem perder o que digitou e sem criar contatos duplicados.',
      },
    ],
  },
  {
    version: '1.41.48',
    date: '23 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Avisos de cobrança por e-mail',
        category: 'recurso',
        description: 'Em Integrações > E-mail, empresas com o módulo Cobranças podem ativar avisos para cobrança criada, próxima do vencimento, vencida, paga ou estornada. Os envios começam apenas nos próximos eventos e somente para clientes com e-mail válido cadastrado.',
      },
      {
        title: 'Modelos e conteúdo personalizados',
        category: 'recurso',
        description: 'Você pode escolher entre modelos claros e escuros, editar o assunto e os textos de cada aviso e usar a identidade da empresa. Os e-mails mostram as formas de pagamento disponíveis, com acesso ao checkout Dominex, boleto e Pix.',
      },
      {
        title: 'Canais respeitam os módulos contratados',
        category: 'seguranca',
        description: 'E-mail e WhatsApp agora validam separadamente o canal e o módulo que origina cada evento. Assim, automações de cobrança só funcionam quando o módulo Cobranças está ativo, inclusive no momento do envio.',
      },
    ],
  },
  {
    version: '1.41.47',
    date: '23 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Entrada recupera a conexão sem ficar travada',
        category: 'correcao',
        description: 'Quando a conexão demora ou passa por uma oscilação, a entrada deixa de ficar presa indefinidamente e oferece uma tentativa segura para continuar. A sessão local também é liberada mesmo quando o serviço de saída está temporariamente indisponível.',
      },
      {
        title: 'Atualização completa pelo rodapé',
        category: 'melhoria',
        description: 'O botão ao lado da versão, tanto na tela de entrada quanto dentro do sistema, agora atualiza o aplicativo, o cache e a versão instalada. Se a conexão ainda estiver oscilando, a tela atual é preservada e o botão fica disponível para tentar novamente.',
      },
      {
        title: 'Mensagens de recuperação mais tranquilas',
        category: 'melhoria',
        description: 'Falhas temporárias de conexão agora preservam o contexto da tela e mostram orientações claras para retomar o trabalho, sem exibir detalhes técnicos ou sugerir uma pendência de assinatura que não existe.',
      },
    ],
  },
  {
    version: '1.41.46',
    date: '23 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Todas as contas aparecem ao navegar pelo calendário',
        category: 'correcao',
        description: 'No Contas a Pagar e Receber, o calendário agora mostra as contas com vencimento no mês aberto, mesmo quando a lista está filtrada por outro período. Os filtros de status, categoria, centro de custo e tipo de conta continuam funcionando normalmente.',
      },
    ],
  },
  {
    version: '1.41.45',
    date: '23 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Filtros persistentes na Agenda',
        category: 'recurso',
        description: 'Agora você pode escolher se quer ver tudo, somente ordens de serviço ou somente tarefas na Agenda. A escolha fica salva no seu usuário e acompanha você quando acessar em outro aparelho.',
      },
      {
        title: 'Agenda mais limpa em dias cheios',
        category: 'melhoria',
        description: 'Os compromissos ocupam menos espaço quando há muitos itens no mesmo período. As tarefas também ganharam um visual neutro em cinza, adaptado ao tema claro ou escuro, para destacar melhor as ordens de serviço.',
      },
    ],
  },
  {
    version: '1.41.44',
    date: '23 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Visão gerencial dos resultados da Loja',
        category: 'recurso',
        description: 'Os relatórios da Loja ganharam uma Visão geral com receita, vendas, ticket médio, margem, custos, devoluções e evolução diária. Os indicadores também comparam o período escolhido com o período anterior para facilitar a leitura do desempenho.',
      },
      {
        title: 'Produtos, pagamentos e caixas em análises próprias',
        category: 'recurso',
        description: 'Agora há áreas separadas para analisar produtos e margem, formas de pagamento e conferência dos caixas. Os rankings destacam concentração de receita e eficiência comercial, enquanto a conferência mostra valores esperados, contados, faltas e sobras.',
      },
      {
        title: 'Relatórios organizados e exportação em PDF ou Excel',
        category: 'melhoria',
        description: 'O período ficou no topo da tela e as ações passaram a acompanhar as abas do relatório. O botão Exportar permite escolher PDF ou Excel, e a navegação foi ajustada para ocupar melhor o espaço no computador e no celular.',
      },
    ],
  },
  {
    version: '1.41.43',
    date: '23 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Agenda mais estável com muitos agendamentos',
        category: 'correcao',
        description: 'Corrigimos as falhas que podiam interromper o carregamento da Agenda em empresas com muitos registros. Agora todos os agendamentos do período são carregados em etapas, incluindo atendimentos de vários dias e retomadas, sem limitar a quantidade exibida.',
      },
      {
        title: 'Carregamento mais leve da Agenda',
        category: 'melhoria',
        description: 'A Agenda passou a buscar somente as informações necessárias em cada etapa. Isso reduz o esforço para abrir e navegar pelo calendário, mantendo os dados e as permissões da empresa protegidos.',
      },
    ],
  },
  {
    version: '1.41.42',
    date: '23 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Entrada mais rápida no sistema',
        category: 'melhoria',
        description: 'Reduzimos o tempo de espera após informar a senha ou entrar com o Google. As informações necessárias para abrir a conta agora são carregadas juntas e, se algum serviço demorar além do esperado, o acesso não fica preso indefinidamente.',
      },
      {
        title: 'Lembrar-me mantém a sessão corretamente',
        category: 'correcao',
        description: 'Ao marcar Lembrar-me, o acesso continua salvo depois de fechar e abrir o navegador, inclusive quando a entrada é feita pelo Google. Sem essa opção, a sessão permanece apenas enquanto o navegador estiver aberto.',
      },
      {
        title: 'Aplicativo instalado mais leve para abrir e atualizar',
        category: 'melhoria',
        description: 'O aplicativo instalado no celular ou computador deixou de baixar antecipadamente telas e recursos que ainda não foram usados. Eles passam a ser carregados conforme a navegação, reduzindo o download inicial e acelerando as atualizações.',
      },
    ],
  },
  {
    version: '1.41.41',
    date: '22 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Ranking de vendas da Loja',
        category: 'recurso',
        description: 'Os relatórios da Loja ganharam a aba Vendas. Você pode analisar o período por produto, cliente, vendedor ou horário e acompanhar quantidade, faturamento, custo e margem. Quem tem acesso restrito a um estoque vê somente as vendas desse estoque.',
      },
      {
        title: 'Resumo da Loja respeita o estoque permitido',
        category: 'correcao',
        description: 'Os totais e as linhas do Resumo agora usam o mesmo acesso por estoque. Também corrigimos a diferença de caixa: falta continua como saída e sobra não é mais contada como receita de venda.',
      },
      {
        title: 'Dados de RH protegidos nas telas e exportações',
        category: 'seguranca',
        description: 'Salário, CPF, PIX, endereço e outros dados pessoais dos funcionários só aparecem nas telas e na exportação para quem tem permissão de RH. Quem prepara orçamento continua vendo apenas o custo por hora necessário para calcular a mão de obra.',
      },
    ],
  },
  {
    version: '1.41.40',
    date: '21 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Aviso claro quando falta permissão',
        category: 'correcao',
        description: 'Quando você tenta excluir ou alterar algo sem ter permissão, ou quando o registro já não existe, o sistema agora mostra um aviso explicando. Antes, em alguns casos, aparecia a mensagem de sucesso sem que nada tivesse mudado. Vale para todo o sistema: financeiro, RH, loja, CRM, orçamentos, contratos, ordens de serviço, estoque, clientes, PMOC e usuários.',
      },
      {
        title: 'Excluir contrato, OS ou equipe é tudo ou nada',
        category: 'melhoria',
        description: 'Ao excluir um contrato, uma ordem de serviço ou uma equipe, ou o sistema apaga tudo o que faz parte dela, ou não apaga nada e explica o motivo. Assim nada fica pela metade. As OS passadas e os recebimentos já realizados continuam preservados como antes.',
      },
      {
        title: 'Mais proteção para os dados da sua empresa',
        category: 'seguranca',
        description: 'Reforçamos as regras de acesso. Os cargos de permissão agora são só da sua empresa, a edição de funcionários e salários fica com quem tem permissão de RH, e ninguém consegue trocar a empresa de um usuário. Também protegemos os dados de treinamento da Domiflix de cada empresa.',
      },
    ],
  },
  {
    version: '1.41.39',
    date: '21 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Fechamento de caixa mostra todas as vendas',
        category: 'melhoria',
        description: 'O relatório de fechamento de caixa ganhou o quadro Vendas deste caixa, com todas as vendas feitas nele, seja em dinheiro, Pix, cartão, fiado ou vale. Você vê quanto entrou em cada forma de pagamento e a lista das vendas com número, horário e valor. A conta da gaveta continua a mesma, porque só o dinheiro entra nela.',
      },
    ],
  },
  {
    version: '1.41.38',
    date: '21 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Relatório da Loja com uma linha por venda',
        category: 'melhoria',
        description: 'No Resumo dos relatórios da Loja, cada venda agora aparece numa linha só, com o número da venda e o total, em ordem. Antes, uma venda com vários produtos aparecia repetida, uma vez por produto. Clique na venda para ver os produtos, a quantidade e o valor de cada um. A contagem das páginas passou a contar vendas, e as devoluções ganharam nome próprio. A planilha exportada continua detalhada por produto, agora com o número da venda numa coluna. No Histórico, abrir uma venda leva direto ao pedido dela. Nenhum valor mudou.',
      },
    ],
  },
  {
    version: '1.41.37',
    date: '20 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'O sistema registra quem deu baixa em cada conta',
        category: 'melhoria',
        description: 'Ao marcar uma conta como paga ou recebida, o sistema passa a guardar quem fez a baixa e quando. No Contas a Pagar e a Receber, o selo Pago mostra essa informação. Vale para as baixas feitas a partir de agora, as anteriores não tinham esse registro.',
      },
    ],
  },
  {
    version: '1.41.36',
    date: '20 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Numeração de OS e de orçamento em sequência, por empresa',
        category: 'melhoria',
        description: 'As ordens de serviço e os orçamentos agora seguem uma numeração própria da sua empresa, em sequência, a partir do 1. As OS e os orçamentos que já existiam foram reorganizados nessa ordem. Quem tem um documento ou uma mensagem com o número anterior continua encontrando pela busca, e o detalhe da OS mostra o número anterior ao lado do novo.',
      },
      {
        title: 'Resumo do caixa da loja depois de uma venda cancelada',
        category: 'correcao',
        description: 'No resumo do caixa, o valor de uma venda em dinheiro cancelada deixa de aparecer em recebimentos em dinheiro. A posição da gaveta e os caixas já fechados não mudam.',
      },
    ],
  },
  {
    version: '1.41.35',
    date: '20 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Resposta de checklist repetida no relatório da OS',
        category: 'correcao',
        description: 'Em alguns casos, quando a internet oscilava durante o preenchimento, a mesma pergunta do checklist ficava gravada mais de uma vez e aparecia repetida no relatório da OS, como se fossem itens a mais. Agora cada pergunta tem uma única resposta, e as OS que já tinham respostas repetidas foram corrigidas, mantendo o texto e as fotos.',
      },
      {
        title: 'Liquidação de cartão em venda da loja já entregue',
        category: 'correcao',
        description: 'A liquidação do cartão de uma venda da loja que já tinha sido entregue era recusada. Agora ela é registrada normalmente, com o valor e a taxa.',
      },
      {
        title: 'Cancelamento de venda identificado na exportação do caixa',
        category: 'melhoria',
        description: 'Na exportação do caixa em PDF e Excel, a devolução do dinheiro de uma venda cancelada agora aparece com a descrição e a forma de pagamento, como já aparecia na tela.',
      },
    ],
  },
  {
    version: '1.41.34',
    date: '20 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Código do equipamento volta a ficar disponível ao excluir',
        category: 'melhoria',
        description: 'Ao excluir os últimos equipamentos cadastrados, os códigos deles voltam a ficar disponíveis para os próximos. Quem cadastrou equipamentos de teste e excluiu tudo recomeça a numeração do 0001. Um código abaixo de um equipamento que ainda existe continua sem ser reaproveitado, para não misturar equipamentos diferentes.',
      },
    ],
  },
  {
    version: '1.41.33',
    date: '20 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cancelar uma venda da loja desfaz tudo',
        category: 'correcao',
        description: 'Ao cancelar uma venda da loja, o dinheiro também sai: o recebimento deixa de contar no financeiro, o valor em dinheiro sai da gaveta do caixa aberto e o pagamento no cartão é desfeito junto com a taxa. Antes, o produto voltava para o estoque, mas o valor da venda continuava contando como recebido.',
      },
      {
        title: 'Excluir pelo Financeiro um lançamento que veio da loja',
        category: 'melhoria',
        description: 'Quem tem acesso a todos os caixas pode excluir pelo Financeiro um lançamento de venda da loja. A exclusão cancela a venda inteira e mostra antes o que vai acontecer: o produto volta para o estoque, o dinheiro sai da gaveta e, se o caixa daquele dia já foi fechado, o fechamento continua como foi.',
      },
      {
        title: 'Excluir um lançamento manual com o caixa da loja aberto',
        category: 'correcao',
        description: 'Uma entrada lançada à mão na conta do caixa agora pode ser excluída mesmo com o caixa da loja aberto. Antes, o sistema recusava a exclusão com uma mensagem que pedia para escolher outra conta.',
      },
      {
        title: 'Avisos mais claros no caixa e nas vendas da loja',
        category: 'melhoria',
        description: 'Quando o sistema não deixa usar o dinheiro reservado para o caixa aberto, ou não deixa cancelar uma venda, o aviso agora explica o motivo e o que fazer. As vendas da loja também deixaram de mostrar um texto técnico nas observações do lançamento.',
      },
    ],
  },
  {
    version: '1.41.32',
    date: '19 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Exportação do caixa da loja em PDF e Excel',
        category: 'recurso',
        description: 'No Histórico de Caixa, cada caixa fechado ganhou a ação Exportar, e o topo da tela ganhou um botão para exportar de uma vez os caixas de um período. O arquivo traz todas as vendas e movimentações, em qualquer forma de pagamento, com cliente, vendedor, quem lançou e os itens de cada venda. Dá para filtrar por tipo de movimentação e por forma de pagamento, incluir as vendas canceladas e escolher entre PDF e Excel.',
      },
      {
        title: 'Administrador enxerga os caixas de todos os operadores',
        category: 'correcao',
        description: 'Quem é administrador da empresa agora vê e confere o caixa aberto por qualquer operador da loja, e também a conferência entre o Financeiro e a loja, sem precisar marcar permissões uma a uma. Antes, em alguns cadastros, o administrador só via os próprios caixas.',
      },
    ],
  },
  {
    version: '1.41.31',
    date: '19 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Aviso de WhatsApp ao abrir uma OS',
        category: 'recurso',
        description: 'Novo aviso opcional: quando uma OS é criada, o cliente recebe uma mensagem dizendo que o atendimento já está sendo cuidado, com a data prevista e o lembrete de que ela pode mudar. Vem desligado, e você liga em Configurações, Integrações, WhatsApp, Automações. OS geradas por contrato, por recorrência ou por importação não disparam o aviso, para evitar envio em massa.',
      },
      {
        title: 'Mensagens de WhatsApp editáveis',
        category: 'recurso',
        description: 'Agora dá para escrever o texto de cada aviso, de OS e de cobrança, com negrito, itálico, riscado e lista, e inserir etiquetas que viram os dados reais na hora do envio, como nome do cliente, data e horário da visita, tipo de serviço, equipamentos, link e os dados da sua empresa. Clicando em uma etiqueta você troca por outra ou remove. Os modelos prontos continuam disponíveis, já aparecem com as etiquetas e servem de ponto de partida.',
      },
    ],
  },
  {
    version: '1.41.30',
    date: '19 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Lembretes automáticos de WhatsApp voltaram a ser enviados',
        category: 'correcao',
        description: 'Os lembretes de cobrança antes do vencimento, no dia e após o vencimento, e o lembrete de visita agendada voltaram a sair. Desde 15 de novembro eles não estavam sendo enviados, mesmo ligados nas configurações. Os lembretes que deixaram de sair nesse período não são reenviados.',
      },
      {
        title: 'Aviso de nova cobrança só perto do vencimento',
        category: 'melhoria',
        description: 'Cobranças com vencimento a mais de 10 dias, como as mensalidades de assinatura geradas com antecedência, não disparam mais o aviso de nova cobrança no WhatsApp. O cliente é avisado pelo lembrete antes do vencimento, o que evita pagar a próxima mensalidade no lugar da atual.',
      },
    ],
  },
  {
    version: '1.41.29',
    date: '19 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cadastro de serviços e de tipos de tarefa voltou a salvar',
        category: 'correcao',
        description: 'Criar um serviço novo, pelo orçamento ou pelo catálogo, e criar um tipo de tarefa voltaram a funcionar. Desde 17 de novembro o sistema recusava esses cadastros com aviso de falta de permissão, mesmo para administradores. O que foi tentado nesse período não ficou salvo e precisa ser cadastrado de novo.',
      },
    ],
  },
  {
    version: '1.41.28',
    date: '19 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Orçamento criado de dentro da oportunidade',
        category: 'recurso',
        description: 'O cartão da oportunidade no CRM ganhou o botão Criar orçamento. O orçamento abre em tela cheia já ligado à oportunidade, você volta para o cartão ao terminar e ele fica listado na área Orçamentos do próprio cartão.',
      },
      {
        title: 'Automação ao criar um orçamento',
        category: 'recurso',
        description: 'As automações das etapas do funil agora podem começar quando um orçamento é criado no cartão. Dá para gerar a tarefa de follow-up, aplicar checklist, definir responsável, prazo e etiqueta sem trabalho manual, e já existe um modelo pronto de follow-up para começar.',
      },
      {
        title: 'Configurações do CRM em lista e detalhes',
        category: 'melhoria',
        description: 'Funis, modelos de checklist e automações passam a mostrar a lista de um lado e o item escolhido do outro, sem abrir e fechar blocos. Cada etapa mostra quantas regras e automações possui, com o acesso sempre à vista.',
      },
      {
        title: 'Edição mais segura de regras e modelos',
        category: 'melhoria',
        description: 'O sistema pede confirmação antes de excluir uma automação ou um modelo de checklist e avisa quando existe alteração ainda não salva. Nos modelos, agora dá para corrigir o texto de um item e mudar a ordem sem refazer a lista.',
      },
    ],
  },
  {
    version: '1.41.27',
    date: '18 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Atualização do sistema sem tela de erro',
        category: 'correcao',
        description: 'O aplicativo agora troca de versão usando uma página direta, recupera automaticamente instalações antigas e mantém a tela atual quando a internet ainda não estiver pronta para recarregar.',
      },
      {
        title: 'Agenda protegida contra carregamento infinito',
        category: 'correcao',
        description: 'As consultas da Agenda agora possuem tempo máximo de resposta e usam uma alternativa segura quando a consulta principal não conclui.',
      },
    ],
  },
  {
    version: '1.41.26',
    date: '18 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Agenda continua disponível durante falhas de consulta',
        category: 'correcao',
        description: 'Se a consulta principal ficar indisponível, a Agenda usa uma leitura alternativa segura e limitada ao período visível para manter as ordens de serviço acessíveis.',
      },
      {
        title: 'Atualização de materiais mais segura',
        category: 'correcao',
        description: 'Uma falha temporária ao salvar deixa de exibir mensagens técnicas e passa a recarregar material, saldo e movimentações sem repetir automaticamente ajustes de estoque.',
      },
      {
        title: 'Cancelamento do PDV sincronizado',
        category: 'correcao',
        description: 'Ao cancelar um pedido, as telas de pedidos, caixa, estoque, financeiro, expedição e relatórios passam a refletir o cancelamento juntas, preservando o histórico para conferência.',
      },
    ],
  },
  {
    version: '1.41.25',
    date: '18 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Assinatura completa nos checklists da OS',
        category: 'correcao',
        description: 'Ao colher uma assinatura pelo celular, todos os traços agora permanecem visíveis e são salvos na ordem correta, mesmo quando a conexão demora um pouco.',
      },
    ],
  },
  {
    version: '1.41.24',
    date: '18 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Agenda recuperada após atualizar ou retomar o sistema',
        category: 'correcao',
        description: 'A Agenda agora aguarda a sessão segura ficar pronta antes de buscar os compromissos, evitando avisos de conexão ao atualizar a versão ou voltar ao aplicativo.',
      },
      {
        title: 'Avisos mais fáceis de ler',
        category: 'melhoria',
        description: 'Os avisos do Dominex e do EcoSistema passam a mostrar o título acima da explicação, usando toda a largura disponível. A ação aparece abaixo sem espremer o texto.',
      },
    ],
  },
  {
    version: '1.41.23',
    date: '18 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Agenda mais resistente a oscilações',
        category: 'correcao',
        description: 'Se houver uma falha temporária de conexão, a Agenda tenta carregar novamente sem fazer os compromissos parecerem ausentes. O aviso também oferece uma ação direta para tentar de novo.',
      },
      {
        title: 'Visualização da Agenda permanece salva',
        category: 'correcao',
        description: 'A escolha entre Calendário e Lista passa a ser mantida corretamente no celular e no computador depois de atualizar ou reabrir o sistema.',
      },
    ],
  },
  {
    version: '1.41.22',
    date: '18 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Agenda e painel carregam mais rápido',
        category: 'melhoria',
        description: 'A Agenda busca primeiro somente o período que está na tela, enquanto histórico e filtros adicionais são carregados quando necessários. O painel inicial também consulta apenas os dados do período escolhido, reduzindo o volume da primeira abertura.',
      },
      {
        title: 'Sugestões de acesso para qualquer segmento',
        category: 'melhoria',
        description: 'Os atalhos de permissões agora usam nomes neutros e fáceis de entender, sem depender do segmento de refrigeração.',
      },
    ],
  },
  {
    version: '1.41.21',
    date: '18 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cancelamento correto na tela de Pedidos',
        category: 'correcao',
        description: 'Pedidos finalizados agora têm uma ação própria de cancelamento, com confirmação clara e atualização do estoque, dos valores relacionados e das telas da loja. O pedido permanece identificado como cancelado para manter o histórico.',
      },
      {
        title: 'Relatório de serviço mais claro',
        category: 'melhoria',
        description: 'O cabeçalho do relatório agora identifica o nome do serviço de forma explícita. Respostas que combinam texto, fotos e vídeo passam a aparecer corretamente conforme o conteúdo enviado.',
      },
    ],
  },
  {
    version: '1.41.20',
    date: '18 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Compensação de devoluções corrigida',
        category: 'correcao',
        description: 'Ao desfazer uma devolução, a recomposição do estoque e do crédito do cliente volta a ser concluída com segurança e permanece registrada no histórico.',
      },
    ],
  },
  {
    version: '1.41.19',
    date: '18 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Busca completa em estoques grandes',
        category: 'correcao',
        description: 'A busca do estoque volta a encontrar todos os produtos, mesmo quando a empresa possui mais de mil itens cadastrados.',
      },
      {
        title: 'Correção segura de vendas pelo caixa',
        category: 'correcao',
        description: 'No histórico do caixa, a venda pode ser aberta diretamente no fluxo correto de devolução e pós-venda. A confirmação só aparece depois que a operação é realmente concluída e as informações relacionadas são atualizadas.',
      },
    ],
  },
  {
    version: '1.41.18',
    date: '17 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Aprove o orçamento sem antecipar o faturamento',
        category: 'correcao',
        description: 'Na aprovação interna, escolha entre apenas aprovar, gerar uma conta a receber ou registrar o valor como recebido. Quando o faturamento fica para o fim do serviço, a ordem de serviço evita sugerir uma cobrança duplicada.',
      },
    ],
  },
  {
    version: '1.41.16',
    date: '17 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Histórico dos equipamentos corrigido',
        category: 'correcao',
        description: 'O Portal do Cliente volta a mostrar em cada equipamento todas as ordens de serviço vinculadas, inclusive quando o atendimento inclui vários equipamentos.',
      },
    ],
  },
  {
    version: '1.41.15',
    date: '17 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Planejamento de visitas de contrato corrigido',
        category: 'correcao',
        description: 'Visitas geradas por contratos agora mantêm corretamente os serviços vinculados aos equipamentos. Ao ajustar uma ocorrência, o salvamento deixa de ser bloqueado por uma inconsistência criada na geração da OS.',
      },
    ],
  },
  {
    version: '1.41.14',
    date: '17 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Ajuste o valor direto no item ou no pedido',
        category: 'recurso',
        description: 'Na venda e no orçamento, clique no valor para informar o preço final. Em cada item, escolha entre usar um preço apenas naquele pedido ou mostrar a diferença como desconto ao cliente. No total do pedido, toda redução é registrada como desconto.',
      },
      {
        title: 'Compras com custo final editável',
        category: 'melhoria',
        description: 'Na compra, altere diretamente o valor de um material ou o total da operação. O sistema recalcula os custos daquele atendimento antes da confirmação.',
      },
      {
        title: 'PDV agora aparece como PDV (Loja)',
        category: 'melhoria',
        description: 'Menus, contratação, proposta e áreas administrativas usam o nome PDV (Loja), deixando mais claro onde ficam as vendas e a operação de balcão.',
      },
    ],
  },
  {
    version: '1.41.13',
    date: '17 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Baixa de contas recorrentes pelo valor real',
        category: 'recurso',
        description: 'Ao pagar ou receber uma conta recorrente, informe o valor daquele mês. Por padrão, as próximas mantêm o valor previsto; se quiser, atualize somente as próximas contas ainda abertas.',
      },
      {
        title: 'Contas e lançamentos preenchidos com menos digitação',
        category: 'melhoria',
        description: 'Comece pela descrição e use uma sugestão baseada no histórico da sua empresa para preencher categoria, cliente ou fornecedor e centro de custo. Depois, continue direto pela data e pelo valor, inclusive usando o teclado.',
      },
    ],
  },
  {
    version: '1.41.12',
    date: '17 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cobranças parceladas direto no Asaas',
        category: 'recurso',
        description: 'Informe o valor total e gere de 2 a 12 cobranças mensais por Pix, boleto ou escolha do cliente. Confira o valor e os vencimentos antes de gerar, e tente novamente somente as parcelas pendentes quando houver uma falha.',
      },
      {
        title: 'Cobranças e assinaturas mais claras',
        category: 'melhoria',
        description: 'Busca, filtros e estados sem resultado agora orientam melhor o próximo passo. O cadastro de assinaturas também diferencia carregamento, falha de conexão e ausência de clientes.',
      },
    ],
  },
  {
    version: '1.41.11',
    date: '16 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Escolha entre Kit Loja e Kit Serviços',
        category: 'recurso',
        description: 'Comece com o kit adequado à sua operação: Loja para vendas no balcão e controle de caixa, ou Serviços para ordens de serviço e agenda. A contratação permite acrescentar o outro kit conforme a necessidade, preservando os valores dos contratos já existentes.',
      },
      {
        title: 'Cadastro e contratação com o kit certo',
        category: 'melhoria',
        description: 'Links de contratação e teste podem trazer o kit escolhido ou permitir a escolha no cadastro. Confira os recursos e os valores antes de continuar, com acompanhamento da confirmação do pagamento para liberar o acesso.',
      },
      {
        title: 'Sua contratação continua disponível para consulta',
        category: 'correcao',
        description: 'O plano atual permanece visível na assinatura mesmo quando deixa de ser oferecido para novas contratações, facilitando conferir o que sua empresa já contratou.',
      },
      {
        title: 'Equipamentos conectados ao atendimento do PDV',
        category: 'recurso',
        description: 'Com o DomiLink configurado no computador, envie comprovantes para a fila de impressão, leia códigos para preencher a busca e use o peso da balança na quantidade de itens compatíveis. As ações são escolhidas pelo operador, e cada equipamento ainda precisa de validação física de compatibilidade.',
      },
      {
        title: 'Conexão local com preferências de cada operador',
        category: 'melhoria',
        description: 'Configure e confira a conexão dos equipamentos pelo PDV ou pelas configurações, com preferências separadas por operador e empresa neste computador.',
      },
      {
        title: 'Preparação fiscal com pendências e retomada mais claras',
        category: 'melhoria',
        description: 'Confira o que falta na configuração antes de iniciar a NFC-e e acompanhe a situação da mesma nota ao retomar uma tentativa. A emissão real depende da configuração do emitente e da homologação fiscal, e a venda permanece concluída quando há uma pendência fiscal.',
      },
      {
        title: 'Curva ABC e compras com consultas completas',
        category: 'correcao',
        description: 'A curva ABC considera todos os itens do período, e a consulta de compras carrega os registros em páginas para evitar resultados incompletos em volumes maiores.',
      },
      {
        title: 'Saídas de dinheiro sem duplicar o crédito do fornecedor',
        category: 'correcao',
        description: 'Os gráficos de caixa consideram o pagamento efetivo e sua data, sem contar novamente como saída de dinheiro a parte quitada com crédito do fornecedor.',
      },
      {
        title: 'Limites do resultado financeiro identificados',
        category: 'melhoria',
        description: 'O financeiro e os demonstrativos avisam quando os dados do PDV exigem conferência complementar. A conciliação completa do resultado da empresa continua pendente e deve ser considerada antes de fechar o período.',
      },
    ],
  },
  {
    version: '1.41.10',
    date: '16 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Baixas e relatórios financeiros mais confiáveis',
        category: 'correcao',
        description: 'A baixa usa a conta vinculada ao lançamento quando ela estiver disponível e pede uma escolha quando não houver conta válida. Relatórios aguardam a atualização dos dados, e contas recorrentes são criadas com mais rapidez sem perder a relação entre vencimentos e cobranças.',
      },
      {
        title: 'Acesso recuperado em conexões lentas',
        category: 'correcao',
        description: 'A validação da assinatura tolera melhor redes móveis lentas e a ação de tentar novamente recarrega os dados de acesso antes de consultar a assinatura, mantendo a proteção quando o estado ainda não puder ser confirmado.',
      },
      {
        title: 'Assinatura e vídeo mais seguros na Área do Técnico',
        category: 'correcao',
        description: 'A assinatura passa a ser salva ao terminar cada traço, e a OS aguarda gravações pendentes antes de finalizar. No iPhone e no iPad, a câmera nativa evita vídeos com imagem congelada e áudio em reprodução.',
      },
      {
        title: 'Ações mobile corrigidas na agenda e nos formulários',
        category: 'correcao',
        description: 'A ação Reabrir OS volta a funcionar na agenda mobile, e botões de saída em telas cheias permanecem abaixo da barra de status do iPhone.',
      },
    ],
  },
  {
    version: '1.41.9',
    date: '16 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Vouchers somados em uma linha no comprovante',
        category: 'correcao',
        description: 'A prévia e o PDF dos comprovantes mostram o total dos vouchers em uma única linha Vouchers. Os demais meios de pagamento e os vencimentos do fiado continuam separados, sem alterar os pagamentos ou o histórico da venda.',
      },
    ],
  },
  {
    version: '1.41.8',
    date: '16 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Estoque da loja integrado ao PDV',
        category: 'recurso',
        description: 'Configure o estoque padrão da loja e escolha quais terminais devem herdar essa configuração. Os atendimentos usam o contexto da loja, preservando as escolhas específicas já existentes.',
      },
      {
        title: 'Gestão de locais no estoque da loja',
        category: 'melhoria',
        description: 'Gerencie os locais de estoque pelo contexto da loja, com acesso conforme as permissões do usuário e proteção dos cadastros e materiais já existentes.',
      },
      {
        title: 'Orçamentos em abas e edição consistente',
        category: 'melhoria',
        description: 'Alterne entre orçamentos em abas e use o mesmo editor dos atendimentos do PDV, com apresentação consistente dos itens, do resumo e dos cupons.',
      },
      {
        title: 'Cadastro de materiais de clientes corrigido',
        category: 'correcao',
        description: 'A criação de materiais no estoque de clientes volta a funcionar, mantendo as validações de acesso e de vínculo do cadastro.',
      },
      {
        title: 'Cupons promocionais com regras de uso',
        category: 'recurso',
        description: 'Gerencie cupons com desconto em valor ou percentual, vigência e limites de utilização. Defina clientes e produtos participantes e confira o desconto no atendimento, incluindo pedidos ainda pendentes.',
      },
      {
        title: 'Vários vouchers na mesma compra',
        category: 'melhoria',
        description: 'Aproveite os créditos de mais de um voucher no recebimento, conferindo o saldo e o valor usado em cada um. Vouchers continuam separados dos cupons promocionais.',
      },
      {
        title: 'Fiado com vencimento opcional',
        category: 'melhoria',
        description: 'Escolha uma data de vencimento ou registre explicitamente a venda sem vencimento, conforme a negociação com o cliente.',
      },
      {
        title: 'Crédito parcial do fornecedor na compra',
        category: 'melhoria',
        description: 'Use parte do crédito disponível na compra e confira os valores pagos e em aberto. O resumo financeiro e os demonstrativos acompanham esses cenários com maior precisão.',
      },
      {
        title: 'Trocas com atendimento e estoque coordenados',
        category: 'melhoria',
        description: 'Confira os produtos da troca e o caixa que atenderá o novo pedido, com acompanhamento dos valores envolvidos e das permissões de cada operador.',
      },
      {
        title: 'Novo destino para o saldo liberado',
        category: 'melhoria',
        description: 'O saldo disponível de um cancelamento pode receber um novo destino, com conferência dos pagamentos de origem e das permissões para crédito do cliente, voucher ou devolução do dinheiro.',
      },
      {
        title: 'Devolução e retirada mais confiáveis',
        category: 'correcao',
        description: 'A confirmação da devolução permanece ao alternar o tamanho da tela, e repetir uma solicitação já concluída conserva a mesma operação. Comprovantes identificam o operador da retirada e respeitam o contexto do caixa.',
      },
      {
        title: 'Receber abre o atendimento correto',
        category: 'correcao',
        description: 'A ação Receber leva ao atendimento selecionado e conserva o contexto do caixa, com conferência das permissões antes de continuar.',
      },
      {
        title: 'Recursos disponíveis conforme o acesso ao módulo',
        category: 'melhoria',
        description: 'Empresas com o PDV contratado e ativo acessam os recursos incluídos conforme a assinatura e as permissões do usuário, sem depender de liberações individuais.',
      },
    ],
  },
  {
    version: '1.41.7',
    date: '16 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Renovações por Pix Automático mais confiáveis',
        category: 'correcao',
        description: 'O acesso agora é renovado somente depois da confirmação do pagamento. O fluxo também evita autorizações repetidas e consegue conciliar com segurança pagamentos que cheguem sem a referência habitual.',
      },
    ],
  },
  {
    version: '1.41.6',
    date: '15 de novembro de 2026',
    type: 'patch',
    changes: [
      { title: 'Catálogo técnico ampliado e organizado', category: 'melhoria', description: 'Mais referências Daikin, Midea, Springer, Carrier, LG, Samsung e Gree, com imagens identificadas, documentos e códigos conforme as fontes disponíveis. Categorias, famílias, busca e paginação facilitam encontrar o equipamento e consultar seus detalhes.' },
      { title: 'Gases e cálculos com referências documentadas', category: 'melhoria', description: 'As tabelas de gases e as orientações de superaquecimento e sub-resfriamento respeitam os modelos, as condições e os limites publicados. As fontes ficam disponíveis para consulta, e equipamentos com carga por peso recebem a orientação correspondente.' },
      { title: 'Abas mais fáceis de navegar', category: 'melhoria', description: 'As abas horizontais mostram setas clicáveis quando há mais opções fora da área visível, no computador e no celular. Na Área do Técnico, a aba ativa usa a cor da ferramenta no texto, no ícone e no sublinhado.' },
    ],
  },
  {
    version: '1.41.5',
    date: '15 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Título e número em destaque nos comprovantes',
        category: 'melhoria',
        description: 'O título e o número do documento aparecem em uma faixa preta com texto branco, tanto na prévia quanto nos comprovantes térmicos e A4. Os dados do atendimento continuam legíveis logo abaixo.',
      },
    ],
  },
  {
    version: '1.41.4',
    date: '15 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Comprovantes de retirada mais objetivos',
        category: 'melhoria',
        description: 'Os comprovantes de retirada deixam de exibir o campo de assinatura e o espaço reservado para ele, tanto na prévia quanto nos formatos térmicos e A4.',
      },
    ],
  },
  {
    version: '1.41.3',
    date: '15 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Devoluções com destino do saldo mais claro',
        category: 'melhoria',
        description: 'Ao devolver ou cancelar itens de uma venda já paga, o operador confere o destino do saldo e acompanha o histórico da operação, conforme suas permissões.',
      },
      {
        title: 'Voucher durante o recebimento',
        category: 'melhoria',
        description: 'O voucher é um crédito que o cliente pode aproveitar em outra compra. Durante o recebimento, é possível conferir o saldo disponível e escolher o valor a usar.',
      },
      {
        title: 'Consulta de fiado mais confiável',
        category: 'correcao',
        description: 'Se não for possível consultar os valores do cliente, o sistema avisa e permite tentar novamente, evitando confundir uma falha de consulta com saldo zerado.',
      },
      {
        title: 'Comprovantes mais organizados',
        category: 'melhoria',
        description: 'Pedidos, orçamentos e retiradas têm identificação mais clara nos comprovantes térmicos e A4, com espaço para assinatura e acesso respeitando as permissões do operador.',
      },
      {
        title: 'Configuração manual do DomiLink',
        category: 'melhoria',
        description: 'A configuração oferece o pacote do DomiLink e orientações para conexão local dos equipamentos. A compatibilidade de cada equipamento ainda exige validação física.',
      },
      {
        title: 'Preparação da NFC-e após a venda',
        category: 'melhoria',
        description: 'A venda concluída pode iniciar o preenchimento da NFC-e com os dados do atendimento. A emissão depende da configuração fiscal e da homologação do emitente.',
      },
    ],
  },
  {
    version: '1.41.2',
    date: '15 de novembro de 2026',
    type: 'patch',
    changes: [
      { title: 'Área do Técnico mais fácil de usar', category: 'melhoria', description: 'As ferramentas ganharam busca, navegação mais simples, textos maiores e campos mais claros no computador e no celular. As cores continuam ajudando a identificar cada ferramenta e tipo de conversão.' },
      { title: 'Conversões e cálculos revisados', category: 'correcao', description: 'Capacidade de refrigeração e potência mecânica ficam separadas. Foram corrigidas trocas de unidade, valores fora das tabelas, pequenas doses e estimativas que poderiam indicar uma opção insuficiente. A consulta de capacitor passa a orientar pela especificação do modelo, sem recomendar uma peça apenas por BTU ou corrente de partida.' },
      { title: 'Mais referências Samsung e Daikin no catálogo', category: 'melhoria', description: 'Foram acrescentados 28 códigos Daikin e 10 Samsung para as famílias confirmadas nos manuais, com documento de referência no detalhe e acesso pela busca. O catálogo também facilita encontrar os manuais oficiais Daikin e distingue o consumo mensal cadastrado da simulação pela potência elétrica.' },
      { title: 'Orçamento manual mais direto', category: 'melhoria', description: 'Os serviços ficam recolhidos no modo manual e abrem uma edição compacta de quantidade, preço e descrição. O cálculo com BDI mantém a composição completa, e a escolha entre usar os custos só neste orçamento ou atualizar o cadastro ficou mais clara.' },
      { title: 'Checklists personalizados aparecem corretamente no PMOC', category: 'correcao', description: 'O resumo mostra os checklists personalizados aplicados ao equipamento ou ao ambiente. Ao reabrir uma seleção somente de personalizados, o sistema preserva essa escolha sem incluir atividades da norma que não foram selecionadas.' },
    ],
  },
  {
    version: '1.41.1',
    date: '15 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Venda, compra e orçamento com o mesmo jeito de usar',
        category: 'melhoria',
        description: 'As telas do PDV ganharam uma apresentação mais consistente, com seleção de cliente ou fornecedor, código do material separado do nome, fotos e resumo do atendimento. A busca e os atalhos ajudam a incluir vários itens em sequência, e as abas facilitam alternar entre atendimentos.',
      },
      {
        title: 'Recebimento mais claro, inclusive com várias formas',
        category: 'melhoria',
        description: 'A finalização organiza o valor e a conta de destino junto de cada forma de pagamento. O resumo e os descontos ficam mais fáceis de conferir, com opção de ampliar a tela e manter essa preferência para o próximo atendimento.',
      },
      {
        title: 'Caixas, pedidos e retirada mais fáceis de acompanhar',
        category: 'melhoria',
        description: 'O caixa do usuário recebe prioridade ao entrar, e pedidos, orçamentos e retirada compartilham uma visão mais consistente do fluxo do balcão. Menus de ações, filtros e telas de carregamento seguem o padrão do sistema.',
      },
      {
        title: 'Comprovante certo para cada etapa',
        category: 'melhoria',
        description: 'Orçamento, pedido e retirada têm identificação própria nos comprovantes térmicos e A4. O layout destaca os materiais, os totais e as formas de pagamento, com textos mais legíveis e configuração de impressão por etapa.',
      },
      {
        title: 'Mais proteção para cada caixa e atendimento',
        category: 'seguranca',
        description: 'A separação das movimentações entre caixas foi reforçada. A recuperação de rascunhos preserva versões diferentes, e uma tentativa de venda interrompida passa a conservar sua identificação para evitar a repetição da mesma venda.',
      },
    ],
  },
  {
    version: '1.39.44',
    date: '15 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Arraste para escolher horas e minutos',
        category: 'melhoria',
        description: 'Nos seletores de horário, agora é possível segurar e arrastar os números para cima ou para baixo usando mouse ou toque. Clique, roda do mouse e teclado continuam funcionando normalmente.',
      },
    ],
  },
  {
    version: '1.39.43',
    date: '15 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Logo white-label mais legível nos menus',
        category: 'correcao',
        description: 'A área inteira do logo agora escolhe automaticamente fundo claro ou escuro para manter o contraste, sem moldura ao redor da imagem. O comportamento é o mesmo no computador, no menu recolhido e no celular.',
      },
      {
        title: 'Acesso ao Dominex normalizado no celular',
        category: 'correcao',
        description: 'Links de acompanhamento, propostas, cobranças e documentos passam a usar o endereço oficial com www. Instalações antigas do aplicativo também conseguem limpar a configuração anterior e continuar na mesma tela, evitando a página de erro do navegador.',
      },
    ],
  },
  {
    version: '1.39.42',
    date: '15 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Destinatários certos para cada mensagem no WhatsApp',
        category: 'recurso',
        description: 'Cada cliente pode ter contatos diferentes para ordens de serviço e assuntos financeiros. É possível escolher um ou mais destinatários em cada categoria, mantendo o contato principal quando nenhuma preferência for configurada.',
      },
      {
        title: 'Preferência de mensagens respeitada por telefone',
        category: 'melhoria',
        description: 'O comando de saída bloqueia somente o número que pediu para parar. Pedidos como “cancelar visita” ou “cancelar cobrança” não são confundidos com o bloqueio das mensagens.',
      },
    ],
  },
  {
    version: '1.39.41',
    date: '14 de novembro de 2026',
    type: 'patch',
    changes: [
      { title: 'Orçamentos, contratos e OS em tela cheia', category: 'melhoria', description: 'Criar e editar ficou mais legível no computador e no celular, com campos maiores, seletores consistentes e ações fixas. A escolha entre preço manual e BDI aparece antes dos serviços e é lembrada para os próximos orçamentos neste navegador.' },
      { title: 'Orçamento rápido dentro da OS', category: 'melhoria', description: 'Uma etapa opcional permite adicionar serviços e materiais, ajustar os valores, usar BDI e conferir o total. O atendimento inicial fica mais simples para quem não precisa orçar.' },
      { title: 'Veja o número da OS antes de salvar', category: 'melhoria', description: 'O número definitivo aparece no cabeçalho desde a criação e é preservado ao salvar ou retomar o rascunho. Em recorrências, identifica a primeira OS. Números de preenchimentos abandonados podem deixar saltos na sequência.' },
      { title: 'Kanban de OS mais claro', category: 'melhoria', description: 'Os cabeçalhos usam a cor do status, com texto e ícones brancos. Ao pesquisar, aparecem apenas as colunas que contêm resultados; ao limpar a busca, o quadro completo retorna.' },
    ],
  },
  {
    version: '1.39.40',
    date: '13 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Relatório de contas a pagar mostra somente despesas',
        category: 'correcao',
        description: 'A área de contas passa a abrir em A Pagar e o PDF respeita essa escolha, evitando que vendas e outras receitas apareçam junto das despesas. A visualização combinada continua disponível pela opção Todas.',
      },
      {
        title: 'Categorias mais claras nos relatórios financeiros',
        category: 'melhoria',
        description: 'As categorias passam a aparecer em etiquetas com sua própria cor e texto branco. Registros antigos também voltam a mostrar o nome correto da categoria, sem códigos técnicos no relatório.',
      },
    ],
  },
  {
    version: '1.39.39',
    date: '13 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Chamados passam por análise antes de virar OS',
        category: 'melhoria',
        description: 'Solicitações enviadas pelos portais agora recebem um protocolo e aguardam análise. A equipe pode criar uma ordem de serviço quando necessário ou encerrar o chamado sem gerar OS, evitando ordens abertas automaticamente e mantendo o vínculo para acompanhamento.',
      },
    ],
  },
  {
    version: '1.39.38',
    date: '13 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Parcelas financeiras salvam normalmente',
        category: 'correcao',
        description: 'Administradores e gestores voltaram a salvar despesas e receitas parceladas ou recorrentes sem uma recusa indevida ao concluir o lançamento.',
      },
    ],
  },
  {
    version: '1.39.37',
    date: '13 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Lançamentos financeiros liberados novamente',
        category: 'correcao',
        description: 'Administradores e pessoas autorizadas voltaram a criar e editar despesas, receitas, contas a pagar e contas a receber normalmente, sem receber uma recusa de permissão indevida ao salvar.',
      },
    ],
  },
  {
    version: '1.39.36',
    date: '13 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Aprovação de orçamento pode ser revertida',
        category: 'recurso',
        description: 'Um orçamento aprovado por engano pode voltar para Enviado pelo menu de ações, mantendo o mesmo link para uma nova resposta do cliente. Para proteger o histórico, a reversão só fica disponível antes de gerar uma ordem de serviço, um lançamento financeiro ou uma cobrança.',
      },
    ],
  },
  {
    version: '1.39.35',
    date: '12 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Avisos aparecem na ordem certa',
        category: 'correcao',
        description: 'Tutoriais, pesquisas, tarefas do dia, novidades e o convite para ativar notificações agora aguardam sua vez. Isso evita telas sobrepostas e impede que um aviso seja marcado como visto antes de realmente aparecer.',
      },
    ],
  },
  {
    version: '1.39.34',
    date: '12 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Ativação de notificações mais fácil',
        category: 'melhoria',
        description: 'O Dominex passa a convidar cada pessoa a ativar os avisos no próprio aparelho. A permissão só é solicitada depois do toque e, no iPhone fora do aplicativo instalado, a tela orienta como adicionar o Dominex à Tela de Início.',
      },
      {
        title: 'Lembretes automáticos da conta',
        category: 'recurso',
        description: 'Administradores e gestores passam a receber avisos sobre o fim do período de teste, o vencimento da assinatura e pagamentos pendentes. Esses avisos já vêm ligados por padrão, podem ser ajustados em Configurações e seguem o idioma de cada pessoa.',
      },
    ],
  },
  {
    version: '1.39.33',
    date: '11 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Push com alerta sonoro no aparelho',
        category: 'melhoria',
        description: 'As notificações passam a solicitar o som padrão do celular em sistemas compatíveis. O aparelho ainda respeita o modo silencioso, o Foco e as preferências de notificação escolhidas pela pessoa.',
      },
    ],
  },
  {
    version: '1.39.32',
    date: '11 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Permissões financeiras mais claras e completas',
        category: 'correcao',
        description: 'A permissão para criar e editar lançamentos agora libera automaticamente o uso das contas e caixas necessários para concluir a operação. Usuários somente leitura deixam de ver ações que seriam recusadas ao salvar, evitando formulários preenchidos em vão e combinações confusas de acesso.',
      },
    ],
  },
  {
    version: '1.39.31',
    date: '11 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Notificações no idioma de cada pessoa',
        category: 'melhoria',
        description: 'Avisos de agenda, pagamentos, chamados e formulários agora seguem o idioma escolhido pelo destinatário, incluindo valores e textos da mensagem. O envio para o aparelho também foi corrigido para não depender da abertura prévia do sino.',
      },
    ],
  },
  {
    version: '1.39.30',
    date: '11 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'iPhone identificado corretamente no push',
        category: 'correcao',
        description: 'A lista de aparelhos deixa de mostrar alguns iPhones e iPads como Mac. Quando o Dominex estiver instalado, o dispositivo passa a aparecer com seu tipo correto e a indicação PWA.',
      },
    ],
  },
  {
    version: '1.39.29',
    date: '11 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Abas mais fáceis de arrastar no celular',
        category: 'melhoria',
        description: 'As barras de abas horizontais não se movimentam mais para cima e para baixo. Setas discretas nas laterais mostram quando existem mais opções fora da tela, sem atrapalhar a rolagem normal da página.',
      },
      {
        title: 'Ativação do push mais confiável no PWA',
        category: 'correcao',
        description: 'A ativação das notificações aproveita imediatamente o serviço já iniciado pelo aplicativo e não mostra falha apenas porque a lista de aparelhos demorou para atualizar. Se algo realmente impedir a ativação, a mensagem agora orienta o que fazer.',
      },
    ],
  },
  {
    version: '1.39.28',
    date: '11 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Nova tentativa de NFS-e registrada corretamente',
        category: 'correcao',
        description: 'Depois de corrigir uma nota rejeitada, a nova emissão passa a usar os dados revisados e deixa de reapresentar a tentativa anterior. Quando o resultado oficial ainda estiver incerto, o sistema bloqueia um novo envio até confirmar o status e evita duplicidade fiscal.',
      },
    ],
  },
  {
    version: '1.39.27',
    date: '11 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Boas-vindas destravadas no PWA',
        category: 'correcao',
        description: 'A tela inicial com o vídeo volta a aceitar toques e rolagem normalmente no celular. O vídeo permanece dentro do seu quadro, permitindo assistir, confirmar ou pular durante o teste sem ficar preso na tela.',
      },
    ],
  },
  {
    version: '1.39.26',
    date: '11 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Contas financeiras prontas desde o cadastro',
        category: 'correcao',
        description: 'Toda empresa passa a receber automaticamente um caixa e uma conta principal. Empresas que ficaram sem nenhuma conta também são corrigidas, permitindo registrar vendas, contas a pagar, contas a receber e outras movimentações sem configuração manual prévia.',
      },
      {
        title: 'Contas visíveis para a equipe autorizada',
        category: 'correcao',
        description: 'Quem possui acesso operacional ao Financeiro ou ao PDV volta a encontrar as contas e caixas da empresa ao registrar uma venda, uma conta a pagar ou outra movimentação. Os saldos e a edição das contas continuam restritos às permissões de gestão.',
      },
    ],
  },
  {
    version: '1.39.25',
    date: '11 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Notificações importantes no sistema e no aparelho',
        category: 'recurso',
        description: 'A equipe passa a receber avisos dos compromissos do dia, pagamentos confirmados, novos chamados e formulários respondidos. As mensagens mostram informações úteis, como valor, cliente e número do chamado, e podem aparecer no sino ou como notificação no aparelho com o PWA instalado.',
      },
      {
        title: 'Cada empresa escolhe quem recebe cada aviso',
        category: 'recurso',
        description: 'A nova área Notificações, dentro de Configurações, permite definir os canais e destinatários de cada tipo de aviso. Cada pessoa também pode escolher o que deseja receber, administrar seus aparelhos e configurar um horário silencioso para o push.',
      },
    ],
  },
  {
    version: '1.39.24',
    date: '11 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'NFS-e emitida com a data fiscal correta',
        category: 'correcao',
        description: 'A data de competência agora acompanha o mesmo dia usado pela emissão fiscal. Isso evita que uma nota seja recusada como futura durante a virada do dia, inclusive quando o sistema é acessado de outro fuso horário.',
      },
    ],
  },
  {
    version: '1.39.23',
    date: '11 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Promoções temporárias por módulo e usuários',
        category: 'recurso',
        description: 'No painel de empresas, a equipe pode definir um valor promocional, inclusive gratuito, para cada módulo ou pacote de usuários adicionais e escolher por quantas mensalidades ele vale. A ficha mostra o valor durante a condição, quantas cobranças restam e o valor integral que será aplicado automaticamente depois.',
      },
    ],
  },
  {
    version: '1.39.22',
    date: '11 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Logo da empresa legível em qualquer tema',
        category: 'correcao',
        description: 'Marcas com texto claro, símbolo escuro, formato redondo ou cores misturadas agora recebem o fundo de apoio adequado somente quando precisam. O resultado acompanha o tema claro ou escuro no menu, na barra superior, nas Configurações e nas imagens de compartilhamento.',
      },
    ],
  },
  {
    version: '1.39.21',
    date: '11 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Loja de balcão, do orçamento à retirada',
        category: 'recurso',
        description: 'O PDV agora pode trabalhar como venda direta, balcão e caixa ou balcão, caixa e retirada. A empresa escolhe o fluxo, cada pessoa vê somente a sua parte e o mesmo atendimento segue até a entrega, sem precisar refazer o pedido.',
      },
      {
        title: 'Vários caixas sem misturar as operações',
        category: 'seguranca',
        description: 'Cada ponto de venda pode ter seu próprio caixa aberto ao mesmo tempo. Abertura, dinheiro inicial, vendas, compras, sangrias, reforços, fechamento, reabertura e relatórios ficam no caixa certo, com histórico e ações organizados pelo botão de três pontos.',
      },
      {
        title: 'Orçamentos, pedidos e retirada no mesmo acompanhamento',
        category: 'recurso',
        description: 'Orçamentos de balcão usam a mesma tela prática de venda, podem reservar mercadoria e viram pedido no caixa. A visão por colunas mostra o que ainda está em orçamento, o que aguarda pagamento e o que já foi liberado para retirada, inclusive quando o fiado foi aprovado.',
      },
      {
        title: 'Trocas, devoluções, reembolsos e saldo do cliente',
        category: 'recurso',
        description: 'O pós-venda passou a registrar devolução, troca, estorno, reembolso e voucher. Cliente e fornecedor ganharam um extrato próprio para acompanhar fiado, crédito e saldo usado em cada operação.',
      },
      {
        title: 'Comprovantes e equipamentos do balcão',
        category: 'recurso',
        description: 'Pedidos e retiradas podem gerar comprovante não fiscal em papel térmico ou A4, com nome de arquivo fácil de reconhecer e opção de imprimir novamente pelo histórico. O DomiLink prepara a ligação com impressoras, balanças e leitores, e o celular ou tablet pode ler códigos pela câmera e imprimir etiquetas do estoque.',
      },
      {
        title: 'Estoque e dinheiro acompanham cada venda',
        category: 'melhoria',
        description: 'Reserva, baixa, devolução e compra de material atualizam o histórico do estoque. Os relatórios mostram compras, vendas, custo, margem e curva ABC por período, enquanto caixa, contas, DRE e DFC recebem cada valor uma única vez.',
      },
    ],
  },
  {
    version: '1.39.20',
    date: '10 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cadastro de empresa não duplica mais',
        category: 'correcao',
        description: 'Cliques repetidos, lentidão da internet ou o reenvio da mesma tentativa agora resultam em uma única empresa. Se alguma etapa obrigatória falhar, o cadastro incompleto e o acesso criado durante a tentativa são removidos automaticamente.',
      },
    ],
  },
  {
    version: '1.39.19',
    date: '10 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Criação de empresa liberada para usuários autorizados',
        category: 'correcao',
        description: 'Usuários com acesso à gestão de empresas podem voltar a concluir a criação pelo painel comercial. Se algo impedir o cadastro, a mensagem agora explica o problema em vez de mostrar apenas um erro genérico.',
      },
      {
        title: 'Link de teste não reutiliza mais uma venda anterior',
        category: 'correcao',
        description: 'Ao trocar o tipo, o plano, o preço ou o vendedor depois de gerar um link, o endereço anterior deixa de ficar disponível. Um novo link passa a ser gerado com exatamente as opções mostradas no resumo, evitando enviar uma venda quando a intenção era oferecer um teste.',
      },
    ],
  },
  {
    version: '1.39.18',
    date: '10 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Montar formulário ficou mais fácil de ler',
        category: 'melhoria',
        description: 'Os títulos e os textos das quatro etapas ficaram maiores, no mesmo tamanho do orçamento, e as opções de ligar e desligar passaram a ter o nome em destaque com a explicação logo abaixo.',
      },
      {
        title: 'Etapa de publicação organizada em dois grupos',
        category: 'melhoria',
        description: 'A última etapa deixou de ser uma pilha de opções e virou dois grupos lado a lado: onde o formulário aparece e as regras de envio. A validade e o limite de envios ficam na mesma linha, e a mensagem de agradecimento ganhou espaço próprio embaixo.',
      },
    ],
  },
  {
    version: '1.39.17',
    date: '10 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Resumo do formulário enquanto você monta',
        category: 'melhoria',
        description: 'A tela de montar formulário passou a mostrar um resumo fixo do lado, com o título, a finalidade, quantos dados do cliente estão ligados, quantas perguntas você já criou e onde o formulário vai aparecer. No celular esse resumo fica numa barrinha no rodapé, que abre quando você toca. A tela também aproveita melhor o monitor, e os dados do cliente ficam em duas colunas.',
      },
    ],
  },
  {
    version: '1.39.16',
    date: '10 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'O CNPJ agora traz a inscrição estadual',
        description: 'No cadastro de cliente, digitar o CNPJ já trazia nome, endereço, telefone e e-mail. Faltava a inscrição estadual, que precisava ser digitada à mão. Agora ela vem preenchida quando a empresa tem uma inscrição ativa no estado dela. Se o campo já estiver preenchido com um número diferente, nada é sobrescrito: o sistema mostra os dois e você escolhe.',
        category: 'recurso',
      },
      {
        title: 'Configurações fiscais sugerem a inscrição estadual e o regime da sua empresa',
        description: 'Ao informar o CNPJ da sua própria empresa nas configurações fiscais, a inscrição estadual e o regime tributário passam a vir sugeridos, em vez de você preencher os dois na mão. O regime vem da última declaração que a Receita tem, que pode estar com alguns anos de atraso, então o sistema mostra o ano junto para você confirmar com o contador antes de salvar.',
        category: 'recurso',
      },
      {
        title: 'Aviso quando o CNPJ está baixado na Receita',
        description: 'Ao buscar os dados pelo CNPJ, se a situação cadastral da empresa não estiver ativa, aparece um aviso no cadastro. Antes isso passava em silêncio.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.39.15',
    date: '10 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Monte formulários com as suas próprias perguntas',
        category: 'recurso',
        description: 'O formulário de cadastro de cliente virou um construtor completo, que abre em tela cheia e caminha em quatro passos. Além dos campos de cadastro, você cria as perguntas que quiser, em texto curto ou longo, número, sim ou não, escolha única, múltipla escolha, data, foto, assinatura e nota de 0 a 10, marcando quais são obrigatórias e arrastando para mudar a ordem, do mesmo jeito que no checklist.',
      },
      {
        title: 'Formulário dentro do Portal do Cliente',
        category: 'recurso',
        description: 'Você escolhe se o formulário fica só no link público ou se também aparece no portal do seu cliente. Respondido pelo portal, o envio já chega ligado ao cadastro dele, sem você digitar nada. A seção Formulários aparece sozinha no portal assim que você publica o primeiro.',
      },
      {
        title: 'Formulário que só coleta respostas',
        category: 'recurso',
        description: 'Agora o formulário pode ter duas finalidades: cadastrar um cliente novo, como já funcionava, ou apenas recolher respostas, útil para pesquisa de satisfação, atualização de dados e levantamento antes da visita. A finalidade fica marcada na lista, então você bate o olho e sabe para que serve cada um. Você também personaliza a mensagem de agradecimento.',
      },
      {
        title: 'Respostas guardadas e fáceis de consultar',
        category: 'melhoria',
        description: 'Cada formulário tem a sua lista de respostas, com data, de onde veio o envio e o cliente ligado quando houver. Fotos e assinaturas abrem em tela cheia.',
      },
    ],
  },
  {
    version: '1.39.14',
    date: '9 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Logo da empresa não ganha mais fundo preto ao ser enviado',
        category: 'correcao',
        description: 'Ao enviar um logo com fundo transparente, o sistema trocava esse fundo por preto, e as partes escuras da marca ficavam escondidas dentro dele. Agora o arquivo é guardado como você envia, com a transparência preservada. Se o seu logo já estava assim, basta enviá-lo de novo em Configurações.',
      },
      {
        title: 'Marca de traço escuro aparece inteira no menu',
        category: 'melhoria',
        description: 'Logo de cores escuras ganha um fundo claro atrás no menu, na barra de topo e na prévia das Configurações, para ficar legível tanto no tema claro quanto no escuro.',
      },
    ],
  },
  {
    version: '1.39.13',
    date: '9 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Checklist desativado não some mais da tela',
        category: 'correcao',
        description: 'A lista de checklists passou a ter duas abas, Ativos e Inativos. Ao desativar um checklist ele muda de aba em vez de desaparecer, continua podendo ser aberto e volta a ficar disponível para as ordens de serviço pelo botão Reativar.',
      },
    ],
  },
  {
    version: '1.39.12',
    date: '8 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Rodapés das propostas com mais presença',
        description: 'Os quatro modelos de proposta passam a exibir logo e site da Dominex com mais destaque, adaptados aos fundos claros, escuros e ao celular. O endereço também pode ser aberto pelo PDF. Empresas com marca própria continuam sem a assinatura Dominex.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.39.11',
    date: '8 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Acabamento dos certificados de conformidade',
        description: 'A seção do contrato recebeu um ícone corporativo mais claro, e a assinatura “Gerado por Dominex” ganhou mais distância da borda para deixar o certificado visualmente mais equilibrado.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.39.10',
    date: '7 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Documentos PMOC mais fáceis de gerenciar',
        description: 'A aba do contrato agora organiza os tipos de documento em uma lista compacta com detalhes, configurações e histórico no mesmo lugar. No celular, a navegação alterna entre lista e detalhe sem apertar o conteúdo.',
        category: 'melhoria',
      },
      {
        title: 'Downloads preservam a versão emitida',
        description: 'Cada item do histórico baixa exatamente o PDF daquela emissão, com um nome claro que inclui o tipo de documento, o estabelecimento, a data e a versão.',
        category: 'correcao',
      },
      {
        title: 'Certificados com QR Code de validação',
        description: 'O QR Code ficou maior no canto inferior direito e leva à validação pública do certificado. Os ícones de responsável técnico e empresa também foram alinhados e redesenhados para melhorar a leitura.',
        category: 'melhoria',
      },
      {
        title: 'Portal e estados da tela mais claros',
        description: 'O controle de documentos no portal ficou mais compacto, e a tela agora informa carregamento, falha e ausência de dados com ações adequadas para continuar.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.39.9',
    date: '7 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Certificados PMOC com validação pública',
        description: 'Cada certificado recebe uma numeração sequencial da empresa e um link curto e clicável para conferir sua autenticidade. O código fica discretamente na lateral do PDF sem ocupar a área principal do documento.',
        category: 'recurso',
      },
      {
        title: 'Certificado geral do contrato e estabelecimento',
        description: 'A área de documentos do contrato agora usa os mesmos modelos profissionais do certificado da O.S., permite escolher a duração e deixa claro que a cobertura se refere ao contrato e ao estabelecimento como um todo.',
        category: 'recurso',
      },
      {
        title: 'Leitura e acabamento mais consistentes',
        description: 'Títulos, dados variáveis, responsável técnico, empresa e produtos receberam hierarquia mais forte. Os blocos se distribuem com espaçamento equilibrado, ícones próprios e rodapé Dominex padronizado em fundos claros e escuros.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.39.8',
    date: '7 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Certificados PMOC mais minimalistas e legíveis',
        description: 'Todos os temas agora partem de uma base visual limpa, sem quadros flutuantes ou molduras pesadas. Nome do cliente, CNPJ, responsável técnico e produto ficam destacados com leitura consistente em fundos claros e escuros.',
        category: 'melhoria',
      },
      {
        title: 'Modelos organizados por estilo',
        description: 'Agora é mais fácil escolher entre modelos essenciais, institucionais, editoriais, clássicos e tecnológicos. Também há opções claras e escuras sem moldura para quem prefere um documento mais sóbrio.',
        category: 'melhoria',
      },
      {
        title: 'Duração escolhida na emissão',
        description: 'Ao gerar o certificado ou o relatório PMOC, escolha a duração entre 1 e 60 meses. A validade começa na conclusão da O.S. e nunca ultrapassa a validade do produto utilizado.',
        category: 'recurso',
      },
      {
        title: 'Arquivos identificados e anexados automaticamente',
        description: 'Relatórios e certificados recebem a data de emissão no nome e ficam disponíveis automaticamente nos anexos do cliente e de todos os equipamentos atendidos, mantendo o PDF protegido e sem cópias duplicadas.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.39.7',
    date: '7 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Veja o número do orçamento antes de salvar',
        description: 'O número definitivo já aparece ao abrir a criação e acompanha a prévia e o orçamento salvo. Ao retomar o rascunho em outro dispositivo, a numeração é preservada. Números de preenchimentos abandonados ficam sem uso na sequência.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.39.6',
    date: '7 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Confira a proposta em qualquer etapa',
        description: 'A prévia acompanha os dados atuais e pode ser aberta pelo resumo lateral no computador ou pelo botão de olho no resumo do celular, sem sair da etapa nem salvar o orçamento. O atalho para revisão também está disponível no computador, e o cabeçalho informa que a numeração definitiva é gerada ao criar.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.39.5',
    date: '7 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Documentos PMOC direto pela O.S. finalizada',
        description: 'Empresas de refrigeração podem gerar o relatório de serviço e o certificado de conformidade pela própria Ordem de Serviço, mesmo quando ela não pertence a um contrato. A ação está disponível no Kanban, na lista, na agenda, nas ocorrências do contrato e no relatório do técnico.',
        category: 'recurso',
      },
      {
        title: 'Produto bactericida e responsável técnico preenchidos no documento',
        description: 'O cadastro de materiais agora identifica produtos de PMOC e reúne fabricante, registro na Anvisa, lote, fabricação e validade. Na emissão, o sistema usa um produto vigente e permite configurar o responsável técnico sem abandonar o fluxo.',
        category: 'recurso',
      },
      {
        title: 'Certificados mais bonitos e personalizáveis',
        description: 'Escolha o tema, ajuste cores e edite o título do certificado. Logos e rodapés se adaptam corretamente a fundos claros e escuros, e os arquivos baixados recebem nomes organizados com os dados da O.S.',
        category: 'melhoria',
      },
      {
        title: 'Respostas da O.S. mais rápidas de preencher',
        description: 'Perguntas de Sim ou Não, conformidade e seleção continuam visíveis e podem ser alteradas com um toque. Os botões de Sim e Não mostram claramente a escolha em verde ou vermelho no computador e no celular.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.39.4',
    date: '7 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Novas aulas disponíveis na DomiFlix',
        description: 'Assista às aulas de Integração com WhatsApp e Ferramentas de RH. A formação de RH apresenta o perfil comportamental DISC, o organograma e o fluxograma, com capas próprias e acesso pela trilha de tutoriais.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.39.3',
    date: '7 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Continue seu orçamento em outro dispositivo',
        description: 'O preenchimento é salvo automaticamente para seu usuário na empresa e pode ser retomado no computador ou celular. O prazo é de 30 dias desde a última edição, com indicação quando o salvamento fica apenas no navegador por falta de conexão.',
        category: 'recurso',
      },
      {
        title: 'Revisão que ajuda a evitar esquecimentos',
        description: 'Antes de finalizar, confira avisos sobre itens sem preço, valores abaixo dos custos informados, validade vencida e primeiro vencimento ainda não definido. Você pode voltar ao ponto indicado ou continuar quando a condição for intencional.',
        category: 'melhoria',
      },
      {
        title: 'Mais clareza ao personalizar custos',
        description: 'A composição identifica os ajustes exclusivos do orçamento e a opção de atualizar o padrão do serviço. Recursos compartilhados deixam claro quando o cadastro será alterado, e a revisão lista os serviços que você escolheu atualizar.',
        category: 'melhoria',
      },
      {
        title: 'Prévia mais fácil de conferir',
        description: 'Abra a prévia no topo da revisão, confira o total e veja quais custos serão compartilhados com o cliente. A leitura se adapta ao celular e o modo documento permite ampliar a proposta.',
        category: 'melhoria',
      },
      {
        title: 'Orçamento simples com menos toques no celular',
        description: 'Escolha serviços diretamente na lista e siga para a revisão com os preços e condições atuais. Materiais e condições continuam disponíveis para ajuste, com ações que cabem também nas telas menores.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.39.2',
    date: '7 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Saída dos formulários em tela cheia mais clara',
        description: 'O botão Sair, com ícone de saída no canto superior esquerdo, encerra o formulário e preserva o rascunho automático. Voltar continua no rodapé para retornar à etapa anterior.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.39.1',
    date: '7 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Edite recursos sem sair do orçamento ou do serviço',
        description: 'Abra o cadastro de veículos, ferramentas, EPIs e brindes pela própria composição do serviço. A tela avisa quando a edição altera o cadastro da empresa, e os custos são atualizados após salvar. Busca, categorias e filtro de selecionados facilitam encontrar cada recurso.',
        category: 'recurso',
      },
      {
        title: 'Preenchimento do orçamento mais fácil de acompanhar',
        description: 'O cliente aparece com foto e resumo dos dados, os botões de navegação ficaram maiores e as áreas vazias oferecem a ação de adicionar. O aviso para retomar um rascunho fica acima do rodapé. O cabeçalho acompanha o salvamento automático de serviços, custos e condições neste navegador.',
        category: 'melhoria',
      },
      {
        title: 'Escolha materiais com fotos e confira a seleção',
        description: 'A janela de materiais ganhou mais espaço, fotos dos produtos e um resumo do que será incluído. Quantidades e valores ficam mais fáceis de conferir no computador e no celular.',
        category: 'melhoria',
      },
      {
        title: 'Preços e deslocamento reunidos no mesmo lugar',
        description: 'A etapa Preço e condições concentra o deslocamento e a escolha entre calcular com BDI ou manter os preços dos itens. O resumo mostra o saldo sobre os custos informados, sem confundi-lo com lucro líquido.',
        category: 'melhoria',
      },
      {
        title: 'Mais contraste nos temas claro e escuro',
        description: 'Botões, seleções e indicadores acompanham o tema: preto com texto branco no claro e branco com texto escuro no escuro. Cancelar, Voltar e Fechar recebem destaque vermelho ao passar o cursor.',
        category: 'correcao',
      },
      {
        title: 'Certificados com novos visuais e melhor leitura',
        description: 'Os onze modelos de certificado foram refinados, com melhor contraste do logotipo e prévia ampliada. Textos longos continuam em páginas adicionais para preservar todas as informações no documento.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.39.0',
    date: '6 de novembro de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Novo orçamento em tela cheia e por etapas',
        description: 'A criação do orçamento foi reorganizada em cliente, serviços e custos, materiais e deslocamento, preço e condições, revisão e envio. Títulos maiores, campos mais legíveis e resumo financeiro ajudam a conferir os valores no computador e no celular.',
        category: 'recurso',
      },
      {
        title: 'Composição completa de cada serviço no orçamento',
        description: 'Abra um serviço e ajuste mão de obra, insumos, recursos e custos extras no próprio orçamento. A calculadora de mão de obra permite considerar funcionários, custos mensais e horas de trabalho.',
        category: 'recurso',
      },
      {
        title: 'Crie serviços na hora e escolha o que salvar',
        description: 'Adicione um serviço existente ou crie um durante o orçamento. As alterações de custo ficam naquele orçamento, com a opção de salvar a composição como padrão do serviço para os próximos trabalhos.',
        category: 'recurso',
      },
      {
        title: 'Formação de preço mais fácil de entender',
        description: 'O BDI fica sempre visível, com impostos, administração e lucro organizados por cor e uma composição visual do preço. Materiais cobrados à parte ficam separados dos insumos usados dentro de cada serviço.',
        category: 'melhoria',
      },
      {
        title: 'Controle dos custos que aparecem na proposta',
        description: 'Escolha se o cliente poderá ver os valores de mão de obra e insumos junto ao preço do serviço. Essas informações ficam ocultas por padrão. A prévia da proposta também se adapta à tela do celular.',
        category: 'recurso',
      },
      {
        title: 'Cadastro e edição de custos mais acessíveis',
        description: 'Crie e edite serviços pela lista de custos e acesse a nova aba Custos e precificação no cadastro do serviço. Campos de valores exibem a moeda, o deslocamento aceita vírgula decimal e as janelas de cálculo mantêm o orçamento visível ao fundo.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.38.37',
    date: '6 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Edição da O.S. mais completa durante o atendimento',
        description: 'Agora é possível incluir um equipamento já cadastrado ou criar outro sem sair da O.S., reorganizar checklists entre equipamentos preservando as respostas e revisar datas e horários no mesmo fluxo.',
        category: 'melhoria',
      },
      {
        title: 'Alterações da O.S. preservadas e saída protegida',
        description: 'Depois de salvar, equipamentos, checklists e agenda são atualizados imediatamente ao reabrir. Se houver mudanças ainda não salvas, o sistema pede confirmação antes de fechar a edição.',
        category: 'correcao',
      },
      {
        title: 'Marcadores da agenda visíveis para toda a empresa',
        description: 'Os pontos de visitas de contrato e Ordens de Serviço voltaram a aparecer corretamente no calendário para os usuários da empresa, mantendo o isolamento seguro entre contas.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.38.36',
    date: '6 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Horas e custos preservados ao editar',
        description: 'As horas mensais informadas no cálculo de funcionários e mão de obra agora permanecem salvas ao aplicar e reabrir. Alterações em recursos de custo também não são mais desfeitas enquanto os dados terminam de carregar.',
        category: 'correcao',
      },
      {
        title: 'Cobranças e assinaturas sem perda de alterações',
        description: 'Ajustes de multa, juros, desconto, descrição e lançamento financeiro permanecem no formulário mesmo quando as configurações da conta são atualizadas em segundo plano.',
        category: 'correcao',
      },
      {
        title: 'Taxas do orçamento mantidas durante o preenchimento',
        description: 'Alterações manuais nas taxas e condições do orçamento não são mais substituídas pelos padrões da empresa enquanto a tela está aberta.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.38.35',
    date: '5 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Layout fiscal correto em cada ambiente',
        description: 'A Dominex agora aplica automaticamente a diferença de layout entre homologação e produção do Portal Nacional, evitando a rejeição estrutural E1235 na emissão real.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.38.34',
    date: '5 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Emissão nacional liberada para empresas do Simples',
        description: 'A Dominex agora reconhece a obrigatoriedade federal válida desde 1º de novembro e permite que ME e EPP do Simples Nacional emitam NFS-e pelo Portal Nacional, mesmo quando a prefeitura mantém um emissor próprio.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.38.33',
    date: '5 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Compatibilidade com o layout fiscal nacional atual',
        description: 'A emissão de NFS-e agora inclui o indicador obrigatório de finalidade na posição exigida pelo Portal Nacional, evitando a rejeição estrutural E1235 durante o envio.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.38.32',
    date: '5 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Motivo da rejeição fiscal mais claro',
        description: 'Quando o Portal Nacional recusar uma NFS-e, a Dominex agora mostra o código oficial, o motivo e a orientação disponível para corrigir os dados antes de tentar novamente.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.38.31',
    date: '5 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Teste fiscal liberado em homologação',
        description: 'A produção restrita do governo nem sempre replica a cobertura real dos municípios. Em homologação, a Dominex agora envia a nota de teste para o Portal Nacional dar a resposta definitiva, sem efeito fiscal. Em produção, a confirmação municipal continua obrigatória.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.38.30',
    date: '5 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Liberação municipal verificada automaticamente',
        description: 'Ao abrir as Configurações Fiscais com o certificado A1 válido e o município já salvo, a Dominex confirma automaticamente a liberação para emissão. O botão permanece disponível apenas para tentar novamente quando necessário.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.38.29',
    date: '5 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Todos os serviços disponíveis na Ordem de Serviço',
        description: 'Listas maiores agora permitem rolar até o último serviço normalmente. A busca também encontra nomes mesmo quando o texto é digitado sem acento, como “visita tecnica”.',
        category: 'correcao',
      },
      {
        title: 'Nota fiscal da assinatura pelo histórico de pagamentos',
        description: 'Depois que o pagamento for confirmado, administradores e gestores podem solicitar a NFS-e e acompanhar a liberação do PDF e do XML diretamente na tela de assinatura.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.38.28',
    date: '5 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Calendário mais confiável ao agendar',
        description: 'O calendário agora informa quando há vários atendimentos no mesmo dia, reconhece corretamente as O.S. vinculadas a contratos e avisa quando não consegue consultar a agenda.',
        category: 'correcao',
      },
      {
        title: 'Escolha de datas mais prática',
        description: 'Ao adicionar outro dia ao atendimento, o calendário abre no mesmo mês da visita. Os avisos de carregamento e falha também ficaram mais claros no computador e no celular.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.38.27',
    date: '5 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Jornadas prolongadas na Ordem de Serviço',
        description: 'A duração de cada jornada da O.S. agora pode ser informada manualmente em atendimentos de 10, 12 ou até 24 horas, inclusive quando o registro é feito após a execução do serviço.',
        category: 'melhoria',
      },
      {
        title: 'Cálculo e histórico das horas preservados',
        description: 'O sistema continua calculando corretamente o término do atendimento, inclusive após a meia-noite, e mantém as horas registradas no histórico da O.S.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.38.26',
    date: '5 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Agenda visível ao escolher uma data',
        description: 'Ao agendar uma visita, O.S. ou tarefa, o calendário agora mostra pontos coloridos nos dias que já possuem atendimentos para o cliente selecionado. A legenda diferencia visitas de contrato e Ordens de Serviço avulsas.',
        category: 'recurso',
      },
      {
        title: 'Planejamento com menos conflitos',
        description: 'Quando houver equipamento selecionado, o calendário também identifica atendimentos ligados a ele. Passe o mouse sobre o marcador para entender o que já está programado naquele dia.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.38.25',
    date: '5 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cadastro e edição de empresas mais claros',
        description: 'O formulário de empresas agora organiza cadastro, plano e acesso em áreas fáceis de navegar, com resumo permanente no computador e recolhível no celular.',
        category: 'melhoria',
      },
      {
        title: 'Redefinição de acesso direto pela empresa',
        description: 'Administradores autorizados podem escolher um usuário da empresa e gerar um link temporário para redefinição de senha, sem precisar alterar os demais dados do cadastro.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.38.24',
    date: '5 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Vinculação de OS existente ao contrato',
        description: 'Na aba Ocorrências, escolha uma Ordem de Serviço já cadastrada ou concluída e informe qual visita do cronograma ela representa. O número, o status, as datas reais e o histórico original da OS são preservados.',
        category: 'recurso',
      },
      {
        title: 'Cronograma protegido contra duplicidades',
        description: 'A vinculação substitui somente uma visita automática ainda vazia. Visitas iniciadas, concluídas ou com histórico permanecem protegidas para evitar perda de informações.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.38.23',
    date: '5 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Planejamento individual das visitas do contrato',
        description: 'Abra uma visita diretamente pelo contrato para ajustar equipe, horários, observações e datas. O mesmo atendimento também pode ser distribuído em vários dias, inclusive datas não consecutivas.',
        category: 'recurso',
      },
      {
        title: 'Cronograma contratual preservado nos reagendamentos',
        description: 'A data prevista no contrato continua registrada mesmo quando a execução é reagendada. Assim, domingos, feriados e imprevistos podem ser ajustados sem mudar a periodicidade nem criar visitas duplicadas.',
        category: 'melhoria',
      },
      {
        title: 'Histórico de visitas mais fácil de acompanhar',
        description: 'O contrato agora separa a data prevista das datas realmente agendadas e identifica as visitas que receberam planejamento próprio.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.38.22',
    date: '5 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Município confirmado diretamente no Portal Nacional',
        description: 'A verificação da cidade agora usa o certificado A1 da própria empresa e consulta a habilitação oficial para emissão. Ao enviar o certificado, o sistema já tenta concluir essa etapa automaticamente.',
        category: 'correcao',
      },
      {
        title: 'Homologação e produção totalmente separadas',
        description: 'Testes em homologação não bloqueiam nem se misturam com notas reais. Cada nota mantém o ambiente em que foi emitida durante consultas, cancelamentos e geração do PDF.',
        category: 'seguranca',
      },
      {
        title: 'Certificado A1 conferido com o CNPJ da empresa',
        description: 'O sistema confirma se o certificado pertence ao mesmo CNPJ cadastrado antes de permitir seu uso na emissão fiscal.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.38.21',
    date: '4 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Emissão de NFS-e pelo Portal Nacional',
        description: 'A configuração fiscal ficou mais simples: salve os dados da empresa, confirme o município e envie um certificado A1 válido. A emissão agora acontece diretamente pelo motor fiscal da Dominex, sem cadastro adicional em outro serviço.',
        category: 'correcao',
      },
      {
        title: 'Status fiscal mais claro e seguro',
        description: 'A tela mostra exatamente o que falta para emitir e oferece atalhos para corrigir município ou certificado. Certificados vencidos ou sem validade confirmada não liberam a emissão.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.38.20',
    date: '4 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Edição da OS mais flexível durante o atendimento',
        description: 'Organize equipamentos e checklists na mesma tela, mova um checklist para o equipamento correto sem perder as respostas e ajuste a data e os horários sem sair do preenchimento da OS.',
        category: 'recurso',
      },
      {
        title: 'Preenchimento da OS mais claro no celular',
        description: 'Cliente, contrato, descrição, observações e checklists agora têm uma hierarquia mais fácil de acompanhar, com menos bordas, nomes extensos legíveis e ações mais consistentes.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.38.19',
    date: '3 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Precificação completa dentro da nova OS',
        description: 'Monte a ordem de serviço como um orçamento comum ou use custo + BDI. Cada serviço e material mostra o custo da empresa, o valor pago pelo cliente e permite escolher entre preço cadastrado, cálculo automático ou valor manual.',
        category: 'recurso',
      },
      {
        title: 'PWA abre diretamente no sistema',
        description: 'Ao abrir o Dominex instalado na tela inicial do celular, o aplicativo agora entra no sistema ou apresenta o login quando a sessão expirou, sem ficar preso no site institucional.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.38.18',
    date: '3 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Quantidade de serviços na nova OS',
        description: 'Ao selecionar um serviço, a OS agora mostra imediatamente a quantidade, o preço cadastrado e o total. Esses valores podem ser ajustados na própria linha, inclusive pelo celular.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.38.17',
    date: '3 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Orçamentos com preço mais fácil de entender',
        description: 'Escolha entre usar BDI automaticamente ou montar um orçamento comum com preços de venda e ajustes manuais. A tela separa o custo da empresa do valor pago pelo cliente e mostra o impacto de serviços, materiais, deslocamento e descontos.',
        category: 'recurso',
      },
      {
        title: 'Estoque consolidado e Curva ABC',
        description: 'Consulte saldos por local, trabalhe com compras em lista e detalhes e identifique os materiais mais relevantes por consumo, vendas e capital parado.',
        category: 'recurso',
      },
      {
        title: 'PDV mais rápido no teclado e no carrinho',
        description: 'Navegue entre produtos com as setas, use quantidades fracionadas e acompanhe itens, unidades, descontos e imagens em uma apresentação mais compacta.',
        category: 'melhoria',
      },
      {
        title: 'Cadastros guiados de ordens de serviço e contratos',
        description: 'Novas ordens de serviço e contratos agora usam etapas mais claras, resumo permanente e melhor adaptação ao computador e celular.',
        category: 'melhoria',
      },
      {
        title: 'Acessos e rotinas administrativas mais seguros',
        description: 'O vínculo entre funcionário e usuário ficou mais confiável, e as ações de contas, cartões e empresas ficaram mais fáceis de encontrar.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.38.16',
    date: '2 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Impressora fiscal em Integrações',
        description: 'A preparação da impressora térmica agora fica em Configurações > Integrações, separada das configurações do PDV. A janela do sistema funciona sem aplicativo; a impressão direta será liberada quando o Dominex Conector estiver disponível para baixar.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.38.15',
    date: '2 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Status correto após baixa feita fora do Asaas',
        description: 'Quando uma cobrança recorrente é recebida por outro meio e baixada no Asaas, o contrato agora deixa de aparecer como vencido e passa a mostrar o próximo vencimento correto. Se ainda houver outra cobrança atrasada, o aviso permanece.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.38.14',
    date: '2 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Adicionar materiais sem piscar a tela',
        description: 'Ao adicionar materiais dentro de um orçamento, a janela agora permanece estável e pronta para buscar, ajustar quantidades e confirmar os itens.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.38.13',
    date: '1 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Avisos importantes dentro do sistema',
        description: 'Comunicados da Dominex agora podem aparecer no topo do sistema, no período certo e somente para as empresas selecionadas.',
        category: 'recurso',
      },
      {
        title: 'Pesquisa de satisfação mais simples',
        description: 'A nova pesquisa apresenta uma pergunta por vez, com respostas grandes e fáceis de entender no computador e no celular.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.38.12',
    date: '1 de novembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Janelas abrem sem piscar durante o carregamento',
        description: 'Corrigimos a abertura de janelas e avisos que podiam aparecer e desaparecer rapidamente sobre telas como Orçamentos. A transição agora acontece de forma estável.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.38.11',
    date: '31 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Histórico de novidades mais fácil de acompanhar',
        description: 'As versões, datas e categorias agora aparecem em uma linha do tempo mais clara, com busca, filtros e leitura confortável no computador e no celular.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.38.10',
    date: '31 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'DomiFlix com trilhas guiadas',
        description: 'As aulas agora podem ser organizadas em trilhas e módulos com uma sequência clara, mostrando o progresso de cada aula, módulo e formação completa.',
        category: 'recurso',
      },
      {
        title: 'Aprendizado de acordo com o plano',
        description: 'A trilha prioriza a base do sistema e os módulos contratados. Os demais conteúdos continuam disponíveis para conhecer, com identificação clara do que faz parte do plano.',
        category: 'recurso',
      },
      {
        title: 'Acompanhamento durante o primeiro mês',
        description: 'Lembretes ajudam cada usuário a retomar somente as aulas que ainda faltam na sua trilha durante os primeiros 30 dias.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.38.9',
    date: '31 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Várias etiquetas por cliente, fornecedor e equipamento',
        description: 'Agora cada cadastro pode receber mais de uma etiqueta e as listagens podem ser filtradas por essas classificações. Nas seleções, a primeira etiqueta aparece ao lado do nome e o indicador +N revela as demais sem ocupar espaço excessivo.',
        category: 'recurso',
      },
      {
        title: 'Configurações completas de equipamentos',
        description: 'Categorias, etiquetas e campos personalizados de equipamentos ficam reunidos em uma única área de Configurações, com as informações disponíveis nas fichas, listagens e seleções.',
        category: 'recurso',
      },
      {
        title: 'Informações controladas nos portais',
        description: 'Etiquetas e campos de equipamentos podem ser liberados para os portais de forma explícita, mantendo classificações internas protegidas por padrão.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.38.8',
    date: '31 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Etiquetas visuais para clientes e fornecedores',
        description: 'Agora é possível criar etiquetas coloridas, aplicá-las aos cadastros e reconhecê-las nas listas, fichas e seleções. Onde há espaço, o nome aparece completo; em campos estreitos, uma bandeirola colorida mostra o nome ao passar o mouse.',
        category: 'recurso',
      },
      {
        title: 'Campos personalizados reunidos nas configurações',
        description: 'Origens, etiquetas e campos adicionais de clientes e fornecedores agora ficam reunidos em Configurações. Os campos podem ser usados nos cadastros e fichas, com controle separado do que aparece no Portal do Cliente.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.38.7',
    date: '30 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Edição de empresas para vendedores autorizados',
        description: 'Vendedores com acesso à gestão de empresas agora conseguem salvar alterações normalmente, sem receber o bloqueio reservado a usuários sem permissão.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.38.6',
    date: '30 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Mais espaço nas fichas de clientes e equipamentos',
        description: 'As opções de editar e excluir agora ficam reunidas no botão Ações, deixando o nome do cliente ou equipamento mais fácil de visualizar.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.38.5',
    date: '30 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cadastros de clientes mais consistentes',
        description: 'A autorização para receber mensagens pelo WhatsApp agora é preservada durante o preenchimento do celular. CPF, CNPJ, telefone e CEP também aparecem formatados, e clientes vindos do formulário público são identificados com mais clareza.',
        category: 'correcao',
      },
      {
        title: 'Equipamentos mais fáceis de consultar e atualizar',
        description: 'Campos obrigatórios apresentam mensagens no idioma do usuário, datas e respostas de sim ou não ficaram mais consistentes, e editar ou excluir um equipamento não exige mais recarregar a página.',
        category: 'correcao',
      },
      {
        title: 'Busca mais flexível nas listagens',
        description: 'As buscas agora encontram resultados mesmo com diferenças de acentuação, ordem das palavras ou documentos digitados sem máscara.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.38.4',
    date: '30 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'DRE com visões personalizadas e seguras',
        description: 'O formato padrão continua igual. Quem precisar pode criar versões gerencial, contábil, EBITDA ou próprias usando os mesmos lançamentos e categorias. Itens sem classificação permanecem visíveis para conferência, e o modal de categoria agora mostra uma prévia simples do efeito no DRE.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.38.3',
    date: '30 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Comparativo completo de altas e quedas',
        description: 'A visão geral da evolução dos preços agora compara as maiores altas e quedas em um gráfico selecionável. As curvas ficaram mais suaves e cada material também ganhou uma visão do volume comprado no período.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.38.2',
    date: '29 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Leitura contínua da evolução dos preços',
        description: 'Os gráficos de preço agora conectam a evolução em uma área visual e mantêm marcadores nos períodos com compras, facilitando a leitura diária, semanal e mensal.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.38.1',
    date: '29 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Fotos dos materiais na evolução de preços',
        description: 'A lista da análise de preços agora mostra a foto cadastrada de cada material. Quando não houver imagem, aparece um ícone de estoque alinhado com as demais listas do sistema.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.38.0',
    date: '29 de outubro de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Evolução dos preços de compra por material',
        description: 'No relatório de compras do estoque, agora é possível acompanhar como o preço de cada material mudou no período, conferir médias, menores e maiores valores e identificar rapidamente as maiores altas e quedas.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.37.56',
    date: '29 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cards do CRM disponíveis na API oficial',
        description: 'Empresas podem conectar outros sistemas ao funil comercial para criar, consultar, atualizar e movimentar cards do CRM, com controle separado das permissões de leitura e edição.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.37.55',
    date: '29 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Checklist personalizado por equipamento no contrato PMOC',
        description: 'Ao criar ou editar um contrato PMOC, agora é possível escolher separadamente os checklists da norma e os modelos personalizados de cada equipamento, sem uma seleção apagar a outra.',
        category: 'recurso',
      },
      {
        title: 'Custos Globais com busca e ficha completa',
        description: 'Os recursos de custo agora ficam em uma lista pesquisável e ordenável, com filtros por categoria e situação. Ao selecionar um item, a composição, as horas, os valores e as observações aparecem na mesma tela.',
        category: 'melhoria',
      },
      {
        title: 'Equipes podem reunir colaboradores de diferentes áreas',
        description: 'A criação de equipes agora permite selecionar qualquer colaborador ativo da empresa, sem limitar a escolha apenas aos técnicos e sem alterar o cargo ou as permissões de cada pessoa.',
        category: 'correcao',
      },
      {
        title: 'Fotos dos materiais aparecem na listagem do estoque',
        description: 'As fotos cadastradas nos materiais agora são exibidas com segurança na lista do estoque, tanto no computador quanto no celular, com um ícone alternativo quando a imagem não estiver disponível.',
        category: 'correcao',
      },
      {
        title: 'Abas internas mais consistentes e fáceis de navegar',
        description: 'Orçamentos, Funcionários, contratos e outras telas de gestão agora usam abas horizontais com destaque mais claro para a seção ativa e rolagem quando não houver espaço.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.37.54',
    date: '27 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Valor da OS preenchido corretamente no faturamento',
        description: 'Ao concluir ou faturar uma Ordem de Serviço, o formulário financeiro agora busca o valor atualizado de serviços e materiais, evitando que o lançamento comece zerado ou com um total antigo.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.37.53',
    date: '27 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Configurações e acessos mais fáceis de navegar',
        description: 'As áreas de Configurações e Usuários agora usam abas mais claras, lista com detalhes e um formulário maior para revisar dados e permissões com mais conforto.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.37.52',
    date: '27 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Ordem de serviço em destaque no acesso',
        description: 'A prévia do celular na tela de entrada agora mostra o preenchimento de uma OS com cliente, serviço, local e equipamento, sem recortes vazios ou difíceis de reconhecer.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.37.51',
    date: '27 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'NFS-e da assinatura no histórico de pagamentos',
        description: 'Administradores e gestores podem solicitar a nota fiscal de uma assinatura já paga e, assim que ela for emitida, baixar o PDF e o XML no mesmo lugar. A tela também orienta quando falta completar algum dado da empresa.',
        category: 'recurso',
      },
      {
        title: 'Acesso mais claro e com o Dominex em contexto',
        description: 'A tela de entrada agora apresenta o produto com telas reais no computador, mantém o formulário direto no celular e adapta logo, campos e contraste aos temas claro e escuro.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.37.50',
    date: '27 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Gerenciamento de plano mais fácil de ler',
        description: 'Planos e módulos agora aparecem com menos cores concorrentes, deixando preços, recursos incluídos e opções selecionadas mais fáceis de comparar.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.37.49',
    date: '27 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Lembrete de visita agendada pelo WhatsApp',
        description: 'Nas automações do WhatsApp, agora é possível avisar o cliente um dia antes ou no próprio dia da visita. A mensagem pode incluir o link de acompanhamento da OS e respeita o horário configurado para os lembretes.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.37.48',
    date: '27 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Atendimentos emergenciais podem ser autorizados mesmo com conflito',
        description: 'Ao justificar uma sobreposição de horário, a nova OS agora é criada corretamente mesmo quando possui checklist avulso ou serviços associados aos equipamentos.',
        category: 'correcao',
      },
      {
        title: 'Avisos da Agenda mais claros',
        description: 'Erros de agendamento agora explicam em português o que precisa ser revisto, sem exibir códigos internos ou mensagens técnicas.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.37.47',
    date: '26 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cadastro de cliente conclui a configuração do portal',
        description: 'Ao criar um cliente pelo computador, o sistema agora mantém o identificador do novo cadastro e aplica as opções do portal sem exibir erro nem correr o risco de repetir o cliente ao tentar novamente.',
        category: 'correcao',
      },
      {
        title: 'Links de OS respeitam a separação de tarefas internas',
        description: 'Tarefas da agenda não aparecem mais como Ordens de Serviço nem oferecem um link público que não poderia ser aberto pelo cliente. As OS continuam disponíveis normalmente para acompanhamento e relatório.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.37.46',
    date: '25 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Comparativo do DRE mais fácil de configurar',
        description: 'Agora dá para alterar o período principal na própria comparação, escolher atalhos como período anterior ou mesmo período do ano passado e conferir uma prévia antes de aplicar.',
        category: 'melhoria',
      },
      {
        title: 'Planilha do DRE segue a mesma leitura da tela',
        description: 'Na exportação para Excel, os períodos aparecem do mais antigo para o mais recente e a variação mostra com clareza o que aumentou ou diminuiu, inclusive nas despesas.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.37.45',
    date: '25 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Dá para ver onde começa o catálogo PMOC',
        description: 'No Catálogo de Checklists, as seções que vêm da norma PMOC agora têm uma faixa azul com o nome do catálogo, separando-as dos modelos de checklist sugeridos.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.37.44',
    date: '25 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Ver como o checklist fica na Ordem de Serviço',
        description: 'Na ficha de cada checklist há um botão Ver que abre a prévia exatamente como o técnico vai ver em campo: as mesmas perguntas, os mesmos botões de Conforme, Não-conforme e N/A. Dá para responder para sentir como fica — nada é salvo e nenhuma Ordem de Serviço é criada.',
        category: 'recurso',
      },
      {
        title: 'Catálogo de Checklists mais fácil de navegar',
        description: 'O catálogo deixou de ser uma pilha de blocos que abrem e fecham. Agora os modelos e as seções da norma ficam listados à esquerda e as perguntas do item escolhido aparecem à direita, com o botão de importar no topo.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.37.43',
    date: '25 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'O aviso de versão nova parou de aparecer quebrado',
        description: 'O quadro escuro que avisa sobre uma atualização vinha com uma faixa cinza e um sinal de confirmado grudados na quina, e espremido dentro de uma caixa branca maior. Agora ele aparece inteiro e limpo.',
        category: 'correcao',
      },
      {
        title: 'Serviços com mais espaço na tela',
        description: 'Em Tipos de Serviços, Tipos de Tarefas e Checklists, os botões de ação subiram para a mesma linha das abas, à direita. A lista e a ficha começam mais acima e sobra uma linha inteira de espaço.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.37.42',
    date: '24 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Menu dentro de menu ficou mais fácil de entender',
        description: 'Quando uma tela tem navegação em camadas, cada camada agora tem um formato diferente: a principal em abas destacadas, a segunda em abas normais e a terceira em botões. Assim duas barras iguais nunca ficam coladas e dá para saber em que nível você está. Vale em Integrações, na ficha do cliente (Financeiro, Documentos e Estoque) e em qualquer tela com três níveis.',
        category: 'melhoria',
      },
      {
        title: 'As abas do sistema agora seguem um padrão só',
        description: 'Em todas as telas, a navegação por abas usa a mesma linha embaixo da aba aberta, inclusive no CRM e nas janelas de PMOC e de avisos, que ainda tinham o botão cinza. As abas que trocam a tela inteira ficaram maiores e em negrito, e as abas de dentro de uma ficha continuam mais leves — assim dá para saber de bate-pronto o que é navegação principal e o que é detalhe. Seletores como Dia/Semana/Mês da Agenda e as categorias do PDV continuam no formato de botão, porque filtram o conteúdo em vez de trocar de aba.',
        category: 'melhoria',
      },
      {
        title: 'Funcionários e Notas Fiscais com mais espaço',
        description: 'As duas telas trocaram a coluna de atalhos à esquerda pelas abas no topo, como no resto do sistema. Sobra mais largura para a lista e para o conteúdo.',
        category: 'melhoria',
      },
      {
        title: 'DRE mais fácil de ler no computador',
        description: 'Agora que o Demonstrativo de Resultado ocupa a largura toda da tela, os nomes das contas, os valores e os percentuais aparecem em letra maior. No celular nada muda.',
        category: 'melhoria',
      },
      {
        title: 'Notas Fiscais sem o aviso "Como funciona?"',
        description: 'O bloco explicativo no topo da tela de Notas Fiscais saiu, deixando a lista e os indicadores mais perto do começo da página.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.37.41',
    date: '23 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Decisões financeiras mais claras',
        description: 'A Visão Geral agora diferencia melhor fluxo realizado, projeção do caixa, agenda de vencimentos e concentração das despesas. O gráfico de despesas voltou ao formato de pizza, e saldos de muitas contas podem ser consultados sem transformar cada conta em uma caixa pesada.',
        category: 'melhoria',
      },
      {
        title: 'Cobranças e assinaturas preparadas para crescer',
        description: 'Busca, filtros, ordenação, contagem e paginação foram organizados em uma barra única. Assim, listas maiores continuam fáceis de consultar no computador e no celular.',
        category: 'melhoria',
      },
      {
        title: 'Navegação financeira mais consistente',
        description: 'Relatórios, cobranças e configurações agora usam abas horizontais com destaque por linha, liberando mais largura para gráficos e tabelas. A aba de análise também deixa claro quais períodos realmente controlam a comparação.',
        category: 'melhoria',
      },
      {
        title: 'Saldos protegidos contra carga incompleta',
        description: 'Se os dados financeiros ou bancários não puderem ser carregados, a tela agora avisa e permite tentar novamente em vez de apresentar zeros ou relatórios incompletos como se fossem valores reais.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.37.40',
    date: '23 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Financeiro virou um dashboard de verdade',
        description: 'A Visão Geral ganhou uma organização em blocos: saldo e nova movimentação ficam juntos, valores a receber e a pagar viraram atalhos, e contas, fluxo de caixa, despesas por categoria, evolução do resultado e últimos lançamentos agora formam uma leitura contínua e mais hierárquica.',
        category: 'melhoria',
      },
      {
        title: 'Serviços, tarefas e checklists lado a lado',
        description: 'Tipos de serviço, tipos de tarefa e checklists agora mantêm a lista à esquerda e o detalhe à direita, com busca, filtros, ordenação e paginação. Perguntas podem ser criadas e editadas no próprio detalhe, com uma prévia de como o checklist aparece na Ordem de Serviço.',
        category: 'melhoria',
      },
      {
        title: 'Funcionários mais fáceis de consultar',
        description: 'A lista de funcionários passou a abrir o cadastro ao lado, mantendo busca e navegação sempre à vista. As movimentações ficaram mais próximas das ações principais, sem precisar percorrer a ficha inteira.',
        category: 'melhoria',
      },
      {
        title: 'QR Code de equipamento sem troca visual',
        description: 'Ao abrir um equipamento, o QR Code já aparece com a identidade visual correta, sem piscar primeiro uma versão antiga.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.37.39',
    date: '23 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Todas as cobranças do parcelamento em um só lançamento',
        description: 'Ao parcelar uma receita ou criar contas a receber recorrentes, agora você pode gerar todas as cobranças de uma vez. Cada cobrança fica ligada à parcela correta, com seu próprio valor e vencimento, sem duplicar a receita.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.37.38',
    date: '23 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Troca de permissões sem fechar o cadastro',
        description: 'Ao cadastrar ou editar um usuário, as opções Acesso Total e Personalizado continuam visíveis. Agora é possível alternar entre elas sem fechar a janela e sem perder a seleção manual anterior.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.37.37',
    date: '22 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Clientes, fornecedores e equipamentos com visual mais limpo',
        description: 'No computador, a lista ao lado da ficha ficou mais larga (os nomes longos agora cabem) e perdeu a moldura branca: lista e ficha ficam separadas por uma linha fina, e as seções da ficha também deixaram de ser caixas. Menos borda, mais respiro, mesma informação.',
        category: 'melhoria',
      },
      {
        title: 'Cadastro de cliente mais fácil de preencher',
        description: 'A janela de cadastro ficou mais larga no computador e os campos foram agrupados em Identificação, Contato e Outros dados, em vez de uma lista corrida.',
        category: 'melhoria',
      },
      {
        title: 'O mapa do cliente não pisca mais ao trocar de cadastro',
        description: 'Na ficha do cliente, o mapa do endereço ficava branco por um instante cada vez que você escolhia outro cliente na lista. Agora o mapa anterior continua na tela e o novo aparece por cima quando termina de carregar.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.37.36',
    date: '22 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Check-in não trava por responsável antigo',
        description: 'O técnico consegue iniciar a Ordem de Serviço normalmente mesmo quando um responsável vinculado ao agendamento foi arquivado depois. Ao trocar técnico, equipe, data ou horário, as validações de segurança continuam funcionando como antes.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.37.35',
    date: '21 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Consulte a ficha sem perder a lista de vista',
        description: 'No computador, Clientes, Fornecedores, Equipamentos e os perfis comportamentais de Funcionários agora deixam a busca, os filtros e os cadastros numa coluna ao lado da ficha aberta. Dá para trocar de cadastro sem voltar à tela anterior e recolher a lista quando quiser mais espaço para os detalhes. No celular, a navegação continua em tela inteira.',
        category: 'melhoria',
      },
      {
        title: 'Amplie a foto sem sair do cadastro',
        description: 'As fotos de clientes, equipamentos e funcionários agora abrem em tela cheia ao clicar ou tocar nas miniaturas das listas, dos cards e das fichas.',
        category: 'melhoria',
      },
      {
        title: 'Portal do Contrato ficou mais compacto e organizado',
        description: 'A configuração de acesso do Portal do Contrato agora agrupa a chave pública, a visibilidade de cada seção, o link, o QR Code e as ações em um único cartão. Nenhuma regra de acesso foi alterada.',
        category: 'melhoria',
      },
      {
        title: 'A lista ao lado da ficha ordena e pagina',
        description: 'A coluna de Clientes, Fornecedores e Equipamentos mostra quantos cadastros a busca encontrou, alterna a ordem alfabética num toque e tem altura fixa, com a paginação sempre à vista no rodapé: dá para escolher quantos aparecem por página (10, 25, 50, 100 ou todos). Ao abrir uma ficha, a coluna já vai para a página daquele cadastro.',
        category: 'melhoria',
      },
      {
        title: 'Busca do PDV não puxa mais a senha do navegador',
        description: 'No Mac, o campo de buscar produto do PDV fazia o navegador oferecer o preenchimento automático de senha por cima da tela de venda. Agora ele é tratado como campo de busca e o aviso não aparece mais.',
        category: 'correcao',
      },
      {
        title: 'Abrir um cadastro não recarrega mais a tela',
        description: 'No computador, escolher um cliente ou equipamento troca só a ficha: o topo da tela com os botões continua lá, a tela não pisca e o que você digitou na busca da lista, a ordem escolhida e o filtro continuam valendo enquanto você pula de um cadastro para outro.',
        category: 'melhoria',
      },
      {
        title: 'Editar e excluir ficaram à mão na ficha',
        description: 'No computador, Editar e Excluir aparecem direto no topo da ficha de cliente, fornecedor e equipamento, e o menu de ações guarda o restante. No celular tudo continua dentro do menu.',
        category: 'melhoria',
      },
      {
        title: 'Pago ou pendente dá para ver de longe',
        description: 'Nos lançamentos do cliente e no histórico do fornecedor, o selo de pago ficou verde e o de pendente ficou amarelo, os dois com texto branco, no lugar do selo cinza que se perdia na tabela.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.37.34',
    date: '21 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Plano já combinado segue direto para o pagamento',
        description: 'Quando a empresa já recebeu um plano e um valor definidos pela equipe Dominex, o fim do teste agora abre diretamente o pagamento pelo preço contratado. A tela de escolha continua aparecendo apenas para testes sem plano definido.',
        category: 'correcao',
      },
      {
        title: 'Renovação ficou visível no topo do sistema',
        description: 'Quando uma assinatura vence, aparece uma faixa vermelha logo abaixo do menu superior ou do cabeçalho do menu lateral, com um botão para renovar sem precisar procurar a tela de assinatura.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.37.33',
    date: '21 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cobre o saldo que falta direto da conta a receber',
        description: 'Recebeu só uma parte? Agora dá para gerar a cobrança do valor restante direto da conta, com o valor já preenchido e sem criar outra conta ao lado. Quando o cliente pagar, o valor entra como recebimento e a conta se fecha sozinha. Se já existir uma cobrança em aberto, o sistema avisa antes e pergunta se você prefere cobrar só o que falta ou encerrar a cobrança, e a conta a receber nunca é apagada nesse caminho.',
        category: 'recurso',
      },
      {
        title: 'A conta a receber mostra o status da cobrança',
        description: 'Na linha da conta agora aparece se a cobrança online está em aberto, vencida, paga ou encerrada. Antes só aparecia que existia uma cobrança, então uma cobrança já excluída podia passar por ativa.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.37.32',
    date: '21 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Boleto excluído no Asaas não deixa mais conta solta no financeiro',
        description: 'Quando uma cobrança é excluída direto no painel do Asaas, a conta a receber correspondente agora é encerrada aqui também, seguindo a mesma regra de quando a exclusão é feita pelo sistema. Se a conta já tiver recebimento lançado, nota fiscal ou parcela de contrato em cima, ela é mantida e passa a mostrar um aviso de que o boleto foi removido, para você conferir se precisa de ajuste.',
        category: 'correcao',
      },
      {
        title: 'Pagamento estornado volta a aparecer como em aberto',
        description: 'Quando um pagamento é devolvido ou contestado, o recebimento agora sai da conta e o valor volta a constar como em aberto. Antes, em contas que tinham recebimento parcial, o dinheiro devolvido podia continuar contado como recebido no financeiro.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.37.31',
    date: '21 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Senha só para a parte sensível do portal do cliente',
        description: 'Com a proteção por senha ligada, agora dá para escolher seção por seção o que aparece sem login. O histórico de atendimentos e a abertura de chamados podem ficar abertos enquanto cobranças, notas fiscais e documentos pedem a senha, então o mesmo link serve para a portaria e para quem cuida do financeiro. Cada seção tem três opções: oculta, aberta ou com senha, e tudo começa protegido. Quem não usa senha não vê nenhuma diferença.',
        category: 'recurso',
      },
      {
        title: 'O portal do contrato também pode pedir senha',
        description: 'O link da unidade ganhou o mesmo controle por seção, usando a mesma senha cadastrada para o cliente. Cronograma e histórico podem ficar livres enquanto cobranças e documentos ficam protegidos. Os links e QR Codes já compartilhados continuam abrindo exatamente como antes, porque nada fica protegido sem você escolher.',
        category: 'recurso',
      },
      {
        title: 'Conteúdo protegido não sai mais do servidor',
        description: 'Quando uma seção está com senha, as informações dela nem chegam ao navegador de quem abriu o link, e os arquivos ficam indisponíveis para download até alguém entrar com a senha.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.37.30',
    date: '21 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Coluna de chamados do portal aparece só quando há pedido novo',
        description: 'No quadro de Ordens de Serviço, a coluna Chamados do Portal passa a surgir apenas quando existe pedido de cliente esperando data. Sem pedido novo, o quadro mostra direto as colunas de status. A aba Chamados continua reunindo todos eles.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.37.29',
    date: '21 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Campo de texto da OS não fecha mais ao digitar',
        description: 'No celular, ao responder uma pergunta de texto do checklist, o campo continua aberto e com o teclado na tela desde a primeira letra. A tela também para de pular para outro ponto, e as opções de foto e vídeo da mesma pergunta só se ajustam depois que o técnico termina de escrever.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.37.28',
    date: '21 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'A agenda vai até a OS que você acabou de criar',
        description: 'Ao salvar uma OS ou tarefa agendada para outro dia, o calendário navega sozinho até aquela data e mostra o agendamento. O aviso de confirmação também passou a dizer o número e a data: "OS #1234 criada - Agendada para 30/10 as 15:36".',
        category: 'melhoria',
      },
      {
        title: 'Coluna fixa para os chamados do portal',
        description: 'O quadro de Ordens de Serviço ganhou a coluna Chamados do Portal como primeira coluna, reunindo os pedidos abertos pelo cliente que ainda nao tem data marcada. A OS sai da coluna sozinha assim que a data e definida.',
        category: 'recurso',
      },
      {
        title: 'Ordens de Serviço abrem em Todos os tempos',
        description: 'A tela abria filtrada no mes atual e escondia tudo que estava agendado para os meses seguintes, inclusive OS de contrato e PMOC. Agora abre mostrando todo o periodo, e quando um filtro estiver ativo a contagem informa quantas OS estao sendo exibidas do total.',
        category: 'correcao',
      },
      {
        title: 'OS sem data e fora do horario comercial nao somem mais',
        description: 'OS sem data marcada deixou de ser descartada pelo filtro de periodo, e o calendario passou a esticar a faixa de horarios para caber agendamentos antes das 7h ou depois das 20h.',
        category: 'correcao',
      },
      {
        title: 'Avisos no cadastro de OS',
        description: 'Se os responsaveis nao forem salvos junto com a OS, agora aparece um aviso em vez de falhar em silencio. O botao Criar OS trava no primeiro clique, evitando OS duplicada, e o formulario informa quando falta escolher o cliente.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.37.27',
    date: '21 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'DRE mais fácil de resumir e organizar',
        description: 'Os grandes grupos podem ser recolhidos para mostrar apenas a visão principal. Na configuração, grupos e categorias podem ser organizados por arraste, com cores, ícones e subcategorias visíveis.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.37.26',
    date: '21 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'DFC previsto mais compacto',
        description: 'As categorias de saída agora começam recolhidas e podem ser abertas pela seta ao lado de Total de saídas, facilitando a leitura diária do caixa.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.37.25',
    date: '21 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'DRE mais legível e consistente',
        description: 'A hierarquia ganhou pesos visuais mais claros, comparação por períodos, cabeçalho fixo, categorias e subcategorias com cores e ícones e o mesmo padrão na tela, no Excel e no PDF.',
        category: 'melhoria',
      },
      {
        title: 'DFC gerencial completo',
        description: 'O fluxo realizado agora organiza atividades, categorias e subcategorias, filtra por centro de custo e exporta relatórios profissionais em Excel, PDF e CSV.',
        category: 'recurso',
      },
      {
        title: 'Configuração segura do DRE',
        description: 'Os grupos do DRE podem ser organizados na própria tela e nas configurações financeiras, com proteção para grupos essenciais e estruturas em uso.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.37.24',
    date: '20 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'DRE completo e mais fácil de conferir',
        description: 'O relatório agora abre por competência, mostra códigos e percentuais na mesma linha, compara períodos e permite abrir cada categoria até o centro de custo.',
        category: 'recurso',
      },
      {
        title: 'Grupos do DRE configuráveis',
        description: 'Administradores podem criar, renomear e ordenar os grupos usados pelas categorias, com proteções para não apagar estruturas em uso.',
        category: 'recurso',
      },
      {
        title: 'Excel organizado para análise',
        description: 'A exportação ganhou hierarquia, fórmulas, percentuais, comparativo e uma aba de centros de custo, com leitura neutra e cor reservada ao resultado final.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.37.23',
    date: '20 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Calendário corrigido no Admin',
        description: 'Os seletores de mês e ano agora abrem em um menu compacto e rolável, sem formar uma faixa que cobre o restante da tela.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.37.22',
    date: '20 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Notas fiscais no Portal do Cliente',
        description: 'O cliente pode consultar as NFS-e emitidas pelo Dominex e as notas externas que a empresa liberar, incluindo NF-e de produto emitida em outro sistema.',
        category: 'recurso',
      },
      {
        title: 'Documentos disponíveis em um só lugar',
        description: 'Contratos, anexos, laudos, termos e outros arquivos podem ser publicados individualmente para consulta e download no portal.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.37.21',
    date: '20 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Finalização de vendas mais direta',
        description: 'Os valores recebidos ganharam mais destaque e pagamentos combinados agora completam automaticamente o total. Contas bancárias aparecem com sua cor e identificação visual.',
        category: 'melhoria',
      },
      {
        title: 'Operação mais rápida pelo teclado',
        description: 'Depois de adicionar um item, o foco retorna à pesquisa. A tecla Enter também conduz a venda ou a compra até a confirmação final.',
        category: 'melhoria',
      },
      {
        title: 'Histórico do Caixa mais completo',
        description: 'As transações agora identificam o responsável, exibem a unidade dos itens e deixam tipos, formas de pagamento e contas mais fáceis de conferir.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.37.20',
    date: '20 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Carrinho estável e mais rápido de usar',
        description: 'Clicar em um produto agora adiciona uma unidade diretamente. Ao repetir um produto, sua quantidade aumenta sem trocar a posição das linhas, e a lista acompanha o item atualizado.',
        category: 'correcao',
      },
      {
        title: 'Novas transações mais fáceis de identificar',
        description: 'Quando uma transação chega ao histórico do Caixa, ela aparece suavemente no topo e as linhas anteriores se reposicionam sem saltos.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.37.19',
    date: '20 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Carrinho com movimentos mais naturais',
        description: 'Ao remover um produto, ele desliza para fora e os demais ocupam o espaço suavemente. Adições e mudanças de posição também ficaram mais fáceis de acompanhar.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.37.18',
    date: '20 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Último produto sempre visível no carrinho',
        description: 'Ao adicionar um produto, a lista acompanha automaticamente até o item mais recente e destaca sua entrada. Produtos repetidos somam a quantidade e passam para o fim da lista.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.37.17',
    date: '19 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Opção sem cliente ou fornecedor em primeiro lugar',
        description: 'Os seletores do PDV agora mostram “Sem cliente” e “Sem fornecedor” no topo da lista, facilitando limpar a escolha durante o preenchimento. O ícone de abertura também fica centralizado no campo.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.37.16',
    date: '19 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cadastro rápido ao lado do seletor',
        description: 'Cliente e fornecedor agora podem ser cadastrados pelo botão “+” ao lado do campo, sem precisar procurar a ação no fim da lista.',
        category: 'melhoria',
      },
      {
        title: 'Nomes mais visíveis ao trocar de pedido',
        description: 'O seletor de vendas e compras reserva mais espaço para o nome do cliente ou fornecedor e mantém o valor em uma coluna mais compacta.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.37.15',
    date: '19 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Venda com o visual aprovado no preview',
        description: 'Itens, cliente, descontos e total ficaram mais claros. A troca entre pedidos agora fica ao lado do título e as fotos dos itens podem ser abertas em tela cheia.',
        category: 'melhoria',
      },
      {
        title: 'Caixa mais direto para conferir',
        description: 'Dinheiro em caixa e saldos aparecem maiores e bem distribuídos, com ações rápidas e histórico preservados no estilo já conhecido.',
        category: 'melhoria',
      },
      {
        title: 'Compras com melhor aproveitamento de espaço',
        description: 'A troca entre compras foi integrada ao cabeçalho, deixando o formulário mais organizado no computador e no celular.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.37.14',
    date: '19 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Troca de pedidos mais clara',
        description: 'O seletor de vendas e compras em andamento agora fica integrado ao topo do pedido, com mais espaço para identificar o cliente ou fornecedor.',
        category: 'melhoria',
      },
      {
        title: 'Histórico do Caixa disponível novamente',
        description: 'Corrigimos o erro que podia impedir o carregamento das transações do caixa após a edição de uma venda.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.37.13',
    date: '19 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Várias vendas e compras ao mesmo tempo',
        description: 'O PDV agora permite alternar entre vários pedidos em andamento sem misturar produtos, clientes, fornecedores, valores ou anexos.',
        category: 'recurso',
      },
      {
        title: 'Venda e compra com a nova experiência do PDV',
        description: 'As telas reais receberam o layout aprovado, com catálogo por seções, fotos dos produtos, descontos mais compactos, anexos com progresso e finalização mais clara.',
        category: 'melhoria',
      },
      {
        title: 'Caixa sempre atualizado',
        description: 'Os saldos e totais do Caixa agora carregam de forma independente, animam as mudanças de valor e se atualizam ao voltar de uma venda, compra ou movimentação financeira.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.37.12',
    date: '19 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Caixa mais claro e rápido',
        description: 'A tela do Caixa agora abre sem esperar informações secundárias e apresenta saldos, ações e resumo financeiro com uma hierarquia mais fácil de acompanhar.',
        category: 'melhoria',
      },
      {
        title: 'Ações rápidas completas no Caixa',
        description: 'Venda, compra, despesa e receita agora aparecem em uma sequência visual direta. O atalho de compra leva à área correta do Estoque e já abre uma nova compra.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.37.11',
    date: '19 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Edição de venda sem perder o pedido original',
        description: 'Ao editar uma venda, o pedido original continua válido até a correção ser finalizada. A troca acontece de uma só vez e, se houver algum erro, a venda anterior permanece intacta.',
        category: 'seguranca',
      },
      {
        title: 'Desconto por produto no PDV',
        description: 'Agora cada produto do pedido pode receber seu próprio desconto, além do desconto geral da venda. O resumo mostra os dois valores separadamente.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.37.10',
    date: '19 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'OS com vários dias e horários por jornada',
        description: 'Na criação da Ordem de Serviço, agora você escolhe a data inicial e a final e define quando o trabalho começa e termina em cada dia. A agenda mostra cada jornada separadamente, sem bloquear as horas entre um dia e outro.',
        category: 'recurso',
      },
      {
        title: 'Valor do serviço preenchido no orçamento',
        description: 'Ao selecionar um serviço no orçamento, o valor cadastrado na tabela de serviços passa a ser preenchido automaticamente, evitando digitação repetida e preços antigos no item.',
        category: 'correcao',
      },
      {
        title: 'Resultado líquido sem indicação incorreta de EBITDA',
        description: 'O DRE agora apresenta o Resultado Líquido com o nome correto, sem a referência a EBITDA quando o cálculo já considera impostos.',
        category: 'correcao',
      },
      {
        title: 'Reabrir OS voltou a ficar claro nas ações',
        description: 'Nas ordens concluídas, a ação voltou a aparecer com o nome Reabrir OS. A mesma opção preserva a escolha de manter ou apagar o preenchimento anterior antes de devolver a ordem para Agendada.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.37.9',
    date: '19 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Edição segura de vendas no Caixa',
        description: 'Agora é possível editar uma venda pelo histórico. O sistema estorna o pedido anterior de forma auditável e abre uma nova venda já preenchida com cliente, itens, quantidades, preços, desconto, observação e fotos para fazer os ajustes e finalizar novamente.',
        category: 'recurso',
      },
      {
        title: 'Resumo do Caixa na ordem de venda',
        description: 'No preview de revisão do Caixa, o total vendido agora aparece antes do total comprado, acompanhando a prioridade de leitura da operação.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.37.8',
    date: '19 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Contas bancárias com acesso separado',
        description: 'Agora é possível permitir que uma pessoa use contas em pagamentos e recebimentos sem revelar saldos. A visualização de valores e a manutenção das contas ficam reservadas a quem possui a permissão de gerenciamento.',
        category: 'seguranca',
      },
      {
        title: 'Filtros completos no histórico do Caixa',
        description: 'O histórico ganhou um painel compacto para filtrar por tipo de transação, conta envolvida e faixa de valor, mantendo as formas de pagamento em abas rápidas.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.37.7',
    date: '19 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Navegação mais clara no histórico do Caixa',
        description: 'As formas de pagamento do histórico agora aparecem como abas simples, facilitando alternar entre todas as transações, dinheiro, Pix e transferências.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.37.6',
    date: '19 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Histórico do Caixa exportável',
        description: 'O histórico de transações do Caixa agora tem um filtro de tipo mais direto e pode ser exportado em Excel ou PDF. Os arquivos seguem o idioma, a moeda e a formatação regional configurados pela empresa.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.37.5',
    date: '19 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Pagamento em dinheiro mais simples no PDV',
        description: 'Ao finalizar uma venda com uma única forma de pagamento em dinheiro, o caixa agora pede apenas quanto o cliente entregou. O total continua em destaque e o troco é calculado sem repetir o valor da venda em outro campo.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.37.4',
    date: '19 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cobranças pelo WhatsApp sem repetição',
        description: 'Cada cliente recebe no máximo uma cobrança pelo WhatsApp a cada 24 horas. Os avisos seguintes aguardam o momento adequado e, antes do envio, o sistema confere novamente se a cobrança ainda está pendente.',
        category: 'melhoria',
      },
      {
        title: 'Confirmação de entrega e leitura no WhatsApp',
        description: 'O histórico de mensagens agora informa quando um aviso foi entregue e quando foi lido pelo cliente, com atualização automática da tela de configurações.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.37.3',
    date: '19 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cobranças pelo WhatsApp mais claras para o cliente',
        description: 'As mensagens automáticas de cobrança agora mostram o nome da empresa remetente e somente as informações necessárias. Também orientam o cliente a desconsiderar o aviso quando o pagamento já tiver sido realizado e indicam o próprio WhatsApp como canal para tirar dúvidas.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.37.2',
    date: '19 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Ordens de Serviço voltaram a aparecer',
        description: 'Corrigimos uma falha que deixava a lista de Ordens de Serviço vazia mesmo com os registros existentes. A listagem principal, as OS pausadas, os detalhes e a área do técnico voltaram a carregar normalmente.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.37.1',
    date: '19 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Rodapés mais limpos em todo o sistema',
        description: 'Removemos o crédito de desenvolvimento dos rodapés do sistema, do Domiflix e do site público. A versão, o botão de atualização e os direitos autorais continuam disponíveis onde se aplicam.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.37.0',
    date: '19 de outubro de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Chegou o PDV: venda de balcão dentro do mesmo sistema',
        description: 'Quem atende no balcão além de prestar serviço agora vende pelo Dominex, com o mesmo estoque, os mesmos clientes e o mesmo financeiro. Você busca o produto pelo nome ou passa o leitor de código de barras, monta o carrinho, escolhe como o cliente pagou e finaliza. A venda já baixa o estoque, já entra no financeiro na conta certa e já aparece no histórico do cliente, sem você lançar nada duas vezes. Aceita pagamento misto, como metade no pix e metade em dinheiro, calcula o troco e permite desconto. É um módulo à parte: quem não contratar continua com o sistema exatamente como está hoje.',
        category: 'recurso',
      },
      {
        title: 'O dinheiro da gaveta agora tem controle de verdade',
        description: 'O caixa abre com um valor, e esse valor sai do dinheiro disponível da empresa enquanto estiver aberto, então dois caixas não podem abrir contando com a mesma nota. Durante o dia dá para registrar retirada e reforço de dinheiro. No fim, você conta a gaveta e informa quanto tinha: o sistema mostra quanto deveria ter, aponta a sobra ou a falta e já lança a diferença no financeiro. Se preferir não controlar isso, dá para desligar a exigência nas configurações.',
        category: 'recurso',
      },
      {
        title: 'Venda no fiado com a conta corrente do cliente',
        description: 'Dá para vender fiado e o valor fica registrado na ficha do cliente, com extrato de tudo que ele comprou e pagou. A venda no fiado não entra como dinheiro recebido: vira uma conta a receber com vencimento, como qualquer outra, e some de lá quando ele paga. Você também pode definir um limite por cliente, e o sistema avisa quando a compra passa do limite.',
        category: 'recurso',
      },
      {
        title: 'Produto com foto e código de barras',
        description: 'Cada material pode ter foto, e na tela de venda os produtos aparecem com a imagem, o nome em destaque, o preço e quanto tem em estoque. Dá para cadastrar o código de barras do fabricante ou gerar um código interno, com o prefixo da sua empresa, para itens que não têm código. Quando a foto não tem o formato da moldura, o espaço que sobra é preenchido pela própria foto desfocada, em vez de uma faixa cinza.',
        category: 'recurso',
      },
      {
        title: 'Separe o estoque da loja do estoque de serviço',
        description: 'Os locais de estoque passam a poder ser marcados como da loja ou operacionais, e a venda de balcão só tira do estoque da loja. A peça sai do depósito para a loja pela transferência entre locais, que já existia. No cadastro de cliente dá para dizer se ele é cliente de serviço, de loja ou os dois, e filtrar a lista por isso.',
        category: 'recurso',
      },
      {
        title: 'Lançamento feito à noite não cai mais no dia seguinte',
        description: 'Quem usa o sistema depois das nove da noite podia ver um lançamento nascer com a data do dia seguinte, porque o servidor virava o dia antes da sua cidade. Agora a data vem sempre do fuso da sua empresa, configurado em Configurações. Corrigimos também os lançamentos que já tinham nascido com a data trocada, e a mesma correção foi aplicada na folha de pagamento e nos lançamentos de contrato.',
        category: 'correcao',
      },
      {
        title: 'Avisos importantes aparecem dentro do sistema',
        description: 'Quando precisarmos comunicar algo que afeta a sua conta, o aviso passa a aparecer no topo do sistema, sem depender de você ver a mensagem no WhatsApp ou no e-mail.',
        category: 'recurso',
      },
      {
        title: 'O cliente volta a ver o técnico no mapa de acompanhamento',
        description: 'No link de acompanhamento que o cliente recebe, o técnico tinha parado de aparecer no mapa a caminho. Corrigido. De quebra, a atualização da posição ficou mais de mil vezes mais leve, o que faz diferença para quem acompanha pelo celular, no 4G, esperando o atendimento.',
        category: 'correcao',
      },
      {
        title: 'Zerar Sistema voltou a concluir',
        description: 'A limpeza do sistema parava logo no começo, com erro, em qualquer empresa. A causa era uma etapa que tentava apagar algo que não existe mais. Corrigido, e a limpeza agora percorre todas as etapas. Três etapas ainda podem falhar em situações específicas e estão sendo tratadas, então, se acontecer, é só nos avisar.',
        category: 'correcao',
      },
      {
        title: 'Abrir chamado pelo portal público voltou a funcionar',
        description: 'No portal do contrato e no portal do cliente, o botão de abrir chamado estava recusando o envio. Corrigido, e agora a mensagem de erro, quando houver, aparece em português e explica o motivo, em vez de mostrar um código.',
        category: 'correcao',
      },
      {
        title: 'Reforço de segurança no acesso aos dados',
        description: 'Revisamos quem pode ler o quê sem estar logado e fechamos todos os pontos em que informação da sua empresa poderia ser consultada de fora. Nada precisa ser feito por você, e nenhum acesso legítimo mudou.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.36.24',
    date: '19 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Distribua os serviços antes de gerar a OS',
        description: 'Ao gerar uma OS pelo orçamento, você escolhe em quais equipamentos cada serviço será executado. Os checklists correspondentes já são aplicados automaticamente.',
        category: 'melhoria',
      },
      {
        title: 'Copie a configuração entre equipamentos',
        description: 'Serviços e checklists configurados em um equipamento podem ser copiados para os demais. Antes de salvar, uma revisão mostra claramente o que será feito em cada equipamento.',
        category: 'melhoria',
      },
      {
        title: 'Respostas preenchidas protegidas',
        description: 'Ao remover um equipamento ou checklist que já tenha respostas, o sistema avisa quantas informações serão apagadas e exige confirmação. Em ordens de contrato, o histórico permanece protegido.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.36.23',
    date: '19 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Escolha o serviço de cada equipamento da OS',
        description: 'Em uma OS com vários serviços, cada equipamento ganhou seu próprio gerenciamento. Você pode adicionar ou remover os serviços que serão executados nele, e os checklists são ajustados automaticamente para mostrar somente o que corresponde àquela escolha.',
        category: 'melhoria',
      },
      {
        title: 'Técnico vê serviço e checklist sem misturar equipamentos',
        description: 'Durante o preenchimento, cada equipamento identifica os serviços recebidos e exibe seus respectivos checklists. O visual também ficou mais limpo, sem uma caixa colorida desnecessária envolvendo as perguntas.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.36.22',
    date: '19 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Crie uma única OS com vários tipos de serviço',
        description: 'Agora a mesma ordem de serviço pode reunir dois ou mais serviços. Na criação da OS, você adiciona, organiza e remove os serviços em uma lista expansível, sem precisar abrir uma OS separada para cada atividade.',
        category: 'recurso',
      },
      {
        title: 'Aplique o checklist certo em cada equipamento',
        description: 'Cada equipamento da OS mostra seus próprios checklists e identifica claramente a qual serviço cada um pertence. Isso facilita conferir o que será executado e evita misturar tarefas de serviços diferentes.',
        category: 'melhoria',
      },
      {
        title: 'Gere a OS direto de um orçamento aprovado',
        description: 'A ação Gerar OS leva para a nova ordem o cliente, os serviços, os materiais e os valores do orçamento. O total também fica sugerido no faturamento da OS e continua editável antes de salvar.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.36.21',
    date: '19 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Configure o Portal direto no cadastro do cliente',
        description: 'A criação e a edição de clientes ganharam a aba Portal. Nela você ativa ou desativa o acesso, copia o link exclusivo e escolhe o que aquele cliente pode consultar, sem precisar procurar essa configuração em outra tela.',
        category: 'recurso',
      },
      {
        title: 'Proteja o Portal com uma senha própria para cada cliente',
        description: 'A senha é opcional. Quando ligada, nenhum dado do cliente é entregue antes do login, tentativas incorretas em sequência bloqueiam temporariamente o acesso e trocar a senha encerra as sessões anteriores. O cliente também pode sair do Portal quando estiver usando um computador compartilhado.',
        category: 'seguranca',
      },
      {
        title: 'Libere somente as informações que cada cliente precisa',
        description: 'Você decide separadamente se o Portal mostra ordens de serviço, equipamentos, contratos, cobranças e o botão de abrir chamados. O que estiver desligado não fica apenas escondido na tela: deixa de ser enviado para o navegador e não pode ser acessado pelo link público.',
        category: 'melhoria',
      },
      {
        title: 'Cadastro rápido não duplica mais o cliente quando o Portal falha ao salvar',
        description: 'Se a configuração do Portal encontrar algum problema depois que o cliente já foi criado, a janela continua aberta e uma nova tentativa reaproveita o mesmo cadastro, sem gerar cliente duplicado.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.36.20',
    date: '18 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Nova aba Análise nos relatórios do financeiro',
        description: 'Compare o seu faturamento e as suas despesas mês a mês, trimestre a trimestre ou ano a ano, do jeito que você escolher, com a variação em relação ao período anterior. Período sem movimento aparece zerado em vez de desaparecer, para você não confundir um mês parado com um mês que não existiu.',
        category: 'recurso',
      },
      {
        title: 'Descubra quais clientes realmente dão lucro',
        description: 'A mesma aba traz o ranking dos seus maiores clientes e, ao lado do faturamento de cada um, quanto sobrou de verdade. Quem fatura mais não é sempre quem dá mais lucro: um cliente de dez mil reais que custa nove mil deixa menos que um de quatro mil que custa mil. Dá para reordenar a lista pela margem.',
        category: 'recurso',
      },
      {
        title: 'A Margem do relatório agora mostra o que sobra de verdade',
        description: 'O card de Margem estava comparando o lucro antes das despesas com o faturamento, e por isso aparecia alto demais em quem presta serviço. Agora ele mostra quanto sobra de cada cem reais que entraram, depois de tudo. O card ao lado também passou a mostrar o Faturamento, que é tudo que entrou, em vez da receita já descontada de imposto.',
        category: 'correcao',
      },
      {
        title: 'Clique em qualquer valor do fluxo de caixa para ver de onde ele vem',
        description: 'Na previsão dia a dia, clicar num valor abre a lista dos lançamentos daquele dia e daquela categoria, um por um, com descrição e valor, e o total do dia no pé. Serve para responder na hora o "cento e vinte e cinco reais de alimentação no dia 22, o que é isso?".',
        category: 'melhoria',
      },
      {
        title: 'Some as subcategorias na categoria principal',
        description: 'Quem usa subcategorias ganhou uma chave na Visão Geral para ler os gráficos agrupados: combustível e pneus aparecem somados em frota, por exemplo. É só leitura, os totais e a DRE não mudam. Desligando a chave, cada subcategoria volta a ser uma linha.',
        category: 'melhoria',
      },
      {
        title: 'Os valores não ficam mais escondidos atrás da primeira coluna',
        description: 'Na tabela do fluxo de caixa, ao rolar para o lado, os números passavam por trás da coluna de categorias e ficavam ilegíveis. Corrigido.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.36.19',
    date: '18 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Veja como vai ficar o seu caixa nos próximos 15 dias, dia a dia',
        description: 'O relatório de fluxo de caixa deixou de olhar só para trás. Agora ele mostra, dia por dia, quanto você tem hoje, o que entra, o que sai separado por categoria e quanto sobra no fim de cada dia. Tudo que já venceu e ninguém deu baixa aparece numa coluna de dívidas ao lado, para você saber o quanto a previsão está otimista. Dá para olhar 15 ou 30 dias à frente.',
        category: 'recurso',
      },
      {
        title: 'O sistema avisa quando uma conta vai ficar negativa, mesmo com o total positivo',
        description: 'Uma empresa com cinquenta mil reais no total pode ter vinte e cinco mil em cada uma de duas contas. Se um débito automático de trinta mil cai numa delas, o total continua parecendo saudável e a conta fura, com tarifa e juros. Agora a tela mostra o saldo de cada conta em cada dia e acende em vermelho o dia em que alguma estoura.',
        category: 'recurso',
      },
      {
        title: 'Poupança e investimento não contam mais como dinheiro disponível',
        description: 'Ao cadastrar uma conta existe a opção de dizer se ela faz parte do caixa da empresa, ligada por padrão. Desligue na conta de poupança ou investimento: aí guardar dinheiro nela aparece como saída do caixa, e resgatar aparece como entrada. Sem isso, o dinheiro guardado continuava sendo contado como se estivesse disponível para pagar as contas do dia a dia.',
        category: 'melhoria',
      },
      {
        title: 'Aporte de sócio e distribuição de lucro agora têm lugar certo',
        description: 'Chegaram quatro categorias prontas: aporte de sócios, distribuição de lucros, aplicação financeira e resgate de aplicação. Elas existem porque esse dinheiro não é receita nem despesa da operação. Lançar um aporte como receita faz a empresa pagar imposto sobre dinheiro que não foi venda. A distribuição de lucro passa a aparecer na DRE abaixo do resultado, sem mexer no desempenho da operação.',
        category: 'melhoria',
      },
      {
        title: 'A DRE mostra o percentual de cada linha sobre o faturamento',
        description: 'Ao lado de cada valor aparece quanto ele representa do faturamento do período. É assim que se compara um mês com outro sem se enganar pelo tamanho: dez mil reais de despesa num mês de cem mil é bem diferente dos mesmos dez mil num mês de trinta.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.36.18',
    date: '18 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'A planilha de importação agora tem Vencimento',
        description: 'Antes, uma conta que você lançava hoje para vencer no mês que vem entrava vencendo hoje, ou seja, já nascia atrasada na sua lista de contas a pagar. Agora o molde tem a coluna Vencimento, com seletor de calendário para você não errar a data, e é ela que o sistema usa para cobrar e marcar atraso. Se deixar em branco, a conta vence na própria data do lançamento, e a planilha que você já tinha baixado antes continua funcionando do mesmo jeito.',
        category: 'melhoria',
      },
      {
        title: 'A conferência parou de reclamar de planilha preenchida do jeito certo',
        description: 'O molde pede para você escrever o valor sempre positivo e deixar a coluna Tipo dizer se é entrada ou saída. Mesmo assim, toda despesa estava sendo marcada para conferir, como se o valor estivesse errado. Numa planilha de trezentas linhas corretas eram trezentos avisos, e aí o aviso que importa de verdade se perdia no meio. Agora só avisa quando o valor está negativo e o Tipo diz Entrada, que é a única contradição de verdade.',
        category: 'correcao',
      },
      {
        title: 'Data que o sistema não consegue ler não entra mais chutada',
        description: 'Se você escrevesse algo como mês que vem numa célula de data, o sistema escolhia uma data por conta própria e gravava sem falar nada. Agora ele mostra o problema na tela de conferência e deixa a linha desmarcada, então nada entra sem você ver e decidir.',
        category: 'correcao',
      },
      {
        title: 'Uma data impossível, como 31 de fevereiro, não derruba mais a conferência inteira',
        description: 'Digitar 31/02 ou 31/11 numa planilha é erro comum, e antes isso fazia a tela de conferência falhar por completo, como se o arquivo todo estivesse ruim. Agora o sistema aponta só a célula errada e as outras linhas continuam valendo. A mesma coisa vale para a data de pagamento ilegível, que antes era descartada em silêncio e agora aparece como aviso.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.36.17',
    date: '18 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Concilie o extrato do banco sem conferir linha por linha na mão',
        description: 'Baixe o arquivo .ofx no seu internet banking, suba no sistema e ele mostra cada linha do extrato ao lado do que já existe lançado. Quando encontra o lançamento equivalente, sugere o casamento com um clique. Quando não encontra, você resolve ali mesmo: dá baixa numa conta a pagar ou a receber que venceu, cria o lançamento que faltava, ou registra como transferência entre as suas próprias contas, que não vira receita nem despesa. No fim, só fecha quando o saldo do sistema bate com o do banco no centavo, então não dá para encerrar uma conciliação que não fecha. Dá para parar no meio e continuar depois, inclusive em outro dia.',
        category: 'recurso',
      },
      {
        title: 'A fatura do cartão também entra na conciliação',
        description: 'O arquivo da fatura mostra o total que o banco está cobrando ao lado das compras que você já lançou, e a diferença é exatamente o que falta registrar. É a conta que quase ninguém fecha na mão, e por isso a despesa de cartão quase sempre fica menor do que foi de verdade. Aqui a compra nunca entra como paga: ela cai na fatura certa, respeitando o dia de fechamento do seu cartão, e só é quitada quando você paga a fatura inteira, como já funcionava antes.',
        category: 'recurso',
      },
      {
        title: 'Extrato com valor de sinal trocado não estraga a conferência',
        description: 'Alguns bancos exportam uma despesa com sinal de entrada, ou mandam o arquivo inteiro com os valores positivos. Quando isso acontece, o sistema avisa quais linhas estão estranhas e deixa você inverter, de uma vez ou linha a linha. O valor original do arquivo nunca é alterado sozinho, a correção é sempre sua e pode ser desfeita. E se você subir o mesmo extrato de novo, ou um extrato que o banco reexportou com códigos novos, nada é duplicado: ele mostra o que foi descartado e por quê.',
        category: 'recurso',
      },
      {
        title: 'Importe movimentações financeiras por planilha',
        description: 'Em Movimentações agora existe o botão Importar planilha. Baixe o molde já formatado, com a sua marca, instruções na primeira aba e as suas contas e categorias em listas de escolher, para ninguém digitar um nome que o sistema não conhece. Depois de preencher, você sobe o arquivo e confere na tela, linha por linha, antes de qualquer coisa ser gravada: ele mostra quanto entra, quanto sai, o que está pronto, o que precisa de ajuste e o que já existe no sistema. Linha repetida vem desmarcada sozinha. E se a importação sair errada, dá para desfazer inteira, inclusive voltando depois para fazer isso.',
        category: 'recurso',
      },
      {
        title: 'Registro de compra direta de materiais voltou a funcionar',
        description: 'O registro de compra direta e o relatório de compras por material estavam apresentando erro ao serem usados. A causa era uma parte da atualização anterior que não chegou a ser concluída no servidor. Corrigido, e as duas telas voltaram a funcionar normalmente.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.36.16',
    date: '17 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'O calendário de datas agora é o mesmo em todo o sistema',
        description: 'Antes, clicar num campo de data abria o calendário do próprio navegador: um visual diferente em cada computador, fora do estilo do sistema e às vezes até em outro idioma. Agora todos os campos de data abrem o calendário do Dominex, igual em qualquer lugar e no idioma da sua empresa. Ele também ganhou seletor de mês e de ano, então achar uma data antiga, como a de nascimento de um funcionário, deixou de ser um sobe e desce mês a mês. Os campos que pedem data e hora juntas, como a data de corte da posição de estoque, seguem o mesmo padrão, com uma roleta para escolher o horário.',
        category: 'melhoria',
      },
      {
        title: 'Conta a pagar já aceita o vencimento na hora de criar',
        description: 'Ao lançar uma despesa e desligar a opção Já foi pago, o campo de vencimento aparece na mesma hora. Antes ele só existia depois, ao editar a conta, então quem lançava precisava salvar e abrir de novo só para informar a data. Preencher continua sendo opcional, e quando a despesa é parcelada as parcelas passam a ser contadas a partir do vencimento que você informar.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.36.15',
    date: '17 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'CRM/Kanban e Projetos agora ficam juntos no menu',
        description: 'Os dois passaram a ficar no mesmo grupo do menu, chamado CRM e Projetos, porque um projeto agrupa quadros Kanban. Continuam sendo duas telas com permissões separadas, então ainda dá para liberar Projetos para a equipe de obra sem abrir a carteira comercial. As telas também ganharam uma orientação explicando quando usar cada uma.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.36.14',
    date: '17 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Projetos: acompanhe uma obra inteira em um lugar só',
        description: 'Chegou a tela Projetos, para quem já usa o CRM/Kanban. Crie o projeto, por exemplo a instalação de 80 máquinas em uma indústria, e dentro dele crie quantas frentes de trabalho quiser: compras, engenharia, operacional. Cada frente é um quadro próprio com as etapas dela, e o projeto mostra a barra de progresso da obra e as tarefas de cada card. As frentes já nascem com as etapas certas, sem valores e sem probabilidade de fechamento.',
        category: 'recurso',
      },
      {
        title: 'Cards de funis de processo não falam mais de venda',
        description: 'Em qualquer funil com a opção de acompanhar valores desligada, o card deixa de pedir valor estimado, probabilidade e origem do lead. O campo de vendedor passa a se chamar responsável e a previsão de fechamento passa a se chamar prazo.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.36.13',
    date: '17 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Prestadores PJ e MEI em uma aba própria',
        description: 'Funcionários (RH) ganhou a aba PJ/MEI, separada da equipe fixa. O cadastro do prestador pede CNPJ, confere o número e busca a razão social automaticamente. Ponto eletrônico, vale transporte, dependentes e folha não aparecem mais para quem é prestador, e quem já batia ponto tem o registro desativado ao mudar de regime.',
        category: 'recurso',
      },
      {
        title: 'Contrato do prestador com aviso de vencimento',
        description: 'Agora é possível registrar início, fim, valor e forma de cobrança do contrato, seja mensal, por serviço, por hora ou por diária. Dá para renovar mantendo o contrato anterior no histórico ou encerrar quando quiser, e a lista avisa quando a vigência está perto de terminar.',
        category: 'recurso',
      },
      {
        title: 'Recibo de prestação de serviço no pagamento',
        description: 'Ao pagar um prestador, o valor já vem do contrato vigente e é possível guardar o número da nota recebida. O recibo gerado é de prestação de serviço, sem nenhum desconto de imposto, e a despesa entra como custo de mão de obra avulsa, separada da folha de funcionários.',
        category: 'recurso',
      },
      {
        title: 'Nome da conta no recibo de pagamento',
        description: 'O recibo emitido logo após o pagamento mostrava um código interno no campo Forma de Pagamento. Agora exibe o nome da conta utilizada, inclusive nos recibos de pagamentos anteriores.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.36.12',
    date: '17 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Compra de material integrada ao estoque e ao Financeiro',
        description: 'A nova opção Registrar compra direta permite informar fornecedor, local, materiais, preços e pagamento em uma única etapa. Ao confirmar, os materiais entram no estoque e a despesa é criada no Financeiro sem precisar repetir o lançamento.',
        category: 'recurso',
      },
      {
        title: 'Histórico e média paga por material',
        description: 'A tela de Estoque ganhou um relatório com histórico de compras, média paga ponderada, filtros por material, fornecedor, local, grupo e responsável, além de visualização por grupo e exportação em PDF ou Excel.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.36.11',
    date: '17 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Checklists melhor distribuídos no PDF da OS',
        description: 'O relatório em PDF agora aproveita o espaço disponível antes de continuar o checklist na página seguinte. A moldura externa foi removida e cada resposta, foto e título permanece inteiro durante a quebra de página, evitando grandes áreas em branco e conteúdo cortado.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.36.10',
    date: '17 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Imagem da OS preparada para os dois formatos do WhatsApp',
        description: 'O ajuste da imagem compartilhada agora mostra lado a lado o cartão grande e a miniatura compacta. A nova otimização mantém o logo dentro da área que pode aparecer no recorte quadrado, sem deixar de gerar a arte completa para o cartão horizontal.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.36.9',
    date: '17 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Prévia da OS mais nítida e atualizada',
        description: 'A imagem da empresa exibida ao compartilhar uma Ordem de Serviço ganhou mais nitidez. Cada novo link copiado também solicita ao WhatsApp a arte mais recente, reduzindo casos em que uma imagem antiga ou inadequada continuava aparecendo no cartão.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.36.8',
    date: '17 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Amarrar um lançamento ou uma cobrança a uma ordem de serviço',
        description: 'Ao registrar uma entrada ou saída no Financeiro, e também ao gerar uma cobrança por lá, agora existe o campo Ordem de serviço, com busca pelo número ou pelo nome do cliente. É opcional: quem não quiser, deixa em branco. Amarrando, a ordem passa a mostrar o selo de Faturada e o sistema deixa de aceitar que a mesma ordem seja faturada duas vezes por caminhos diferentes, o que antes inflava o faturamento do mês sem ninguém perceber. No detalhe do lançamento, a ordem de serviço virou um link que leva direto até ela.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.36.7',
    date: '17 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Imagem da OS ajustável no White Label',
        description: 'Empresas com White Label podem preparar a imagem exibida ao compartilhar uma Ordem de Serviço no WhatsApp. O fundo agora acompanha as cores do próprio logo e também pode ser escolhido manualmente, com ajuste do tamanho antes de salvar. Para as demais empresas, a prévia continua usando a imagem padrão da Dominex.',
        category: 'melhoria',
      },
      {
        title: 'Configurações da empresa mais organizadas',
        description: 'A tela de dados da empresa ganhou uma hierarquia mais clara, campos em colunas e blocos mais leves, com melhor aproveitamento do espaço no computador e no celular.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.36.6',
    date: '17 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Funis de projeto e processo sem valores',
        description: 'Cada funil do CRM/Kanban agora pode indicar se acompanha valores financeiros. Ao desligar essa opção nas configurações do funil, os indicadores do topo passam a mostrar a quantidade de cards em vez de somar dinheiro, e os cards deixam de exibir valor e probabilidade. Ideal para acompanhar obras, compras e processos internos no mesmo quadro.',
        category: 'recurso',
      },
      {
        title: 'Indicadores do CRM/Kanban mais claros',
        description: 'O primeiro indicador do quadro passou a se chamar Total no funil, que faz sentido tanto para vendas quanto para projetos, e voltou a ficar legível no tema escuro. Cards sem valor preenchido também pararam de exibir um zero solto.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.36.5',
    date: '17 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Resetar OS também durante o atendimento',
        description: 'A opção Resetar OS agora aparece quando o atendimento está A caminho, Em andamento ou Pausado, além das ordens já concluídas. Assim, uma execução iniciada por engano pode voltar para Agendada e recomeçar pelo fluxo correto.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.36.4',
    date: '17 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Logo da sua empresa ao compartilhar uma OS',
        description: 'Ao enviar no WhatsApp o link público de uma ordem de serviço, a prévia agora pode mostrar o logo da empresa em uma imagem com contraste automático. Em Configurações, também é possível enviar uma arte personalizada no formato correto para redes sociais.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.36.3',
    date: '17 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Resetar uma ordem de serviço concluída',
        description: 'Agora uma ordem concluída pode voltar para Agendada e seguir novamente o fluxo de atendimento, incluindo A caminho e check-in. Antes de confirmar, você escolhe se mantém as respostas já registradas ou se começa o atendimento com os campos limpos. A opção Resetar OS está disponível no menu de ações da agenda, da lista e dos cartões.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.36.2',
    date: '17 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Clientes e fornecedores identificados no mesmo cadastro',
        description: 'A tela e os menus agora usam o nome Clientes e Fornecedores, deixando claro que os dois tipos de contato são administrados na mesma área. O novo nome também aparece nos atalhos e nas permissões.',
        category: 'melhoria',
      },
      {
        title: 'Notas Fiscais com acesso direto no menu',
        description: 'Notas Fiscais deixou de ficar escondida dentro do Financeiro e agora aparece como uma opção principal da navegação, facilitando o acesso à emissão e à consulta de documentos fiscais.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.36.1',
    date: '17 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Faturar a ordem de serviço agora aparece em todo lugar',
        description: 'O botão Faturar existia só dentro do detalhe da ordem de serviço e passava despercebido. Agora ele está no menu de ações da lista, na lista do celular e também na agenda, no mesmo lugar onde você edita ou exclui. E as ordens que já foram faturadas passam a mostrar um selo verde de Faturada, ou azul de Cobrança enviada quando o cliente ainda não pagou, direto na lista, no quadro e na agenda. Assim dá para ver de relance o que já virou dinheiro e o que ainda não.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.36.0',
    date: '17 de outubro de 2026',
    type: 'minor',
    changes: [
      {
        title: 'API pública para integrar a Dominex',
        description: 'Agora administradores podem criar integrações e chaves de API para conectar agentes de IA, sistemas próprios e outras aplicações à agenda, aos clientes e às Ordens de Serviço. A documentação completa está disponível em /docs.',
        category: 'recurso',
      },
      {
        title: 'Agendamentos protegidos contra conflito',
        description: 'A agenda e a API passaram a compartilhar o mesmo controle de disponibilidade e reserva, com idempotência, limites de uso e bloqueio transacional para evitar duplicidades e sobreposições acidentais.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.35.8',
    date: '16 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Chamados do portal no lugar certo',
        description: 'Os chamados abertos pelo portal agora aparecem em uma área própria nas Ordens de Serviço e também dentro do cliente, equipamento e contrato. O aviso do painel leva direto ao chamado certo, sem misturar o atendimento com as visitas planejadas.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.35.7',
    date: '16 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Novos clientes já nascem autorizados a receber avisos',
        description: 'Antes era preciso ligar a opção cliente por cliente, e por isso quase ninguém recebia os avisos de serviço. Agora o cliente novo já nasce autorizado e pode pedir para parar a qualquer momento respondendo a mensagem. Os clientes já cadastrados não foram alterados.',
        category: 'melhoria',
      },
      {
        title: 'Tela de automações do WhatsApp mais simples',
        description: 'Os dois horários de envio agora aparecem lado a lado, a navegação entre as áreas seguiu o padrão do resto do sistema e ficou claro qual aviso está sendo editado. O lembrete para conectar o WhatsApp também deixou de aparecer para quem já conectou.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.35.6',
    date: '16 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Descontos flexíveis nas propostas',
        description: 'Agora é possível oferecer descontos diferentes para o plano mensal e para o anual, escolhendo entre percentual ou valor em reais. Cada condição é calculada separadamente sobre o preço cheio e a proposta em PDF já mostra os valores originais, os descontos e os totais finais.',
        category: 'recurso',
      },
      {
        title: 'Tabela completa de preços no simulador',
        description: 'A nova aba Tabela reúne o plano Essencial, todos os módulos adicionais e o valor por usuário extra. O módulo de personalização também passou a aparecer pelo nome White Label, deixando a apresentação comercial mais direta.',
        category: 'recurso',
      },
      {
        title: 'Cobranças como módulo adicional',
        description: 'Contas, movimentações, DRE, DFC e relatórios continuam incluídos no Financeiro do plano Essencial. Já as cobranças online e as assinaturas recorrentes de clientes voltaram a fazer parte do módulo Cobranças, contratado separadamente.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.35.4',
    date: '16 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Passo a passo para conectar o WhatsApp',
        description: 'A tela de conexão agora mostra o caminho completo dentro do aplicativo, com as instruções do Android e do iPhone e os nomes dos botões em destaque, e continua visível enquanto você escaneia o QR Code. Enquanto o código é gerado, uma barra de progresso mostra que o sistema está trabalhando.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.35.3',
    date: '16 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Tela de conexão do WhatsApp mais clara',
        description: 'A tela mostrava vários avisos coloridos disputando atenção e o botão de conectar passava despercebido. Agora o passo a passo aparece antes da ação, o botão ganhou destaque e o aviso vermelho não aparece mais para quem ainda não conectou nenhum número.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.35.2',
    date: '16 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Dados da nota fiscal completos no sistema',
        description: 'Quando a nota era emitida direto, sem passar por rascunho, algumas informações não ficavam guardadas aqui: o mês de referência, o código do serviço e o município do imposto apareciam em branco na tela da nota, mesmo com a nota autorizada corretamente pela prefeitura. Agora o sistema registra exatamente o que foi enviado, e a tela mostra a nota como ela é.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.35.1',
    date: '16 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Aviso vermelho indevido na conexão do WhatsApp',
        description: 'Enquanto o QR Code esperava a leitura, a tela mostrava um alerta vermelho como se algo tivesse dado errado, e parte do texto aparecia em inglês. Agora o alerta só aparece quando o WhatsApp realmente desconecta, e sempre em português.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.35.0',
    date: '16 de outubro de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Avisos automáticos pelo WhatsApp',
        description: 'Conecte o WhatsApp da sua empresa lendo um QR Code e o cliente passa a ser avisado sozinho quando o técnico está a caminho, quando o serviço começa e quando termina, além dos lembretes de cobrança. Cada cliente escolhe se quer receber, e pode pedir para parar a qualquer momento respondendo a mensagem.',
        category: 'recurso',
      },
      {
        title: 'Horário de envio separado por tipo de aviso',
        description: 'Você define dois horários diferentes. O aviso de serviço acompanha a operação da sua empresa, porque o cliente está esperando por ele no momento em que acontece, e o lembrete de cobrança fica no horário comercial. Fora do horário, a mensagem espera e sai na próxima abertura.',
        category: 'melhoria',
      },
      {
        title: 'Proteção do número da empresa',
        description: 'Os envios saem com intervalo e ritmo variados, começam devagar nos primeiros dias e o sistema confere se o número tem WhatsApp antes de enviar. Recomendamos conectar um número reservado para os avisos, e não o WhatsApp principal de atendimento.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.34.2',
    date: '16 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Ativação da integração com a Asaas corrigida',
        description: 'Ao conectar uma conta Asaas, a chave era aceita, mas a ativação terminava com erro e não era concluída. Corrigimos essa etapa e agora a integração pode ser ativada normalmente.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.34.0',
    date: '16 de outubro de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Financeiro completo desde o plano Essencial',
        description: 'Contas a pagar e receber, DRE, DFC, relatórios e cobranças online agora fazem parte dos planos Essencial, Pro, Business e Personalizado, sem módulo financeiro adicional. Para cobrar por Pix, boleto ou cartão, basta conectar a conta Asaas da sua empresa.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.33.5',
    date: '16 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Atalho do WhatsApp também no app do técnico em campo',
        description: 'O técnico agora chama o cliente no WhatsApp com um toque de dentro da ordem de serviço, tanto no celular quanto no computador, sem precisar copiar o número. Na versão da ordem de serviço que o cliente recebe por link, o atalho não aparece.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.33.4',
    date: '16 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Chamar o cliente no WhatsApp direto do resumo da ordem de serviço',
        description: 'No resumo da ordem de serviço, ao lado do telefone do cliente, agora tem o atalho do WhatsApp. Um toque abre a conversa com o cliente, sem precisar copiar o número e procurar na agenda do celular. Vale também para as tarefas, e o atalho só aparece quando o telefone cadastrado é válido.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.33.3',
    date: '16 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Isolamento de arquivos entre empresas concluído',
        description: 'Fechamos a última parte do reforço: comprovantes financeiros, fotos de funcionário, fotos de cliente, arquivos de equipamento e logos agora só podem ser abertos, trocados ou apagados por quem é da empresa dona. Antes, uma conta de outra empresa conseguia até listar e baixar comprovantes e fotos de funcionário que não eram dela. Nada muda no uso do dia a dia: dentro da sua conta continua tudo igual.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.33.2',
    date: '16 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cada arquivo enviado passa a registrar a empresa dona',
        description: 'Continuando o reforço de isolamento entre empresas, todo arquivo enviado pelo sistema, como foto de cliente, foto de funcionário, foto de equipamento, comprovante financeiro e logo, passa a registrar a qual empresa pertence no momento do envio. É a base para que só a empresa dona consiga abrir, trocar ou apagar cada arquivo. Nada muda no uso do dia a dia.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.33.1',
    date: '16 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Arquivos de uma empresa ficam trancados para as outras',
        description: 'Encontramos e fechamos uma falha de isolamento: uma conta de outra empresa conseguia apagar ou substituir fotos e vídeos de ordem de serviço que não eram dela, além de ver as selfies do ponto de funcionários de outra empresa. Agora cada arquivo só pode ser lido, trocado ou apagado por quem é da empresa dona dele. Para você nada muda no dia a dia, tudo que já funcionava continua igual dentro da sua conta.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.33.0',
    date: '16 de outubro de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Falha de sinal não apaga mais as fotos que já subiram',
        description: 'Quando o técnico mandava várias fotos de uma vez e o sinal oscilava no meio, o envio inteiro era cancelado: as fotos que já tinham subido desapareciam da pergunta e ele precisava refazer todas. Agora cada foto que entrou fica salva, e o aviso diz exatamente quantas faltaram para ele tentar só essas. O app também tenta reenviar sozinho até três vezes antes de desistir, o que resolve a maioria das quedas rápidas de sinal sem o técnico perceber.',
        category: 'melhoria',
      },
      {
        title: 'Envio de fotos mais rápido e com barra de progresso',
        description: 'As fotos agora sobem três de cada vez, em vez de uma esperando a outra, então um envio de cinco fotos termina em bem menos tempo. E tanto as fotos quanto o vídeo passaram a mostrar uma barra com a porcentagem real do envio, no lugar do antigo Enviando parado na tela, que deixava a dúvida se tinha travado.',
        category: 'melhoria',
      },
      {
        title: 'Fotos da ordem de serviço ocupam quase metade do tamanho',
        description: 'Ajustamos a qualidade com que as fotos da ordem de serviço são preparadas antes de subir. Na prática elas ficam com cerca de metade do peso, sem perder nitidez para mostrar o defeito, o relatório e o PMOC. Isso significa envio mais rápido no campo e bem menos consumo do plano de dados do celular do técnico.',
        category: 'melhoria',
      },
      {
        title: 'Remover uma foto agora apaga mesmo o arquivo',
        description: 'Ao remover uma foto ou um vídeo de uma pergunta, o arquivo continuava guardado no sistema para sempre, mesmo sem aparecer em lugar nenhum. Agora ele é apagado de verdade junto com a remoção.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.32.8',
    date: '16 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'A redução do vídeo travava em 0% no iPhone',
        description: 'A tela que deixa o vídeo mais leve antes de enviar ficava parada em 0% no iPhone e não saía dali, prendendo o técnico em campo. Já está corrigido e agora funciona com o som preservado. Além disso, a tela passou a mostrar quantos segundos faltam, e se por qualquer motivo travar, ela desiste sozinha em poucos segundos e mostra o aviso explicando o tamanho do arquivo, em vez de deixar você esperando sem resposta.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.32.7',
    date: '16 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Vídeo pesado da galeria agora é enviado, não recusado',
        description: 'Vídeo gravado em alta resolução no celular fica pesado demais e era recusado no checklist, mesmo tendo poucos segundos. Agora, quando isso acontece, o próprio app reduz o tamanho do vídeo na hora e envia, sem o técnico precisar gravar de novo nem mexer na configuração da câmera. Aparece uma tela de progresso que leva mais ou menos o tempo do próprio vídeo, e o som é preservado. Se mesmo assim não der, o aviso continua explicando o tamanho do arquivo e o limite.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.32.6',
    date: '16 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Nome do checklist deixa de se misturar com as perguntas ao rolar',
        description: 'No celular, ao rolar a ordem de serviço, o nome do checklist fica fixo no topo para o técnico não se perder. Só que ele estava aparecendo sem fundo, com as letras se misturando às fotos e perguntas que passavam por trás, deixando a tela confusa. Agora a faixa é sempre sólida. E, quando a ordem era aberta pelo link curto, essa faixa chegava a sumir por completo atrás da barra verde do topo, o que também está resolvido.',
        category: 'correcao',
      },
      {
        title: 'Aviso certo quando o vídeo do checklist não é aceito',
        description: 'Ao enviar um vídeo da galeria nas perguntas de checklist, o técnico recebia o aviso de que o vídeo precisava ter no máximo 30 segundos, mesmo em clipes de 28 segundos. O problema era outro: o arquivo estava pesado demais, o que acontece fácil com vídeos gravados em alta resolução no celular. Agora o aviso diz o tamanho real do arquivo, qual é o limite e sugere gravar pelo próprio botão do app, que gera um clipe bem mais leve.',
        category: 'correcao',
      },
      {
        title: 'Botão de gravar vídeo cabe na tela do celular',
        description: 'O texto do botão de gravar vídeo era comprido demais e transbordava a borda, ficando por cima do que estava ao lado em telas estreitas. Os botões foram encurtados e agora o par gravar e galeria fica alinhado, com o aviso dos 30 segundos logo abaixo.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.32.5',
    date: '15 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cadastro pelo link público voltou a funcionar',
        description: 'O link que você envia para o cliente preencher o próprio cadastro estava apresentando erro no momento de enviar, e nada do que era preenchido ficava salvo. A falha começou hoje mais cedo e já está corrigida, sem você precisar gerar um link novo nem mexer em nada. Quem tentou se cadastrar nesse período precisa preencher o formulário outra vez, porque os envios que deram erro não foram guardados.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.32.4',
    date: '15 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Faturar direto da ordem de serviço',
        description: 'A ordem de serviço ganhou o botão Faturar. Ao clicar, você escolhe uma coisa ou outra: registrar que o dinheiro já entrou, ou gerar uma cobrança com PIX, boleto e link pronto para mandar ao cliente. O sistema passa a saber que aquela ordem já foi faturada, então a mesma venda não entra duas vezes no seu faturamento. Quem não usa faturamento não vê nada de diferente na tela.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.32.3',
    date: '15 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Fotos do checklist voltam a aparecer no detalhe da ordem de serviço',
        description: 'No computador, as fotos tiradas pelo técnico nas perguntas do checklist apareciam como um quadrado cinza vazio dentro da ordem de serviço. Agora elas abrem normalmente, junto com a galeria de fotos da ordem, e continuam sendo ampliadas com um toque.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.32.2',
    date: '15 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Teste de perfil comportamental mais rápido de responder',
        description: 'Nas perguntas de alternativa, basta tocar na opção escolhida que o teste já segue sozinho para a próxima pergunta, sem precisar tocar em Avançar. Nas perguntas de escala e na última pergunta, a confirmação continua manual para ninguém enviar sem querer.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.32.1',
    date: '15 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cobranças do Asaas mais organizadas',
        description: 'O simulador agora fica dentro de Cobranças (Asaas), junto das configurações da conta. A tela ganhou agrupamentos mais leves e menos bordas para facilitar a leitura.',
        category: 'melhoria',
      },
      {
        title: 'Taxas do cartão fáceis de comparar',
        description: 'As taxas aparecem separadas para pagamento à vista, de 2 a 6, de 7 a 12 e de 13 a 21 parcelas. A tarifa fixa por cobrança também fica destacada separadamente.',
        category: 'melhoria',
      },
      {
        title: 'Contratação do WhatsApp pelas configurações',
        description: 'Empresas que ainda não possuem o módulo encontram um atalho direto para adicioná-lo pelo gerenciamento da assinatura.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.32.0',
    date: '15 de outubro de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Central de integração com WhatsApp',
        description: 'A nova área reúne automações de Ordens de Serviço e cobranças, modelos de mensagem, atendimento, campanhas, histórico e custos. Até o número da empresa ser conectado, as funcionalidades aparecem identificadas e protegidas por bloqueio.',
        category: 'recurso',
      },
      {
        title: 'Mensagens de cobrança e OS configuráveis',
        description: 'Agora é possível preparar mensagens para cobrança gerada, antes do vencimento, no vencimento e após o vencimento, além dos avisos da OS. As prévias mostram valor, vencimento, descrição e links clicáveis com os principais campos destacados.',
        category: 'recurso',
      },
      {
        title: 'Autorização de WhatsApp por cliente',
        description: 'O cadastro do cliente ganhou uma opção para permitir ou bloquear avisos pelo WhatsApp. A autorização só pode ser ligada quando existe um celular válido e pode ser desligada individualmente a qualquer momento.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.31.9',
    date: '14 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Seu próprio texto de apresentação na proposta',
        description: 'O texto que você escreve em "Sobre a empresa" nas configurações da proposta agora aparece em todos os modelos, e não só em um deles. Escreva do seu jeito o que a sua empresa faz. Deixando em branco, a proposta continua usando o texto padrão de antes.',
        category: 'recurso',
      },
      {
        title: 'Tamanho do logo ajustável na proposta',
        description: 'Agora dá para aumentar ou diminuir o seu logo na proposta, de 50% a 200%, com prévia na hora. O ajuste vale para a capa e o fechamento nos quatro modelos e também no PDF enviado ao cliente. Sem mexer em nada, a proposta continua exatamente como está hoje.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.31.8',
    date: '14 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Condições personalizadas nas propostas',
        description: 'O simulador agora permite ajustar o desconto anual de 0% a 40% e escolher de 3 a 6 parcelas no Pix. O total, a economia e as parcelas são recalculados automaticamente e seguem no link compartilhado e no PDF.',
        category: 'recurso',
      },
      {
        title: 'Resumo comercial mais claro e completo',
        description: 'A proposta agora destaca o valor cheio e o valor final no formato “de/por”, mostra a economia em negrito e apresenta corretamente a Área do Técnico, o Módulo Básico, o Financeiro unificado e a Integração com o WhatsApp.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.31.7',
    date: '14 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Propostas melhores no celular e em uma página',
        description: 'A opção Visualizar agora organiza os serviços em cartões no celular, sem apertar ou cortar os textos. Ao baixar, propostas curtas saem completas em uma única página, tanto pela tela de orçamentos quanto pelo link enviado ao cliente.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.31.6',
    date: '14 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Propostas e PDFs com layout correto',
        description: 'A visualização interna das propostas agora mantém as informações bem distribuídas, sem comprimir o nome dos serviços. Ao baixar, conteúdos maiores são divididos automaticamente em páginas A4 completas, sem cortar linhas ou esconder o restante da proposta.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.31.5',
    date: '14 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Upgrade mais rápido com o cartão cadastrado',
        description: 'Quando houver um cartão cadastrado, ele aparece como opção principal para pagar a diferença proporcional do upgrade na hora. A tela mostra o valor exato e os últimos dígitos antes da confirmação, sem cobrar nada automaticamente ao abrir.',
        category: 'recurso',
      },
      {
        title: 'Formas recorrentes mantidas por padrão',
        description: 'Novas assinaturas e renovações continuam com Pix Automático ativado por padrão ou cartão recorrente mensal. No upgrade, somente a diferença proporcional é cobrada agora, sem criar uma segunda assinatura.',
        category: 'melhoria',
      },
      {
        title: 'Cartão protegido para cobranças futuras',
        description: 'Os dados reutilizáveis do cartão ficam protegidos e nunca aparecem na tela. O sistema confere a empresa, a assinatura e a cotação antes de tentar qualquer cobrança.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.31.4',
    date: '14 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Upgrade com cobrança proporcional',
        description: 'Ao aumentar o plano, os usuários ou os limites de Notas Fiscais e WhatsApp, você paga somente a diferença correspondente ao tempo restante até o próximo vencimento. A tela de pagamento mostra o ajuste, o crédito do período já pago e o valor cheio da próxima renovação antes da confirmação.',
        category: 'recurso',
      },
      {
        title: 'Downgrade sem surpresa na próxima cobrança',
        description: 'Ao reduzir o plano, você continua com tudo o que já pagou até o fim do período atual. A redução entra na próxima cobrança pelo novo valor, sem reembolso do ciclo em andamento.',
        category: 'melhoria',
      },
      {
        title: 'Proteção reforçada nas mudanças de assinatura',
        description: 'Novos recursos e limites só são liberados depois da confirmação do pagamento. O valor, o ciclo e a empresa da cobrança são conferidos novamente antes de qualquer alteração na assinatura.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.31.3',
    date: '14 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Atualizações sem interromper tarefas em andamento',
        description: 'Quando houver uma nova versão, o sistema agora confirma que a conexão está estável antes de recarregar. Se a internet oscilar, a página atual permanece aberta e tenta novamente depois, evitando a tela de site indisponível ao concluir uma tarefa ou fechar uma janela.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.31.2',
    date: '13 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Bandeiras na seleção de moeda',
        description: 'A lista de moedas nas Configurações agora mostra uma bandeira ao lado de cada opção, facilitando a identificação. Quando uma moeda é usada por vários países, a opção selecionada prioriza a bandeira do país da empresa.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.31.1',
    date: '13 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Testes iniciados na atividade comercial',
        description: 'O diário dos vendedores ganhou o campo “Testes iniciados” nos registros da manhã e da tarde. O número também aparece nos totais, no histórico, no relatório por vendedor, na exportação em Excel e na arte compartilhável do período.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.31.0',
    date: '13 de outubro de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Novo plano EXCEÇÃO para equipes menores',
        description: 'A Dominex agora tem uma opção de R$ 97 ao mês para operações com até 3 usuários. O plano inclui Ordens de Serviço e rastreamento, agenda e tarefas, clientes e equipamentos, sem acesso a Orçamentos, Portal do Cliente e Financeiro.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.30.1',
    date: '13 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Estoque exclusivo dentro da ficha do cliente',
        description: 'Cada cliente pode ter seu próprio cadastro de materiais, com entradas, saídas, saldo mínimo e histórico completo. Esse estoque fica separado dos materiais pertencentes à prestadora.',
        category: 'recurso',
      },
      {
        title: 'Consumo do estoque do cliente nas Ordens de Serviço',
        description: 'Quando o cliente possui materiais cadastrados, o técnico pode escolher esse estoque ao registrar o consumo da OS. A baixa acontece somente na finalização e aparece no histórico do material.',
        category: 'recurso',
      },
      {
        title: 'Gastos pagos diretamente pelo cliente',
        description: 'Na aba Financeiro da ficha do cliente, agora é possível registrar compras e despesas que foram pagas pelo próprio cliente. Elas ficam no histórico para consulta, sem alterar contas, caixa, banco ou DRE da prestadora.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.30.0',
    date: '13 de outubro de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Idioma, moeda e horário de acordo com o país da empresa',
        description: 'Ao escolher o país, a Dominex sugere o idioma, a moeda e o fuso horário mais adequados. Uma empresa de Cabo Verde, por exemplo, já começa com valores em escudos cabo-verdianos e horários locais. Cada opção continua podendo ser ajustada separadamente nas Configurações.',
        category: 'recurso',
      },
      {
        title: 'Valores na moeda usada pela operação',
        description: 'Orçamentos, contratos, Financeiro, Estoque, Ordens de Serviço, custos de funcionários, recibos e relatórios agora seguem a moeda definida pela empresa. Documentos e páginas compartilhadas com o cliente também apresentam a mesma moeda.',
        category: 'recurso',
      },
      {
        title: 'Idioma pessoal sem alterar os demais usuários',
        description: 'A empresa pode definir um idioma padrão para novos acessos, e cada pessoa continua livre para escolher o próprio idioma. Trocar a preferência pessoal não muda a configuração dos colegas nem a moeda da empresa.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.29.0',
    date: '13 de outubro de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Novos planos com mais usuários incluídos',
        description: 'O Essencial continua por R$ 197 ao mês e agora parte de 5 usuários. O Pro passa a custar R$ 547 ao mês com 10 usuários, e o Business, R$ 847 ao mês com 15 usuários. Acima desses limites, cada usuário adicional custa R$ 20 ao mês.',
        category: 'recurso',
      },
      {
        title: 'Precificação e vídeo disponíveis desde o Essencial',
        description: 'Precificação Avançada, incluindo o cálculo de BDI, e Perguntas em Vídeo agora fazem parte de todos os planos, sem bloqueio ou limite diferente por plano.',
        category: 'recurso',
      },
      {
        title: 'Teste grátis agora é de 7 dias',
        description: 'O site, o cadastro, o simulador de propostas e os links comerciais passaram a seguir o novo período padrão de 7 dias grátis.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.28.23',
    date: '9 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Financeiro mais fácil de usar no celular',
        description: 'Em Contas a pagar e a receber, os valores dos cartões de resumo não aparecem mais cortados: o número diminui sozinho quando é grande, em vez de virar reticências. Cada conta da lista também ganhou espaço — o valor subiu para a linha do nome e a descrição agora ocupa duas linhas, então nome do cliente, categoria e situação deixam de ficar espremidos.',
        category: 'melhoria',
      },
      {
        title: 'Botão de criar sempre ao alcance do polegar',
        description: 'No celular, "Nova conta", "Nova cobrança" e "Nova assinatura" passaram a ser um botão flutuante no canto da tela, que acompanha você enquanto rola a lista. Antes ocupavam uma linha inteira no topo e sumiam assim que a página descia.',
        category: 'melhoria',
      },
      {
        title: 'Resumo de Cobranças ocupando menos espaço',
        description: 'Os três cartões de totais da tela de Cobranças viraram uma faixa que desliza para o lado no celular, em vez de três blocos empilhados. A lista de cobranças agora já aparece assim que a tela abre.',
        category: 'melhoria',
      },
      {
        title: 'Situação "Pendente" com cor de verdade',
        description: 'O selo de contas pendentes era cinza e se misturava ao fundo, enquanto "Vencida" e "Paga" eram coloridos. Agora ele tem cor própria e dá para bater o olho e identificar a situação de cada conta.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.28.22',
    date: '8 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Converter orçamento em Ordem de Serviço',
        description: 'A opção "Converter em OS" do orçamento aprovado voltou a funcionar. Antes ela apresentava erro e nada era criado. Agora a ordem de serviço nasce já com o cliente, o valor e a descrição do orçamento, os materiais saem do estoque automaticamente e o orçamento passa a aparecer como convertido.',
        category: 'correcao',
      },
      {
        title: 'Baixa de estoque em quatro situações que falhavam',
        description: 'Voltaram a funcionar: a saída de materiais ao converter um orçamento, a entrada de produtos pela importação de nota fiscal, o cadastro de um item novo já com quantidade inicial e o ajuste manual da quantidade de um item.',
        category: 'correcao',
      },
      {
        title: 'Orçamento não fica mais travado',
        description: 'Se o lançamento financeiro gerado na aprovação for excluído, ou se a ordem de serviço criada a partir do orçamento for apagada, o orçamento volta sozinho para a situação anterior e pode ser aprovado ou convertido de novo. Antes ele ficava preso, sem nenhuma opção disponível.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.28.21',
    date: '6 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Total de entradas e saídas no relatório de fluxo de caixa',
        description: 'Ao exportar o fluxo de caixa em Excel, PDF ou CSV, o arquivo agora mostra no topo quanto entrou e quanto saiu no período, em linhas separadas. Antes aparecia apenas o resultado final, e era preciso somar os valores por fora para saber cada lado.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.28.20',
    date: '5 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Abertura do sistema sem aviso indevido de assinatura',
        description: 'Ao entrar ou atualizar uma página, o sistema agora aguarda o carregamento completo da conta antes de validar a assinatura. Com isso, a mensagem de acesso pausado não aparece mais por alguns instantes para empresas com assinatura regular.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.28.19',
    date: '5 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Usuários ajustáveis normalmente na proposta',
        description: 'Os botões de aumentar e diminuir usuários no plano personalizado voltaram a responder corretamente, inclusive quando usados rapidamente. Os dois usuários inclusos e os adicionais agora entram no valor da mesma forma na proposta, na contratação e na troca de plano.',
        category: 'correcao',
      },
      {
        title: 'Portal do Cliente sempre incluído',
        description: 'O Portal do Cliente passou a aparecer como item gratuito e obrigatório em todos os planos. No plano personalizado, ele e o Módulo Básico não podem mais ser removidos por engano.',
        category: 'correcao',
      },
      {
        title: 'Valores consistentes no plano personalizado',
        description: 'Módulos e usuários adicionais agora seguem o mesmo catálogo de valores em todas as telas e links comerciais, evitando diferenças entre o que foi apresentado e o que será contratado.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.28.18',
    date: '4 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Pagamento confirmado libera o acesso automaticamente',
        description: 'Depois da confirmação do pagamento, o sistema agora espera a renovação ser concluída antes de informar sucesso. Assim, o cliente não recebe uma mensagem de liberação enquanto a assinatura ainda está sendo processada.',
        category: 'correcao',
      },
      {
        title: 'Cada renovação entrega todo o período contratado',
        description: 'Quando uma assinatura vencida é paga, o novo período começa no dia do pagamento. Quem renova antes do vencimento mantém os dias que ainda tinha, sem perder tempo já contratado.',
        category: 'correcao',
      },
      {
        title: 'Controle de acesso por assinatura mais seguro',
        description: 'Empresas com assinatura vencida ou inativa ficam com o uso pausado conforme a regra do plano, e o acesso volta somente depois que o pagamento for realmente confirmado e aplicado.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.28.17',
    date: '4 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Os botões do fluxograma voltaram a responder ao clique',
        description: 'No editor de fluxograma, a barra de cima não estava aceitando clique: adicionar forma, adicionar raia, formatar, organizar, desfazer, conferência, exportar e configurações pareciam travados. Agora todos funcionam normalmente.',
        category: 'correcao',
      },
      {
        title: 'Fluxograma e organograma já abrem com a primeira caixa',
        description: 'Antes a tela abria em branco e não ficava claro por onde começar. Agora o fluxograma nasce com uma caixa de Início no meio da tela e o organograma com um primeiro card, prontos para você renomear e seguir desenhando. Quem já tem desenho pronto não tem nenhuma mudança.',
        category: 'melhoria',
      },
      {
        title: 'A tela de Processos agora se chama Fluxograma',
        description: 'O nome mudou em toda a tela, do botão de criar até as mensagens de conferência do desenho, nos quatro idiomas. O endereço da página também acompanhou o novo nome, e qualquer link ou favorito salvo antes continua abrindo normalmente.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.28.16',
    date: '3 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Um único WhatsApp oficial para falar com a Dominex',
        description: 'Os atalhos de atendimento e as chamadas do site agora levam diretamente ao WhatsApp do Maicon. Assim, dúvidas comerciais e pedidos de suporte chegam sempre ao contato oficial da empresa.',
        category: 'melhoria',
      },
      {
        title: 'Planos apresentados conforme a necessidade da empresa',
        description: 'A página de planos passou a mostrar o que cada opção inclui sem publicar valores fixos. Para saber as condições atuais, basta falar com o Maicon pelo WhatsApp e receber uma proposta adequada ao tamanho da operação.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.28.15',
    date: '1 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Certificado de Conformidade com arte, em 11 modelos',
        description: 'O Certificado de Conformidade do contrato deixou de ser só uma folha branca com texto. Agora você escolhe entre 11 modelos prontos, sete claros e quatro escuros, incluindo dois com cara mais técnica. O certificado já nasce com o logo e as cores da sua empresa, e dá para trocar as cores, subir um logo só para ele e editar cada texto, com as mesmas informações automáticas de sempre, como nome do cliente, CNPJ e responsável técnico.',
        category: 'recurso',
      },
      {
        title: 'Você vê o certificado antes de gerar',
        description: 'Ao escolher o modelo, a folha aparece montada na tela e vai mudando conforme você mexe nas cores e nos textos. O que você vê é o que sai no arquivo. Dá para definir um modelo padrão para a empresa inteira e, em um contrato específico, usar outro quando fizer sentido.',
        category: 'melhoria',
      },
      {
        title: 'Contratos que não escolherem arte continuam como estão',
        description: 'Quem não mexer em nada continua recebendo o certificado exatamente no formato de hoje. A arte só entra depois que você escolher um modelo.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.28.14',
    date: '1 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Processos: desenhe como cada rotina da empresa é feita',
        description: 'Nova aba em Funcionários para montar o passo a passo das rotinas da empresa, como instalação, atendimento de chamado, dedetização ou manutenção preventiva. Você arrasta as etapas na tela, separa por faixas de responsável, marca as decisões com os caminhos de Sim e Não, e registra o prazo e quem executa cada passo. O sistema confere o desenho e avisa quando falta um começo, quando uma etapa não leva a lugar nenhum ou quando um caminho volta para trás e nunca termina.',
        category: 'recurso',
      },
      {
        title: 'Procedimento em PDF para entregar ao técnico',
        description: 'Com um clique, o processo desenhado vira um documento pronto, com objetivo, escopo, entradas e saídas, responsáveis, o desenho do fluxo e o passo a passo numerado, dizendo para onde ir em cada decisão. É o documento que o técnico novo consegue seguir sozinho e que cliente corporativo e auditoria costumam pedir. Também dá para exportar só o desenho, como imagem ou PDF, já com o nome do processo no topo.',
        category: 'recurso',
      },
      {
        title: 'Desfazer e refazer pelo teclado no Organograma',
        description: 'Agora dá para desfazer com Ctrl+Z, ou Command+Z no Mac, e refazer segurando Shift junto, tanto no Organograma quanto no novo editor de Processos. No Organograma o refazer pelo teclado não funcionava e só respondia ao botão da barra. Enquanto você digita em um campo de texto, o atalho continua desfazendo o que você escreveu, como esperado.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.28.13',
    date: '1 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Busca e filtros mais fáceis de usar no celular',
        description: 'A busca passou a ocupar a linha inteira, em vez de ficar espremida ao lado dos botões, e os filtros e ações ficam logo abaixo, sempre na mesma ordem e com o mesmo tamanho. O botão de alternar entre lista e grade fica no canto direito. Vale para ordens de serviço, clientes, fornecedores, funcionários, orçamentos, contratos, oportunidades, estoque, compras, financeiro, equipamentos, serviços e checklists.',
        category: 'melhoria',
      },
      {
        title: 'Foto do equipamento maior na lista',
        description: 'Na lista de equipamentos e no portal do cliente, a foto aparece maior e encostada na borda do card, ocupando toda a altura. Equipamentos com e sem foto ficam alinhados entre si, o que deixa a identificação mais rápida ao passar o olho pela lista.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.28.12',
    date: '1 de outubro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Mais de uma jornada no mesmo dia',
        description: 'O funcionário pode encerrar a jornada e começar outra no mesmo dia, quantas vezes precisar. Serve para quem volta à noite para um chamado de emergência ou cumpre plantão. Também ficou possível registrar a saída sem passar pelo intervalo, que era obrigatório antes e não fazia sentido num atendimento curto de madrugada.',
        category: 'recurso',
      },
      {
        title: 'Jornada que vira a noite conta no dia certo',
        description: 'Quem entra às 23h e sai à 1h da manhã tem todas as horas somadas no dia em que começou a trabalhar, e não divididas entre dois dias. O dia seguinte começa limpo, sem bloquear a batida e sem o saldo negativo que aparecia antes. Em Configurações do Ponto dá para escolher até que hora da madrugada a batida ainda conta para o dia anterior.',
        category: 'recurso',
      },
      {
        title: 'Histórico e relatório mostram cada jornada',
        description: 'O dia com mais de uma jornada passa a exibir quantas foram, e o detalhe do dia separa cada uma com o próprio total de horas. A saída que caiu depois da meia-noite aparece marcada, para não parecer erro de digitação. A planilha exportada ganhou uma coluna com o número de jornadas do dia.',
        category: 'melhoria',
      },
      {
        title: 'Tablet da recepção acompanha o plantão',
        description: 'Na lista do tablet, quem está no meio de uma jornada que virou a noite aparece como trabalhando, em vez de constar como se não tivesse batido ponto.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.28.11',
    date: '30 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Fornecedor do material vem do cadastro',
        description: 'No cadastro de material, o fornecedor deixou de ser um campo de digitar e virou uma lista com busca, igual ao que já acontece com cliente. Dá para cadastrar um fornecedor novo ali mesmo, sem sair da tela. Os nomes que já tinham sido digitados à mão viraram cadastro e foram ligados aos materiais correspondentes.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.28.10',
    date: '30 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Ordem de compra no controle de estoque',
        description: 'Depois de cotar, agora dá para escolher o fornecedor de cada material e gerar uma ordem de compra separada para cada um, com PDF pronto para enviar. Quando a mercadoria chega, você lança o que recebeu, mesmo que tenha vindo só uma parte, e a entrada cai direto no almoxarifado escolhido na requisição. O que faltou continua em aberto até completar.',
        category: 'recurso',
      },
      {
        title: 'Materiais respeitam o almoxarifado escolhido',
        description: 'Ao tirar um material de um almoxarifado, a escolha agora fica gravada de verdade. Antes, em alguns casos, ele voltava a aparecer nos outros locais com quantidade zerada. O aviso de itens abaixo do mínimo também passou a contar apenas os materiais que realmente pertencem a cada local.',
        category: 'correcao',
      },
      {
        title: 'Avisos e selos mais fáceis de enxergar',
        description: 'As faixas de aviso e os selos de situação espalhados pelo sistema ganharam cor cheia com texto branco, no lugar do tom lavado que se perdia no fundo da tela.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.28.9',
    date: '29 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Tarefas do CRM em lista, Kanban e agenda',
        description: 'As tarefas comerciais agora podem ser acompanhadas do jeito mais prático para cada momento: em lista, organizadas por etapa no Kanban ou distribuídas pela agenda. As três visualizações também funcionam no celular.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.28.8',
    date: '29 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Configuração do funil sempre acessível',
        description: 'O funil selecionado agora mantém o botão de configuração visível ao lado do título, tanto no CRM da empresa quanto no painel administrativo.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.28.7',
    date: '29 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Vários segmentos na mesma oportunidade',
        description: 'O CRM administrativo agora permite relacionar uma oportunidade a vários segmentos, facilitando o acompanhamento de empresas que atuam em diferentes mercados.',
        category: 'recurso',
      },
      {
        title: 'Edição de oportunidades mais confiável',
        description: 'Nome, responsável, valor, probabilidade e demais dados agora são atualizados de ponta a ponta e aparecem imediatamente nos cards. A criação e a exclusão também receberam validações adicionais.',
        category: 'correcao',
      },
      {
        title: 'Contatos e tarefas mais práticos',
        description: 'Telefones agora aparecem formatados, o acesso ao WhatsApp fica junto do contato e as tarefas do CRM administrativo podem ser acompanhadas pela agenda.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.28.6',
    date: '28 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Seletores do CRM mais fáceis de identificar',
        description: 'Origens, funis e etapas agora exibem suas cores e seus ícones nas configurações de webhooks, inclusive depois da seleção.',
        category: 'melhoria',
      },
      {
        title: 'Navegação mais limpa nas oportunidades',
        description: 'As abas de detalhes, tarefas e histórico agora seguem o padrão visual com indicador inferior, facilitando a leitura dentro do card.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.28.5',
    date: '28 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'CRM/Kanban com checklists e etiquetas',
        description: 'As oportunidades agora podem receber etiquetas coloridas e checklists, com modelos configuráveis para padronizar o processo comercial da equipe.',
        category: 'recurso',
      },
      {
        title: 'Comentários e atividades lado a lado',
        description: 'O detalhe da oportunidade ganhou uma visão mais ampla, com os dados e observações de um lado e o histórico de comentários e atividades do outro.',
        category: 'melhoria',
      },
      {
        title: 'Checklists técnicos mais fáceis de consultar',
        description: 'Checklists longos agora contam com pesquisa, filtro por tipo de pergunta, ordenação e paginação para facilitar a consulta no computador e no celular.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.28.4',
    date: '28 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Contas e movimentações com todos os detalhes',
        description: 'Cada conta a pagar, conta a receber e movimentação financeira agora pode ser aberta para consultar vencimento, pagamento, vínculos, parcelamento, anexos, comprovantes e demais informações sem sair da lista.',
        category: 'melhoria',
      },
      {
        title: 'Categorias financeiras mais fáceis de identificar',
        description: 'As categorias agora aparecem nas listas com sua própria cor e ícone em destaque, mantendo o texto branco para facilitar a leitura.',
        category: 'melhoria',
      },
      {
        title: 'Nova oportunidade aceita digitação normalmente',
        description: 'Corrigimos o formulário do CRM administrativo que apagava o conteúdo enquanto a oportunidade era preenchida. O CRM principal também foi conferido, e o texto da tela foi atualizado para refletir oportunidades e processos.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.28.3',
    date: '28 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Configuração de funis mais direta',
        description: 'A engrenagem do funil agora abre imediatamente suas configurações, com o funil escolhido expandido e sem trocar a visualização atual. A criação de estágios também ganhou um botão próprio, deixando a tela mais limpa.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.28.2',
    date: '28 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Nova visão geral dos relatórios financeiros',
        description: 'A área de Relatórios ganhou uma visão geral própria com receita versus despesa, distribuição por categorias e análise por centro de custo. DRE e DFC ficam mais focados no demonstrativo, e o DFC ganhou identificação visual para cada tipo de atividade.',
        category: 'recurso',
      },
      {
        title: 'Saldos separados por tipo de conta',
        description: 'Contas bancárias, caixas e cartões agora aparecem em grupos separados, evitando misturar dinheiro disponível com faturas. A lista continua prática mesmo para empresas com muitas contas, e a ação de nova movimentação ganhou mais destaque.',
        category: 'melhoria',
      },
      {
        title: 'Funis, etapas e webhooks mais fáceis de configurar',
        description: 'Cada funil agora pode ser aberto para editar suas próprias etapas, tanto no CRM da empresa quanto no painel administrativo. Novos webhooks também permitem escolher exatamente o funil e a etapa que receberão a oportunidade.',
        category: 'recurso',
      },
      {
        title: 'Indicadores e telas com visual mais leve',
        description: 'Estoque, posição de estoque, responsáveis técnicos, relatório de ordens de serviço e satisfação ganharam indicadores padronizados e melhor leitura. Custos dos serviços e configurações de contrato também ficaram com menos caixas e bordas.',
        category: 'melhoria',
      },
      {
        title: 'Navegação consistente e responsiva',
        description: 'Clientes e fornecedores agora usam o mesmo padrão de navegação de equipamentos e categorias. As telas e configurações ajustadas foram revisadas para computador, tablet e celular.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.28.1',
    date: '27 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'CRM/Kanban consistente também no painel administrativo',
        description: 'O painel administrativo agora segue a mesma organização do CRM principal, com funis coloridos, configurações reunidas, criação de oportunidades ao lado da busca e uma edição mais clara de funis e etapas.',
        category: 'melhoria',
      },
      {
        title: 'Troca de funil mais clara no computador, tablet e celular',
        description: 'O funil atual aparece como título e os outros funis ficam ao lado para troca rápida. No celular, a busca e os botões também se ajustam melhor sem apertar o campo de pesquisa.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.28.0',
    date: '27 de setembro de 2026',
    type: 'minor',
    changes: [
      {
        title: 'CRM/Kanban mais organizado e personalizável',
        description: 'Os funis agora ficam junto ao quadro e podem receber cores próprias para facilitar a identificação. As configurações de funis, etapas e integrações foram reunidas em uma área única, e o botão de nova oportunidade ficou ao lado da busca.',
        category: 'recurso',
      },
      {
        title: 'Relatórios de ordens de serviço mais completos',
        description: 'O relatório de OS ganhou novos gráficos para acompanhar evolução, conclusão, faturamento, tipos de serviço, dias mais movimentados e saúde dos agendamentos. O painel principal também ficou mais leve e com menos caixas e bordas.',
        category: 'recurso',
      },
      {
        title: 'Financeiro mais direto para lançar e analisar',
        description: 'Receitas, despesas e transferências agora partem de um único botão de nova movimentação. Cobranças, configurações, DRE e DFC ganharam navegação mais clara, indicadores destacados e melhor visualização no celular.',
        category: 'melhoria',
      },
      {
        title: 'Buscas encontram mais informações',
        description: 'Clientes e fornecedores agora podem ser encontrados pelo endereço. Nas ordens de serviço, a busca também considera endereço, telefone, serviço, descrição, diagnóstico e equipamento.',
        category: 'melhoria',
      },
      {
        title: 'Navegação consistente em todo o sistema',
        description: 'Abas de telas e janelas passaram a seguir o mesmo padrão visual usado na área de clientes. Configurações com várias seções usam menu lateral no computador e navegação adaptada no celular.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.27.0',
    date: '27 de setembro de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Novo DFC para acompanhar o caixa',
        description: 'O novo relatório mostra o saldo inicial, o que entrou, o que saiu e o saldo final do período. Os valores podem ser abertos por atividade, categoria e lançamento, além de serem exportados para planilha. Somente pagamentos e recebimentos já realizados entram no cálculo, sem contar transferências entre contas da própria empresa.',
        category: 'recurso',
      },
      {
        title: 'Financeiro mais organizado e fácil de navegar',
        description: 'Visão Geral, Movimentações Financeiras, Contas a Pagar/Receber, Cobranças e Relatórios agora têm acessos mais claros. DRE e DFC ficam juntos na área de Relatórios, enquanto categorias e centros de custo ficam nas configurações. As telas também ganharam menos bordas e um visual mais leve.',
        category: 'melhoria',
      },
      {
        title: 'Classificação mais clara nos lançamentos',
        description: 'Categoria, subcategoria e centro de custo agora ficam reunidos no mesmo bloco do lançamento. Quando uma subcategoria é escolhida, o sistema mostra também sua categoria principal, facilitando a conferência antes de salvar.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.26.0',
    date: '27 de setembro de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Assinaturas com checkout seguro e gestão completa',
        description: 'A assinatura no cartão agora gera um checkout para o cliente preencher os dados com segurança, sem expor o cartão dentro da Dominex. O Pix Automático também gera um link de autorização. A tela permite editar os principais dados, atualiza a lista imediatamente e libera a exclusão quando ainda não existe cobrança.',
        category: 'recurso',
      },
      {
        title: 'Previsão de assinaturas no DRE',
        description: 'Empresas com o módulo de Cobranças podem incluir no regime de competência uma previsão dos próximos ciclos das assinaturas. Os valores previstos ficam identificados separadamente e não criam movimentações financeiras antes da cobrança existir.',
        category: 'recurso',
      },
      {
        title: 'Centro de custo detalhado por categoria',
        description: 'No DRE, cada centro de custo pode ser aberto para mostrar suas categorias e subcategorias. O detalhamento respeita o período e o regime de Caixa ou Competência selecionados.',
        category: 'melhoria',
      },
      {
        title: 'CRM/Kanban com múltiplos funis no painel administrativo',
        description: 'O CRM passou a usar o nome real de cada funil e ganhou uma identificação mais neutra para atender processos além de vendas. O painel administrativo agora também permite criar múltiplos funis, acompanhar os indicadores de cada um e alternar melhor entre CRM e Tarefas.',
        category: 'recurso',
      },
      {
        title: 'Categorias e cadastros mais consistentes',
        description: 'Novas subcategorias financeiras herdam por padrão a cor e o ícone da categoria principal. O cadastro de empresas também passa a recusar telefones inválidos antes de salvar.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.25.12',
    date: '27 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Filtro de cartão mostra as movimentações certas',
        description: 'Na Visão Geral das Movimentações Financeiras, escolher um cartão no filtro de conta agora mostra as compras daquele cartão. Antes, o filtro podia retornar uma lista vazia, mesmo com despesas lançadas.',
        category: 'correcao',
      },
      {
        title: 'Excluir subcategoria mantém os valores na categoria principal',
        description: 'Ao excluir uma subcategoria, as receitas e despesas lançadas nela passam automaticamente para a categoria principal. Os valores deixam de aparecer como categorias soltas e continuam agrupados corretamente no resultado financeiro.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.25.11',
    date: '25 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Relatório de serviço mostra quem realmente esteve no local',
        description: 'O relatório exibia no check-in e no check-out o técnico escalado para a ordem, e não quem de fato bateu o ponto. Em ordem atendida por equipe, o sistema escolhia um integrante qualquer, então o nome saía trocado. Agora cada ordem guarda quem chegou e quem saiu, e o relatório mostra os dois, inclusive quando são pessoas diferentes. Os relatórios antigos também foram corrigidos, com base no registro de localização de cada atendimento.',
        category: 'correcao',
      },
      {
        title: 'Ranking de técnicos conta quem foi a campo',
        description: 'No painel de relatórios, o ranking creditava o atendimento ao técnico escalado na ordem. Quando a ordem era de equipe, ou quando outra pessoa acabava indo no lugar, o serviço ia para a conta de quem não esteve lá. Agora o ranking considera quem realmente fez o check-in.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.25.10',
    date: '24 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Notas recebidas de fornecedores, buscadas automaticamente',
        description: 'Toda nota fiscal que um fornecedor emite contra o CNPJ da sua empresa passa a chegar sozinha no sistema, tanto de produto quanto de serviço, cada uma em sua aba. Você acompanha o que foi comprado sem precisar pedir o arquivo da nota para ninguém. Para funcionar, basta ter o certificado digital A1 cadastrado nas configurações fiscais e ligar a busca.',
        category: 'recurso',
      },
      {
        title: 'Lance a conta a pagar direto da nota do fornecedor',
        description: 'A partir de uma nota recebida, você cria a conta a pagar em um clique, com o fornecedor já reconhecido pelo CNPJ. Se o fornecedor parcelou, o sistema lê as datas e os valores de cada parcela na própria nota e cria uma conta para cada uma, sem você digitar nada nem corrigir vencimento depois.',
        category: 'recurso',
      },
      {
        title: 'Pague várias contas como um lançamento só',
        description: 'Quando o fornecedor junta várias notas em um boleto único, dava trabalho conciliar: eram vários lançamentos no sistema para uma linha só no extrato. Agora você marca as contas e quita todas de uma vez, gerando uma única linha com o total, que pode ser aberta para ver as contas de dentro. Vale para contas a pagar e a receber, e dá para desfazer o agrupamento inteiro se errar.',
        category: 'recurso',
      },
      {
        title: 'Link salvo de Contas a Pagar volta a abrir',
        description: 'Quem salvava o link da tela de contas a pagar, ou apenas atualizava a página nela, era mandado de volta para a tela de relatório, como se não tivesse acesso. O sistema decidia isso antes de terminar de carregar os módulos contratados. Agora ele espera a conferência terminar, e a tela abre normalmente.',
        category: 'correcao',
      },
      {
        title: 'Configurações fiscais agora são uma tela inteira',
        description: 'Os dados da empresa, o certificado digital e a tributação saíram de uma janela apertada e ganharam uma tela própria, com as etapas numeradas e um resumo do que ainda falta para emitir. No celular ficou bem mais fácil de preencher e de conferir o que está pendente.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.25.9',
    date: '24 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Arrastar oportunidade no funil sem sustos',
        description: 'Ao mover um card entre as etapas do funil de vendas, soltar um pouco fora da coluna podia tirar você do sistema, e a oportunidade continuava na etapa antiga. Agora o card só muda de etapa quando é solto no lugar certo, e soltar fora simplesmente cancela o movimento.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.25.8',
    date: '22 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Busca financeira por cliente e valor',
        description: 'Na tela de Movimentações, agora também é possível encontrar um lançamento digitando o nome do cliente vinculado ou o valor da movimentação, inclusive no formato exibido em reais.',
        category: 'melhoria',
      },
      {
        title: 'Valor líquido visível nas contas recebidas',
        description: 'A aba de contas recebidas passa a mostrar o valor bruto, a taxa descontada e o valor líquido que realmente entrou na conta, inclusive quando houve recebimentos parciais.',
        category: 'melhoria',
      },
      {
        title: 'Vencimento ao lançar uma venda ganha',
        description: 'Ao fechar uma oportunidade como ganha no CRM e deixar o recebimento para depois, agora é possível escolher a data de vencimento antes de criar a conta a receber.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.25.7',
    date: '22 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Vale e saída financeira sempre sincronizados',
        description: 'Ao registrar um vale para o funcionário, o desconto e a saída da conta financeira passam a ser criados juntos. Se o vale for excluído, a saída correspondente também é removida e o valor retorna automaticamente para a conta de origem.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.25.6',
    date: '20 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Link do ponto em grupo dentro das configurações',
        description: 'O link e o QR Code do quiosque agora ficam na aba Configurações do ponto eletrônico, junto das regras de jornada e biometria. O botão isolado do topo e o atalho separado no celular foram removidos.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.25.5',
    date: '20 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Biometria em uma única leitura',
        description: 'Cadastro, reconhecimento no quiosque e verificação no ponto agora seguem a mesma experiência contínua. A pessoa apenas centraliza o rosto e acompanha as orientações, sem telas ou contadores de capturas separadas.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.25.4',
    date: '20 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Um único link para ativar o ponto',
        description: 'Ao ativar o ponto de um funcionário, o gestor recebe um único link. A pessoa cadastra o rosto e segue automaticamente para seu ponto individual; se não puder usar a câmera, ainda consegue continuar sem biometria.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.25.3',
    date: '20 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Reconhecimento facial mais fluido',
        description: 'A leitura do rosto agora tolera pequenos movimentos e um quadro momentaneamente borrado sem reiniciar todo o progresso. A tela apresenta uma única leitura contínua e escolhe automaticamente o melhor enquadramento.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.25.2',
    date: '20 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Ponto em grupo acessível pelo celular',
        description: 'Na tela de funcionários, o celular agora mostra um atalho identificado para o quiosque. Por ele, o gestor pode abrir o ponto em grupo, copiar o link ou baixar o QR Code para compartilhar com a equipe.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.25.1',
    date: '20 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Quiosque reconhece o funcionário pelo rosto',
        description: 'Ao abrir o ponto geral da empresa, a câmera tenta identificar automaticamente quem está na frente do tablet. A tela orienta o enquadramento e um pequeno movimento da cabeça, confirma a pessoa encontrada e segue para a batida sem expor os cadastros faciais dos demais funcionários.',
        category: 'recurso',
      },
      {
        title: 'Empresa escolhe se permite busca manual',
        description: 'Nas configurações do ponto, a empresa pode exigir a identificação facial no uso normal do quiosque. A opção vem desativada por padrão: quem não ativar continua podendo tocar em Buscar manualmente. Se câmera, internet ou leitura facial ficarem indisponíveis, o modo de contingência continua acessível para não impedir o registro da jornada.',
        category: 'recurso',
      },
      {
        title: 'Captura facial e selfie mais claras',
        description: 'Cadastro, reconhecimento e selfie do ponto agora usam uma moldura circular com progresso e instruções curtas para centralizar o rosto. Também corrigimos a primeira etapa do cadastro, que podia ficar parada mesmo com a pessoa olhando para a câmera, e o link facial continua visível quando o navegador não permite copiá-lo automaticamente.',
        category: 'correcao',
      },
      {
        title: 'Ponto eletrônico em uma aba própria do funcionário',
        description: 'Ativação do ponto, link pessoal, PIN e cadastro facial saíram da aba Pagamento e agora ficam juntos na nova aba Ponto eletrônico.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.25.0',
    date: '20 de setembro de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Cadastro facial por link individual',
        description: 'No cadastro do funcionário, o gestor pode gerar um link de uso único e enviar para a própria pessoa. Ela abre no celular, segue três posições orientadas pela tela e conclui em menos de um minuto. O link vence em 24 horas e deixa de funcionar assim que é usado.',
        category: 'recurso',
      },
      {
        title: 'Leitura facial sem guardar fotografias',
        description: 'As imagens da câmera ficam no aparelho somente durante a leitura. O sistema guarda apenas uma representação matemática protegida do rosto, sem salvar os vídeos ou as fotos do cadastro. O gestor também pode excluir a biometria quando necessário.',
        category: 'seguranca',
      },
      {
        title: 'Teste facial opcional no ponto eletrônico',
        description: 'O funcionário pode testar o reconhecimento facial antes de registrar o ponto. Se a câmera estiver bloqueada, sem iluminação ou indisponível, basta voltar e continuar pelo registro normal: a biometria nunca impede a batida.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.24.65',
    date: '20 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Nome da categoria aparecia cortado',
        description: 'Com os cards lado a lado, quase todo nome virava algo como CSP – Loca… e três categorias diferentes ficavam escritas Manutenç… na mesma tela, sem dar para saber qual era qual. Agora o nome quebra em duas linhas e aparece inteiro. O menu de ações saiu de dentro do card e passa a aparecer no canto quando o mouse está em cima, o que devolveu o espaço que faltava.',
        category: 'correcao',
      },
      {
        title: 'Em notebook de tela menor a lista voltava a uma por linha',
        description: 'Entre certas larguras de tela as duas listas ficavam lado a lado sem ter espaço para isso, e cada card ocupava a linha inteira. Agora elas só ficam lado a lado quando realmente cabem, e em nenhuma largura a tela volta a mostrar um card por linha.',
        category: 'correcao',
      },
      {
        title: 'Botão de criar categoria no mesmo tamanho dos outros',
        description: 'O botão tinha ficado mais baixo e com letra menor que os demais botões da tela, e colado no título. Agora tem o tamanho padrão e um respiro do título.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.24.64',
    date: '20 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Funcionário sai da equipe sem apagar o histórico',
        description: 'Ao remover um funcionário, o sistema agora o arquiva em vez de apagar o cadastro. Ele deixa de aparecer na lista ativa e sai das equipes e ordens de serviço em andamento, mas o histórico de ponto e os registros de serviços já concluídos continuam preservados.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.24.63',
    date: '19 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Categorias agora cabem de verdade duas a três por linha',
        description: 'A versão anterior prometia dois a três cards por linha no computador, mas na prática continuava um só. A conta da largura estava errada e a grade nunca quebrava. Agora quebra: duas por linha em notebook e três em monitor grande. Em telas menores e no celular nada mudou.',
        category: 'correcao',
      },
      {
        title: 'Título de grupo colado na categoria de cima',
        description: 'Os títulos como CSP (Custo do Serviço Prestado) ficavam mais perto da categoria acima do que da de baixo, e pareciam legenda dela. Agora a distância é igual dos dois lados.',
        category: 'correcao',
      },
      {
        title: 'Botão de criar categoria ao lado do título',
        description: 'O botão ficava na ponta direita da seção, longe do que ele cria, e se chamava só Nova. Agora fica colado no título de cada lista e se chama Nova categoria.',
        category: 'melhoria',
      },
      {
        title: 'Quem não foi liberado num funil não entra por brecha',
        description: 'No controle de quem pode ver cada funil do CRM havia uma exceção herdada: usuário que nunca teve permissões configuradas individualmente passava por cima da lista montada pelo gestor. A liberação do funil agora vale sem exceção. Nenhum acesso atual foi alterado.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.24.62',
    date: '19 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Categorias do sistema ficavam desalinhadas das outras',
        description: 'Categoria criada pelo sistema não pode ser reordenada, então não tinha a alça de arrastar, e por isso o ícone dela começava mais à esquerda que o das categorias comuns. Na grade, uma ficava torta ao lado da outra. Agora todas alinham no mesmo ponto.',
        category: 'correcao',
      },
      {
        title: 'Divisores de grupo com respiro',
        description: 'Os títulos dos grupos da DRE, como Impostos e Deduções, estavam colados nas categorias acima e abaixo, e pareciam legenda da categoria anterior em vez de separador. Agora têm espaço em volta.',
        category: 'melhoria',
      },
      {
        title: 'Entrada e Saída de volta lado a lado',
        description: 'As duas listas de categorias voltam a ficar lado a lado nas telas largas, com dois a três cards por linha em cada uma, então a página fica pela metade do tamanho. Em telas menores elas continuam uma embaixo da outra, e no celular continuam em linhas.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.24.61',
    date: '19 de setembro de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Subcategorias financeiras',
        description: 'Uma categoria agora pode ter subcategorias. Ao escolher uma categoria que tenha subcategorias, aparece um segundo campo para escolher qual. É opcional: quem usa só categorias não vê diferença nenhuma, e nenhuma das suas categorias atuais foi alterada ou renomeada.',
        category: 'recurso',
      },
      {
        title: 'Tela de Categorias cabe na tela',
        description: 'No computador, as categorias viraram uma grade de três a quatro por linha, em vez de uma lista comprida. Quem tem quarenta categorias deixa de rolar a página inteira para achar uma. No celular continua em linhas. Categoria com subcategorias abre ao clicar, e o card cresce sem empurrar os vizinhos.',
        category: 'melhoria',
      },
      {
        title: 'A DRE não conta valor duas vezes',
        description: 'Na DRE, a categoria com subcategorias mostra o subtotal quando recolhida e as linhas detalhadas quando aberta, sem nunca somar o mesmo valor duas vezes. Subcategoria que pertence a outro grupo da DRE aparece no grupo dela, identificada como subcategoria da categoria principal.',
        category: 'melhoria',
      },
      {
        title: 'Excluir a categoria principal não apaga as subcategorias',
        description: 'Se você excluir uma categoria que tem subcategorias, elas viram categorias comuns, com o nome e o histórico preservados. Nada do que já foi lançado se perde.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.24.60',
    date: '19 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Gerar cobrança de várias parcelas do contrato de uma vez',
        description: 'Na aba Financeiro do contrato, selecione as parcelas e gere as cobranças todas juntas. Antes era uma por vez, o que em um contrato de dois anos significava clicar vinte e quatro vezes. Vale para qualquer contrato, não só PMOC, e as cobranças aparecem no portal do cliente com o vencimento de cada parcela.',
        category: 'recurso',
      },
      {
        title: 'O cliente escolhe a forma de pagamento no link',
        description: 'As cobranças geradas em lote saem com a forma em aberto, então o cliente decide no próprio link se paga por Pix, boleto ou cartão, e pode escolher diferente a cada mês.',
        category: 'melhoria',
      },
      {
        title: 'O sistema avisa o que não foi cobrado, e por quê',
        description: 'Antes de gerar, a tela mostra quantas cobranças serão criadas, o valor total e o que ficou de fora, separando o que já foi recebido do que já tinha cobrança. No fim, diz quantas foram criadas e qual falhou. Parcela já paga ou já cobrada nunca é cobrada de novo.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.24.59',
    date: '19 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cobrança de contrato sem prazo para terminar',
        description: 'Ao criar o contrato, a cobrança pode ser marcada como sem prazo para terminar. O sistema cria pouco mais de dois anos de parcelas agora e vai criando as próximas sozinho, todo dia de madrugada, sem nunca despejar dez anos de uma vez no seu financeiro. A tela diz exatamente quantas parcelas cria e até quando, em vez de prometer infinito.',
        category: 'recurso',
      },
      {
        title: 'Contrato já criado agora tem por onde configurar a cobrança',
        description: 'A configuração de cobrança só existia no momento de criar o contrato. Quem não marcou na hora ficava sem parcela nenhuma e sem caminho para gerar depois. A aba Financeiro do contrato agora oferece configurar a cobrança a qualquer momento, com o primeiro vencimento já sugerido para a frente, para não criar um monte de parcelas vencidas de uma vez.',
        category: 'correcao',
      },
      {
        title: 'Alterar ou desligar a cobrança contínua',
        description: 'Um contrato com cobrança contínua mostra até quando as parcelas já foram criadas e permite alterar a frequência e o dia do vencimento, ou desligar a renovação automática. Alterar o dia vale para as próximas parcelas, as que já existem não são mexidas.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.24.57',
    date: '19 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Editar e excluir cobrança na ficha do cliente',
        description: 'Nas abas Financeiro e Cobranças de um cliente, agora dá para editar e excluir a cobrança sem precisar ir até a Central de Cobranças procurar a mesma linha. As regras são exatamente as mesmas dos dois lugares: cobrança paga ou estornada continua protegida.',
        category: 'recurso',
      },
      {
        title: 'Estorno aparecia onde não devia',
        description: 'Na ficha do cliente, a opção de estornar aparecia até para cobrança recebida em dinheiro e para cobrança sem registro no banco, situações em que o estorno não existe. A Central de Cobranças nunca ofereceu isso. Agora as duas telas seguem a mesma regra.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.24.55',
    date: '19 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cancelar assinatura recorrente avisa quando não dá certo',
        description: 'O cancelamento de assinatura recorrente podia dar a assinatura como cancelada mesmo sem conseguir encerrar no banco, e a cobrança automática continuava valendo. Agora, se o encerramento falhar, a assinatura não é dada como cancelada e você recebe o aviso, com a orientação de tentar de novo.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.24.54',
    date: '19 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Funil novo não aparecia vazio de propósito, aparecia sem colunas',
        description: 'Ao criar um segundo funil e cadastrar as etapas dele, o quadro não mostrava coluna nenhuma. O sistema trocava o quadro inteiro pela mensagem de que não havia oportunidades, e como todo funil novo começa sem nenhuma, você ficava sem colunas e sem lugar para arrastar o primeiro card. Agora as colunas aparecem vazias, prontas para receber.',
        category: 'correcao',
      },
      {
        title: 'Abas de funil no topo do CRM',
        description: 'O título do CRM passa a ser o nome do funil aberto, com os demais funis em abas ao lado e um botão de mais para criar. Cada aba tem um atalho de configuração, que reúne gerenciar etapas, quem pode ver o funil e torná-lo padrão. No celular as abas viram pílulas roláveis.',
        category: 'melhoria',
      },
      {
        title: 'Mover oportunidade de funil',
        description: 'O card agora pode ser movido para outro funil, não só para outra etapa. Só aparecem os funis que você tem permissão de ver, a oportunidade entra na primeira etapa do funil escolhido e a mudança fica registrada no histórico, dizendo de qual funil para qual.',
        category: 'recurso',
      },
      {
        title: 'Ações da tarefa direto na lista',
        description: 'Na aba Tarefas do CRM, cada linha ganhou concluir, editar e excluir sem precisar abrir a oportunidade. A linha também mostra o cliente e a data de vencimento, com a data em vermelho quando está atrasada.',
        category: 'melhoria',
      },
      {
        title: 'Gerenciar funis mais claro, e as ações voltaram a funcionar no celular',
        description: 'No gerenciamento de funis e de etapas, os botões de editar e excluir só apareciam ao passar o mouse, então no celular não havia como alcançá-los. Agora ficam sempre visíveis no toque. A lista também mostra quantas etapas e quantas oportunidades cada funil tem, avisa quando um funil está sem etapas, e criar um funil já abre ele.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.24.53',
    date: '19 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cancelar assinatura de Pix Automático agora encerra a autorização de verdade',
        description: 'Ao cancelar uma assinatura de Pix Automático, o sistema marcava como cancelada aqui mas não encerrava a autorização no banco do cliente, que continuava valendo e podia voltar a debitar. Agora a autorização é encerrada primeiro e, se isso falhar, a assinatura não é dada como cancelada e você é avisado. Vale também para o cancelamento em massa.',
        category: 'seguranca',
      },
      {
        title: 'Arquivar assinatura cancelada',
        description: 'Assinatura cancelada agora pode ser arquivada para sair da lista, com uma aba para ver as arquivadas e trazer de volta. Assinatura cujo Pix Automático ainda está autorizado não pode ser arquivada: nesse caso aparece a ação de cancelar de novo, para não esconder justamente o que ainda pode gerar cobrança.',
        category: 'recurso',
      },
      {
        title: 'Avisos do banco que falhavam em silêncio',
        description: 'Quando o banco enviava um aviso de pagamento, estorno ou cobrança vencida, havia casos em que a atualização falhava e mesmo assim o aviso era dado como processado. Um estorno nessa situação deixaria a cobrança marcada como recebida. Agora toda falha é detectada e o aviso é reprocessado.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.24.52',
    date: '19 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Categoria e centro de custo somiam no Pix Automático',
        description: 'Ao criar uma assinatura no Pix Automático, os campos de categoria e centro de custo desapareciam, e o que você tinha preenchido antes era descartado sem aviso. Os dois campos agora aparecem em todas as formas de pagamento e são gravados de verdade.',
        category: 'correcao',
      },
      {
        title: 'Número de cobranças da assinatura agora tem limite',
        description: 'A duração limitada aceitava qualquer número de cobranças. Agora vale o mesmo teto do resto do sistema, cento e vinte, que é dez anos de mensalidade. E escolher duração limitada sem informar a quantidade deixou de criar uma assinatura sem fim sem você pedir.',
        category: 'correcao',
      },
      {
        title: 'Resumo da assinatura mostra quanto cai por cobrança',
        description: 'O modal de nova assinatura ganhou o mesmo resumo da cobrança avulsa: quanto entra na sua conta a cada cobrança, já com a taxa, e quanto o cliente paga com desconto ou em atraso. Fica escrito que os valores são de uma cobrança, não o total da assinatura, e quando a assinatura tem fim o total também aparece.',
        category: 'recurso',
      },
      {
        title: 'Multa em reais também na assinatura',
        description: 'A multa por atraso da assinatura, que só aceitava porcentagem, agora aceita valor fixo em reais, igual à cobrança avulsa.',
        category: 'recurso',
      },
      {
        title: 'Assinaturas canceladas não deixam mais a tela com cara de vazia',
        description: 'Assinatura cancelada não tem ação disponível, e uma tela só com canceladas parecia não ter nada para fazer. Agora elas ficam ocultas por padrão, com um botão para mostrar, e a tela vazia explica se você ainda não tem assinaturas ou se todas foram canceladas.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.24.51',
    date: '19 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Multa da cobrança pode ser um valor fixo em reais',
        description: 'Ao gerar uma cobrança, a multa por atraso deixou de ser só porcentagem: você escolhe entre por cento e reais. Os juros continuam sendo ao mês, em porcentagem, porque é assim que a cobrança online trabalha.',
        category: 'recurso',
      },
      {
        title: 'O resumo mostra quanto o cliente vai pagar',
        description: 'No resumo da cobrança, além do quanto sobra para você, agora aparece quanto o cliente paga se quitar até o vencimento com desconto, e quanto pagaria em atraso, com multa e juros. O cenário de atraso usa trinta dias, e isso fica escrito na tela. Cada linha só aparece se você tiver configurado aquele encargo.',
        category: 'melhoria',
      },
      {
        title: 'Buscar em Contas a pagar e a receber não deixa mais você no escuro',
        description: 'Ao procurar um cliente na aba errada, a tela dizia apenas que nada foi encontrado, mesmo existindo lançamentos do outro lado. Agora ela avisa quantos resultados existem na outra aba e leva você até lá com um clique.',
        category: 'melhoria',
      },
      {
        title: 'Aprovação de orçamento por link usa a categoria renomeada',
        description: 'Quando o cliente aprova um orçamento pelo link público e o sistema lança a receita, ele passa a usar o nome atual da sua categoria de venda de serviço. Antes usava o nome original, então quem tivesse renomeado veria o lançamento cair numa categoria antiga.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.24.50',
    date: '19 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Observações da oportunidade salvam sozinhas',
        description: 'No CRM, o campo de observações da oportunidade ficou sempre editável: você digita e ele salva sozinho, mostrando "Salvando" e depois "Salvo". Não precisa mais entrar no modo de edição. Se o salvamento falhar, o que você escreveu continua na tela e o aviso aparece.',
        category: 'melhoria',
      },
      {
        title: 'Mudança de etapa fica registrada no histórico',
        description: 'Ao arrastar o card para outra etapa do funil, ou trocar a etapa por qualquer outro caminho, a oportunidade passa a registrar no histórico de qual etapa para qual, quem fez e quando. Soltar o card na mesma coluna não gera registro.',
        category: 'recurso',
      },
      {
        title: 'Buscar tarefa pelo cliente ou pelo telefone',
        description: 'Na aba Tarefas do CRM, a busca agora encontra também pelo nome do cliente, pelo telefone e pela descrição, além do nome da tarefa. E clicar numa tarefa abre a oportunidade já na aba Tarefas, em vez de cair nos detalhes.',
        category: 'melhoria',
      },
      {
        title: 'Botões do CRM com o nome à mostra',
        description: 'Gerenciar etapas, gerenciar funis e configurar webhooks eram três botões só de ícone, e não dava para saber o que cada um fazia sem clicar. Agora mostram o nome no computador.',
        category: 'melhoria',
      },
      {
        title: 'Faturamento recorrente mais fácil de achar no contrato',
        description: 'O botão para ativar a cobrança recorrente do contrato estava dentro de um bloco no fim da aba Financeiro, onde quase ninguém chegava. Agora fica no topo, ao lado de Nova receita. O bloco completo continua aparecendo quando já existe uma assinatura.',
        category: 'melhoria',
      },
      {
        title: 'Formulário público de cadastro parou de expor dados da empresa',
        description: 'O formulário público de captação de clientes enviava para o navegador dados da sua empresa que não tinham nada a ver com o formulário, entre eles documento, contato e endereço. Agora ele recebe apenas o necessário para exibir sua marca.',
        category: 'seguranca',
      },
      {
        title: 'O link público de ordem de serviço mostra só o que deve',
        description: 'O link público de OS enviava para o navegador campos internos que não aparecem na tela, incluindo valores de mão de obra e de peças. Agora envia apenas o que o relatório usa. Tarefas internas também deixaram de ser acessíveis por esse link.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.24.49',
    date: '19 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Tarefas internas não aparecem mais no Portal do Cliente',
        description: 'As tarefas da sua equipe ficam na mesma lista das ordens de serviço, e por isso apareciam para o cliente dentro do portal dele, junto das ordens. Agora só ordens de serviço aparecem lá. Seus recados internos voltam a ser internos.',
        category: 'seguranca',
      },
      {
        title: 'Agora dá para renomear as categorias que o sistema cria',
        description: 'As categorias de venda de serviço e de tarifas vinham travadas porque os lançamentos automáticos dependiam do nome delas. Agora você pode renomear, e todo o histórico já lançado acompanha o nome novo. O tipo e o grupo da DRE continuam travados, porque mudá-los quebraria seus relatórios.',
        category: 'melhoria',
      },
      {
        title: 'A DRE mostra todas as linhas, mesmo zeradas',
        description: 'Impostos e Deduções e Custo do Serviço Prestado desapareciam da DRE quando não tinham lançamento no período, e dava a impressão de que o relatório não tinha essas linhas. Agora elas continuam na tela, zeradas, explicando que não houve movimento no período.',
        category: 'melhoria',
      },
      {
        title: 'Abrir uma categoria da DRE com um único centro de custo',
        description: 'Categoria com um centro de custo só não abria, então o nome do centro não aparecia em lugar nenhum: você via o valor sem saber a qual obra pertencia. Agora abre e mostra.',
        category: 'correcao',
      },
      {
        title: 'Centro de custo saiu de "Mais detalhes"',
        description: 'No lançamento, o centro de custo agora fica logo abaixo da categoria, porque as duas respondem à mesma pergunta. Escondido dentro de "Mais detalhes", quase ninguém achava o campo.',
        category: 'melhoria',
      },
      {
        title: 'Nova cobrança: vencimento e competência explicados',
        description: 'Abaixo do vencimento, o sistema agora explica que aquela é a data em que o cliente deve pagar, e que na DRE por competência a receita entra na data de hoje, quando a venda está sendo registrada. Eram duas datas diferentes sem nenhuma explicação.',
        category: 'melhoria',
      },
      {
        title: 'Nova cobrança: avançar pelas etapas',
        description: 'O botão de gerar aparecia já na primeira aba e muita gente gerava a cobrança sem saber que existiam as abas de Pagamento, Encargos e Financeiro. Agora o botão principal leva para a próxima etapa, e quem não precisa do resto usa o atalho de gerar agora.',
        category: 'melhoria',
      },
      {
        title: 'Probabilidade da oportunidade aceita só de 0 a 100',
        description: 'No cadastro de oportunidade era possível digitar uma probabilidade acima de 100 por cento, e apagar o último dígito fazia o valor voltar sozinho para 50, sem deixar você digitar outro. Os dois problemas foram corrigidos.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.24.48',
    date: '19 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Venda parcelada já recebida respeita a data que você informou',
        description: 'Ao lançar uma venda parcelada e marcar que já recebeu, a data de recebimento que você digita passa a valer de verdade na primeira parcela. Antes o sistema usava a data do lançamento no lugar dela, e como é a data do recebimento que define o mês no regime de caixa, o dinheiro podia aparecer no mês errado na DRE.',
        category: 'correcao',
      },
      {
        title: 'O lançamento parcelado agora explica o que vai acontecer',
        description: 'Com o parcelamento escolhido, o formulário mostra o primeiro e o último vencimento. E se você marcar que já recebeu ou já pagou, ele diz exatamente o que fica quitado: a primeira parcela, com valor e data, e quantas continuam em aberto. Antes isso acontecia sem aviso e dava a impressão de que a venda inteira entrava como recebida.',
        category: 'melhoria',
      },
      {
        title: 'Filtro de período no canto direito da tela',
        description: 'O filtro de período saiu do canto esquerdo, onde passava despercebido, e foi para a direita, na mesma linha do título. Vale no Financeiro, nas Ordens de Serviço, na Satisfação do Cliente e no Relatório de OS.',
        category: 'melhoria',
      },
      {
        title: 'Criar na hora virou botão em todos os campos',
        description: 'Centro de custo, conta, tipo de serviço e grupo de material agora têm o mesmo botão de mais ao lado do campo que cliente e fornecedor já tinham, em vez de uma opção escondida no meio da lista. O que você digitou na busca já vai preenchido no cadastro rápido.',
        category: 'melhoria',
      },
      {
        title: 'Campos de conta mostram o banco',
        description: 'Os campos de escolher conta passam a mostrar o logo do banco e a cor da conta, como no restante do sistema. Você também pode procurar a conta pelo nome do banco, mesmo que tenha cadastrado com outro nome.',
        category: 'melhoria',
      },
      {
        title: 'DRE: a quebra por centro de custo vem do maior para o menor',
        description: 'Ao abrir uma categoria da DRE, os centros de custo aparecem ordenados pelo valor, do maior para o menor, em vez de por ordem alfabética. Assim o centro que mais pesou fica na primeira linha.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.24.47',
    date: '19 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Corrigir o valor da receita ao ganhar a oportunidade',
        description: 'Quando você move a oportunidade para o estágio de ganho, o sistema oferece lançar a receita. O valor agora é um campo editável ali mesmo: vem preenchido com o valor estimado da oportunidade e você corrige se o cliente fechou por outro. Antes o valor aparecia fixo e só dava para mudar na tela seguinte, o que passava a impressão de que seria lançado errado.',
        category: 'melhoria',
      },
      {
        title: 'Categorias de despesa separadas por seção',
        description: 'No lançamento, a lista de categorias de despesa agora vem dividida em Impostos, CSP, Despesas operacionais e Outros, com divisória entre as seções, na mesma ordem da sua DRE. Era uma lista alfabética corrida, em que achar a categoria certa entre dezenas dava trabalho. Quem ainda não classificou as categorias continua vendo a lista simples.',
        category: 'melhoria',
      },
      {
        title: 'Calendário do sistema nos campos de data do lançamento',
        description: 'A data do lançamento e a data do recebimento passam a abrir o calendário do sistema, no tema do seu painel e no seu idioma. Antes abria o calendário do próprio navegador, com visual diferente em cada computador.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.24.46',
    date: '19 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Buscar no funil do CRM não exige mais rolar atrás do card',
        description: 'Ao buscar um cliente no funil, agora ficam na tela só as etapas que têm resultado. Antes, todas as etapas continuavam aparecendo vazias e a oportunidade encontrada podia ficar na oitava coluna, escondida fora da tela. Uma linha acima do funil avisa quantas etapas foram escondidas, e o botão "Mostrar todas" traz elas de volta sem apagar a busca, para quando você quiser arrastar o card para outra etapa.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.24.45',
    date: '19 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Achar o cliente pelo telefone, em qualquer tela',
        description: 'Quando você só tem o número do WhatsApp na mão, agora é só digitar. A busca encontra o cliente no CRM, na lista de Clientes, nas Ordens de Serviço, nos Orçamentos, nos Contratos, no PMOC, nas Cobranças e em todo campo de escolher cliente. Tanto faz digitar com parêntese e traço ou só os números. Buscar por CPF ou CNPJ também parou de exigir a pontuação exata.',
        category: 'recurso',
      },
      {
        title: 'A busca agora perdoa acento, ordem e nome do meio',
        description: 'Procurar por "Helio" encontra "Hélio", e procurar por "Marcos Braga" encontra "Marcos Antônio Moraes Braga", mesmo sem digitar o nome do meio. A ordem das palavras também deixou de importar. Antes, a busca só achava quem você digitasse exatamente igual ao cadastro.',
        category: 'melhoria',
      },
      {
        title: 'Mais campos entram na busca de cada tela',
        description: 'Equipamento agora também é encontrado pelo número de série e pela identificação, funcionário pelo cargo e pela matrícula, e material pelo código. A mesma forma de buscar passou a valer em todas as telas do sistema, então o que funciona em uma funciona na outra.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.24.44',
    date: '18 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cobrar uma parcela do contrato pela internet',
        description: 'Na aba Financeiro do contrato, cada parcela agora tem a ação "Cobrar online". O sistema gera a cobrança e a envia ao cliente sem criar um lançamento novo: quando o cliente paga, a própria parcela é baixada. Parcela que já foi cobrada mostra "Ver cobrança" em vez de gerar outra, parcela paga não oferece a ação, e parcela com recebimento parcial explica na linha por que não pode.',
        category: 'recurso',
      },
      {
        title: 'Conta de recebimento escolhida já na criação do contrato',
        description: 'O cadastro de contrato ganhou uma etapa Financeiro, onde você escolhe a conta que vai receber e a categoria. Assim as parcelas nascem com esse vínculo, em vez de precisarem do ajuste em massa depois.',
        category: 'melhoria',
      },
      {
        title: 'O valor cobrado não pode mais divergir do valor da parcela',
        description: 'Enquanto existir uma cobrança gerada, o valor da parcela fica travado, e o valor da cobrança também. Sem isso, cobrar um valor diferente do que está na parcela daria a parcela inteira como quitada quando o cliente pagasse, e a diferença sumiria da sua receita. Para mudar o valor, cancele a cobrança e gere outra. Vencimento e descrição continuam editáveis.',
        category: 'seguranca',
      },
      {
        title: 'Cancelar uma cobrança nunca apaga a parcela do contrato',
        description: 'Ao remover uma cobrança online, a parcela do contrato permanece no Financeiro e volta a poder ser cobrada. O aviso gravado no lançamento agora explica o motivo certo em cada caso, em vez de dizer que havia pagamento quando não havia.',
        category: 'correcao',
      },
      {
        title: 'Custo dos produtos vendidos agora se chama CSP',
        description: 'As categorias que começavam com CMV passaram a se chamar CSP, junto com os lançamentos que usavam esse nome, para o relatório continuar somando tudo no mesmo lugar. Categorias criadas por você não foram alteradas.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.24.43',
    date: '18 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Montar a lista de materiais do orçamento ficou muito mais rápido',
        description: 'Agora existe um botão "Adicionar materiais" que abre a busca já pronta para digitar, com o teclado subindo sozinho. Você digita parte do nome, do código ou da categoria, e cada material da lista aparece com a quantidade do lado. Dá para marcar vários de uma vez, com a quantidade de cada um, e incluir tudo no orçamento com um toque só. Antes era preciso repetir a busca inteira para cada item, o que atrapalhava quem monta orçamento pelo celular durante a visita.',
        category: 'melhoria',
      },
      {
        title: 'Quantidade de material aceita valor quebrado',
        description: 'Materiais vendidos por medida agora podem ser lançados como 2,5 metros ou 0,5 quilo. Antes o campo só aceitava número inteiro. A unidade de cada material aparece na busca e na lista, para não ter dúvida na hora de digitar.',
        category: 'correcao',
      },
      {
        title: 'Lista de materiais do orçamento refeita para o celular',
        description: 'Em telas pequenas os materiais já incluídos viram cartões, com nome, quantidade e preço legíveis, em vez de uma tabela espremida que cortava o nome do item. A observação de cada material agora fica recolhida e só aparece quando você pede.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.24.42',
    date: '17 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Campos de valor não aceitavam a vírgula enquanto você digitava',
        description: 'Ao digitar um valor como 17,99 no cadastro de material, na requisição de compra, na importação de nota fiscal, nos custos do serviço ou no cálculo de mão de obra, a vírgula era ignorada no meio da digitação e o valor acabava salvo como 1799. Só funcionava se você voltasse depois para colocar a vírgula no meio do número já digitado. Agora dá para digitar naturalmente, e apagar o campo deixa ele vazio em vez de travar em zero.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.24.41',
    date: '19 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'A visão de Lista da Agenda voltava sozinha para o Calendário',
        description: 'Ao trocar a Agenda para o modo Lista, ela mostrava a lista por um instante e voltava sozinha para o calendário, como se o clique não tivesse acontecido. O motivo era a sua preferência sendo lida de novo do servidor logo depois de ser gravada, e o valor antigo atropelava a escolha que você tinha acabado de fazer. Agora a Lista fica.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.24.40',
    date: '19 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Nova permissão: Gerenciar Tarefas',
        description: 'Em Configurações, as permissões ganharam "Gerenciar Tarefas". Quem tem essa permissão enxerga as tarefas de todo mundo. Quem não tem passa a ver apenas as tarefas em que é responsável, em que é o técnico, que criou, ou que são da equipe dele. Isso vale na Agenda e na aba de Tarefas do CRM, com a mesma regra nos dois lugares. Ordens de serviço não mudam em nada.',
        category: 'recurso',
      },
      {
        title: 'Quem já tinha Ver Toda a Agenda não perde nada',
        description: 'Quem já usa a permissão "Ver Toda a Agenda" continua enxergando todas as tarefas do calendário, exatamente como antes. A permissão nova só é necessária para as tarefas criadas dentro de uma oportunidade do CRM que você escolheu não mostrar na Agenda.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.24.39',
    date: '17 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Pagamento de cobrança online não some mais do Financeiro',
        description: 'Se o lançamento a receber de uma cobrança online fosse apagado, por exemplo ao zerar as movimentações ou ao excluir a linha pela tela, a cobrança continuava valendo no gateway mas ficava sem espelho aqui. Quando o cliente pagasse, o dinheiro entrava e não aparecia em lugar nenhum. Agora, ao confirmar o pagamento, o sistema recria o lançamento sozinho, com uma observação explicando por que ele reapareceu. E se você tinha desmarcado a opção de lançar aquela cobrança no Financeiro, ela continua não sendo lançada: essa escolha passou a ser guardada.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.24.38',
    date: '19 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Tarefas dentro da oportunidade do CRM',
        description: 'Cada oportunidade do funil ganhou uma aba de Tarefas. Dá para criar, concluir e excluir tarefas do negócio, e cada tarefa tem o responsável dela, que não precisa ser o mesmo vendedor do card. Na hora de criar, um marcador decide se aquela tarefa também aparece na Agenda e em que data. Se ela se repete, o card mostra só a próxima, para não virar uma lista de doze linhas iguais.',
        category: 'recurso',
      },
      {
        title: 'Aba de Tarefas na tela do CRM',
        description: 'Além do funil, a tela do CRM tem agora uma aba com todas as tarefas ligadas a oportunidades, em lista, com busca e filtro por responsável. As vencidas aparecem primeiro, e clicar em uma delas abre a oportunidade de origem. A lista mostra as tarefas de todos os funis, porque afazer atrasado não pode sumir só porque você trocou de funil.',
        category: 'recurso',
      },
      {
        title: 'A Agenda agora também pode ser vista em lista',
        description: 'Um botão alterna entre Calendário e Lista. Na lista, os compromissos do período aparecem em sequência, com os atrasados no topo, sem a grade do calendário. Os filtros e o período continuam sendo os mesmos dos dois lados, e a sua escolha fica guardada para a próxima vez, separadamente no computador e no celular.',
        category: 'recurso',
      },
      {
        title: 'Filtrar a Agenda entre tarefas e ordens de serviço',
        description: 'Os filtros da Agenda ganharam a opção de mostrar só tarefas, só ordens de serviço, ou as duas coisas. Vale no calendário e na lista, no computador e no celular.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.24.37',
    date: '18 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Escolher quem pode ver cada funil do CRM',
        description: 'Em Gerenciar Funis, cada funil ganhou a opção "Quem pode ver". Por padrão todo funil fica aberto para a empresa inteira, e é isso que continua valendo em todos os funis de hoje. Assim que você seleciona alguém, o funil passa a ser restrito: só as pessoas escolhidas, mais quem tem a permissão de Gerenciar CRM, enxergam o funil, as etapas e as oportunidades dele.',
        category: 'recurso',
      },
      {
        title: 'Aviso antes de restringir um funil',
        description: 'Restringir um funil pode tirar da tela de um vendedor oportunidades pelas quais ele é responsável. Por isso, antes de confirmar, o sistema mostra quantas pessoas vão deixar de ver o funil e quantas oportunidades delas somem junto. Só depois de você confirmar a mudança é aplicada.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.24.36',
    date: '17 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Fornecedores ganharam lugar próprio, com o histórico de gastos',
        description: 'Os fornecedores só podiam ser acessados por um botão escondido dentro de Compras, no Estoque. Agora existe uma aba Fornecedores na tela de Clientes, com busca, cadastro e edição. E a ficha de cada fornecedor mostra tudo o que já foi gasto com ele, com o total. Ao excluir um fornecedor, o sistema avisa o que será apagado junto: os lançamentos financeiros sobrevivem e só perdem o vínculo, mas as cotações de compra dele são apagadas.',
        category: 'recurso',
      },
      {
        title: 'Centro de custo nos lugares onde ainda faltava',
        description: 'O centro de custo já existia, mas não aparecia em várias telas. Agora ele está na nova cobrança, na nova assinatura, na receita lançada a partir de um contrato, e no pagamento de salário e de vale do funcionário. O arquivo exportado das movimentações também ganhou a coluna, com o nome do centro de custo e não o código. Na transferência entre contas ele continua não aparecendo de propósito: as duas pernas da transferência se anulam e poluiriam o relatório.',
        category: 'melhoria',
      },
      {
        title: 'Venda parcelada no cartão deixa de ser dada como recebida na primeira parcela',
        description: 'Quando uma cobrança parcelada no cartão tinha a primeira parcela confirmada, o sistema marcava a venda inteira como recebida e mostrava a etiqueta "Paga" para você. Agora cada parcela confirmada é registrada como um recebimento próprio, com a tarifa daquela parcela, e a cobrança só fica marcada como paga quando a última entra.',
        category: 'correcao',
      },
      {
        title: 'No DRE, "CMV" virou "Custo dos Serviços Prestados"',
        description: 'A linha de custo do DRE se chamava CMV, que é Custo da Mercadoria Vendida, um termo de comércio. Para uma empresa de serviço, o nome certo é Custo dos Serviços Prestados, ou CSP. Além de ficar mais claro que aquela linha é custo e não despesa, o relatório exportado usava uma terceira sigla diferente da tela. Agora os dois dizem a mesma coisa.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.24.35',
    date: '17 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Todo o sistema passou a usar o fuso horário da sua empresa',
        description: 'O horário de Brasília estava fixo em dezenas de pontos do sistema. Para empresa em outro fuso, como Mato Grosso, Amazonas ou Acre, isso deslocava datas em recibo, relatório, filtro de período, tarefa e aviso. Agora tudo segue o fuso que está em Configurações, na aba Regional. Para empresas em São Paulo nada muda, e conferimos isso comparando o resultado antigo com o novo minuto a minuto ao longo de um ano inteiro.',
        category: 'correcao',
      },
      {
        title: 'Nota fiscal emitida à noite deixou de sair no mês seguinte',
        description: 'Quando a nota era emitida depois das 21h e o mês de competência não era preenchido à mão, o sistema usava a data de um fuso internacional e a nota podia sair com o mês fiscal do dia seguinte. Isso valia até para empresas em São Paulo. Agora a competência sai sempre do dia da sua empresa.',
        category: 'correcao',
      },
      {
        title: 'Data de pagamento não pula mais de mês',
        description: 'Pagamento de folha, vale, recebimento e ajuste de saldo confirmados no fim da noite podiam ser gravados com a data do dia seguinte. No último dia do mês, isso jogava o valor para o mês seguinte no seu relatório de resultado. O botão de pagar fatura de cartão também passou a respeitar o dia certo.',
        category: 'correcao',
      },
      {
        title: 'Documentos do PMOC com a data correta',
        description: 'Dossiê, cronograma, planilha, termo de responsabilidade técnica e certificado podiam sair com a data do dia seguinte quando gerados à noite, inclusive em São Paulo. A data de validade dos documentos também era calculada errada, e um documento podia aparecer como vencido antes do fim do dia. Tudo corrigido, e os arquivos já gerados foram atualizados para não servirem versão antiga.',
        category: 'correcao',
      },
      {
        title: 'Ordem de serviço do PMOC deixou de cair em data errada no fim do mês',
        description: 'Um contrato ancorado no dia 31 com repetição mensal gerava a próxima ordem em 3 de março em vez de 28 de fevereiro. Agora, quando o mês seguinte não tem aquele dia, a ordem cai no último dia do mês.',
        category: 'correcao',
      },
      {
        title: 'Recibo do funcionário e carimbo de assinatura com o horário certo',
        description: 'O recibo de pagamento e o carimbo que registra data e hora da assinatura da ordem de serviço usavam o horário de Brasília fixo. Agora usam o horário da sua empresa.',
        category: 'melhoria',
      },
      {
        title: 'Tarefas e avisos deixaram de virar o dia mais cedo',
        description: 'Para empresa fora do horário de Brasília, uma tarefa aparecia como atrasada cerca de uma hora antes da hora certa, o lembrete diário reiniciava cedo e os avisos ficavam agrupados no dia errado. Corrigido.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.24.34',
    date: '18 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Vários funis de vendas na mesma empresa',
        description: 'Até agora o CRM tinha um funil só. Agora dá para criar quantos precisar, por exemplo um para venda nova e outro para manutenção, cada um com as suas próprias etapas e oportunidades. Um seletor no topo da tela troca de funil, e a escolha fica guardada para a próxima vez que você entrar. Quem usa um funil só não vê nada diferente: o seletor nem aparece.',
        category: 'recurso',
      },
      {
        title: 'Mover uma oportunidade de um funil para outro',
        description: 'Ao trocar a etapa de uma oportunidade, a lista agora vem separada por funil, com o nome de cada um em cima das suas etapas. Escolher uma etapa de outro funil move o negócio para lá, e a tela avisa isso antes de você confirmar.',
        category: 'recurso',
      },
      {
        title: 'Proteção ao excluir um funil',
        description: 'Um funil que ainda tem etapas ou oportunidades dentro não pode ser excluído, e o sistema explica o porquê em vez de dar erro. Assim ninguém apaga negócio em andamento sem perceber.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.24.33',
    date: '17 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Ponto em grupo: um tablet para o time inteiro bater ponto',
        description: 'Antes cada funcionário precisava do próprio link para registrar o ponto pelo celular. Agora dá para deixar um tablet fixo na empresa mostrando a lista do time, e cada pessoa bate o próprio ponto tocando no seu nome. A tela mostra quem já chegou, quem está em intervalo e quem ainda não bateu, tem busca por nome e volta sozinha para a lista depois de cada registro. O link do tablet fica na tela de Funcionários, com QR Code para imprimir e colar na parede.',
        category: 'recurso',
      },
      {
        title: 'PIN por funcionário para proteger a batida no tablet',
        description: 'Como o tablet é compartilhado, cada funcionário pode ter um PIN de 4 ou 6 dígitos. Sem o PIN correto ninguém consegue registrar ponto no lugar de outra pessoa, e depois de várias tentativas erradas o acesso trava por um tempo. O PIN é opcional e você define na ficha do funcionário, em Pagamento.',
        category: 'seguranca',
      },
      {
        title: 'O ponto passou a seguir o fuso horário da sua empresa',
        description: 'O horário de Brasília estava fixo no ponto. Para empresa em outro fuso, como Mato Grosso ou Acre, toda batida aparecia adiantada e os registros perto da meia-noite caíam no dia seguinte, bagunçando o espelho e o fechamento do mês. Agora o ponto usa o fuso que está em Configurações, na aba Regional. Isso vale para a batida pelo celular, para o tablet, para o lançamento manual feito pelo administrador e para a planilha do espelho. Para empresas em São Paulo nada muda.',
        category: 'correcao',
      },
      {
        title: 'Logo da empresa deixou de sair esticado na foto do ponto',
        description: 'A foto tirada na hora da batida recebe um carimbo com o logo da empresa. O logo estava sendo encaixado à força num quadrado, então quem tem logo mais largo que alto via a marca espremida. Agora o logo mantém a proporção original.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.24.32',
    date: '18 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Mais de um vendedor responsável pela mesma oportunidade',
        description: 'Antes cada oportunidade tinha um responsável só. Agora dá para colocar vários, com as fotos aparecendo no card do funil. O primeiro que você escolhe é o responsável principal, que é quem continua valendo para os filtros, os relatórios e a comissão. Quem já usa o CRM não perde nada: o responsável atual de cada oportunidade virou o principal automaticamente.',
        category: 'recurso',
      },
      {
        title: 'Cada vendedor vê as oportunidades dele',
        description: 'O funil mostrava todas as oportunidades da empresa para qualquer pessoa com acesso à tela. Agora cada um vê apenas aquelas em que é responsável, co-responsável ou foi quem cadastrou, e os totais no topo passam a refletir isso. Quem tem a permissão "Gerenciar CRM" continua enxergando o funil inteiro, e empresas que ainda não usam o controle de permissões não mudam em nada.',
        category: 'recurso',
      },
      {
        title: 'Lead que chega sozinho agora tem uma fila',
        description: 'Quando um contato entra pelo formulário de captação do site, ele chega sem dono. Esse tipo de oportunidade aparece marcada como "Sem responsável" para todo mundo da empresa, com um botão para assumir. Quem assumir vira o responsável e a oportunidade sai da fila dos colegas. Também dá para filtrar só as que estão sem responsável, para ninguém deixar contato parado.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.24.31',
    date: '17 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Valor colado com ponto de milhar não vira mais centavos',
        description: 'Ao copiar um valor como R$ 4.550 e colar num campo do sistema, ele era gravado como R$ 4,55, mil vezes menor, sem nenhum aviso. Um contrato chegou a ficar com 72 parcelas de R$ 4,55. A causa era o ponto sendo lido como vírgula decimal. Agora o sistema entende a notação brasileira ao colar, em todos os campos de dinheiro: financeiro, contas a pagar e receber, contratos, orçamentos, CRM, custos de ordem de serviço, folha e painel administrativo. Digitar continua funcionando exatamente como antes.',
        category: 'correcao',
      },
      {
        title: 'Cartão de crédito aparece só onde faz sentido',
        description: 'Ao registrar um recebimento, os cartões de crédito apareciam como opção de conta, o que não faz sentido: dinheiro não entra num cartão. E ao lançar uma despesa no cartão, o cartão não aparecia na lista, então não dava para dizer em qual cartão a compra foi feita e ela nunca chegava na fatura. Os dois lados foram corrigidos, aqui e também ao aprovar um orçamento.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.24.30',
    date: '17 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Ganhou a venda, o sistema já oferece lançar a receita',
        description: 'Ao mover uma oportunidade para uma coluna de ganho, seja arrastando no funil ou trocando o estágio pelo próprio negócio, aparece o convite para lançar a receita daquele cliente, já com o valor da oportunidade preenchido. É um convite, não uma obrigação: dá para fechar e a venda continua ganha. E o sistema não oferece duas vezes para a mesma oportunidade, então não tem risco de lançar a receita repetida.',
        category: 'recurso',
      },
      {
        title: 'Transformar a oportunidade em ordem de serviço ou tarefa',
        description: 'Ao abrir uma oportunidade no funil, agora existem os botões de criar ordem de serviço e criar tarefa, já com o cliente, o título e o responsável preenchidos. Antes era preciso sair do CRM, ir para outra tela e digitar tudo de novo.',
        category: 'recurso',
      },
      {
        title: 'Criar oportunidade pelo cliente abre o formulário completo',
        description: 'A ação de criar oportunidade a partir do cliente abria uma versão reduzida, que jogava o negócio sempre na primeira coluna do funil. Agora ela abre o mesmo formulário do CRM, onde dá para escolher a coluna de destino, a origem, o vendedor responsável e a probabilidade. O cliente já vem preenchido e fica travado, para não trocar sem querer.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.24.29',
    date: '17 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Corrigida a tarifa cobrada a mais em venda parcelada no cartão',
        description: 'Quando uma cobrança era parcelada no cartão, o sistema comparava o valor líquido de UMA parcela com o valor total da venda e registrava a diferença como tarifa. Numa venda de R$ 3.133,00 em 10x, isso lançou R$ 2.829,10 de tarifa, quase 90% da venda, derrubando a receita líquida no relatório. Agora o sistema reconhece que o aviso é de uma parcela e não inventa mais tarifa nenhuma nesse caso. Quem já tinha um lançamento errado assim foi corrigido.',
        category: 'correcao',
      },
      {
        title: 'Cobrança recebida voltou a aparecer no Regime de Caixa',
        description: 'Uma cobrança paga aparecia no relatório por Competência e sumia por completo do Regime de Caixa. O motivo: a baixa preenchia o campo de "valor já recebido" sem registrar o recebimento correspondente, e a conta do relatório resultava em zero, fazendo a linha desaparecer. Corrigido nos dois lados: a baixa parou de preencher esse campo indevidamente, e o relatório passou a exigir o registro de recebimento antes de descontar qualquer coisa.',
        category: 'correcao',
      },
      {
        title: 'Não dá mais para registrar um pagamento com data futura',
        description: 'Era possível marcar uma conta como paga escolhendo uma data que ainda não chegou, e esse dinheiro aparecia como realizado no Regime de Caixa num mês que ainda não aconteceu. Agora a data de pagamento vai no máximo até hoje, em todas as telas: no lançamento com "Já foi pago", no "Confirmar pagamento" e no "Confirmar recebimento". Lançamentos antigos com data futura continuam abrindo normalmente, com um aviso, e só bloqueiam se você tentar trocar por outra data futura. Além disso, o Regime de Caixa passou a ignorar qualquer data que ainda não chegou.',
        category: 'correcao',
      },
      {
        title: 'O formulário de lançamento ficou mais fácil de entender',
        description: 'A tela de nova receita ou despesa era uma lista longa e sem divisões. Agora está organizada em quatro partes: O que é, Dinheiro, Mais detalhes e Parcelas, sendo as duas últimas recolhidas. E as duas datas ganharam nome e explicação: "Data do lançamento" é quando a venda, a compra ou o serviço aconteceu, e conta no relatório por Competência; "Data do pagamento" é quando o dinheiro realmente saiu ou entrou da conta, e conta no Regime de Caixa. Vale também na tela de contas a pagar e receber.',
        category: 'melhoria',
      },
      {
        title: 'O DRE mostra a cor e o ícone de cada categoria, e abre por centro de custo',
        description: 'Ao abrir um grupo do DRE, cada categoria aparecia com uma bolinha cinza, mesmo tendo cor e ícone cadastrados. Agora aparece do mesmo jeito que na tela de categorias. E as categorias passaram a abrir mais um nível: clicando em uma delas, você vê quanto foi para cada centro de custo, com os lançamentos sem centro de custo aparecendo separados para a soma sempre fechar.',
        category: 'melhoria',
      },
      {
        title: 'A legenda da agenda não empurra mais o calendário',
        description: 'Em empresas com muitos tipos de serviço cadastrados, a legenda virava uma parede de etiquetas que roubava a altura do calendário. Agora ela ocupa sempre uma linha só e mostra apenas os tipos que aparecem no período que você está vendo, que é justamente o que a legenda serve para explicar. O catálogo completo continua a um clique de distância. Para quem tem poucos tipos, nada muda.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.24.28',
    date: '17 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cada coluna do funil pode ter o seu ícone',
        description: 'No gerenciador de estágios do CRM, além do nome e da cor, agora dá para escolher um ícone para a coluna. Ele aparece no topo da coluna no funil e na hora de mover a oportunidade de estágio, o que ajuda a bater o olho e saber onde está cada negócio. O ícone é opcional: quem não escolher nenhum continua vendo o funil exatamente como antes.',
        category: 'recurso',
      },
      {
        title: 'O funil ficou mais fácil de ler de bate-pronto',
        description: 'A origem da oportunidade agora aparece com a cor e o ícone que você cadastrou para ela, tanto no card quanto ao abrir o negócio, em vez de uma etiqueta cinza igual para todas. A lista de vendedores mostra a foto de cada pessoa, e o campo de estágio mostra a cor da coluna em cada opção.',
        category: 'melhoria',
      },
      {
        title: 'Colunas do funil desalinhadas',
        description: 'Quando uma coluna do CRM estava sem valor somado, o cabeçalho dela ficava mais baixo que o das outras e o funil parecia torto. Agora o valor aparece sempre, mesmo quando é zero, e os nomes compridos de coluna não empurram mais o contador de oportunidades para fora.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.24.27',
    date: '17 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'A legenda da Agenda não toma mais a tela inteira',
        description: 'Em empresas com muitos tipos de serviço cadastrados, a legenda da Agenda no computador virava um paredão de etiquetas coloridas e o calendário ficava espremido. Agora ela mostra as primeiras etiquetas e, ao lado, um botão com quantas sobraram, como "+12 mais". Um clique abre todas, outro recolhe. No celular a legenda continua no botão de sempre.',
        category: 'melhoria',
      },
      {
        title: 'Criar oportunidade no CRM direto da ficha do cliente',
        description: 'A ação de gerar uma oportunidade no CRM só existia na lista de clientes. Quem já estava dentro da ficha de um cliente precisava voltar para a lista. Agora ela também aparece no menu "Ações" da ficha, já com o cliente preenchido.',
        category: 'melhoria',
      },
      {
        title: 'Rótulos colados nas opções de duração',
        description: 'Na criação de tarefa com repetição e na assinatura do Financeiro, a palavra "Duração" aparecia grudada na opção ao lado, formando uma frase sem sentido. Os rótulos voltaram para o lugar certo.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.24.26',
    date: '16 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'O cliente já pode enviar uma foto no link de autocadastro',
        description: 'O formulário público de autocadastro não tinha campo de foto. Agora dá para habilitar "Foto" nas configurações do formulário, marcando se é opcional ou obrigatória. Pelo celular, o campo abre a câmera direto, mostra a prévia e permite trocar antes de enviar. Se a foto for opcional e o envio dela falhar, o cadastro vai assim mesmo: melhor receber o cliente sem foto do que perder o cadastro.',
        category: 'recurso',
      },
      {
        title: 'Acesso desnecessário removido no formulário de autocadastro',
        description: 'Numa revisão de segurança encontramos uma permissão sobrando na função que recebe os autocadastros: usuários já logados no sistema podiam acioná-la diretamente, contornando o limite de envios por visitante. Ninguém no sistema usava esse caminho. A permissão foi removida e o formulário público segue funcionando normalmente.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.24.25',
    date: '16 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Assinatura com prazo para acabar',
        description: 'Uma assinatura recorrente só podia ser contínua: gerava cobranças até alguém cancelar na mão. Agora, ao criar, você escolhe entre "Contínua" e "Número de ciclos". Escolhendo o número, a assinatura se encerra sozinha depois daquela quantidade de cobranças. Vale para Pix, boleto, cartão e "cliente escolhe". No Pix Automático a opção não aparece, porque aquele formato não aceita prazo.',
        category: 'recurso',
      },
      {
        title: 'Vincule uma receita ou despesa a um fornecedor',
        description: 'Já dava para amarrar um lançamento a um cliente. Agora também dá para amarrar a um fornecedor, usando o mesmo cadastro que Compras e Estoque já usam. O campo aparece em Movimentações e em Contas a Pagar e Receber, com o "+" do lado para cadastrar um fornecedor novo sem sair da tela. O fornecedor aparece nas listagens e a busca encontra o lançamento pelo nome dele. Apagar um fornecedor nunca apaga o lançamento: ele continua lá, só sem o vínculo.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.24.24',
    date: '16 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Tarefa que se repete sem data para acabar',
        description: 'Ao criar uma tarefa que se repete, o campo "Até" era obrigatório: não havia como dizer que a rotina simplesmente não acaba. Agora existe a opção "Contínua". O sistema cria as próximas ocorrências aos poucos, sozinho, sem lotar a agenda de uma vez, e você encerra quando quiser voltando para "Até uma data" ou excluindo a série.',
        category: 'recurso',
      },
      {
        title: 'Os dias da semana das tarefas e ordens repetidas agora ficam guardados',
        description: 'Quando você criava uma repetição "Personalizada" marcando, por exemplo, segunda e sábado, esses dias eram usados para montar as datas e depois descartados. Ao abrir a repetição de novo, o sistema mostrava um único dia, chutado a partir da data. Agora os dias escolhidos ficam guardados e aparecem exatamente como você marcou. As repetições que já existiam tiveram os dias recuperados a partir das datas já criadas.',
        category: 'correcao',
      },
      {
        title: 'Escolher um período personalizado agora funciona no celular',
        description: 'Ao escolher "Personalizado" no filtro de período, o calendário abria com dois meses empilhados, estourava a tela e o botão "Aplicar" ficava fora do alcance: dava para escolher as datas, mas não para confirmar. No celular agora abre uma janela própria, com um mês por vez, que rola por dentro e mantém os botões "Limpar" e "Aplicar" sempre visíveis. Vale em todas as telas que filtram por período, do Financeiro ao Ponto. No computador, nada muda.',
        category: 'correcao',
      },
      {
        title: 'Reordene as colunas do funil arrastando pelo nome',
        description: 'No CRM, a ordem das colunas do funil só podia ser mudada dentro de "Gerenciar estágios". Agora, no computador, basta segurar no nome da coluna e arrastar para o lado. Arrastar um card continua movendo o lead, como sempre. No celular a reordenação continua sendo feita por "Gerenciar estágios".',
        category: 'melhoria',
      },
      {
        title: 'O formulário de nova cobrança ficou mais curto',
        description: 'Criar uma cobrança exigia rolar por uma tela longa com tudo junto: cliente, valor, forma de pagamento, parcelas, multa, juros, desconto e categoria. Agora as informações estão separadas em quatro abas: Cobrança, Pagamento, Encargos e Financeiro. O valor que você vai receber fica fixo no rodapé, sempre visível, não importa em qual aba você esteja. E se faltar algum campo obrigatório, o sistema leva você direto até ele.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.24.23',
    date: '16 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Lançar a receita na hora de concluir a Ordem de Serviço',
        description: 'Quando um serviço gerava dinheiro, era preciso concluir a OS, sair, entrar no Financeiro e digitar tudo de novo. Agora existe uma opção nas Configurações que faz o sistema perguntar, na hora de concluir: "Houve alguma receita nesta Ordem de Serviço?". Respondendo que sim, o lançamento abre já preenchido com o cliente e o valor do serviço, e a receita fica amarrada àquela OS. A própria OS passa a mostrar quanto ela faturou. Respondendo que não, a OS fecha normalmente, como sempre. A opção nasce desligada: para usar, ligue em Configurações, na seção Usabilidade. E como isso envolve dinheiro, quem vê a pergunta é só quem tiver a permissão nova "Lançar Receita ao Finalizar OS" — marque em Usuários para quem deve poder lançar. O técnico em campo, sem essa permissão, continua concluindo a OS como antes.',
        category: 'recurso',
      },
      {
        title: 'Os avisos do sistema não cobrem mais as janelas',
        description: 'Aqueles avisos verdes e vermelhos que aparecem no canto da tela às vezes ficavam por cima de uma janela aberta, tapando justamente o que você precisava ler, principalmente no celular. Agora, sempre que houver uma janela aberta, o aviso sai da frente sozinho e aparece no topo da tela. Ele continua visível, só não atrapalha mais.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.24.22',
    date: '16 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Vincule uma receita ou despesa a um cliente',
        description: 'No lançamento de uma movimentação faltava o campo de cliente, então não dava para saber de quem veio aquele dinheiro. O campo existia em Contas a Pagar, mas não ali. Agora ele está nos dois, é opcional, e o lançamento passa a aparecer no financeiro daquele cliente.',
        category: 'recurso',
      },
      {
        title: 'Busque um cliente pelo telefone',
        description: 'A busca da lista de clientes procurava por nome, empresa, email e documento, mas não por telefone. Agora procura, e não importa como você digita: com parênteses e traço ou só os números, acha do mesmo jeito.',
        category: 'melhoria',
      },
      {
        title: 'Crie uma oportunidade no CRM direto do cliente',
        description: 'Para abrir uma negociação com um cliente que já existe, era preciso ir ao CRM e digitar tudo de novo. Agora, no menu de ações do cliente, existe a opção de criar a oportunidade já vinculada a ele. A opção só aparece para quem tem o CRM contratado.',
        category: 'recurso',
      },
      {
        title: 'O formulário parou de aceitar valores fora da realidade',
        description: 'Era possível pedir catorze mil parcelas ou digitar um vencimento no ano de 2123, e o sistema tentava criar tudo aquilo, travando a tela e sujando o seu financeiro. Agora existe um limite claro e uma mensagem explicando, em vez de deixar passar.',
        category: 'correcao',
      },
      {
        title: 'O aviso de compras no cartão saiu da tela de movimentações',
        description: 'Aquele card no meio da tela de movimentações ocupava espaço e você via ele toda vez, mesmo sem usar. Ele virou uma opção em Configurações, na aba de usabilidade, e agora a sua escolha fica salva e acompanha você no computador e no celular. Se você abrir um link que aponta para uma compra no cartão, o sistema mostra assim mesmo, para o lançamento não sumir.',
        category: 'melhoria',
      },
      {
        title: 'Reforçamos o isolamento entre empresas',
        description: 'Revisamos as rotinas internas do sistema para garantir que nenhuma delas pudesse ser usada para alcançar dados de outra empresa. Corrigimos as que precisavam e conferimos todas as demais. Nada muda na sua tela.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.24.21',
    date: '16 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'As fotos do checklist pararam de ficar por cima das perguntas no PDF da ordem de serviço',
        description: 'Este é o mais importante desta atualização. Ao baixar o PDF de uma ordem de serviço, as fotos que o técnico anexou às respostas do checklist saíam esticadas por cima das perguntas seguintes, cada uma de um tamanho, deixando o documento embaralhado e difícil de entender. Agora toda foto sai no mesmo tamanho, inteira, sem cortar nada da imagem, e sempre logo abaixo da pergunta a que ela pertence. A pergunta e as fotos dela nunca se separam entre uma página e outra, e sobra bem menos espaço em branco no fim das páginas.',
        category: 'correcao',
      },
      {
        title: 'Foto anexada a uma resposta de Conforme, Sim ou Não, ou a uma medição, voltou a aparecer',
        description: 'Quando o técnico respondia Conforme, Não Conforme, Sim, Não ou registrava uma medição e anexava uma foto junto, a foto não aparecia no relatório nem no PDF. Ela ficava guardada, mas ninguém via. Agora aparece normalmente, na tela e no documento.',
        category: 'correcao',
      },
      {
        title: 'PDF gerado pelo celular agora sai com todas as fotos',
        description: 'Quem baixava o PDF direto do celular recebia um documento sem nenhuma foto do checklist e com páginas quebradas no meio de uma resposta. Agora o PDF sai igual ao do computador, com todas as fotos e as quebras de página no lugar certo.',
        category: 'correcao',
      },
      {
        title: 'Foto do técnico e do cliente saem enquadradas no PDF',
        description: 'No topo do relatório, a foto redonda do técnico e a foto do cliente apareciam como um pedaço ampliado e irreconhecível da imagem. Agora saem enquadradas, do mesmo jeito que você vê na tela.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.24.20',
    date: '16 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Editar e excluir uma cobrança que ainda não foi paga',
        description: 'Depois de gerar uma cobrança, não havia como corrigir nada: errou o valor, a data ou a descrição, ela ficava ali para sempre. Agora dá para editar valor, vencimento e descrição, e também excluir. A mudança vale de verdade: o link que o seu cliente recebeu passa a mostrar o valor novo, e uma cobrança excluída deixa de ser pagável. Vale só para cobrança ainda em aberto ou vencida. Cobrança já paga continua tendo o estorno, que é o caminho certo para ela.',
        category: 'recurso',
      },
      {
        title: 'Excluir várias cobranças de uma vez',
        description: 'Na lista de Cobranças agora dá para marcar várias e excluir de uma vez, com uma confirmação só. Se você marcar junto alguma cobrança já paga, o sistema avisa quantas vão ficar de fora em vez de apagar sem perguntar.',
        category: 'melhoria',
      },
      {
        title: 'O sistema avisa quando o financeiro precisa de um ajuste seu',
        description: 'Se você alterar ou excluir uma cobrança que já virou um lançamento e esse lançamento já tinha sido baixado, o sistema não mexe nele por conta própria. Em vez disso, avisa na tela que aquele lançamento continua lá e precisa do seu ajuste. Dinheiro já baixado não some sem você saber.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.24.19',
    date: '12 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Editar uma parcela não apaga mais as outras nem muda o valor da venda',
        description: 'Este é o mais importante desta atualização. Ao abrir uma parcela de uma venda parcelada e trocar a forma de pagamento, o sistema apagava todas as parcelas daquela venda e refazia com valor errado: uma venda de R$ 1.000,00 em 10 vezes voltava valendo R$ 100,00, sem erro e sem aviso. E a mensagem de confirmação falava de uma transação só, no singular, enquanto dez sumiam. Agora, editar uma parcela mexe apenas naquela parcela. As outras continuam intactas e o valor da venda não muda. Vale nas duas telas onde dá para editar, no Financeiro e dentro da ficha do cliente.',
        category: 'correcao',
      },
      {
        title: 'Lançamento editado não perde mais o vínculo com o cliente',
        description: 'Quando você editava um lançamento trocando a forma de pagamento, ele era refeito por dentro e perdia a ligação com o cliente, a ordem de serviço e o contrato. Na prática o lançamento sumia do financeiro daquele cliente, mesmo continuando no sistema. Agora essas ligações são preservadas.',
        category: 'correcao',
      },
      {
        title: 'Selecione várias parcelas do contrato e edite ou exclua de uma vez',
        description: 'No financeiro de um contrato com muitas mensalidades, você só conseguia apagar uma por vez, com uma confirmação em cada. Agora existe seleção múltipla, com selecionar todas, e as ações de excluir e editar em lote. A confirmação é uma só e diz quantas parcelas serão afetadas. Se houver parcela já recebida na seleção, o sistema avisa e pede um aceite antes de liberar. Funciona também nas parcelas que já estavam cadastradas.',
        category: 'recurso',
      },
      {
        title: 'Criar as mensalidades de um contrato ficou mais rápido e mais seguro',
        description: 'As mensalidades eram criadas uma a uma, e se desse algum problema no meio o contrato ficava com parte das parcelas gravadas. Agora todas são criadas de uma vez só: ou entram todas, ou nenhuma.',
        category: 'melhoria',
      },
      {
        title: 'Editar uma assinatura e cancelar várias de uma vez',
        description: 'A lista de assinaturas só permitia cancelar, uma por uma. Agora dá para editar valor, frequência, próximo vencimento e descrição sem precisar cancelar e criar tudo de novo. E dá para selecionar várias e cancelar de uma vez, com uma confirmação só.',
        category: 'recurso',
      },
      {
        title: 'Editar, excluir e cobrar direto da ficha do cliente',
        description: 'Dentro de um cliente, a aba Financeiro só deixava olhar. Agora você edita, exclui e gera cobrança sem sair dali, com o cliente já preenchido. As cobranças também passaram a aparecer nessa aba, marcadas como cobrança, e sem duplicar o mesmo valor que já aparecia como lançamento. Cobrança antiga que estava sem descrição deixou de aparecer como um traço.',
        category: 'recurso',
      },
      {
        title: 'Reforçamos a proteção das cobranças e assinaturas',
        description: 'As informações de cobranças e assinaturas só podiam ser alteradas pelo caminho que também atualiza o sistema de pagamento. Fechamos as outras portas, para não existir o risco de uma cobrança sumir do sistema e continuar valendo para o seu cliente.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.24.18',
    date: '12 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cliente parcelou no cartão? Agora você escolhe como o dinheiro entra',
        description: 'Ao lançar uma receita que o cliente paga parcelado no crédito, o sistema jogava uma linha por parcela no seu Contas a Receber. Uma venda de R$ 789,00 em 10 vezes virava dez linhas de R$ 78,90, como se você fosse receber aos pouquinhos mesmo antecipando. Agora o sistema pergunta, e nenhuma opção vem marcada: se você recebe tudo de uma vez, entra uma linha só com o valor cheio e a tela mostra quanto deve cair na conta depois das taxas e em que dia; se você recebe conforme o cliente paga, continuam as parcelas como antes. A forma como o seu cliente escolheu pagar parou de bagunçar o seu financeiro.',
        category: 'recurso',
      },
      {
        title: 'Cobrança sem descrição não some mais do seu financeiro',
        description: 'Quando você gerava uma cobrança e deixava a descrição em branco, ela era criada normalmente e o link funcionava, mas o lançamento no seu Contas a Receber falhava sem avisar ninguém. Você só descobria conferindo. Agora, se você não escrever nada, o sistema preenche sozinho com o nome do cliente, e se algo der errado no lançamento aparece um aviso na tela que não some sozinho.',
        category: 'correcao',
      },
      {
        title: 'Você decide, em cada cobrança, se ela entra no financeiro',
        description: 'Antes, ou toda cobrança gerava uma conta a receber, ou nenhuma gerava, e isso era uma configuração única da conta. Agora existe uma chave no próprio formulário de cobrança, que já vem do jeito que você configurou, mas pode ser virada caso a caso. Quando você desliga, o campo de categoria some, porque não faz sentido classificar o que não vai para o seu resultado.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.24.17',
    date: '12 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'O campo Categoria voltou a funcionar no financeiro do contrato',
        description: 'Ao lançar uma receita dentro de um contrato, o campo Categoria abria vazio e dizia que não havia resultado, mesmo com categorias cadastradas. O sistema procurava por um tipo de categoria que não existe, então nunca encontrava nada. Agora as suas categorias de entrada aparecem normalmente.',
        category: 'correcao',
      },
      {
        title: 'Dá para criar categoria na hora, sem sair do formulário',
        description: 'Nos campos de categoria do financeiro faltava o atalho de cadastrar uma categoria nova sem abandonar o que você estava preenchendo. Agora o botão de adicionar fica colado ao campo, igual ao que já existe no campo de cliente. Ele só aparece para quem tem permissão de mexer nas configurações.',
        category: 'melhoria',
      },
      {
        title: 'Cartão de crédito não aparece mais como conta de recebimento',
        description: 'Nos campos de conta bancária de uma receita, o cartão de crédito aparecia na lista como se o dinheiro do cliente pudesse cair nele. Cartão é conta de saída, é a fatura que a sua empresa paga. Agora, em recebimento, aparecem só contas corrente, poupança e caixa. Em despesa o cartão continua disponível normalmente.',
        category: 'correcao',
      },
      {
        title: 'Escolha a categoria na hora de cobrar e de criar uma assinatura',
        description: 'Os formulários de cobrança e de assinatura recorrente não tinham campo de categoria, então toda receita entrava com a categoria padrão da conta e o seu resultado não separava quanto veio de cada tipo de serviço. Agora você escolhe na hora, e o campo é opcional: se deixar em branco, continua usando a categoria padrão como antes.',
        category: 'recurso',
      },
      {
        title: 'O ícone do calendário voltou a aparecer no tema escuro',
        description: 'Nos campos de data, o iconezinho que abre o calendário ficava preto sobre fundo preto e sumia. Agora ele aparece em todos os campos de data do sistema de uma vez.',
        category: 'correcao',
      },
      {
        title: 'A opção marcada no filtro de período voltou a ser legível no tema escuro',
        description: 'Ao abrir o filtro de período, a opção selecionada ficava com texto claro sobre fundo claro e não dava para ler qual estava ativa. Agora ela aparece com contraste correto, e o item também responde ao passar o mouse.',
        category: 'correcao',
      },
      {
        title: 'O filtro de período usa o horário do Brasil, não o do aparelho',
        description: 'Os atalhos de período, como Este mês, eram calculados pelo relógio do computador. Quem usasse o sistema com o aparelho em outro fuso, ou perto da meia-noite, via um mês diferente do esperado nos relatórios. Agora o período segue sempre o horário de Brasília.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.24.16',
    date: '12 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'O cartão aparece desenhado na tela enquanto você digita os dados',
        description: 'Na hora de pagar com cartão de crédito, seja a assinatura do sistema ou uma cobrança que você enviou para o seu cliente, agora aparece um cartão desenhado logo acima do formulário. Ele vai se preenchendo conforme você digita: o número, o nome e a validade aparecem no cartão, e a bandeira é reconhecida sozinha, incluindo Elo e Hipercard. Quando você clica no campo do código de segurança, o cartão gira e mostra o verso, que é onde esse código fica no cartão de verdade. No computador ele acompanha o movimento do mouse de leve; no celular fica parado para não atrapalhar o preenchimento. Nada mudou na forma de pagar nem nos dados que você precisa informar.',
        category: 'melhoria',
      },
      {
        title: 'Escolheu a forma de pagamento, a tela fica só com o que importa',
        description: 'Antes, depois de escolher entre cartão, Pix e boleto, os três quadros de escolha continuavam ocupando o topo da tela e empurravam o formulário para baixo. Agora eles somem assim que você escolhe, e fica só o pagamento daquela forma — no cartão, o formulário inteiro passa a caber na tela sem rolar. Para trocar de forma é só clicar em Voltar, que agora existe também no Pix e no boleto. Na tela de pagamento que você envia para o seu cliente, o link agora abre mostrando as formas disponíveis em vez de já escolher uma sozinha, para ele enxergar todas as opções antes de decidir. Quando a cobrança aceita uma forma só, nada muda: ela continua abrindo direto no pagamento.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.24.15',
    date: '12 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Funcionário desligado não gera mais despesa que nunca vai acontecer',
        description: 'Quando você desativava um funcionário, as folhas futuras dele eram canceladas, mas continuavam pesando como despesa no seu resultado. Quem desligou alguém com três folhas pela frente via milhares de reais de custo que não existiam, e pior: o valor aparecia numa aba do resultado e não na outra, sem explicação. Agora folha cancelada sai do resultado nas duas visões.',
        category: 'correcao',
      },
      {
        title: 'A taxa da maquininha voltou a contar no seu resultado',
        description: 'Quando você recebia uma venda com taxa de maquininha ou de antecipação, essa taxa deixava de aparecer no seu resultado. O efeito era o lucro parecer maior do que realmente foi, em toda venda com taxa. A taxa continua sem poluir a lista de contas, como você já estava acostumado, mas voltou a ser descontada no resultado.',
        category: 'correcao',
      },
      {
        title: 'Conta recebida em partes agora aparece no seu resultado',
        description: 'Se o cliente pagava só uma parte de uma conta, o valor recebido não entrava no resultado pelo regime de caixa enquanto a conta não fosse quitada por inteiro. Uma conta de dez mil reais com metade paga mostrava zero de receita. Agora entra o que realmente entrou, no mês em que entrou.',
        category: 'correcao',
      },
      {
        title: 'Lançamento feito à noite não vai mais para o dia seguinte',
        description: 'Dar baixa numa conta, pagar fatura de cartão, receber um pagamento ou fechar folha depois das nove da noite gravava a data do dia seguinte. Quem fechava o mês no fim do dia 31 via o valor cair no mês seguinte, e o mês já conferido mudava sozinho. Agora a data segue o horário de Brasília em todas essas telas.',
        category: 'correcao',
      },
      {
        title: 'Marcar uma conta como paga pela edição agora pergunta a data do pagamento',
        description: 'Ao abrir uma conta para editar e ligar a opção de já foi pago, o sistema assumia que o pagamento aconteceu na data do lançamento. Uma conta lançada em janeiro e paga em março ia para janeiro, mexendo num mês já fechado. Agora aparece um campo perguntando quando o dinheiro se moveu, já preenchido com hoje. Se você só está editando outra coisa numa conta já paga, a data original é preservada.',
        category: 'correcao',
      },
      {
        title: 'O saldo ao lado de cada linha do extrato voltou a bater com o saldo da conta',
        description: 'No extrato, o saldo que aparece ao lado de cada lançamento estava deslocado pelo valor das taxas de recebimento. O saldo total da conta sempre esteve certo, mas o número linha a linha não fechava com ele. Agora os dois batem.',
        category: 'correcao',
      },
      {
        title: 'Vale de funcionário não conta mais duas vezes no seu resultado',
        description: 'Quando você adiantava um vale e a folha do mês ainda estava em aberto, os dois apareciam somados no resultado por competência, inflando o custo daquele funcionário. E quando a folha era paga, o mês anterior mudava sozinho. Agora o custo aparece uma vez só, pelo valor cheio do período, e para de mudar depois de fechado.',
        category: 'correcao',
      },
      {
        title: 'Fatura de cartão paga em partes aparece no resultado conforme você paga',
        description: 'Se você pagava a fatura do cartão em duas vezes, nenhuma das compras aparecia no seu resultado pelo regime de caixa até a fatura ser quitada por completo, e aí tudo caía de uma vez no último mês. Agora as compras vão sendo reconhecidas conforme o dinheiro sai, e o sistema nunca reconhece mais do que saiu de fato da sua conta.',
        category: 'melhoria',
      },
      {
        title: 'O sistema avisa quando a taxa digitada é maior que a venda',
        description: 'No momento de aprovar um orçamento informando a taxa do recebimento, o campo aceitava qualquer valor. Era possível digitar uma taxa maior que a própria venda por engano de vírgula e o sistema não reclamava. Agora ele bloqueia quando a taxa passa do valor da venda e avisa quando ela está alta mas ainda possível.',
        category: 'melhoria',
      },
      {
        title: 'Orçamento que já tem cobrança gerada não pode mais ser aprovado por cima',
        description: 'Se você gerava um link de cobrança para um orçamento e depois usava a opção de aprovar e gerar o financeiro, a mesma venda entrava duas vezes como receita. O caminho contrário já era protegido, esse não era. Agora o orçamento com cobrança gerada mostra um aviso e a opção de aprovar fica indisponível.',
        category: 'correcao',
      },
      {
        title: 'Reforçamos o acesso às funções internas do sistema',
        description: 'Algumas rotinas internas podiam ser acionadas de fora sem nenhuma sessão aberta. Revisamos todas elas e agora exigem login, exceto as que precisam mesmo ser públicas. Nenhuma tela sua muda, e as páginas que seus clientes acessam sem login, como o portal, o link de orçamento, a avaliação de serviço e o formulário de cadastro, continuam funcionando normalmente.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.24.14',
    date: '11 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Mudar o estágio do lead pela tela de detalhes agora move o card no funil',
        description: 'Ao abrir um lead do CRM e trocar o campo de status, o card ficava parado na mesma coluna do funil e o sistema não perguntava o motivo quando o negócio era dado como perdido. Aquele campo era antigo e não tinha ligação com as colunas que você criou. Agora a tela de detalhes do lead mostra o Estágio de verdade, o mesmo das colunas do seu funil: escolheu ali, o card muda de coluna na hora. Se o estágio escolhido for de negócio perdido, o sistema pede o motivo, igual já fazia quando você arrasta o card. O motivo da perda também passa a ser somado às observações do lead, em vez de apagar o que já estava escrito.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.24.13',
    date: '11 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Centro de custo: separe receitas e despesas por obra, projeto ou setor',
        description: 'Agora você pode cadastrar centros de custo e marcar em cada lançamento a qual deles ele pertence. O cadastro fica no Financeiro, na aba Centro de Custo, onde você dá um nome, escolhe uma cor e pode desativar um centro que não usa mais sem perder o histórico. O campo aparece em Nova Receita, Nova Despesa, Nova Conta a Pagar ou a Receber e também na aprovação de orçamento, e é sempre opcional: se você não usa centro de custo, nada muda na sua tela. Nas listas de movimentações e de contas dá para filtrar por centro, com um resumo de quanto cada um representa. No seu resultado entrou uma seção Por Centro de Custo mostrando receita, despesa e resultado de cada um, mais uma linha para o que ficou sem centro, e a soma sempre bate com o total. Um centro que já está em uso não pode ser excluído por engano: o sistema avisa e sugere desativar.',
        category: 'recurso',
      },
      {
        title: 'Baixa parcial e tarifa agora ficam no mesmo centro de custo da conta',
        description: 'Quando você recebia uma conta em partes, ou informava a tarifa da maquininha na baixa, esses lançamentos nasciam sem centro de custo mesmo que a conta original tivesse um. Agora eles herdam o centro da conta, então o relatório por centro não perde mais esses valores.',
        category: 'correcao',
      },
      {
        title: 'O atalho de criar conta ou categoria não aparece mais para quem não pode usá-lo',
        description: 'Nos campos de conta bancária e de categoria existe um atalho para cadastrar na hora, sem sair da tela. Ele era mostrado para todo mundo, mas só funciona para quem tem permissão de mexer nas configurações, então quem não tinha clicava e recebia um erro. Agora o atalho só aparece para quem realmente pode criar.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.24.12',
    date: '11 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Você já pode liberar o download dos dados da empresa para outras pessoas',
        description: 'O botão para baixar a planilha com os dados da sua empresa aparecia só para o administrador. Agora existe uma permissão chamada Exportar Dados da Empresa, que você marca em cada usuário na tela de Usuários. Quem for marcado passa a ver o botão dentro de Configurações, na aba Empresa, e consegue gerar a planilha sozinho, sem precisar virar administrador. A opção de apagar todos os dados continua trancada só para o administrador, ela não vai junto. Vale lembrar que a planilha traz a empresa inteira, incluindo financeiro e os salários dos funcionários, então marque essa permissão apenas para quem pode ver essas informações.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.24.11',
    date: '11 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Aprovar um orçamento não conta mais como dinheiro recebido',
        description: 'Antes, aprovar um orçamento lançava o valor cheio como receita já recebida, no mesmo dia. Agora, na hora de aprovar, você escolhe entre Já recebi, quando o dinheiro caiu na conta na hora, e Vou receber depois, que gera a conta a receber pendente. Escolhendo receber depois, dá para dividir em até 12 vezes e informar a data do primeiro vencimento: o sistema cria uma conta a receber por parcela e você dá a baixa em cada uma conforme o valor entra, podendo receber só uma parte. Enquanto a parcela está pendente ela aparece em A Receber, não entra no seu faturamento e não mexe no saldo das contas. O orçamento também passou a guardar a condição de recebimento, e nas Configurações você define qual das duas opções vem marcada por padrão e se a aprovação feita pelo cliente no link da proposta já gera a conta a receber sozinha. Os orçamentos aprovados antes desta atualização continuam como estão.',
        category: 'recurso',
      },
      {
        title: 'As categorias voltaram a aparecer ao criar uma conta a pagar ou a receber',
        description: 'Ao criar uma conta a pagar ou a receber, a lista de categorias vinha quase vazia, deixando de fora justamente as categorias de receita e de despesa. Agora ela mostra todas as categorias do tipo certo, e categorias que você desativou deixam de aparecer como opção. Se você estiver editando um lançamento antigo cuja categoria foi desativada, ela continua visível, marcada como inativa, para o campo não ficar em branco.',
        category: 'correcao',
      },
      {
        title: 'Parcelas que começam no fim do mês agora vencem na data certa',
        description: 'Quando a primeira parcela caía nos dias 29, 30 ou 31, as parcelas seguintes pulavam para o mês errado. Um parcelamento começando em 31 de janeiro, por exemplo, vencia em 3 de março em vez de 28 de fevereiro. Agora cada parcela vence no mesmo dia do mês seguinte e, quando esse dia não existe, no último dia daquele mês. A prévia que você vê antes de salvar mostra exatamente as mesmas datas que ficam gravadas.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.24.10',
    date: '10 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Suas categorias de despesa agora aparecem separadas por grupo',
        description: 'Quem tem muitas categorias de despesa via uma lista corrida, difícil de ler. Agora elas aparecem divididas por grupo do resultado, na mesma ordem em que entram no seu DRE: primeiro Impostos e Deduções, depois o Custo do Serviço, depois as Despesas Operacionais. Cada divisória mostra o nome do grupo e quantas categorias tem dentro. Transferência entre contas e pagamento de fatura ficam num bloco separado no fim, porque são movimentação interna e não despesa. Você continua podendo reordenar arrastando, só que agora dentro do próprio grupo, para não trocar a classificação de uma categoria sem querer. Se todas as suas categorias estiverem no mesmo grupo, a lista continua como era antes, sem divisória nenhuma.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.24.9',
    date: '10 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Baixe todos os seus dados em uma planilha do Excel',
        description: 'Em Configurações, na aba Empresa, apareceu o botão Exportar meus dados. Você escolhe o que quer levar e baixa um único arquivo do Excel com uma aba para cada coisa: clientes, equipamentos, ordens de serviço, orçamentos, contratos, financeiro, contas bancárias, estoque, funcionários e CRM. A primeira aba é um resumo que mostra quantos registros vieram de cada tipo, para você conferir que não faltou nada. Os valores em dinheiro vêm como número, então dá para somar e filtrar dentro do Excel normalmente. Duas seções que costumam ser bem grandes, movimentações de estoque e ponto, já vêm desmarcadas, e basta marcar se você também precisar delas. Serve como backup e também para quando alguém pede seus dados em planilha, como o contador. Como o arquivo traz informações sensíveis, como financeiro e salário, apenas administradores conseguem exportar. Fotos, anexos e assinaturas não entram na planilha, porque imagem não cabe em célula.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.24.8',
    date: '10 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'O telefone do cliente volta a aparecer quando você cadastrou só o celular',
        description: 'A ficha do cliente tem dois campos de telefone, Telefone e Celular. Quem preencheu apenas o Celular ficava sem contato nenhum na lista de clientes, na agenda, na ordem de serviço, no aplicativo do técnico em campo e no relatório em PDF que vai para o cliente final. Agora, quando não existe telefone fixo, o sistema mostra o celular no lugar. Se você tem os dois preenchidos, continua aparecendo o Telefone, como antes. O botão de WhatsApp passa a preferir o celular, que é o número que de fato tem WhatsApp.',
        category: 'correcao',
      },
      {
        title: 'O campo Telefone parou de cortar um dígito quando você cola o número',
        description: 'O campo Telefone só aceitava números de oito dígitos. Ao colar um celular, que tem nove, ele descartava o último dígito em silêncio e salvava o número errado, sem avisar nada. Quem digitava à mão não era afetado, só quem copiava e colava. Agora o campo aceita fixo e celular sem perder nada. De quebra, número fixo passa a ser formatado corretamente em todo o sistema, e não mais como se fosse celular. Se você montou sua base copiando e colando telefones, vale dar uma conferida nos contatos cadastrados, porque números salvos antes desta correção podem ter ficado incompletos.',
        category: 'correcao',
      },
      {
        title: 'A tela de categorias parou de pedir uma informação que não vale para receita',
        description: 'Ao criar uma categoria do tipo Receita, a tela pedia um grupo do DRE e só oferecia opções de despesa, o que deixava dúvida sobre o que escolher. Esse campo nunca teve efeito sobre a receita: tudo que você lança como entrada já é somado na receita do seu resultado automaticamente. Agora o campo só aparece quando a categoria é de despesa. Quando ela serve para os dois lados, o campo continua aparecendo com um aviso de que vale só para as saídas.',
        category: 'correcao',
      },
      {
        title: 'No CRM, o botão de editar não cobre mais o de fechar',
        description: 'Ao abrir uma oportunidade do funil, o botão de editar ficava por cima do botão de fechar, no canto superior direito, e atrapalhava sair da tela. Corrigido no computador e no celular, inclusive quando o título da oportunidade é longo e ocupa duas linhas.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.24.7',
    date: '9 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Aprovar orçamento não lança mais o custo no financeiro',
        description: 'O custo que você monta dentro do orçamento serve para calcular a sua margem na hora de precificar, ele não é uma saída de dinheiro. Quem tira dinheiro da conta é a compra do material, que você registra como despesa no dia em que paga. Por isso, ao aprovar um orçamento o sistema passa a lançar só a receita e, quando houver, a tarifa da maquininha. Os lançamentos de custo que tinham sido criados automaticamente pelos orçamentos foram removidos. Onde algum deles ainda estava descontando da conta, o saldo foi corrigido para cima, porque esse dinheiro nunca tinha saído de verdade. As despesas de custo que você criou à mão continuam intactas.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.24.6',
    date: '9 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cobrança e simulador agora mostram a data certa em que o dinheiro cai',
        description: 'As telas diziam que o valor entrava na conta "em cerca de 1 dia", sem informar a data e sem considerar que o banco não credita em fim de semana nem em feriado. Uma cobrança gerada numa sexta apontava crédito no sábado, o que não acontece. Agora a geração de cobrança e o simulador de venda mostram a data prevista com o dia da semana, já pulando sábado, domingo e feriado nacional, e explicam a regra na própria tela. Os valores de taxa continuam exatamente os mesmos.',
        category: 'correcao',
      },
      {
        title: 'As parcelas do cartão agora caem no mesmo dia de cada mês',
        description: 'Ao gerar uma cobrança parcelada no cartão ou simular uma venda, o sistema montava as datas somando 30 dias de uma parcela para a outra. Como quase todo mês tem mais de 30 dias, as parcelas iam se adiantando aos poucos, e num parcelamento longo a última chegava a errar quase duas semanas. Agora elas seguem o mês do calendário, sempre no mesmo dia, igual ao que aparece na sua conta de cobrança. Quando o dia não existe no mês seguinte, como o dia 31 em fevereiro, a parcela vai para o último dia daquele mês. O valor da parcela e a taxa não mudaram, e a estimativa de antecipação ficou mais próxima do valor real, porque agora conta o prazo certo.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.24.5',
    date: '9 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'O custo do orçamento não desconta mais do saldo da conta',
        description: 'Ao aprovar um orçamento, o sistema lançava o custo dos materiais e da mão de obra avulsa descontando do saldo da conta bancária escolhida. Isso estava errado: esse dinheiro já tinha saído da conta quando você comprou o material e registrou a compra. O saldo acabava descontado duas vezes e o extrato do sistema nunca fechava com o do seu banco. A partir de agora esses lançamentos continuam registrados e ligados ao orçamento, mas sem mexer no saldo da conta. As contas que já tinham sido afetadas foram ajustadas automaticamente, sem precisar refazer nada. Lançamentos de custo que você criou à mão não foram alterados.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.24.4',
    date: '8 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Orçamento não fica mais preso como recebido',
        description: 'Ao excluir o lançamento financeiro que nasceu da aprovação de um orçamento, ele podia ficar num estado sem saída: parava de mostrar o selo de recebido, mas também não deixava lançar de novo. Agora o orçamento volta sozinho para "Enviado" e pode ser aprovado outra vez, com a data certa. Os orçamentos que já estavam nessa situação foram liberados.',
        category: 'correcao',
      },
      {
        title: 'Do orçamento direto para o lançamento no financeiro',
        description: 'Quando o orçamento já tem um recebimento lançado, o menu dele ganha duas opções. "Ver lançamento no financeiro" abre as movimentações já no mês certo, com a linha destacada, então você não precisa mais caçar o período para corrigir uma data. E "Desfazer recebimento" apaga os lançamentos daquela aprovação e devolve o orçamento para "Enviado", caso prefira refazer do zero. A opção de desfazer aparece apenas para quem tem permissão de excluir no financeiro.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.24.3',
    date: '8 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Criar uma origem na hora, sem sair do cadastro, agora funciona de verdade',
        description: 'No campo Origem da nova oportunidade do CRM e do cadastro de cliente, a opção de criar uma origem nova ficava no fim da lista e não fazia nada quando você clicava nela sem ter digitado um nome antes: não criava, não avisava, não dava erro. Agora o campo tem um botão de mais na ponta direita, igual ao campo Cliente, que abre uma janelinha para você dar o nome, escolher a cor e o ícone da origem. Depois de salvar, ela já vem selecionada no formulário.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.24.2',
    date: '8 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Movimentações Financeiras agora mostram o saldo depois de cada lançamento',
        description: 'A lista de movimentações ganhou uma coluna com o saldo da conta logo depois de cada entrada ou saída, do jeito que o extrato do seu banco mostra. Antes isso só aparecia quando você abria uma conta específica no menu da esquerda; agora aparece também na Visão Geral, onde o valor é o total somado de todas as suas contas e caixas. Assim dá para conferir linha por linha com o extrato do banco sem precisar ir somando na mão.',
        category: 'melhoria',
      },
      {
        title: 'Lista separada por dia, com o saldo de fechamento de cada dia',
        description: 'As movimentações passam a ficar agrupadas por data, com uma faixa entre um dia e outro mostrando o dia e quanto sobrou na conta no fim daquele dia. Funciona tanto no computador quanto no celular. Se você reordenar a lista por valor ou por descrição, as faixas somem, porque nesse caso a divisão por dia deixaria de fazer sentido.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.24.1',
    date: '8 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Antecipação na cobrança: agora fica claro que o dinheiro cai de uma vez',
        description: 'Ao ligar a simulação de antecipação numa cobrança parcelada, o resumo mostrava a lista de parcelas repetindo a mesma data, o que dava a impressão de que você continuaria recebendo picado. Agora o resumo diz que você recebe de uma vez, informa em quantos dias o valor total entra na conta e, no lugar da lista antiga, mostra quanto o seu cliente paga por mês e em quais datas.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.24.0',
    date: '7 de setembro de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Simulador de venda: veja quanto sobra antes de cobrar',
        description: 'Uma aba nova em Configurações, em Integrações, onde você coloca o valor da venda, escolhe entre Pix, boleto ou cartão e vê na hora quanto cai na sua conta, quanto foi de taxa, o valor de cada parcela para o cliente, a data em que cada uma chega e quanto custaria antecipar tudo. Os números usam as taxas da sua própria conta.',
        category: 'recurso',
      },
      {
        title: 'Sua página de cobrança virou um checkout completo',
        description: 'Antes, ao escolher cartão, o cliente era levado para uma página de fora. Agora ele paga na sua própria página, que ganhou cara de checkout: de um lado a sua marca, o valor e o vencimento, do outro as formas de pagamento e o formulário. O cartão é preenchido ali mesmo, com selo de segurança, e os dados nunca ficam guardados no sistema.',
        category: 'recurso',
      },
      {
        title: 'Seu cliente vê quem está cobrando',
        description: 'A página de cobrança agora mostra o telefone, o e-mail, o CNPJ e o endereço da sua empresa, logo abaixo do nome. Cada um desses dados só aparece se você deixar ligado em Configurações, nas mesmas opções que já valem para os documentos que você emite. É o mesmo cuidado de uma nota: quem recebe o link sabe exatamente para quem está pagando.',
        category: 'melhoria',
      },
      {
        title: 'Nota fiscal para quem ainda não é seu cliente cadastrado',
        description: 'Na hora de emitir uma NFS-e você pode digitar o tomador na hora, com nome, CPF ou CNPJ e endereço, sem precisar criar um cadastro só para aquela nota. Se preferir cadastrar, agora dá para criar o cliente ali mesmo pelo botão de mais, sem sair do meio da emissão.',
        category: 'recurso',
      },
      {
        title: 'As taxas mostradas agora são as da sua conta',
        description: 'A tela de Recebimentos mostrava uma tabela fixa de taxas, e nela o Pix aparecia como zero. Não era verdade: o Pix tem uma tarifa fixa por recebimento, com as primeiras do mês isentas. Agora as taxas de Pix, boleto, cartão e antecipação são lidas direto da sua conta, com a data da última atualização. Se por algum motivo não der para ler, o sistema avisa que aqueles são valores de referência em vez de mostrar um número errado.',
        category: 'correcao',
      },
      {
        title: 'Cobrança no cartão à vista podia sair com valor a mais sem aviso',
        description: 'Quem deixou configurado para repassar a taxa do cartão ao cliente tinha o valor ajustado também nas cobranças à vista, mas a escolha de quem paga a taxa só aparecia na tela quando havia parcelamento. Agora a opção aparece sempre que a forma for cartão, com o efeito em dinheiro logo abaixo.',
        category: 'correcao',
      },
      {
        title: 'Os códigos de serviço voltaram a aparecer na busca',
        description: 'No cadastro de tipo de serviço, a busca de código de serviço e de código NBS não trazia nenhum resultado e mostrava um erro. Agora a lista abre normalmente e a busca funciona mesmo digitando sem acento.',
        category: 'correcao',
      },
      {
        title: 'O intermediário do serviço não estava indo na nota',
        description: 'O campo de intermediário podia ser preenchido, mas o dado não era enviado para a prefeitura e a nota saía sem ele, sem nenhum aviso. Enquanto o envio não fica pronto, o campo passa a avisar isso de forma clara e a emissão pede que ele seja removido, para você não emitir uma nota diferente do que preencheu.',
        category: 'correcao',
      },
      {
        title: 'Quanto você recebe aparece antes de gerar a cobrança',
        description: 'No formulário de nova cobrança, um resumo mostra o valor, a taxa, quanto entra na sua conta e, no cartão parcelado, o valor de cada parcela para o cliente e quando cada uma cai. Dá para simular a antecipação e comparar com o valor sem antecipar.',
        category: 'melhoria',
      },
      {
        title: 'Cliente sem CPF ou CNPJ resolve na hora',
        description: 'Antes você preenchia a cobrança inteira e só descobria no final que faltava o documento do cliente. Agora o aviso aparece assim que você escolhe o cliente, com um botão que abre o cadastro ali mesmo. Ao salvar, você volta para a cobrança com tudo que já tinha preenchido. O mesmo acontece na emissão de nota fiscal.',
        category: 'melhoria',
      },
      {
        title: 'Conta que recebe o dinheiro agora é obrigatória',
        description: 'Sem escolher a conta de destino, a cobrança paga não entrava no seu Financeiro. A tela passa a avisar enquanto a conta não estiver definida e pede a escolha na hora de salvar. Se você ainda não tem nenhuma conta cadastrada, aparece um caminho direto para criar.',
        category: 'melhoria',
      },
      {
        title: 'CNPJ preenche o endereço sozinho nas configurações fiscais',
        description: 'Digite o CNPJ da sua empresa e a razão social e o endereço vêm preenchidos, incluindo o código do município que a prefeitura exige e que não aparece na tela. Campos já preenchidos por você não são sobrescritos. O CNPJ e o CEP também passam a aparecer formatados, aqui e no cadastro de clientes.',
        category: 'melhoria',
      },
      {
        title: 'O percentual do Simples fica salvo e não precisa ser digitado toda vez',
        description: 'O percentual de tributos do Simples Nacional passou a ficar em Configurações fiscais, na aba de tributação. Toda nota nova já nasce com ele preenchido, e você ainda pode mudar o valor em uma nota específica quando precisar.',
        category: 'melhoria',
      },
      {
        title: 'Criar cliente sem sair da tela em que você está',
        description: 'Todo campo de cliente do sistema ganhou um botão de mais do lado, para cadastrar na hora e já sair selecionado. Vale na ordem de serviço, no orçamento, no contrato, na agenda, nas contas, na cobrança, na assinatura, no equipamento e no lead.',
        category: 'melhoria',
      },
      {
        title: 'Tela de notas fiscais mais direta',
        description: 'A listagem das notas virou a primeira aba e o relatório ficou em seguida. No computador o botão de nova nota deixou de ficar flutuando sobre a tela e virou um botão normal no topo. Baixar o PDF agora abre a nota em uma aba nova, e a tela de cadastro de serviço ficou mais larga, sem aquela rolagem para o lado.',
        category: 'melhoria',
      },
      {
        title: 'Cores mais legíveis no tema claro',
        description: 'As abas dos menus laterais e os botões de escolha, como o de quem paga a taxa do cartão, estavam com um tom lavado que parecia desabilitado. Agora ficam com a cor cheia e texto branco, deixando claro o que está selecionado.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.23.1',
    date: '6 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cliente avulso não mostra mais equipamentos de outros clientes',
        description: 'Ao abrir uma ordem de serviço para um cliente avulso, a etapa de equipamentos exibia a lista de todos os equipamentos cadastrados na empresa, de qualquer cliente, e permitia marcá-los. Agora a lista só mostra os equipamentos do cliente escolhido, e no modo avulso ela vem vazia com o aviso de que os equipamentos podem ser cadastrados depois. Trocar de cliente também limpa a seleção de equipamentos e checklists, para nada do cliente anterior ir junto.',
        category: 'seguranca',
      },
      {
        title: 'Histórico de materiais mostra o local de estoque',
        description: 'Cada movimentação passou a exibir de qual local ela saiu ou entrou, e nas transferências aparece o caminho completo, como Galpão para Van 01. Também dá para filtrar o histórico por local. Antes, com mais de um estoque, era impossível saber a origem de uma entrada ou baixa.',
        category: 'melhoria',
      },
      {
        title: 'Materiais usados aparecem ao abrir o serviço na Agenda',
        description: 'Clicando em um serviço na Agenda e abrindo os detalhes, você já vê os materiais consumidos naquela ordem de serviço, com quantidade, local de estoque e custo, sem precisar entrar na OS. O bloco só aparece quando existe consumo lançado.',
        category: 'melhoria',
      },
      {
        title: 'Tela de Estoque muito melhor no celular',
        description: 'Corrigimos o cabeçalho que aparecia duplicado, o título que ficava cortado, os nomes de aba que quebravam no meio da palavra e os locais de estoque apertados. O botão de adicionar material também não cobre mais o último item da lista, e valores altos deixaram de estourar os cartões de resumo.',
        category: 'melhoria',
      },
      {
        title: 'Telas mais limpas, com menos molduras',
        description: 'Revisamos as janelas de Novo Orçamento, Configurar Proposta e Nova Ordem de Serviço para tirar o excesso de caixas dentro de caixas. Os blocos agora se separam por título e espaçamento, o que deixa a leitura mais leve. Nenhum cálculo, valor ou etapa mudou.',
        category: 'melhoria',
      },
      {
        title: 'Etiqueta de status não cobre mais o botão de fechar',
        description: 'Ao abrir os detalhes de uma ordem de serviço, a etiqueta de situação, como Pendente, ficava por cima do botão Fechar da janela. Agora ela aparece ao lado do número da OS, no computador e no celular.',
        category: 'correcao',
      },
      {
        title: 'Zona de Perigo mais evidente nas Configurações',
        description: 'A área que reúne as ações irreversíveis, na aba Empresa, ganhou um cabeçalho vermelho destacado, deixando claro que ali dentro nada volta atrás. O que a função faz e quem pode usá-la continua igual.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.23.0',
    date: '6 de setembro de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Consumo de estoque direto na ordem de serviço',
        description: 'O técnico agora anota, durante o atendimento, os materiais que usou: escolhe de qual estoque saiu, o material e a quantidade. Nada baixa na hora, fica só anotado. Ao finalizar a OS aparece um resumo com tudo que foi usado, com as quantidades editáveis para corrigir o que estiver errado, e é só confirmar para dar baixa de uma vez. O recurso vem desligado e pode ser ativado em Configurações, na aba Usabilidade.',
        category: 'recurso',
      },
      {
        title: 'Histórico de materiais mostra o que saiu em cada OS',
        description: 'As baixas feitas pelo técnico aparecem no histórico de materiais como Consumo, com o número da ordem de serviço que gerou a saída. Se a OS for reaberta e a quantidade corrigida para menos, a diferença volta para o estoque como Estorno, sem lançar nada em dobro.',
        category: 'recurso',
      },
      {
        title: 'Custo dos materiais usados na ordem de serviço',
        description: 'Ao abrir uma OS pela lista ou pela agenda, você vê os materiais consumidos com o custo de cada um e o total. O valor fica congelado no momento da baixa, então reajustar o preço do material depois não muda o custo daquele atendimento. O cliente não vê nada disso.',
        category: 'recurso',
      },
      {
        title: 'Estoque nunca impede fechar a ordem de serviço',
        description: 'Se a quantidade informada for maior que o saldo disponível, o sistema avisa mas deixa continuar. E se por algum motivo a baixa não puder ser feita na hora, a OS é finalizada mesmo assim e o consumo fica guardado para ser confirmado depois.',
        category: 'melhoria',
      },
      {
        title: 'Número da OS mais curto',
        description: 'Os zeros à esquerda saíram do número da ordem de serviço, que agora aparece como OS #123 em vez de OS #000123, em todas as telas, no portal do cliente e nos relatórios. Buscar pelo formato antigo continua funcionando.',
        category: 'melhoria',
      },
      {
        title: 'Excluir material avisa quando ele está em uso',
        description: 'Ao tentar excluir um material que já foi lançado em alguma ordem de serviço, o sistema explica em quantas OS ele aparece e pede para remover o lançamento antes, preservando o histórico de custo desses atendimentos.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.22.5',
    date: '4 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Tela de permissões redesenhada',
        description: 'Cada tela do sistema virou um grupo que você abre para ver as ações dela dentro, em vez de uma lista solta com tudo misturado. Toda permissão agora explica em uma linha o que libera na prática, e existe uma busca que encontra por tela ou por ação, mesmo sem acento. Os perfis viraram botões: você aplica um e, se mexer em qualquer coisa depois, o sistema avisa que virou personalizado.',
        category: 'melhoria',
      },
      {
        title: 'Nova permissão para excluir lançamento financeiro',
        description: 'Excluir uma conta a pagar, uma conta a receber ou uma movimentação não tinha permissão própria, então qualquer usuário com acesso ao sistema conseguia apagar, mesmo sem poder abrir a tela de Financeiro. Agora isso é uma permissão que você concede a quem quiser, e ela vale também na exclusão em lote, nas parcelas de contrato e nos avisos financeiros da agenda.',
        category: 'seguranca',
      },
      {
        title: 'Histórico financeiro protegido ao excluir contrato',
        description: 'Ao excluir um contrato, os recebimentos que já tinham entrado eram apagados junto, mudando o saldo e o resultado de meses já fechados. Agora as parcelas futuras continuam sendo removidas, como antes, mas o dinheiro que já entrou permanece no caixa como lançamento avulso.',
        category: 'correcao',
      },
      {
        title: 'Categorias do sistema não podem mais ser excluídas',
        description: 'Categorias que o próprio sistema cria e usa nos relatórios podiam ser apagadas por engano, o que quebrava a classificação do resultado sem nenhum aviso. Agora elas ficam protegidas.',
        category: 'seguranca',
      },
      {
        title: 'Aviso ao pagar a fatura só em parte',
        description: 'Ao pagar parte da fatura do cartão, o sistema agora explica que aquelas compras só entram no resultado, no Regime de Caixa, quando a fatura for quitada por inteiro, e que no Regime de Competência elas já aparecem no mês da compra.',
        category: 'melhoria',
      },
      {
        title: 'Movimentações voltou a mostrar só o que passou pelo banco',
        description: 'Compras feitas no cartão passaram a aparecer misturadas com as movimentações da conta, o que dava a impressão de gasto repetido, já que o pagamento da fatura também aparece ali. A lista voltou a mostrar apenas o que entrou ou saiu de verdade das contas, e quem quiser ver tudo junto pode ligar a opção "Incluir compras no cartão".',
        category: 'correcao',
      },
      {
        title: 'Fatura fechada agora consta como fechada nos relatórios',
        description: 'A situação "Fechada" da fatura existia apenas na tela e não era registrada, então relatórios e consultas não conseguiam distinguir uma fatura fechada de uma ainda aberta. Agora ela é registrada e atualizada automaticamente todo dia.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.22.4',
    date: '4 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Escolha como quer ler o seu resultado: Caixa ou Competência',
        description: 'A DRE ganhou um seletor com duas visões. No Regime de Caixa, cada valor entra no mês em que o dinheiro realmente entrou ou saiu da conta, e só aparece o que já foi pago ou recebido. No Regime de Competência, cada valor entra no mês em que o gasto ou a venda aconteceu, mesmo que ainda não tenha sido pago. A primeira responde "quanto sobrou no bolso este mês", a segunda responde "quanto este mês realmente custou". O documento exportado informa qual das duas foi usada.',
        category: 'recurso',
      },
      {
        title: 'Compras no cartão agora entram no seu resultado',
        description: 'Uma compra feita no cartão de crédito não estava sendo contada no seu resultado, nem no mês da compra nem quando você pagava a fatura. O custo simplesmente não aparecia, e o lucro na tela ficava melhor do que a realidade. Agora, ao pagar a fatura por inteiro, as compras daquela fatura passam a contar no resultado. As faturas que você já tinha pago foram acertadas automaticamente.',
        category: 'correcao',
      },
      {
        title: 'O resultado de um mês fechado não muda mais depois',
        description: 'A DRE misturava duas regras: mostrava apenas o que já tinha sido pago, mas colocava o valor na data da compra. Na prática, um gasto de janeiro pago em março só aparecia em março, e aí o resultado de janeiro mudava para trás. Agora cada regime é coerente consigo mesmo e um mês fechado permanece fechado.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.22.3',
    date: '4 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'O limite do cartão volta quando você paga a fatura',
        description: 'Ao pagar a fatura do cartão, o valor pago não estava sendo abatido do cartão. O limite disponível só diminuía e nunca voltava, então depois de alguns meses um cartão aparecia estourado mesmo estando tudo pago. Agora o pagamento abate a fatura e libera o limite na hora. Os cartões que você já tinha pago foram acertados automaticamente, sem precisar refazer nada.',
        category: 'correcao',
      },
      {
        title: 'Transferência entre contas não conta mais como faturamento',
        description: 'Quando você transferia dinheiro de uma conta sua para outra, o valor era somado ao seu faturamento no painel, no resumo do financeiro e no gráfico de fluxo de caixa, inflando o número. Transferir dinheiro entre as suas próprias contas não é receita, e agora fica de fora dessas contas.',
        category: 'correcao',
      },
      {
        title: 'Tela do cartão de crédito renovada',
        description: 'O cartão agora abre com um painel na cor do banco, mostrando o valor da fatura em aberto em destaque, uma barra de quanto do limite você já usou e, numa linha só, o limite total, o valor disponível e os dias de fechamento e vencimento. A lista de faturas ganhou etiquetas coloridas por situação, com as que ainda não foram pagas aparecendo primeiro.',
        category: 'melhoria',
      },
      {
        title: 'O sistema mostra em qual fatura a compra vai cair',
        description: 'Ao lançar uma despesa no cartão, o formulário já informa para qual fatura ela vai antes de você confirmar. No parcelado, mostra linha por linha. O cadastro do cartão também passou a explicar, com os dias que você escolheu, quando a fatura fecha e quando ela vence.',
        category: 'melhoria',
      },
      {
        title: 'Botão de pagar fatura agora explica quando está travado',
        description: 'Antes do fechamento a fatura ainda está recebendo compras e não pode ser paga. Numa das telas o botão aparecia liberado e o pagamento falhava só depois do clique. Agora o botão fica travado com um cadeado e informa a data em que o pagamento é liberado, nas duas telas.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.22.2',
    date: '3 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Tela de Notas Fiscais renovada',
        description: 'A tela ganhou cartões coloridos com a contagem de notas autorizadas, em processamento, recusadas e canceladas, e um resumo "Como funciona?" para quem está começando. Agora dá para ordenar a lista por qualquer coluna, filtrar por situação e por período, e abrir a linha da nota para ver os detalhes completos sem sair da tela — cliente, CNPJ, descrição do serviço, chave e valores.',
        category: 'melhoria',
      },
      {
        title: 'Quem emitiu cada nota',
        description: 'A lista agora mostra a foto de quem emitiu cada nota fiscal. Vale para as notas emitidas de agora em diante.',
        category: 'recurso',
      },
      {
        title: 'Botão de emitir sempre à mão',
        description: 'O botão de emitir nota deixou de ficar só no topo da tela, onde sumia assim que você descia na lista. Agora ele acompanha a rolagem, no canto inferior, tanto no computador quanto no celular.',
        category: 'melhoria',
      },
      {
        title: 'Nota fiscal de serviço agora sai direto, sem intermediário',
        description: 'A emissão passou a falar diretamente com o sistema oficial da nota fiscal de serviço, no padrão nacional. A nota é autorizada na hora, em vez de ficar numa fila esperando resposta, e o cancelamento também é imediato. Isso deixa a emissão mais rápida, mais estável e nos permite atender cidades que antes ficavam de fora.',
        category: 'recurso',
      },
      {
        title: 'PDF da nota fiscal disponível para baixar',
        description: 'Toda nota autorizada agora tem o documento em PDF para baixar e enviar ao seu cliente, direto do menu da nota na lista. Vale também para nota já cancelada, porque ela continua fazendo parte da sua escrituração.',
        category: 'recurso',
      },
      {
        title: 'Certificado digital guardado com segurança',
        description: 'Ao enviar seu certificado digital A1, ele passa a ser guardado criptografado e só é aberto no momento exato de assinar uma nota sua. Você autoriza essa guarda no ato do envio, e a validade do certificado passa a aparecer na tela, com aviso quando estiver perto de vencer. Todo acesso ao certificado fica registrado.',
        category: 'seguranca',
      },
      {
        title: 'Códigos fiscais direto no cadastro do serviço',
        description: 'Os códigos de tributação que a prefeitura exige agora ficam no cadastro do seu tipo de serviço, numa aba de dados fiscais. Ao emitir uma nota, basta escolher o serviço e os códigos vêm preenchidos — não precisa procurar código a cada nota.',
        category: 'melhoria',
      },
      {
        title: 'Cancelamento de nota mais claro e mais seguro',
        description: 'A confirmação de cancelamento passou a mostrar qual nota você está cancelando (número, cliente e valor) e avisa que o cancelamento é registrado na prefeitura e não tem volta. O motivo é obrigatório por exigência legal, e a tela agora informa o tamanho mínimo em vez de recusar sem explicar.',
        category: 'melhoria',
      },
      {
        title: 'Cancelou a nota e a tela continuava mostrando autorizada',
        description: 'Depois de cancelar uma nota, a lista não se atualizava e a nota seguia aparecendo como autorizada, dando a impressão de que o cancelamento havia falhado. Agora a lista se atualiza sozinha assim que o cancelamento é concluído.',
        category: 'correcao',
      },
      {
        title: 'Não dava para emitir de novo depois de cancelar',
        description: 'Ao cancelar uma nota e precisar emitir outra para o mesmo cliente, no mesmo valor e no mesmo mês, o sistema respondia que a nota já havia sido emitida e bloqueava. Agora a nova nota é emitida normalmente, e a nota cancelada continua guardada com o número dela, como manda a escrituração.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.22.1',
    date: '3 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Aviso atravessado por cima dos mapas',
        description: 'O serviço que fornecia as imagens de fundo dos mapas passou a imprimir um aviso em inglês sobre cada pedaço do mapa. Como as imagens continuavam chegando normalmente, nada acusava erro, o mapa simplesmente aparecia sujo no painel, na tela de rastreamento e no link de acompanhamento que o cliente recebe. Trocamos o fornecedor das imagens e os mapas voltaram a aparecer limpos, no tema claro e no escuro.',
        category: 'correcao',
      },
      {
        title: 'Mapas mais estáveis no celular do técnico',
        description: 'Sair da tela do mapa enquanto ela ainda estava carregando, algo comum em conexão lenta no campo, deixava resíduo na memória do aparelho. Depois de algumas idas e vindas o mapa podia parar de aparecer, sem nenhum aviso. Corrigimos, e agora o mapa é liberado corretamente ao sair da tela.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.22.0',
    date: '3 de setembro de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Módulo de Notas Fiscais revisado por inteiro',
        description: 'Passamos por todo o caminho de emissão, do cadastro fiscal da empresa até o cancelamento da nota, e corrigimos o que impedia a emissão de funcionar. As melhorias abaixo fazem parte dessa revisão, e é sobre essa base que as próximas evoluções do fiscal vão chegar.',
        category: 'melhoria',
      },
      {
        title: 'Retenção de ISS na nota fiscal saía trocada',
        description: 'O campo que indica quem recolhe o ISS estava com as opções invertidas e já vinha marcado como retido. Na prática, toda nota emitida declarava um imposto retido pelo cliente que não existia, e o valor líquido aparecia errado na tela. Agora as opções estão corretas e a nota nasce como não retida, que é o caso da grande maioria dos serviços.',
        category: 'correcao',
      },
      {
        title: 'Notas do Simples Nacional recusadas pela prefeitura',
        description: 'Faltavam na nota informações do Simples Nacional que a prefeitura exige, e por isso ela podia ser recusada. Agora esses dados vão junto automaticamente, e nas Configurações Fiscais você escolhe como sua empresa recolhe os tributos no Simples.',
        category: 'correcao',
      },
      {
        title: 'Situação da nota fiscal em português',
        description: 'O acompanhamento da nota aparecia com termos em inglês e sem cor, e por causa disso os botões de baixar o PDF e de cancelar não apareciam. Agora a situação é exibida em português, com destaque visual, e as ações ficam disponíveis quando a nota é autorizada.',
        category: 'correcao',
      },
      {
        title: 'Liberação da emissão travada mesmo com tudo configurado',
        description: 'A confirmação de que a sua cidade já emite nota no padrão nacional não estava sendo feita, o que deixava a emissão bloqueada mesmo depois de preencher tudo. Agora essa verificação acontece ao salvar os dados da empresa, e há um botão para conferir de novo quando quiser.',
        category: 'correcao',
      },
      {
        title: 'Configurações Fiscais mais claras',
        description: 'O selo de "apto a emitir" ficava verde antes da hora, mesmo faltando registrar a empresa ou enviar o certificado. Agora ele só acende quando está tudo pronto, a Inscrição Municipal aparece junto do CNPJ onde ela é pedida, e o formulário avisa o que falta antes de você tentar emitir.',
        category: 'melhoria',
      },
      {
        title: 'Rascunho de nota perdia valores ao reabrir',
        description: 'Ao continuar o preenchimento de uma nota salva como rascunho, alguns valores voltavam zerados. Agora o rascunho é reaberto exatamente como você deixou.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.21.29',
    date: '2 de setembro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Criação de usuários mais confiável',
        description: 'Corrigimos uma falha em que criar um novo usuário podia parar no meio do caminho e deixar um acesso incompleto, que não funcionava e ainda impedia novas tentativas com o mesmo e-mail. Agora o cadastro é sempre concluído por inteiro, e se você tentar de novo um acesso que ficou incompleto, o sistema completa sozinho.',
        category: 'correcao',
      },
      {
        title: 'Mensagens de erro mais claras ao criar usuário',
        description: 'Quando algo impede a criação de um usuário, a tela agora mostra o motivo real em português, por exemplo quando o e-mail já está cadastrado, em vez de um aviso técnico genérico.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.21.28',
    date: '30 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cadastre um cliente novo sem sair da tela de equipamentos',
        description: 'Ao cadastrar um equipamento, se o cliente ainda não existe você cria ele na hora ali mesmo: no campo de cliente, é só digitar o nome e tocar em criar. O cliente já fica selecionado no equipamento, sem precisar abrir outra tela. Nesse cadastro rápido, informar o CPF ou CNPJ é opcional, então dá para registrar só com o nome quando você ainda não tem o documento em mãos.',
        category: 'melhoria',
      },
      {
        title: 'Ajustes visuais no tema escuro',
        description: 'Corrigimos uma aba que aparecia com o texto quase invisível no tema escuro e padronizamos o visual de alguns botões para acompanhar melhor o tema, deixando a leitura mais confortável.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.21.27',
    date: '28 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Orçamentos e propostas com CNPJ e endereço do cliente',
        description: 'Agora o documento do orçamento e da proposta mostra também o CNPJ e o endereço completo do cliente, além do nome, telefone e e-mail, tanto na visualização e no PDF dentro do sistema quanto no link enviado ao cliente. Assim o documento fica mais formal e completo, do mesmo jeito que já exibe os dados da sua empresa. Quando o cliente ainda não tem esses dados cadastrados, o documento simplesmente mostra o que estiver disponível, sem nada em branco.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.21.25',
    date: '26 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Renovação da assinatura no cartão reconhecida na hora',
        description: 'Quando a renovação mensal da sua assinatura é paga no cartão de crédito, o sistema agora reconhece o pagamento automaticamente e já atualiza a data de vencimento na hora. Antes, em alguns casos, a renovação era paga mas a data não avançava sozinha, o que podia gerar bloqueio indevido e precisava de ajuste manual. Agora o fluxo é automático e seguro.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.21.24',
    date: '26 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Edição de material no Estoque mais fácil e sem travar',
        description: 'Ajustamos a tela de editar material no Estoque. Os campos de preço de custo e de venda não vêm mais com um zero grudado na frente que você precisava apagar, e agora aceitam valores com vírgula normalmente, como 490,00. Também corrigimos um erro que impedia salvar quando você tinha mais de um material sem código cadastrado, que mostrava a mensagem "já existe um registro com esses dados" mesmo sendo materiais diferentes.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.21.23',
    date: '26 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Buscar e cadastrar direto nos campos de seleção',
        description: 'Vários campos de escolha ficaram mais rápidos: cliente, categoria, conta, origem e grupo agora têm busca (é só começar a digitar) e a opção de cadastrar um novo item ali mesmo, sem sair da tela. Isso vale em vários lugares do sistema, como leads, lançamentos e transferências no financeiro, pagamento de fatura de cartão e cadastro de materiais.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.21.22',
    date: '26 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'QR Code na cobrança para o cliente pagar na hora',
        description: 'Ao gerar uma cobrança, agora aparece um QR Code do link de pagamento logo acima do link. Se você estiver com o cliente por perto, ele aponta a câmera e paga na hora. O QR usa a identidade visual da sua empresa quando você tem marca própria (white-label).',
        category: 'recurso',
      },
      {
        title: 'Link de pagamento completo',
        description: 'Corrigimos o link de pagamento gerado, que vinha sem o endereço do site. Agora ele já vem completo e funcional, pronto para copiar ou enviar pelo WhatsApp.',
        category: 'correcao',
      },
      {
        title: 'Cadastrar cliente na hora, bem à vista',
        description: 'Na hora de escolher o cliente da cobrança, a opção de cadastrar um cliente novo agora aparece sempre, logo na lista, sem precisar digitar primeiro. Mais rápido quando o cliente ainda não está no sistema.',
        category: 'melhoria',
      },
      {
        title: 'Parcelamento no cartão até 12x',
        description: 'Ao cobrar no cartão, o parcelamento (de 1 a 12 vezes) agora aparece por padrão, junto com a opção de repassar ou não os juros ao cliente. Você ainda pode ajustar o limite de parcelas nas configurações de recebimentos.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.21.21',
    date: '26 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Central de Cobranças no Financeiro',
        description: 'O Financeiro agora tem uma aba "Cobranças" com todas as suas cobranças num lugar só: totais de quanto você tem a receber, já recebeu e está vencido, filtros por situação, busca por cliente e o botão de gerar uma nova cobrança. De cada cobrança você copia o link de pagamento e, quando já foi paga, pode estornar por ali mesmo.',
        category: 'recurso',
      },
      {
        title: 'Buscar e cadastrar o cliente na hora de cobrar',
        description: 'Ao gerar uma cobrança, o campo de cliente agora tem busca: é só digitar o nome. E se o cliente ainda não estiver cadastrado, você cria na hora, ali mesmo (preenchendo o CNPJ, os dados vêm preenchidos automaticamente), sem sair da tela.',
        category: 'melhoria',
      },
      {
        title: 'Parcelamento no cartão com ou sem juros pro cliente',
        description: 'Ao cobrar no cartão, você escolhe em quantas vezes parcelar e se quer repassar os juros ao cliente. Se informar uma taxa de juros, o sistema já mostra o valor de cada parcela e o total, de forma transparente. Deixando os juros em zero, o parcelamento sai sem acréscimo para o cliente.',
        category: 'recurso',
      },
      {
        title: 'Ajuste de alinhamento no celular',
        description: 'Corrigimos o alinhamento dos campos das opções avançadas da cobrança no celular, que ficavam desencontrados em telas menores.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.21.20',
    date: '25 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Nova experiência para emitir NFS-e',
        description: 'Emitir nota fiscal de serviço ficou mais simples e organizado. Agora você preenche a nota em etapas guiadas (dados do tomador, serviço, valores e uma revisão final antes de emitir), com o total e o que ainda falta sempre à vista. Dá pra salvar como rascunho e continuar depois. A tela de Notas Fiscais também foi renovada: lista com busca e filtros, a situação de cada nota bem visível (rascunho, processando, autorizada, cancelada) e as ações certas em cada linha, como continuar um rascunho, emitir, baixar PDF ou XML, ver o histórico ou cancelar.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.21.19',
    date: '25 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Configuração fiscal explica quando o registro não conclui',
        description: 'Ao configurar a emissão de notas fiscais, se o registro da sua empresa não for concluído, agora explicamos o motivo com clareza e o que fazer. Quando é algo nos seus dados, mostramos exatamente o que corrigir, quando é uma indisponibilidade momentânea do serviço fiscal, avisamos que não é problema seu e que basta tentar de novo em instantes. Antes, o aviso sumia rápido e o envio do certificado ficava bloqueado sem explicação, dando a impressão de que faltava salvar algo.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.21.18',
    date: '23 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Tela de Assinatura repaginada',
        description: 'A tela de Assinatura ficou mais clara e completa. Seu plano e o valor a pagar aparecem juntos, ao lado de um resumo do uso da conta (usuários e notas fiscais emitidas no mês). Ao gerenciar o plano, você vê o resumo com o total atualizando na hora conforme escolhe os módulos, e ajusta o nível de notas fiscais no mesmo lugar. Na hora de cancelar, quando faz sentido, oferecemos um plano mais econômico como alternativa, e o cancelamento passa a interromper a cobrança automática (Pix Automático ou cartão), mantendo seu acesso até o vencimento.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.21.17',
    date: '23 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Configurações fiscais mais organizadas',
        description: 'A tela de Configurações fiscais ficou mais fácil de navegar. No computador, as etapas (Empresa, Certificado e Impostos) agora aparecem em um menu lateral à esquerda, com o conteúdo ao lado, deixando claro em que passo você está. No celular, as etapas viram uma barra deslizável no topo. Nada mudou no que você preenche, só ficou mais bem organizado.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.21.16',
    date: '23 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Correção no cadastro para emissão de Nota Fiscal (NFS-e)',
        description: 'Ao configurar a emissão de Nota Fiscal, empresas que já tinham o endereço cadastrado podiam receber um aviso de código do município faltando na hora de registrar a emissão ou de enviar o certificado digital. Agora o sistema busca esse código sozinho a partir do CEP, sem você precisar fazer nada, e o cadastro é concluído normalmente.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.21.15',
    date: '23 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Novo segmento: assistência técnica de informática',
        description: 'A Dominex agora também atende lojas de informática e assistências técnicas de celular, notebook e computador. Para esse ramo, a Área do Técnico ganhou ferramentas próprias: uma calculadora de fonte, que indica a potência ideal da fonte pelo consumo das peças; um conversor de armazenamento e velocidade, que explica, por exemplo, por que um HD de 1 TB aparece com menos espaço no Windows; e um laudo técnico pronto para gerar em PDF e entregar ao cliente, com os dados do aparelho, o diagnóstico, o serviço feito e a garantia. Se o seu negócio é desse ramo, fale com a gente para ativar o segmento.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.21.14',
    date: '23 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Fotos maiores no relatório da ordem de serviço no computador',
        description: 'Quando você abre o relatório online da ordem de serviço no computador, as fotos agora aparecem bem maiores e se ajustam sozinhas ao espaço da tela, deixando cada registro mais fácil de ver, sem precisar clicar em cada uma. No celular a visualização continua igual e o PDF baixado não muda.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.21.13',
    date: '23 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Vídeos tocam direto no relatório online',
        description: 'Quando o técnico anexa um vídeo na ordem de serviço, ele agora aparece pronto para assistir no relatório online, tanto para você quanto para o seu cliente pelo link, no tamanho e na proporção em que foi gravado (vídeo em pé fica em pé, sem cortes nem barras pretas). Antes, no lugar do vídeo aparecia só um aviso de texto. No PDF baixado, o vídeo continua indicado como disponível no relatório online, já que arquivos de vídeo não rodam dentro de um PDF.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.21.11',
    date: '23 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Assinatura no cartão e Pix Automático',
        description: 'As assinaturas agora aceitam também cartão de crédito recorrente (a cobrança sai sozinha a cada ciclo) e Pix Automático. Esses meios aparecem ao criar uma assinatura. Se a sua conta na operadora de pagamento ainda não tiver esses recursos liberados, o próprio sistema te mostra um passo a passo de como ativar, em vez de dar um erro. Os dados do cartão são processados com segurança pela operadora, o sistema nunca guarda o número do cartão.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.21.10',
    date: '23 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Estorne uma cobrança pela tela',
        description: 'Na ficha do cliente, nas cobranças já pagas, agora tem a opção "Estornar": você devolve o valor ao cliente direto pelo sistema, com uma confirmação antes. A cobrança passa a aparecer como "Estornado" assim que o estorno é processado.',
        category: 'recurso',
      },
      {
        title: 'Confirmação automática de pagamentos',
        description: 'O sistema passou a reconferir sozinho, de tempos em tempos, as cobranças em aberto direto na operadora de pagamento. Assim, se uma confirmação se perder por falha de comunicação, o pagamento é reconhecido e baixado automaticamente do mesmo jeito. Você não perde uma baixa.',
        category: 'melhoria',
      },
      {
        title: 'Portal do cliente: contratos e idioma de volta',
        description: 'Corrigimos o portal do cliente, que havia deixado de listar os contratos e de respeitar o idioma configurado. Agora o cliente vê os contratos dele e o portal aparece no idioma certo.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.21.9',
    date: '23 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Gere a cobrança direto do orçamento',
        description: 'No orçamento, agora tem a opção "Gerar cobrança": ela já vem pronta com o cliente e o valor do orçamento, é só confirmar. E na proposta que o cliente recebe, aparece um botão "Pagar" que leva direto para a tela de pagamento. Fecha o ciclo: aprovou, cobrou.',
        category: 'recurso',
      },
      {
        title: 'Seu cliente paga pelo portal',
        description: 'Os portais do cliente e do contrato ganharam a seção "Cobranças": o seu cliente vê ali as cobranças em aberto e paga na hora, por Pix, boleto ou cartão. Menos cobrança manual e menos inadimplência.',
        category: 'recurso',
      },
      {
        title: 'Contrato que cobra sozinho',
        description: 'No contrato, em Financeiro, você ativa o "Faturamento Recorrente": o sistema cria uma assinatura que cobra automaticamente na frequência do contrato (um contrato mensal já sugere cobrança mensal) e dá baixa quando o cliente paga. Ideal para PMOC e manutenções que se repetem. Cada contrato tem no máximo um faturamento ativo por vez.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.21.8',
    date: '23 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Assinaturas: cobre seus clientes de forma recorrente',
        description: 'Agora você pode criar assinaturas para cobrar seus clientes automaticamente, na frequência que escolher (mensal, trimestral, anual e outras), por Pix ou boleto. O sistema gera a cobrança a cada ciclo e dá baixa sozinho quando o cliente paga. Na aba Assinaturas, dentro do Financeiro, você acompanha a lista de assinaturas ativas, o total de receita recorrente por mês e pode cancelar quando quiser. Cobrança no cartão de forma recorrente e Pix Automático chegam em breve.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.21.7',
    date: '22 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Salvar foto do relatório de serviço nas Fotos do iPhone',
        description: 'Ao abrir uma foto no relatório de serviço e tocar em baixar, o iPhone agora oferece a opção Salvar Imagem para guardar direto nas Fotos. No Android e no computador, a imagem continua sendo baixada na hora, como antes.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.21.6',
    date: '22 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'QR Codes com a sua marca no centro',
        description: 'Os QR Codes do sistema (pagamento, equipamento, contrato e portais) agora aparecem com um logo no meio. Se você usa white-label, é o logo da sua empresa, e dá para personalizar o estilo do QR (formato dos pontos, dos cantos e a cor) nas configurações. Sem white-label, aparece a marca Dominex. A tela de pagamento também ficou mais limpa e integrada.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.21.5',
    date: '22 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Personalize suas cobranças do seu jeito',
        description: 'Agora você configura tudo das cobranças na aba Recebimentos: prazo de vencimento padrão, desconto para quem paga antes, quais meios de pagamento aceitar, número de parcelas no cartão, e em qual conta e categoria a receita entra no seu Financeiro. E, em cada cobrança, dá para ajustar multa, juros e desconto na hora, nas "Opções avançadas".',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.21.4',
    date: '22 de agosto de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Multa e juros por atraso automáticos nas cobranças',
        description: 'Agora você define uma multa e um juros ao mês (por padrão 2% de multa e 1% de juros) e o sistema já aplica isso nas suas cobranças quando o cliente paga em atraso. Configura uma vez na aba Recebimentos e vale para as próximas cobranças. Dá para ajustar os percentuais quando quiser.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.21.3',
    date: '22 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Telas de cobrança e pagamento mais limpas e alinhadas',
        description: 'Demos um acabamento nas telas de cobrança e de pagamento para deixá-las com o mesmo visual limpo e sóbrio do resto do sistema, incluindo a tela de "pagamento confirmado" que o seu cliente vê ao pagar.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.21.2',
    date: '22 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cobranças agora aparecem na ficha de cada cliente',
        description: 'Na tela de um cliente chegou a aba "Cobranças": você vê num lugar só quanto ele tem em aberto e quanto já pagou, com a lista das cobranças dele. Dá para cobrar com um clique já com o nome dele preenchido, copiar o link, mandar pelo WhatsApp ou abrir a tela de pagamento na hora.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.21.1',
    date: '22 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'A taxa da cobrança entra como despesa para o caixa bater',
        description: 'No módulo Cobranças, quando o cliente paga, a tarifa cobrada pelo meio de pagamento agora entra sozinha como uma despesa no seu Financeiro. A receita aparece cheia e a taxa fica registrada à parte, deixando seu caixa igual ao que realmente caiu na conta. Dá para ligar ou desligar esse lançamento na tela de Recebimentos.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.21.0',
    date: '22 de agosto de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Cobre seus clientes por Pix, boleto e cartão direto no sistema',
        description: 'Chegou o módulo Cobranças. Conecte sua conta e gere um link de pagamento em segundos para qualquer cliente: Pix (com código e QR Code), boleto ou cartão de crédito. É só enviar o link, inclusive pelo WhatsApp. Quando o cliente paga, a cobrança dá baixa sozinha no seu Financeiro, saindo de "a receber" e entrando como recebido, sem você precisar lançar nada. Você vê as taxas antes de cobrar e pode ligar ou desligar o lançamento automático quando quiser.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.20.4',
    date: '21 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Correção no saldo do extrato de funcionário',
        description: 'Ao excluir um lançamento (vale, bônus, etc.) no extrato de um funcionário, o saldo total e o "Saldo após" de cada lançamento podiam ficar diferentes do valor real. Corrigido: agora, ao excluir qualquer lançamento, o saldo é recalculado corretamente — os pagamentos zeram o que estava em aberto e o saldo volta certinho para o salário base.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.20.3',
    date: '20 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Foto do ponto sai carimbada com data, hora e local',
        description: 'Ao registrar o ponto e tirar a selfie, a imagem é salva já com uma faixa na parte de baixo mostrando o nome do funcionário, a data e a hora, o endereço e as coordenadas (latitude e longitude) de onde a batida foi feita, além do nome e do logo da sua empresa — a comprovação de quando e onde foi feito fica gravada direto na foto.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.20.2',
    date: '20 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Reforço no isolamento de dados entre empresas',
        description: 'Ajustamos o cadastro de equipamentos e as telas de configuração para garantir que cada empresa veja somente os próprios campos, categorias e listas. Os campos personalizados que você cria ou remove passam a valer apenas para a sua conta, sem influência de outras empresas. Também reforçamos a privacidade da localização dos técnicos, que fica restrita à sua equipe.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.20.1',
    date: '17 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Relatório de serviço em PDF sem cortes e mais organizado',
        description: 'Melhoramos o PDF do relatório de serviço da ordem concluída. Os itens do checklist não são mais divididos no meio da quebra de página, as fotos aparecem alinhadas sem sobrepor umas às outras e cada página ganhou uma margem para respirar. O cabeçalho ficou reto no topo e o documento saiu mais limpo e profissional para enviar ao cliente.',
        category: 'correcao',
      },
      {
        title: 'Selos de status mais legíveis e fotos em galeria',
        description: 'Os selos de resposta (Conforme, Não Conforme, Sim, Não e as opções selecionadas) agora aparecem preenchidos com cor e texto branco, bem mais fáceis de ler. As fotos do serviço são exibidas em galeria, separadas por Antes, Durante e Depois.',
        category: 'melhoria',
      },
      {
        title: 'Link para o relatório online direto no PDF',
        description: 'O PDF passou a trazer no rodapé um link clicável "Ver relatório online" que abre a versão sempre atualizada da ordem de serviço. Quando houver resposta em vídeo, o PDF mostra um aviso indicando que o vídeo está disponível no relatório online.',
        category: 'melhoria',
      },
      {
        title: 'Relatório de serviço focado no que foi executado',
        description: 'Para manter o documento entregue ao cliente voltado ao serviço realizado, os valores financeiros (mão de obra, peças e total) deixaram de aparecer no relatório de serviço em PDF. Esses valores continuam disponíveis normalmente dentro do sistema.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.20.0',
    date: '17 de agosto de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Novo visual: menu escuro por padrão, mais sóbrio e profissional',
        description: 'O menu lateral e o superior agora vêm num visual escuro, mais elegante, com um realce na cor da sua empresa no item selecionado (inclusive nos subitens de cada seção). Se preferir o menu claro acompanhando o tema, é só mudar em Configurações → Aparência, na opção "Menu (lateral e superior)". O restante do sistema também ficou mais sóbrio, com botões e destaques mais discretos — o verde continua nos valores positivos e confirmações.',
        category: 'melhoria',
      },
      {
        title: 'Ordem de serviço: equipamentos e checklists na mesma etapa',
        description: 'Ao criar ou editar uma OS, os checklists agora ficam junto dos equipamentos, na etapa "Equipamentos e Checklists" — cada equipamento abre com os seus checklists dentro, e logo abaixo há uma seção de "Checklists avulsos" para o que não é por equipamento. Ficou igual ao fluxo de contrato e ao de editar a OS. Os campos de escolher checklist ganharam busca por nome.',
        category: 'melhoria',
      },
      {
        title: 'Ordem de serviço: criar tipo de serviço na hora e agenda junto do responsável',
        description: 'No cadastro de OS, dá para criar um tipo de serviço novo direto pelo "+" ao lado do campo, sem sair da tela. O técnico responsável passou para a etapa de agendamento, agrupando "quando e quem executa", e a escolha entre cliente cadastrado e cliente avulso virou uma alavanca mais clara.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.19.12',
    date: '16 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Busca na hora de escolher os checklists da ordem de serviço',
        description: 'Quando você edita os checklists de uma ordem de serviço, agora aparece um campo de busca no topo da lista. Basta digitar parte do nome para filtrar e encontrar o checklist na hora, sem rolar a lista inteira. A busca ignora acentos e maiúsculas, então "agua" já encontra "Água".',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.19.11',
    date: '16 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Estoque respeita o acesso de cada usuário aos locais',
        description: 'Os números do topo do Estoque (total de itens, valor investido e estoque baixo) agora mostram apenas o local selecionado, em vez de somar todos os locais de uma vez. Além disso, quem tem acesso limitado a certos locais não vê mais o valor nem os materiais dos locais que não pode acessar. Assim, cada pessoa enxerga só o que está no seu alcance.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.19.10',
    date: '15 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Link de avaliação do Google mais fácil de configurar',
        description: 'Agora, nas configurações da pesquisa de satisfação, você gera o link de avaliação do Google apenas colando o link da sua empresa no Google Maps, sem precisar procurar o link de avaliação por conta própria. Um botão de instruções mostra o passo a passo para encontrar o link da sua empresa.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.19.9',
    date: '15 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Posição de Estoque respeita o acesso por local',
        description: 'A tela de Posição de Estoque agora mostra apenas os locais de estoque que cada pessoa tem permissão de ver, seguindo o controle de acesso configurado em cada local. Antes ela exibia todos os locais da empresa, mesmo os restritos.',
        category: 'correcao',
      },
      {
        title: 'Abas de local na Posição de Estoque',
        description: 'A Posição de Estoque ganhou abas de local no topo, no mesmo estilo da tela de Estoque, para você alternar rapidamente entre os locais ou ver a soma de todos de uma vez.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.19.8',
    date: '15 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Editar equipamentos e checklists durante o atendimento',
        description: 'Durante o preenchimento de uma ordem de serviço, um novo botão Editar OS abre uma tela para você montar o escopo na hora: cadastrar equipamentos do cliente, escolher um ou mais checklists para cada equipamento e também adicionar checklists soltos na ordem. Ideal para quando o técnico chega no cliente e encontra mais aparelhos do que o previsto. O botão fica disponível apenas para os usuários que você liberar nas permissões, e o que já foi preenchido é sempre preservado, com aviso antes de remover qualquer resposta.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.19.7',
    date: '15 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Convite para avaliação no Google na pesquisa de satisfação',
        description: 'Depois que o cliente responde a pesquisa de satisfação da ordem de serviço, ele pode receber um convite para avaliar a sua empresa no Google. Você cadastra o link nas configurações da pesquisa e escolhe quando o convite aparece: sempre ou só a partir de uma nota que você define. Deixe o link em branco para manter desativado.',
        category: 'recurso',
      },
      {
        title: 'Pesquisa e checklist do PMOC de volta no link público da OS',
        description: 'Corrigimos uma falha em que a pesquisa de satisfação e o checklist do PMOC haviam parado de aparecer para o cliente no link público da ordem de serviço. Tudo voltou a ser exibido normalmente.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.19.6',
    date: '15 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Controle de acesso ao Mapa e Rastreamento',
        description: 'A tela Mapa e Rastreamento agora tem permissão própria, então você decide quais usuários podem acompanhar a localização das equipes em tempo real. Quem não tem a permissão não vê mais o mapa no menu nem consegue abri-lo pelo link direto. Todos que já usavam o mapa continuam com acesso, sem precisar fazer nada.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.19.5',
    date: '15 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Controle de acesso por local de estoque',
        description: 'Agora você escolhe quais usuários enxergam e movimentam cada local de estoque. Por padrão, todos continuam vendo todos os locais, mas você pode restringir um local a pessoas específicas, por exemplo, o técnico de segurança só no estoque de EPI e cada técnico só no carro dele. Administradores e gestores sempre têm acesso a tudo.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.19.3',
    date: '8 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Todos os dados do equipamento no portal',
        description: 'O portal do cliente agora mostra todas as informações de cada equipamento, categoria, capacidade, data de instalação, garantia e os campos personalizados da sua empresa, do mesmo jeito que você vê por dentro do sistema.',
        category: 'melhoria',
      },
      {
        title: 'Equipamentos no portal do contrato',
        description: 'O portal do contrato ganhou uma nova aba de Equipamentos, onde o cliente pode ver a lista de equipamentos da unidade e todos os detalhes de cada um.',
        category: 'recurso',
      },
      {
        title: 'Avaliação do portal mostra as estrelas de cada item',
        description: 'Ao avaliar um atendimento pelo portal, o cliente agora vê as estrelas de cada item da avaliação, e não só a nota geral, igual ao link público da ordem de serviço. Vale no computador e no celular.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.19.2',
    date: '7 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Planilha do PMOC não repete mais as tarefas',
        description: 'Corrigimos um problema em que a planilha do PMOC podia sair com a mesma tarefa repetida várias vezes em cada equipamento, deixando o documento enorme e confuso. Agora cada tarefa aparece uma única vez. Também resolvemos a origem, que fazia as tarefas se acumularem a cada vez que o contrato era editado e salvo.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.19.1',
    date: '7 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'App se recupera sozinho após uma atualização',
        description: 'Corrigimos um caso em que, logo depois de uma atualização do sistema, o navegador podia ficar preso numa versão antiga e mostrar uma tela de erro ao entrar, sem resolver nem recarregando. Agora o aplicativo detecta essa situação, se limpa e recarrega sozinho na versão nova, sem você precisar fazer nada.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.19.0',
    date: '7 de agosto de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Anexe seus próprios documentos ao contrato',
        description: 'Na aba Documentos de qualquer contrato agora tem o botão Anexar documento, para subir arquivos do seu computador (PDF, foto, planilha e outros). Cada anexo entra na lista com o nome que você escolher, ao lado dos documentos gerados pelo sistema, e você pode baixar, renomear ou excluir quando quiser. Quando você libera os documentos no portal, os anexos também ficam disponíveis para o cliente baixar.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.18.1',
    date: '5 de agosto de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Salvar em PDF agora baixa o arquivo na hora',
        description: 'No extrato do funcionário, nos recibos de pagamento e vale, e nos relatórios financeiros, o botão de salvar em PDF passou a baixar o arquivo direto com um clique, sem abrir a caixa de impressão do navegador. Em documentos longos, o PDF continua bem dividido entre as páginas, sem cortar linhas no meio.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.18.0',
    date: '30 de julho de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Pagamento de funcionário no modo CLT com folha',
        description: 'Ao pagar um funcionário você agora escolhe entre Normal e CLT. No modo CLT, o sistema calcula sozinho os descontos do mês (INSS, Imposto de Renda e vale-transporte) e já mostra o valor líquido a pagar, com proventos, descontos e bases lado a lado. Os valores são estimativas conforme a legislação da competência e não substituem a orientação do seu contador.',
        category: 'recurso',
      },
      {
        title: 'Holerite (Recibo de Pagamento de Salário) pronto para a contabilidade',
        description: 'No modo CLT, o comprovante de pagamento sai como um contra-cheque no modelo clássico brasileiro, com proventos, descontos, líquido e as bases de cálculo, pronto para imprimir ou salvar em PDF e entregar à contabilidade. Você pode gerar o mesmo holerite de novo a qualquer momento pelo extrato do funcionário.',
        category: 'recurso',
      },
      {
        title: 'Cálculo do custo do funcionário mais completo',
        description: 'O cálculo do custo mensal ganhou detalhamento: separa o que provisionar por mês (férias, 13º e multa) dos encargos do mês (FGTS e INSS patronal), considera o regime tributário da empresa (Simples ou Lucro Real/Presumido) e o adicional de periculosidade ou insalubridade, mostrando o fator sobre o salário e o custo por hora.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.17.46',
    date: '28 de julho de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Guias de alinhamento e encaixe ao arrastar',
        description: 'Ao mover um card ou uma caixa no organograma, aparecem linhas de referência coloridas quando ele se alinha com outro (pela borda ou pelo centro), e ele encaixa sozinho na posição, do jeito que os editores de design fazem. Deixa tudo alinhado sem esforço.',
        category: 'recurso',
      },
      {
        title: 'Minimapa para navegar e botão de tela cheia',
        description: 'Um minimapa no canto mostra o organograma inteiro em miniatura, com a área visível destacada, e você navega clicando nele, ótimo para estruturas grandes. E um botão abre o organograma em tela cheia para trabalhar com mais espaço.',
        category: 'recurso',
      },
      {
        title: 'Preferências do organograma',
        description: 'Uma engrenagem no topo abre as preferências, salvas para você: escolher linhas retas ou curvas entre os cargos, o estilo do fundo do quadro (pontos, linhas, xadrez ou nenhum) e ligar ou desligar o minimapa, o encaixe na grade e as guias de alinhamento.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.17.45',
    date: '27 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Organizar do organograma não inverte mais a hierarquia',
        description: 'Ao ligar dois cargos, o Organizar agora sempre respeita quem é superior e quem é subordinado: quem sai pela base do card fica em cima e quem entra pelo topo fica embaixo, mesmo quando você desenha a linha de baixo para cima. Antes, em alguns casos, o chefe podia acabar posicionado como subordinado.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.17.44',
    date: '27 de julho de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Baixar o organograma como imagem e PDF',
        description: 'Agora dá para exportar o organograma como imagem (PNG) ou PDF direto pela tela cheia. O arquivo sai no seu tema (claro ou escuro) e traz tudo: as pessoas, as linhas que conectam os cargos e o fundo do quadro.',
        category: 'recurso',
      },
      {
        title: 'Destacar um setor e buscar uma pessoa no organograma',
        description: 'Novas ferramentas na lateral: escolha um setor para realçá-lo (o resto do quadro fica esmaecido) ou busque alguém pelo nome ou cargo, que a pessoa aparece em destaque e o quadro centraliza nela.',
        category: 'recurso',
      },
      {
        title: 'Caixas de anotação, desfazer/refazer e visão em árvore',
        description: 'Ficou mais fácil montar e revisar a estrutura: adicione caixas livres de anotação (para setores ou observações), desfaça e refaça alterações a qualquer momento e veja a empresa em formato de árvore que abre e fecha por nível.',
        category: 'recurso',
      },
      {
        title: 'Organização automática mais esperta e outros acabamentos',
        description: 'O botão Organizar agora entende quando você liga dois cargos lado a lado (mesmo nível) e mantém no lugar tudo o que estiver solto, sem ligação. Também dá para excluir uma ligação clicando nela, e o menu lateral do sistema não recolhe mais sozinho ao abrir o organograma.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.17.43',
    date: '27 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Área do Técnico e Agenda no idioma escolhido',
        description: 'Ao usar o app em inglês, espanhol ou francês, a Área do Técnico agora aparece traduzida: nomes de equipamentos, tipos de manual, ficha técnica dos compressores e os códigos de erro, com diagnóstico e solução. A Agenda também acompanha o idioma no nome do mês, nos dias da semana e na legenda.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.17.42',
    date: '27 de julho de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Relatórios de perfil em PDF sem texto cortado entre páginas',
        description: 'Os relatórios em PDF do Perfil Comportamental (o individual e o comparativo) não cortam mais parágrafos e blocos na virada de página. E o PDF gerado pelo funcionário ao terminar a avaliação passou a trazer o rodapé com a marca Dominex quando a empresa não tem identidade própria (some para quem tem white-label).',
        category: 'correcao',
      },
      {
        title: 'Teste de Perfil Comportamental e portais mais bem acabados',
        description: 'Na avaliação, a tela de resultado ganhou topo fixo com o botão Ver PDF flutuante, e a barra da escala de resposta ficou mais robusta. Nos portais públicos, o rodapé com a versão e o copyright agora fica fixo embaixo enquanto você rola a página, sem sumir no fim do conteúdo.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.17.41',
    date: '27 de julho de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Teste de Perfil Comportamental mais confortável no celular',
        description: 'A tela que o funcionário usa para responder o teste de Perfil Comportamental ganhou uma repaginada no celular: as perguntas ficaram maiores e centralizadas, as opções de múltipla escolha agora têm letras A, B, C e D e destacam ao serem escolhidas, os botões de Voltar e Avançar ficaram fixos e fáceis de tocar, e há uma animação suave ao passar de uma pergunta para a outra.',
        category: 'melhoria',
      },
      {
        title: 'Rodapé dos portais públicos acompanhando o tema claro',
        description: 'Nos portais públicos (teste de perfil, portal do cliente e do contrato), o rodapé fixo com a versão e o copyright agora segue o tema claro da página, em vez de aparecer escuro e destoando do restante da tela.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.17.40',
    date: '26 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Nome do tipo de serviço mais fiel nas ordens de serviço',
        description: 'As ordens de serviço passaram a mostrar um nome de tipo mais honesto quando o tipo de serviço não foi definido. As de PMOC aparecem como "PMOC", as demais de contrato aparecem como "Serviço", e as avulsas seguem mostrando o tipo que você escolheu. Antes, uma ordem sem tipo definido era rotulada como "Preventiva", o que podia enganar quando o serviço era outro.',
        category: 'correcao',
      },
      {
        title: 'Tipo de serviço volta a ser opcional em qualquer contrato',
        description: 'Ao cadastrar um contrato, escolher o tipo de serviço voltou a ser opcional, inclusive nos de PMOC. Como o serviço real de cada visita é definido pelos checklists e a identificação de PMOC já aparece na agenda, o campo passa a ser apenas uma sugestão para personalizar a cor e o nome do card, sem travar o salvamento.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.17.39',
    date: '26 de julho de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Perfil Comportamental agora tem perguntas de alternativa',
        description: 'Além das perguntas de escala (em que você arrasta a barra), o teste de Perfil Comportamental ganhou perguntas de alternativa: a pessoa escolhe, entre quatro opções, a que mais combina com ela. Os dois tipos aparecem misturados na mesma avaliação, e a introdução agora explica como responder cada um. O resultado do perfil continua sendo calculado no mesmo padrão de sempre.',
        category: 'recurso',
      },
      {
        title: 'Tela de Funcionários (RH) mais organizada',
        description: 'A aba Dashboard foi removida da tela de Funcionários (RH) e o Controle de Ponto passou a aparecer logo depois de Equipes, deixando a navegação mais direta.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.17.38',
    date: '26 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Ordens de serviço de PMOC sempre identificadas como PMOC na agenda',
        description: 'Na agenda, as ordens de serviço que vêm de um contrato PMOC agora aparecem sempre marcadas com a cor azul de PMOC, tanto na lista do dia quanto na visão do mês. Antes, quando o contrato PMOC estava sem o tipo de serviço preenchido, a ordem aparecia como uma manutenção comum, sem a marcação azul, e podia passar despercebida. Agora a identificação de PMOC é garantida mesmo nesses casos.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.17.37',
    date: '26 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Respostas em vídeo dos checklists: tela cheia, 30 segundos e opção de galeria',
        description: 'As perguntas de vídeo nos checklists ficaram mais completas. No celular, a gravação passou a abrir em tela cheia, com o contador e o botão de parar bem visíveis, em vez de ficar num quadradinho apertado dentro da pergunta. O tempo máximo do vídeo aumentou de 15 para 30 segundos. E, ao montar a pergunta, você decide se o técnico só pode gravar o vídeo na hora ou também pode enviar um vídeo já salvo na galeria do aparelho.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.17.36',
    date: '26 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Aplicar os checklists de um equipamento para todo o ambiente de uma vez',
        description: 'Ao montar ou editar um contrato, na etapa de ambientes e equipamentos, o modal onde você escolhe os checklists de um equipamento ganhou o botão "Aplicar a todos do ambiente". Com ele, a mesma seleção de checklists vai para todos os equipamentos daquele ambiente de uma só vez, sem precisar repetir a configuração equipamento por equipamento. O botão de aplicar só naquele equipamento passou a se chamar "Aplicar ao equipamento".',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.17.35',
    date: '26 de julho de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Histórico do perfil agora compara também o lado emocional',
        description: 'No Histórico do Perfil Comportamental, além da evolução do perfil e das competências, agora você também vê o Perfil Emocional comparado entre as avaliações, lado a lado. Fica mais fácil enxergar como a pessoa evoluiu no jeito de sentir e reagir no trabalho.',
        category: 'recurso',
      },
      {
        title: 'Abrir o PDF do perfil e da comparação ficou mais fluido',
        description: 'Os botões que geram o PDF (do perfil e da comparação entre dois funcionários) passaram a se chamar "Ver", já que o relatório abre em uma nova aba. Essa aba agora mostra um aviso de carregamento enquanto o relatório é montado, em vez de ficar em branco, e fica pronta sozinha em poucos segundos. Dentro dela continua o botão para baixar o arquivo.',
        category: 'melhoria',
      },
      {
        title: 'Gráficos do perfil com títulos maiores e alinhados',
        description: 'Nas telas de Interações e Histórico do Perfil Comportamental, os títulos dos gráficos ficaram maiores e padronizados, deixando a leitura mais clara.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.17.34',
    date: '26 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Checklist de visita: perguntas que não abriam voltaram ao normal',
        description: 'Em alguns checklists de visita, certas perguntas apareciam com o aviso "Tipo não suportado" e não deixavam você responder. Corrigimos: agora essas perguntas abrem normalmente, com os botões de Conforme, Não-conforme e N/A, ou o campo de foto, conforme o caso. Nenhuma resposta já registrada foi perdida.',
        category: 'correcao',
      },
      {
        title: 'Agenda com visual mais limpo e uniforme',
        description: 'Os cards da agenda do dia agora seguem um padrão único: fundo escuro com uma faixa fina, na cor do tipo de serviço, na lateral, em vez de o card inteiro pintado. Fica mais fácil de ler e bater o olho no dia.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.17.33',
    date: '26 de julho de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Baixe a comparação entre dois funcionários em PDF',
        description: 'Na comparação de Perfil Comportamental entre dois funcionários, agora tem um botão para baixar tudo em PDF, no mesmo capricho do relatório individual. O documento traz uma capa com os dois perfis, os gráficos cruzados de DISC, competências comportamentais e perfil emocional, e a leitura da dinâmica da dupla: onde costumam atritar, onde se completam e a melhor forma de comunicação entre eles. Sai sempre no idioma da sua empresa.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.17.32',
    date: '26 de julho de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Baixe o Perfil Comportamental em PDF (um dossiê completo)',
        description: 'Agora você pode baixar um relatório em PDF do Perfil Comportamental de cada funcionário, num visual caprichado e organizado. Ele traz capa, o perfil descrito por extenso, os gráficos, uma tabela de pontuação com cores que facilitam a leitura, os motivadores de carreira da pessoa e um rodapé com a sua marca. O documento sai sempre no idioma da sua empresa. O botão fica ao lado de "Nova avaliação", no perfil do funcionário. E se você deixou ligada a opção de mostrar o resultado ao funcionário, ele também consegue baixar o próprio PDF assim que termina a avaliação.',
        category: 'recurso',
      },
      {
        title: 'Novo gráfico de Perfil Emocional',
        description: 'Além das competências comportamentais, o perfil agora mostra um Perfil Emocional: como a pessoa tende a sentir e reagir no trabalho (autoconfiança, resiliência, empatia, serenidade, autocontrole e mais). Ele aparece ao lado das competências, tanto na tela quanto no PDF, e também entra na comparação entre dois funcionários.',
        category: 'recurso',
      },
      {
        title: 'Ver os perfis em lista ou em grade',
        description: 'A aba de Perfil Comportamental ganhou um botão para alternar entre a visão em grade (cartões) e a visão em lista, do mesmo jeito que já existe na lista de funcionários. Sua preferência fica salva.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.17.31',
    date: '26 de julho de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Organograma da sua empresa',
        description: 'Chegou o Organograma, uma nova área em Funcionários (RH). É um quadro visual que você arrasta e dá zoom para montar a estrutura da sua empresa: puxe os funcionários já cadastrados (vêm com foto e cargo) ou crie caixas manuais para posições que ainda não têm alguém. Ligue as pessoas para formar a hierarquia, marque o setor de cada uma com uma cor (inclusive cor personalizada) e use o botão "Organizar" para arrumar tudo automaticamente. Ao criar alguém abaixo de outra pessoa, o novo já entra conectado e pode herdar o setor de quem está acima. Você pode ter vários organogramas nomeados e tudo é salvo sozinho.',
        category: 'recurso',
      },
      {
        title: 'Funcionários agora é Funcionários (RH)',
        description: 'O módulo e a tela de Funcionários passaram a se chamar Funcionários (RH), deixando mais claro que ali fica tudo de gestão de pessoas. O menu recolhido (só com ícones) também ficou mais alinhado e organizado.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.17.30',
    date: '26 de julho de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Perfil Comportamental mais rico, com histórico de evolução e comparação',
        description: 'Cada funcionário agora ganha uma biografia que descreve o seu jeito de trabalhar, além de seções mais completas de qualidades, pontos de atenção, como liderar e onde a pessoa se destaca. Passando o mouse sobre cada fator do gráfico, você vê o que ele significa com um exemplo. O histórico ficou mais útil: mostra a evolução do perfil comparando as avaliações lado a lado, com um resumo do que mudou de uma para a outra. A comparação entre dois funcionários também ficou mais clara, com um texto explicando a dinâmica da dupla e como extrair o melhor dela. E cada perfil passou a ter um link próprio para você abrir e compartilhar.',
        category: 'recurso',
      },
      {
        title: 'Teste comportamental mais fácil de responder',
        description: 'Responder o teste ficou mais leve: no lugar dos botões, agora há uma barra para arrastar entre "nada a ver comigo" e "tudo a ver comigo", com uma tela de instruções antes de começar e a opção de avançar apertando Enter. As perguntas variam mais entre um teste e outro, e, na hora de gerar o link, você escolhe se aquele funcionário vê o resultado ao final.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.17.29',
    date: '25 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Proposta do orçamento com todos os modelos e PDF sem cortes',
        description: 'Ao montar a proposta do seu orçamento, agora aparecem todos os modelos visuais disponíveis para escolher, sem nenhum escondido. No modelo Clean, o selo de validade ficou mais destacado e, ao gerar o PDF, os blocos e as tabelas não são mais cortados no meio ao virar a página.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.17.28',
    date: '25 de julho de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Perfil Comportamental (DISC) dos seus funcionários',
        description: 'Em Funcionários, uma nova área de Perfil Comportamental. Para cada funcionário você gera um link exclusivo (sem precisar de login) e envia; ele responde a um questionário rápido, com perguntas que variam a cada avaliação, e o sistema monta um perfil completo: gráfico dos quatro fatores, radar de competências comportamentais, qualidades, pontos de atenção e orientações de como liderar aquela pessoa. Você define se o próprio funcionário pode ver o resultado. As perguntas mudam de uma avaliação para outra, para deixar o retrato mais fiel.',
        category: 'recurso',
      },
      {
        title: 'Histórico, comparação e dinâmica entre perfis',
        description: 'Cada funcionário guarda o histórico das avaliações, com um gráfico de evolução ao longo do tempo. Você também pode comparar dois funcionários lado a lado, com os gráficos de fatores e de competências sobrepostos, e ver a dinâmica entre eles: os principais atritos, as sinergias e a melhor forma de comunicação entre os dois perfis. Tudo disponível nos quatro idiomas do sistema.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.17.27',
    date: '23 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Equipamentos no portal do cliente com seções e anexos',
        description: 'No portal que você compartilha com seus clientes, cada equipamento agora abre em seções separadas: visão geral (com todos os campos que você cadastrou), histórico de atendimentos e anexos. Os arquivos anexados ao equipamento podem aparecer para o cliente, e você decide isso equipamento por equipamento, com um interruptor na aba de anexos (já vem ligado). Quando os anexos estão desativados, o cliente vê um aviso amigável no lugar.',
        category: 'recurso',
      },
      {
        title: 'Ordens de serviço no portal mais fáceis de ler e buscar',
        description: 'Na lista de ordens de serviço do portal, cada card ficou mais organizado, com as ações logo abaixo das informações, e passou a mostrar o tipo de serviço e o responsável pelo atendimento. Agora dá para buscar tanto pelas ordens de serviço quanto pelos equipamentos. As cores da sua marca também ficaram mais consistentes no portal, com textos e ícones em branco sobre a cor principal, como no restante do sistema.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.17.26',
    date: '22 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Portais do cliente e do contrato com cara de aplicativo',
        description: 'Os portais que você compartilha com seus clientes (o do cliente e o do contrato de manutenção) foram repaginados com visual de app: a identidade da sua empresa no topo, navegação por seções e, no computador, um layout com menu lateral. Ficou mais fácil para o cliente abrir um chamado (botão em destaque, e no portal do contrato dá para abrir já na unidade), falar com a sua empresa pelo WhatsApp e avaliar um atendimento concluído.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.17.25',
    date: '22 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Controle de materiais por local de estoque',
        description: 'Agora cada local de estoque pode ter seus próprios materiais. Ao cadastrar um material, você escolhe em quais locais ele fica (todos por padrão) e, em cada local, uma engrenagem abre a configuração dos itens daquele lugar, com a opção de adicionar um grupo inteiro de uma vez ou marcar todos. Cada local passa a mostrar só os seus materiais, sem misturar com os outros. Se um material ainda tem saldo num local, o sistema avisa e ajuda a transferir antes de removê-lo.',
        category: 'recurso',
      },
      {
        title: 'Resumo do estoque mais direto',
        description: 'O topo da tela de estoque ficou mais limpo: o valor investido agora aparece formatado em reais e o cartão de projeção de venda foi removido.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.17.24',
    date: '22 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Aviso da lei do PMOC só nos contratos de PMOC',
        description: 'No portal do contrato, o aviso de conformidade com a Lei do PMOC agora aparece apenas nos contratos de PMOC. Contratos comuns não exibem mais esse selo, deixando cada portal com a informação certa.',
        category: 'correcao',
      },
      {
        title: 'Abertura de chamado mais protegida',
        description: 'No portal do cliente, a abertura de chamado agora pede uma descrição mínima e evita várias aberturas repetidas em seguida, reduzindo chamados vazios ou duplicados.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.17.23',
    date: '22 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Mais segurança no link da proposta',
        description: 'Reforçamos o link público da proposta para que informações internas da sua empresa não fiquem acessíveis a quem recebe o orçamento.',
        category: 'seguranca',
      },
      {
        title: 'Aprovação do orçamento pelo link mais confiável',
        description: 'A aprovação e a recusa do orçamento pelo link ficaram mais robustas: a resposta do cliente é registrada com segurança e, quando o orçamento já foi respondido, o sistema avisa em vez de duplicar. Também ajustamos o Configurar Proposta para descartar edições não salvas ao fechar sem salvar.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.17.22',
    date: '22 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Suas tarefas do dia agora aparecem ao entrar',
        description: 'Ao abrir o sistema, você recebe um lembrete com as tarefas marcadas para hoje e as que ficaram atrasadas. Um novo botão no topo mostra quantas tarefas estão pendentes e, em um toque, você cria uma nova tarefa com data e responsável, e marca como feita quando concluir. Assim nada importante passa batido.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.17.21',
    date: '22 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Personalize as seções da sua proposta',
        description: 'No Configurar Proposta você agora liga, desliga e reordena as seções da proposta (mensagem de abertura, formas de pagamento, informações, sobre a empresa, garantia, encerramento e mais) e edita os textos de cada uma. O que você escrever vira o padrão dos seus orçamentos, com preview ao vivo enquanto ajusta.',
        category: 'recurso',
      },
      {
        title: 'Montar o orçamento ficou mais rápido',
        description: 'Ao adicionar um serviço, se ele ainda não existir no seu catálogo você pode criá-lo na hora, sem sair do orçamento. Além disso, os serviços e materiais que você mais usa aparecem primeiro na lista de seleção.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.17.20',
    date: '22 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Formas de pagamento e mais informações na proposta',
        description: 'O modelo de proposta enxuto agora mostra as formas de pagamento com os valores já calculados: à vista no PIX com o desconto aplicado e o parcelamento no cartão. Além disso, destaca até quando o orçamento é válido, mostra a data em que foi gerado e ficou mais fácil de ler no celular.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.17.19',
    date: '22 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Descrição em cada item do orçamento',
        description: 'Agora cada serviço ou material do orçamento pode ter uma descrição, que aparece abaixo do nome na proposta, em texto mais leve, deixando a apresentação mais completa. Quando o serviço já tem uma descrição cadastrada, ela vem preenchida automaticamente e você pode ajustar em cada orçamento.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.17.18',
    date: '22 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Novo modelo de proposta, mais enxuto',
        description: 'Você tem agora um modelo de orçamento mais limpo e direto, em fundo branco e com menos páginas: dados da sua empresa, serviços, materiais e total em uma proposta objetiva. Ele já vem selecionado nos orçamentos novos, e os modelos anteriores continuam disponíveis para escolher.',
        category: 'recurso',
      },
      {
        title: 'Cliente aprova o orçamento pelo link e você é avisado na hora',
        description: 'Quando o cliente aprova (ou recusa) o orçamento pelo link que você enviou, o pedido já fica registrado no sistema e você recebe uma notificação na hora, com o nome de quem aprovou e o valor.',
        category: 'recurso',
      },
      {
        title: 'Quantidade nos itens do orçamento',
        description: 'Agora você pode informar mais de uma unidade de um mesmo serviço ou material dentro do orçamento, e o total é calculado automaticamente pela quantidade.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.17.17',
    date: '21 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Tela de Estoque mais clara',
        description: 'O título da lista agora mostra de qual local de estoque são os itens que você está vendo, a quantidade mínima de cada material aparece em uma coluna ao lado da quantidade, e os botões de Configurações e Importar XML passaram para o canto superior direito da tela.',
        category: 'melhoria',
      },
      {
        title: 'Requisição de compra com quantidade em branco',
        description: 'Ao puxar os materiais que estão abaixo do mínimo para uma requisição de compra, a quantidade a comprar agora vem em branco para você preencher, em vez de sugerir um número.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.17.16',
    date: '21 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Busca e seleção rápida no inventário',
        description: 'Ao montar a contagem do inventário e escolher os materiais que entram, agora você pode buscar pelo nome ou código e selecionar todos de uma vez, o que agiliza bastante quando há muitos itens.',
        category: 'melhoria',
      },
      {
        title: 'Cadastro de material e locais mais confiáveis',
        description: 'Corrigimos o cadastro de material para que a quantidade inicial informada seja registrada corretamente como saldo no local de estoque, e garantimos que todo estoque tenha sempre um local principal definido.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.17.15',
    date: '21 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Ajustes no novo módulo de estoque',
        description: 'Deixamos o novo módulo de estoque mais redondo em vários pontos: a criação de locais de estoque e de grupos, os alertas de estoque baixo, a moeda exibida e os totais dos relatórios em PDF e Excel agora saem certos em todos os casos.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.17.14',
    date: '21 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Categorias para seus tipos de serviço',
        description: 'Agora você organiza seus tipos de serviço em categorias que você mesmo cria, por exemplo Instalação, Manutenção e Projeto. Dá para filtrar a lista de serviços por categoria, e a categoria aparece ao lado do nome do serviço na hora de escolher, na ordem de serviço, no contrato e nos checklists.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.17.13',
    date: '21 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Estoque mínimo com alerta e aviso',
        description: 'Agora cada material pode ter uma quantidade mínima em cada local de estoque. Quando o saldo fica abaixo do mínimo, o material ganha um alerta vermelho na lista com a explicação ao passar o mouse, você recebe um aviso no sino e pode filtrar de uma vez tudo que está em falta. Nos relatórios em PDF e Excel os itens abaixo do mínimo saem destacados, com a coluna de mínimo.',
        category: 'recurso',
      },
      {
        title: 'Entrada e saída de material em um toque',
        description: 'Direto na lista do estoque, cada material passou a ter as opções de registrar entrada e registrar saída. O movimento entra sozinho no histórico do material.',
        category: 'recurso',
      },
      {
        title: 'Requisição de compra puxando o que falta',
        description: 'A compra de material agora se chama requisição de compra e consegue puxar de uma vez os materiais que estão abaixo do mínimo, já sugerindo a quantidade a repor. No momento de escolher o material, os itens em falta aparecem sinalizados.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.17.12',
    date: '21 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Inventário com contagem e divergências',
        description: 'Agora você faz o inventário do estoque de ponta a ponta, escolhe os locais e os materiais que entram, informa a quantidade contada de cada um e o sistema mostra na hora as diferenças entre o que estava registrado e o que você contou. Ao finalizar, o ajuste é aplicado sozinho e fica no histórico. Cada inventário fica salvo e sai em PDF e Excel com o relatório de divergências.',
        category: 'recurso',
      },
      {
        title: 'Posição de estoque em qualquer data',
        description: 'Uma nova tela mostra a foto do seu estoque na data e hora que você escolher, com saldo, valor e projeção de venda por local. Dá para filtrar por local e exportar em PDF e Excel.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.17.11',
    date: '21 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Vários estoques na sua empresa',
        description: 'Agora você pode ter mais de um estoque, por exemplo o galpão e a van de cada técnico, cada um com suas próprias quantidades. Você navega entre eles pelas abas no topo da tela de Estoque e transfere material de um para o outro em poucos toques, com tudo registrado no histórico.',
        category: 'recurso',
      },
      {
        title: 'Grupos de material do seu jeito',
        description: 'As categorias dos materiais deixaram de ser fixas. No botão de Configurações da tela de Estoque você cria, renomeia e organiza seus próprios grupos, e ainda filtra a lista por grupo para achar o que precisa mais rápido.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.17.10',
    date: '21 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Aviso de chamados assim que você entra',
        description: 'Ao abrir o sistema, se houver chamados de clientes aguardando que você ainda não viu, aparece um aviso destacado com quantos são e um atalho para atender. Ele some quando você fecha e só volta a aparecer se chegar um chamado novo.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.17.9',
    date: '21 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Valor e busca na lista de tipos de serviço',
        description: 'A lista de tipos de serviço agora mostra o valor de cada serviço e ganhou uma barra de busca por nome ou descrição, deixando mais fácil encontrar o que você procura.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.17.8',
    date: '21 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Aviso na hora que um cliente abre um chamado',
        description: 'Quando um cliente abre um chamado pelo portal, todo mundo da sua empresa recebe um aviso no sininho na hora, com o nome do cliente e o problema descrito. É só clicar no aviso para ir atender.',
        category: 'recurso',
      },
      {
        title: 'Chamados abertos no painel inicial',
        description: 'A tela inicial ganhou um bloco com os chamados abertos pelos seus clientes pelo portal, para você acompanhar e não perder nenhum pedido.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.17.7',
    date: '21 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Abertura de chamado pelo portal voltou a funcionar',
        description: 'Seus clientes conseguem abrir chamados pelo portal normalmente. O aviso de erro que aparecia ao enviar não acontece mais, e o chamado entra direto na ficha do cliente e no histórico do equipamento escolhido.',
        category: 'correcao',
      },
      {
        title: 'Custo do serviço agora soma o material corretamente',
        description: 'Ao adicionar um material com quantidade e valor unitário, o total é calculado e salvo do jeito certo. Continua correto mesmo se você editar depois só a quantidade ou só o preço.',
        category: 'correcao',
      },
      {
        title: 'Geração de orçamento voltou ao normal',
        description: 'Criar orçamento parou de dar erro, e a calculadora de preço fica salva junto do orçamento para você consultar depois.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.17.6',
    date: '21 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Etiqueta de identificação personalizável',
        description: 'Agora você escolhe exatamente o que sai na etiqueta do equipamento: nome, identificador, marca, modelo, número de série, localização, nome do cliente e os dados da sua empresa. Também dá para ajustar a largura e a altura em centímetros para encaixar em qualquer impressora, com uma prévia ao vivo. O sistema lembra da sua configuração para a próxima vez.',
        category: 'melhoria',
      },
      {
        title: 'Baixar o QR Code do equipamento em imagem',
        description: 'Novo botão para baixar apenas o QR Code do equipamento em imagem de alta resolução, pronto para usar em contratos, planilhas ou onde precisar.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.17.5',
    date: '21 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Formulário público para captar clientes',
        description: 'Agora você pode montar um formulário escolhendo quais campos pedir e gerar um link com a sua marca para enviar ao cliente. Quando o cliente preenche, o cadastro entra direto na sua lista de clientes, já com proteção contra envios indevidos e com registro do consentimento.',
        category: 'recurso',
      },
      {
        title: 'Preço padrão no cadastro do serviço',
        description: 'Você pode cadastrar um preço padrão em cada serviço. Ao escolher o serviço no orçamento, o valor já entra sozinho e você pode ajustar na hora. Quando o serviço tem a calculadora de custo configurada, o preço continua vindo do cálculo.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.17.4',
    date: '21 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Inscrição Estadual no cadastro do cliente',
        description: 'A aba Fiscal do cadastro e da edição de cliente agora tem o campo Inscrição Estadual, para você guardar o dado completo do cliente junto com a razão social, o nome fantasia e o endereço fiscal.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.17.3',
    date: '20 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Telefone e celular separados, e cadastro fiscal mais completo',
        description: 'No cadastro e na edição de cliente, agora você registra o telefone e o celular em campos separados, cada um com a sua máscara. A aba Fiscal ganhou os campos Razão Social e Nome Fantasia, e ao buscar o CNPJ eles também são preenchidos sozinhos. O código do município saiu da tela e passa a ser identificado automaticamente pelo CEP, deixando o cadastro mais simples e os dados prontos para a emissão da nota.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.17.2',
    date: '20 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Preencha o cadastro do cliente pelo CNPJ',
        description: 'No cadastro e na edição de cliente, o campo de documento agora tem uma lupa. Digite o CNPJ e o sistema busca os dados oficiais da empresa e preenche sozinho a razão social, o e-mail, o telefone e o endereço completo, poupando digitação e evitando erros. Se você já tiver escrito o nome do cliente, ele é preservado. Para CPF a busca não se aplica.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.17.1',
    date: '20 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Simule o preço de um serviço na hora',
        description: 'Na tela de custos por tipo de serviço, no resumo você já via o preço sugerido. Agora dá para ajustar imposto, administração e lucro ali mesmo e ver o preço mudar na hora, ideal para testar cenários de margem antes de fechar o valor. É só uma simulação, não altera as suas configurações de precificação.',
        category: 'melhoria',
      },
      {
        title: 'Cor do serviço nos campos de seleção',
        description: 'Ao escolher um tipo de serviço em orçamentos, contratos e no cálculo de custos, agora aparece uma bolinha na cor do serviço ao lado do nome, tanto na lista aberta quanto no campo já preenchido, ficando mais fácil identificar cada um de relance. As abas dessa tela também ganharam um visual mais limpo.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.17.0',
    date: '19 de julho de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Dominex agora fala 4 idiomas',
        description: 'O sistema agora está disponível em português, inglês, espanhol e francês. Cada pessoa da equipe escolhe o próprio idioma em Configurações, e valores, datas e formatos se ajustam sozinhos. Os links que você compartilha com o cliente (ordem de serviço, portal do cliente, portal do contrato, orçamento e ponto eletrônico) aparecem no idioma da sua empresa. Feito para quem trabalha com equipes ou clientes fora do Brasil.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.16.0',
    date: '15 de julho de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Resposta em vídeo no checklist da ordem de serviço',
        description: 'Agora uma pergunta do checklist pode pedir um vídeo como resposta. O técnico grava um clipe curto de até 15 segundos direto pelo aparelho, em campo, e ele aparece na ordem de serviço e no link que o cliente abre. Ideal para mostrar o equipamento funcionando, um vazamento ou o antes e depois do serviço. Disponível nos planos Pro e Business.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.15.34',
    date: '14 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Aviso de salvar foto fecha de primeira no celular',
        description: 'Ao tirar uma foto na ordem de serviço pelo celular, o aviso perguntando se você quer salvar a foto no aparelho agora fecha na hora ao tocar em fechar. Antes, em alguns casos, era preciso tocar duas vezes para dispensar o aviso.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.15.33',
    date: '14 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Barra do topo com cara de aplicativo no celular',
        description: 'No celular, a barra do topo agora acompanha a rolagem: parado no início da tela você vê o logo, e ao rolar para baixo o logo dá lugar ao nome da tela em que você está (como "Ordens de Serviço" ou "Clientes"), com uma transição suave. Ao voltar para o topo, o logo reaparece. Fica sempre claro onde você está, sem ocupar espaço à toa.',
        category: 'melhoria',
      },
      {
        title: 'Títulos das telas maiores e mais limpos no celular',
        description: 'Os títulos no topo de cada tela ficaram maiores e mais fáceis de ler no celular, e a frase de descrição menor deixou de aparecer no celular para dar mais espaço ao conteúdo. Uma leitura mais limpa e direta, no estilo dos aplicativos.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.15.32',
    date: '07 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Janelas de cadastro mais seguras e organizadas',
        description: 'No celular e no computador, as janelas de cadastro não fecham mais quando você toca ou clica fora por engano. Agora elas fecham só pelo novo botão FECHAR (no topo direito), pelo Cancelar, ou arrastando para baixo pela barrinha, no celular. Além disso, os botões de Salvar e Criar passaram a ficar fixos na base da janela, sempre à mão, mesmo em formulários grandes ou com várias etapas. Acabou o preenchimento perdido por um toque errado.',
        category: 'melhoria',
      },
      {
        title: 'Sua janela não fecha mais no meio do preenchimento',
        description: 'Se sair uma atualização do sistema enquanto você preenche algo, a janela aberta não é mais fechada no meio do caminho: o sistema espera você terminar para atualizar. E no celular, o gesto de puxar a tela para atualizar não dispara mais por engano dentro de uma janela, só funciona na tela principal.',
        category: 'correcao',
      },
      {
        title: 'Rascunho do contrato guardado no celular',
        description: 'Ao criar um contrato pelo celular, se a janela fechar antes de você terminar, o rascunho agora fica guardado. É só reabrir que o sistema oferece continuar de onde você parou, sem perder o que já tinha preenchido.',
        category: 'correcao',
      },
      {
        title: 'App instalado: barra do topo acompanha o tema',
        description: 'Para quem usa o sistema instalado na tela inicial do celular, a barra do topo agora fica branca no tema claro e escura no tema escuro. Antes ela ficava roxa, destoando do restante do app.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.15.31',
    date: '07 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Categorias do Financeiro ganharam aba própria',
        description: 'As Categorias do Financeiro saíram de dentro de um botão na tela de Movimentações e agora ficam numa aba própria, ao lado da Visão Geral e do DRE. Ficou mais fácil achar, criar e organizar suas categorias de receitas e despesas.',
        category: 'melhoria',
      },
      {
        title: 'Reiniciar a contagem do DRE a partir de uma data',
        description: 'Agora dá pra começar o resultado do DRE do zero a partir de uma data escolhida, ideal pra quem quer separar um novo ciclo. Todo o histórico de movimentações continua guardado e visível na tela de Movimentações, só a conta do resultado é que passa a valer da data em diante.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.15.30',
    date: '07 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Agenda no celular: busca em todas as Ordens de Serviço',
        description: 'Ao tocar na lupa da Agenda pelo celular, agora abre uma janela de busca que procura em todas as suas Ordens de Serviço, de qualquer data. Antes a busca só encontrava as OS que estavam no período que você estava vendo na tela, agora acha qualquer uma pelo número, cliente, equipamento, tipo de serviço ou responsável.',
        category: 'melhoria',
      },
      {
        title: 'Preenchimento da OS: campo de texto volta a permitir edição',
        description: 'No preenchimento da Ordem de Serviço pelo celular, o campo de resposta em texto voltou a permitir edição pelo botão de lápis. Antes, depois de escrever e sair do campo, ele ficava travado e não dava para reabrir para digitar de novo. Agora é só tocar no lápis para continuar escrevendo na hora, mesmo com a internet lenta.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.15.29',
    date: '07 de julho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Relatório de OS no celular: gráfico dentro da tela',
        description: 'No relatório das Ordens de Serviço pelo celular, o gráfico de OS por status não vaza mais para fora da tela. Os nomes de cada status agora aparecem numa legenda organizada logo abaixo do gráfico, com a cor, a quantidade e a porcentagem, tudo dentro da largura da tela.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.15.28',
    date: '28 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'PMOC: monte o checklist item a item, na mesma tela',
        description: 'Ao montar um contrato PMOC, o checklist de cada equipamento agora aparece direto na tela, item por item, sem abrir uma janela à parte. Em cada tarefa você marca se ela já entra na primeira visita, e com um toque dá pra marcar ou desmarcar todas as tarefas de uma mesma frequência. Para incluir a norma, há um seletor organizado por grupo (Expansão Direta e Sistemas Centrais), com a opção de começar pelo essencial ou já trazer a norma completa. Vale para contratos novos; os que já existem continuam como estão.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.15.27',
    date: '28 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'PMOC começa enxuto, com o essencial pronto',
        description: 'Ao criar um contrato PMOC, cada equipamento agora já vem com um checklist enxuto, só com as tarefas essenciais, organizadas por tipo: Limpeza, Inspeção, Medições e Testes. Antes vinha a norma inteira marcada, com dezenas de tarefas por equipamento em cada visita. Se você quiser o checklist completo da norma, é só tocar em "Adicionar norma completa". Os grupos de equipamento ficaram mais claros: Expansão Direta (split, hi-wall, cassete, piso teto, janela, ACJ) e Sistemas Centrais (VRF, chiller, fan coil, UTA, self contained). E estruturas compartilhadas, como torre de resfriamento e bombas, agora você cadastra como um equipamento próprio e marca o checklist delas ali, então são feitas uma vez só. Vale para contratos novos; os que já existem continuam como estão.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.15.26',
    date: '28 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Entrar com a conta do Google',
        description: 'Agora você pode acessar o sistema com a sua conta do Google, em um clique, sem precisar digitar email e senha toda vez. Na tela de login, é só tocar em "Continuar com Google" e escolher a conta. Funciona com o mesmo email que já está cadastrado no sistema, e o login por email e senha continua disponível normalmente.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.15.25',
    date: '28 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Frequência da pergunta mais simples de configurar',
        description: 'Tiramos o controle "começa vencida" de dentro de cada pergunta do checklist. Quando uma pergunta entra já na primeira ordem de serviço do contrato passa a ser definido num lugar só: na opção "aparece na primeira OS", por equipamento, dentro do contrato. Assim você não precisa mais ajustar a mesma coisa em dois lugares diferentes.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.15.24',
    date: '28 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'PMOC com cadência personalizada mais claro',
        description: 'Quando um contrato PMOC usa cadência personalizada (diferente do mensal), o campo "começa na visita" por máquina deixa de aparecer — nesse modo, o que entra em cada visita é decidido pela frequência de cada pergunta e pelo "aparece na primeira OS". A Planilha da norma passa a trazer um aviso explicando que a matriz de 12 meses é a referência mensal da lei, enquanto as visitas reais seguem a cadência do contrato. E os avisos ao ativar ou desativar o PMOC em um contrato existente ficaram mais claros sobre o que muda.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.15.23',
    date: '28 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Checklist consistente entre técnico, gestão e relatório',
        description: 'O técnico, a visualização rápida da ordem de serviço e o relatório agora mostram exatamente o mesmo conjunto de perguntas previstas para a visita — incluindo a regra de "entra na primeira ordem de serviço" por equipamento. Também corrigimos um caso em que uma OS de contrato PMOC podia ficar impossível de finalizar porque uma pergunta obrigatória que nem aparecia na visita contava como pendente.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.15.22',
    date: '28 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Plano de Manutenção também no PMOC, com os dados da norma',
        description: 'O documento "Plano de Manutenção" (pronto para imprimir ou salvar em PDF) passou a estar disponível também nos contratos PMOC. No PMOC, ele vem com o título completo "PMOC — Plano de Manutenção, Operação e Controle" e traz os dados da norma por ambiente (área climatizada, carga térmica e número de ocupantes), além da grade de tarefas na cadência configurada do contrato. É especialmente útil quando o PMOC usa uma cadência personalizada.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.15.21',
    date: '28 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'PMOC com cadência de visita personalizada',
        description: 'Os contratos PMOC passam a permitir escolher a cadência das visitas, além do mensal. O padrão continua sendo mensal — a Lei 13.589/2018 recomenda a visita mensal —, mas você pode personalizar (por exemplo, a cada 14 dias) ciente disso. Quando a cadência é personalizada, os checklists se encaixam nas visitas pela frequência de cada pergunta, do mesmo jeito que já acontece nos contratos comuns. Para seguir a norma à risca, basta manter o mensal.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.15.20',
    date: '28 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'PMOC: escolher por pergunta o que entra na primeira OS do checklist personalizado',
        description: 'Nos contratos PMOC, ao adicionar um checklist personalizado a uma máquina, agora você pode expandir cada pergunta e marcar, uma a uma, se ela entra já na primeira ordem de serviço daquela máquina — o mesmo controle que já existe nos contratos comuns. As perguntas que você deixar de fora aparecem só quando a frequência delas vence; as de toda visita entram sempre.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.15.19',
    date: '28 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'PMOC: checklists personalizados respeitam a frequência por pergunta',
        description: 'Nos contratos PMOC, quando você adiciona um checklist personalizado a uma máquina, cada pergunta dele passa a respeitar a sua própria frequência. Assim, uma pergunta configurada para "a cada 40 dias", por exemplo, aparece apenas nas visitas em que vence, em vez de aparecer em toda visita. As atividades do catálogo da norma continuam com a periodicidade da norma, sem mudança.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.15.18',
    date: '28 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Ajustes em "Atrasada" e no contador de checklist',
        description: 'Uma visita do contrato só passa a aparecer como "Atrasada" depois que o dia agendado realmente passa — no próprio dia ela fica apenas "Agendada". E o contador de progresso de cada checklist na visita do técnico passou a refletir o total de perguntas (por exemplo, 0 de 48), em vez de mostrar só as obrigatórias.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.15.17',
    date: '28 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Relatório de Visitas do contrato',
        description: 'Agora todo contrato gera um Relatório de Visitas, pronto para imprimir ou salvar em PDF. Ele consolida tudo o que aconteceu no período: total de visitas e quantas foram concluídas, a porcentagem de conclusão, e visita por visita a data, o técnico responsável, os equipamentos atendidos e o resumo de conformidade (itens conformes, não conformes e respondidos). É o comprovante de manutenção do contrato reunido num único documento.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.15.16',
    date: '28 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Contratos comuns mais completos na visita e no relatório',
        description: 'Trouxemos para os contratos comuns vários recursos que antes eram só do PMOC: na visita, o técnico passa a ver a orientação de cada item do checklist, o progresso (quantas de quantas já respondeu), a frequência de cada pergunta e, ao finalizar, pode marcar de uma vez os itens de conformidade que sobraram. Os checklists de cada equipamento também podem ser editados direto na tela do contrato (não só na criação). No relatório e na visualização da OS, os checklists ficam agrupados por equipamento e as perguntas de medição mostram a faixa esperada, sinalizando quando o valor está fora dela. Por fim, gerar ordens de serviço de períodos anteriores passou a respeitar o plano e os checklists corretos.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.15.15',
    date: '28 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Visita e contrato com vários checklists mais organizados',
        description: 'Quando um equipamento tem mais de um checklist, a visita agora mostra um único cabeçalho por equipamento, com os checklists agrupados e que abrem e fecham individualmente — sem cabeçalhos repetidos. Na criação do contrato, os checklists de um equipamento ficam em acordeão (abrir um fecha os outros), e o campo de assinatura ficou mais claro: o botão de confirmar só aparece depois que há uma assinatura.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.15.14',
    date: '28 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Vários checklists por equipamento no contrato',
        description: 'Cada equipamento do contrato agora pode ter mais de um checklist. Ao montar o contrato, você adiciona quantos checklists quiser a um equipamento — cada um aparece no seu próprio bloco, com suas perguntas, frequências e a escolha do que entra na primeira visita. Na hora da visita, o técnico vê todos os checklists do equipamento, e o documento de Plano de Manutenção reflete todos eles. Também ficou mais fácil abrir os equipamentos: basta clicar em qualquer parte do card.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.15.13',
    date: '28 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Acertos no checklist e no documento de manutenção',
        description: 'Corrigimos a opção "Personalizado" da frequência na tela de criar pergunta (agora abre os campos certos e dá para usar "começa vencida" em qualquer frequência), fizemos o documento de Plano de Manutenção refletir o checklist de cada equipamento exatamente como o técnico vê em campo, e garantimos que as escolhas do que entra na primeira visita não se percam ao salvar o contrato rapidamente.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.15.12',
    date: '28 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Checklist por equipamento e controle da primeira visita',
        description: 'Cada equipamento do contrato passa a ter o seu próprio checklist, e ao montar o contrato você decide, pergunta por pergunta, o que já entra na primeira visita. O que você deixar de fora aparece só quando a frequência daquele item vencer pela primeira vez; os itens de "toda visita" entram sempre. Dá para marcar e desmarcar em massa por frequência, e a etapa de revisão do contrato explica em texto claro o que vai acontecer na primeira visita.',
        category: 'recurso',
      },
      {
        title: 'Tela de criar pergunta mais clara',
        description: 'No cadastro de uma pergunta de checklist, a frequência virou um seletor compacto (as opções avançadas só aparecem em "Personalizado"), os tipos de resposta ficaram mais fáceis de entender e o modo de resposta múltipla agora explica, em texto, o que cada opção faz.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.15.11',
    date: '28 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Erro ao abrir uma ocorrência do contrato',
        description: 'Corrigimos uma falha que, em alguns casos, travava a tela ao clicar em uma ocorrência dentro de um contrato. Agora a ocorrência abre normalmente.',
        category: 'correcao',
      },
      {
        title: 'Mais controle de frequência e cadência nos contratos',
        description: 'Ficou mais fácil planejar a manutenção: a frequência de cada pergunta já pode ser definida na própria tela de criar a pergunta; importar um checklist do catálogo passa a preservar a frequência de cada item; o contrato pode usar cadências personalizadas de visita (a cada X dias, quinzenal, etc., além de mensal); e a seleção de quais serviços usam o checklist virou um seletor com busca e marcação múltipla.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.15.10',
    date: '28 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Contratos mais focados no seu segmento',
        description: 'A criação de contratos ficou mais enxuta e adequada a cada tipo de empresa: o PMOC, que é específico de refrigeração e climatização, agora aparece apenas para esse segmento. Os demais segmentos passam a ter contratos sempre personalizáveis — com checklist e a frequência de cada item — sem opções avançadas que não se aplicam ao seu serviço.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.15.9',
    date: '28 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Plano de Manutenção do contrato em documento',
        description: 'Agora qualquer contrato gera um documento de Plano de Manutenção, pronto para imprimir ou salvar em PDF direto do navegador. Ele reúne os dados da sua empresa e do cliente, os ambientes e os equipamentos de cada um, a lista de serviços do checklist com a frequência de cada item, e uma grade das próximas visitas indicando o que vence em cada uma. É só abrir o contrato e clicar em "Plano de Manutenção".',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.15.8',
    date: '28 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Frequência por item do checklist nos contratos',
        description: 'Agora cada pergunta de um checklist pode ter a sua própria frequência dentro de um contrato: mensal, bimestral, trimestral, semestral, anual, a cada N visitas ou personalizado (a cada X dias). Em cada visita, o técnico vê só os itens que vencem naquele momento, sem poluir a tela com o que não é da vez — e o que não estiver dentro do prazo entra na próxima visita, sem se perder. Itens sem frequência definida continuam aparecendo em toda visita, como antes.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.15.7',
    date: '27 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Tela de checklists mais limpa',
        description: 'A tela de um checklist ganhou uma lista de perguntas mais enxuta e organizada: cada pergunta fica numa linha clara, mais fácil de ler, reordenar (arrastando) e gerenciar — uma diferença e tanto em checklists com muitas perguntas.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.15.6',
    date: '27 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Equipamentos organizados por ambiente em qualquer contrato',
        description: 'Agora qualquer contrato (não só os de manutenção) pode organizar os equipamentos por ambiente — sala, área, andar, o que fizer sentido. Cada ambiente virou uma lista; ao clicar, abre a tela daquele ambiente pra gerir os equipamentos com calma: adicionar buscando pelo nome, cadastrar um equipamento novo na hora, ver a foto, e abrir/fechar os detalhes de cada um sem o risco de remover sem querer. Equipamentos que ainda não estão em nenhum ambiente ficam num grupo "Sem ambiente" e podem ser movidos quando você quiser.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.15.5',
    date: '27 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Equipamentos do contrato com foto e busca',
        description: 'A aba de Equipamentos do contrato ficou mais visual: cada equipamento aparece com a foto, a marca, o modelo e a capacidade, e você pode buscar pelo nome, marca ou modelo. A lista saiu da Visão Geral para não aparecer duplicada, e nos contratos de manutenção a aba passou a se chamar Ambientes e Equipamentos.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.15.4',
    date: '27 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Calcular carga térmica direto no ambiente do contrato',
        description: 'Ao cadastrar ou editar um ambiente no contrato de manutenção, agora dá pra calcular a carga térmica ali mesmo: clique em Calcular, informe as medidas do ambiente, a quantidade de pessoas, eletrônicos e janelas, e se há incidência de sol — o valor já entra preenchido no campo. É a mesma calculadora que o técnico usa nas ferramentas de campo.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.15.3',
    date: '26 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cadastro de funcionário reorganizado em abas',
        description: 'O cadastro e a edição de funcionário ficaram mais simples: os campos agora estão separados em duas abas — Dados e Remuneração & Acesso — e você pode salvar a qualquer momento, em qualquer aba. A foto ficou mais fácil de adicionar, os campos foram reorganizados e o botão de ponto eletrônico agora mostra Ativado/Desativado.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.15.2',
    date: '26 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Tela de ponto por link repaginada',
        description: 'A tela onde o funcionário bate o ponto pelo link ficou com a cara de app: cabeçalho com a foto e o nome do funcionário, identidade visual da sua empresa, e as batidas do dia em uma linha do tempo. Em quem ainda não bateu o ponto, uma tela inicial mais limpa.',
        category: 'melhoria',
      },
      {
        title: 'Funcionários em lista ou cards',
        description: 'A tela de Funcionários agora deixa você ver a equipe em lista (padrão) ou em cards, do jeito que preferir — e sua escolha fica salva. O cartão de cada funcionário ficou mais compacto, com saldo, vales, bônus e faltas à vista.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.15.1',
    date: '26 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Extrato do funcionário repaginado, com recibos',
        description: 'O extrato de cada funcionário ficou mais claro: cada lançamento aparece em cartão, com cor e sinal certos — o que entra soma (+) e o que sai desconta (−). Você também gera recibo de pagamento e de vale, escolhendo entre folha A4 ou bobina térmica 80mm, já com os dados da sua empresa no cabeçalho.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.15.0',
    date: '26 de junho de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Ponto eletrônico por link, sem precisar de login',
        description: 'Agora cada funcionário registra o ponto por um link próprio, aberto direto no celular, sem precisar ter acesso ao sistema. Você ativa o ponto na ficha do funcionário e o link já é copiado na hora pra você enviar (no WhatsApp, por exemplo). A tela de registro mostra o nome do funcionário, fica com a identidade visual da sua empresa e tem entrada, intervalo, saída, selfie e localização. As fotos do ponto ficam bem mais leves e protegidas, e cada link exibe apenas o necessário.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.14.49',
    date: '25 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Ordem de Serviço com visual repaginado',
        description: 'A tela de preenchimento e o relatório da OS ganharam um visual novo e mais consistente: cabeçalho centralizado, rodapé de ações em estilo gaveta, botões de checklist mais claros (Conforme em verde, Não-conforme em vermelho, N/A em laranja), contrato exibido dentro dos dados do cliente, check-in/check-out com endereço e técnico, e o relatório seguindo o mesmo padrão.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.14.48',
    date: '25 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Ferramentas do Técnico virou Área do Técnico™',
        description: 'A função "Ferramentas do Técnico" passou a se chamar "Área do Técnico™". Os links e atalhos antigos continuam funcionando normalmente.',
        category: 'melhoria',
      },
      {
        title: 'Selo PMOC e detalhes do criador nas listas',
        description: 'O selo de conformidade da Lei 13.589 (PMOC) ficou mais visível com uma explicação ao passar o mouse, e nas listas você vê o nome e o e-mail de quem criou o registro ao passar o mouse na foto.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.14.47',
    date: '25 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Fluxo de Caixa que acompanha o período',
        description: 'O gráfico de Fluxo de Caixa do início virou linhas mais bonitas e agora muda conforme o período escolhido: dia a dia dentro de um mês, mês a mês em períodos maiores — e sem mostrar meses futuros vazios.',
        category: 'melhoria',
      },
      {
        title: 'Menu lateral recolhido alinhado',
        description: 'Ao recolher o menu lateral, os ícones voltaram a ficar centralizados e alinhados.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.14.46',
    date: '24 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Proposta com a marca certa no link público',
        description: 'Corrigido: o link da proposta abria com dados genéricos. Agora mostra corretamente o nome, o logo, as cores e o contato da sua empresa.',
        category: 'correcao',
      },
      {
        title: 'Botão de baixar PDF mais prático',
        description: 'Na proposta, o botão "Baixar PDF" agora flutua no canto da tela e fica sempre legível.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.14.45',
    date: '24 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Baixar proposta em PDF',
        description: 'A proposta ganhou o botão "Baixar PDF": cada página sai no tamanho A4 certinho, com os fundos e a marca da sua empresa, pronta pra enviar ao cliente.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.14.44',
    date: '24 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Novos modelos de proposta',
        description: 'Agora você escolhe entre modelos de proposta modernos — Vanguarda, Aurora e Prisma — em página A4, com o logo e as cores da sua empresa. Propostas longas se distribuem em várias páginas sem cortar nenhum item.',
        category: 'recurso',
      },
      {
        title: 'Configuração de proposta em etapas',
        description: 'Configurar a proposta virou um passo-a-passo com pré-visualização do documento, escolha do modelo e opções pra mostrar ou ocultar deslocamento, brindes e a numeração de páginas.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.14.43',
    date: '24 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Link compartilhável da proposta',
        description: 'Agora dá pra gerar um link da proposta e enviar pro cliente: ele abre direto no navegador, no celular ou no computador, sem precisar de PDF.',
        category: 'recurso',
      },
      {
        title: 'Veja quando o cliente abriu a proposta',
        description: 'Cada proposta passou a mostrar quantas vezes foi visualizada e quando foi a última vez — pra você acompanhar o interesse do cliente.',
        category: 'recurso',
      },
      {
        title: 'Logo próprio na proposta',
        description: 'Dá pra escolher um logo específico pra usar nas propostas, separado do logo da empresa.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.14.42',
    date: '24 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Criar orçamento em etapas',
        description: 'Criar um orçamento agora é um passo-a-passo guiado — destinatário, serviços, materiais, desconto e revisão — mais fácil de preencher tanto no celular quanto no computador.',
        category: 'melhoria',
      },
      {
        title: 'Rascunho de orçamento',
        description: 'Agora dá pra salvar um orçamento como rascunho e continuar depois: ele fica guardado na sua lista com o selo "Rascunho", de qualquer aparelho.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.14.41',
    date: '23 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cor da marca sem piscar no carregamento',
        description: 'A cor da sua marca não pisca mais para o padrão durante os carregamentos — nas telas internas, na tela de OS e no relatório de serviço.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.14.40',
    date: '23 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Telas de carregamento mais informativas',
        description: 'As telas de carregamento agora mostram o que o sistema está preparando (por exemplo, "Buscando ordens de serviço…" ou "Carregando agenda…"), com uma animação mais fluida.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.14.38',
    date: '23 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Assinaturas centralizadas',
        description: 'A seção de assinaturas (título e conteúdo) passou a ficar centralizada na tela de preenchimento da OS e no relatório: uma assinatura aparece no centro do card; duas ficam lado a lado, centralizadas.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.14.37',
    date: '23 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Título da seção de checklists mais correto',
        description: 'No relatório, a seção de checklists só se chama "Checklists por Equipamento" quando há equipamento de verdade. Quando a OS tem apenas checklist geral (sem equipamento), o título passa a ser simplesmente "Checklists".',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.14.36',
    date: '23 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cabeçalho do checklist geral com o nome do checklist',
        description: 'No grupo de checklist sem equipamento, o cabeçalho passou a exibir o nome do próprio checklist com um ícone de checklist (no lugar do genérico "Geral / Local"), e nomes longos quebram linha em vez de cortar com "...".',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.14.35',
    date: '23 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Checklist geral mais limpo',
        description: 'O grupo de checklist "Geral / Local" (checklists que não são de um equipamento específico) deixou de exibir o quadrado de foto de equipamento — aparece como um checklist limpo, na tela de preenchimento da OS e no relatório.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.14.34',
    date: '23 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Correção do relatório no computador',
        description: 'Corrigido o relatório de serviço que aparecia espremido num canto no computador, em Ordens de Serviço sem equipamento vinculado (só com checklist geral). Agora ele aparece centralizado normalmente.',
        category: 'correcao',
      },
      {
        title: 'Relatório de OS comum mais limpo',
        description: 'Em OS que não são de contrato PMOC, o relatório deixou de exibir o cabeçalho "Checklists Personalizados" (que era redundante) e passou a mostrar os equipamentos e seus checklists diretamente.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.14.33',
    date: '23 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Endereço no histórico de localização',
        description: 'No histórico de localização (rastreamento) da OS, os pontos de chegada, saída e "a caminho" passaram a registrar o endereço (rua, cidade e estado), exibido junto da coordenada — no computador e no celular. A busca de endereços também ficou mais robusta para não falhar quando há muitos pontos.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.14.32',
    date: '23 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Endereço do local no check-in, check-out e assinaturas',
        description: 'Além da coordenada, a OS passou a registrar o endereço do local (rua, cidade e estado) no check-in, no check-out e nas assinaturas. No relatório, o check-in e o check-out mostram o endereço junto da coordenada, e o selo da assinatura passa a exibir o endereço.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.14.31',
    date: '23 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Histórico de PMOC no contrato (prova tarefa a tarefa)',
        description: 'No detalhe de um contrato PMOC, uma nova aba "Histórico PMOC" mostra, visita a visita e equipamento por equipamento, cada tarefa realizada — com a frequência (mensal, trimestral, etc.), o resultado (Conforme, Não Conforme ou N/A) e quando e por quem foi feita. É a comprovação, item a item, de que a Planilha PMOC está sendo cumprida ao longo do tempo.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.14.30',
    date: '23 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Selo da assinatura mais preciso',
        description: 'O selo abaixo da assinatura agora mostra apenas a data, a hora e a localização exatas do momento em que foi confirmada (sem nome). Assim fica correto mesmo quando o cliente assina no aparelho do técnico.',
        category: 'melhoria',
      },
      {
        title: 'Telas de carregamento com mensagens',
        description: 'As telas de carregamento do sistema passaram a mostrar mensagens (Carregando, Sincronizando, Processando) abaixo da roda, deixando mais claro que algo está acontecendo.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.14.29',
    date: '23 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Assinatura da OS mais completa',
        description: 'Agora dá para assinar com vários traços e confirmar ao final, desfazer e refazer o último traço, e o campo de assinatura e a tela cheia mostram sempre o mesmo desenho. O selo da assinatura registra a data, a hora e a localização exatas do momento da confirmação.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.14.28',
    date: '22 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Selo de identificação na assinatura da OS',
        description: 'Cada assinatura da Ordem de Serviço (técnico e cliente) passou a exibir um selo logo abaixo com quem assinou, o documento do cliente, a data e a hora, e a localização do atendimento — na tela e no PDF. Reforça a OS como documento, principalmente nos contratos PMOC.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.14.27',
    date: '22 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Classificação de conformidade PMOC mais clara',
        description: 'Na finalização de Ordens de Serviço de contratos PMOC, a escolha de conformidade (Conforme, Parcial ou Não-conforme) ficou mais limpa: as opções aparecem discretas, com uma cor só indicando a gravidade, e a cor cheia destaca apenas a opção que você selecionar — deixando óbvio o que foi marcado.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.14.26',
    date: '22 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Assinatura em tela cheia mais prática',
        description: 'A assinatura em tela cheia agora abre sempre na horizontal, segue o tema do app (claro ou escuro) com a área de assinatura sempre branca, e os botões ficaram mais claros (Limpar e Confirmar).',
        category: 'melhoria',
      },
      {
        title: 'Avisos no rodapé com botão de fechar',
        description: 'No celular, os avisos do sistema passaram a aparecer na parte de baixo da tela, com uma margem da borda e um botão de fechar (X) sempre visível.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.14.25',
    date: '22 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Assinatura em tela cheia na OS',
        description: 'Nos campos de assinatura da Ordem de Serviço, além de assinar direto no campo, agora dá para abrir a assinatura em tela cheia — na horizontal no celular — para assinar com mais espaço e conforto.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.14.24',
    date: '22 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Tela de preenchimento da OS repaginada',
        description: 'O botão de Ferramentas do Técnico ganhou um novo visual, o menu de ações do rodapé ficou mais claro — com escurecimento do fundo para dar foco e botões maiores e mais fáceis de tocar — e os botões de finalizar ganharam hierarquia (Finalizar OS em destaque). A tela também passou a mostrar o rodapé com a versão do sistema.',
        category: 'melhoria',
      },
      {
        title: 'Confirmação ao finalizar a OS',
        description: 'Ao finalizar uma OS agora aparece uma confirmação, evitando concluir por engano com um toque acidental.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.14.23',
    date: '22 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cabeçalho do equipamento mais polido nas telas de OS',
        description: 'O cabeçalho de cada equipamento (foto, nome e tipo) ficou no mesmo formato em todas as telas de OS — preenchimento, relatório e resumo — e fixa de forma mais suave ao rolar, ocupando a largura toda da tela. A foto ficou padronizada e ajustada ao conteúdo.',
        category: 'melhoria',
      },
      {
        title: 'Informações do contrato em card padronizado',
        description: 'As informações do contrato agora aparecem em um card limpo e consistente também na execução e no acompanhamento da OS (antes só no relatório), com a referência à Lei Federal 13.589/2018 quando a OS é PMOC.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.14.22',
    date: '22 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Relatório de serviço mais limpo',
        description: 'As informações do contrato no relatório agora ficam reunidas em um único card, no mesmo estilo das demais seções (com a referência à Lei Federal 13.589/2018 quando a OS é PMOC). O cabeçalho do equipamento gruda rente ao topo ao rolar, e a lista de equipamentos ficou mais enxuta.',
        category: 'melhoria',
      },
      {
        title: '"Checklists da Máquina" no cadastro de contrato',
        description: 'No cadastro de contrato PMOC, o botão de checklists de cada equipamento agora se chama "Checklists da Máquina" e organiza as opções em duas seções destacadas: os modelos do catálogo PMOC e os checklists personalizados da empresa.',
        category: 'melhoria',
      },
      {
        title: 'Preenchimento da OS mais consistente',
        description: 'O cabeçalho do equipamento na tela de preenchimento da OS agora segue o mesmo padrão visual em todo tipo de OS (não só nas de contrato PMOC), e ao rolar ele ocupa a largura toda da tela para ficar mais fácil de acompanhar.',
        category: 'melhoria',
      },
      {
        title: 'Correções nas Ferramentas do Técnico',
        description: 'Corrigimos o seletor de segmento das Ferramentas do Técnico, que não abria as opções quando aberto pela tela de preenchimento da OS. No computador, o seletor ficou melhor posicionado, e o botão flutuante some enquanto as ferramentas estão abertas.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.14.21',
    date: '22 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Ambiente do equipamento no checklist',
        description: 'No checklist da ordem de serviço e no relatório, cada equipamento agora mostra ao lado do nome o ambiente onde ele está instalado — por exemplo, "Cassete 1 | 1º Andar". Ajuda a identificar o aparelho certo em locais com vários equipamentos parecidos.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.14.20',
    date: '22 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Relatório com botões fixos e preenchimento mais polido',
        description: 'No relatório de serviço, os botões agora ficam num rodapé fixo sempre acessível — "Baixar PDF" em destaque e "Imprimir"/"Copiar link" no menu de opções. E ao preencher a ordem de serviço, apenas o cabeçalho do equipamento aberto fica fixo no topo de cada vez (com uma leve sombra ao grudar), e o botão de Ferramentas do Técnico ganhou um lugar próprio que não atrapalha o rodapé.',
        category: 'melhoria',
      },
      {
        title: 'Nomes das seções do checklist com acento',
        description: 'Corrigimos os nomes das seções do checklist PMOC que apareciam sem acento (por exemplo, "Medições" aparecia como "Medicoes").',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.14.19',
    date: '21 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Finalizar uma OS parcialmente',
        description: 'Quando não dá para concluir tudo na visita, o técnico agora pode "Finalizar Parcialmente" a OS: ela fica marcada como "Parcialmente Concluída" e aparece na lista de OS pausadas da agenda, até ser retomada e concluída de vez.',
        category: 'recurso',
      },
      {
        title: 'Cabeçalho do equipamento fixo ao preencher a OS',
        description: 'Ao preencher uma Ordem de Serviço, o cabeçalho do equipamento aberto passou a ficar fixo no topo enquanto você rola as perguntas — assim você sempre sabe em qual equipamento está.',
        category: 'melhoria',
      },
      {
        title: 'Prévia das visitas em calendário',
        description: 'Na criação de contrato, a prévia das visitas agora pode ser vista em lista ou em calendário, destacando os dias que terão visita.',
        category: 'melhoria',
      },
      {
        title: 'Revisão do contrato mais detalhada',
        description: 'A etapa final da criação de contrato agora explica em texto toda a dinâmica do contrato: unidade, ambientes, equipamentos, plano por máquina, frequência, quantas visitas e quando começam.',
        category: 'melhoria',
      },
      {
        title: 'Criação de checklist e cadastro de ambiente mais práticos',
        description: 'No Catálogo de Checklists, ao criar um checklist a partir de um modelo, o nome já vem sugerido. E no cadastro de ambientes do contrato, a foto do ambiente virou o primeiro campo.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.14.18',
    date: '21 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Novo tipo de resposta "Conformidade" nos checklists',
        description: 'As perguntas de checklist agora podem ser respondidas como Conforme, Não Conforme ou N/A. Os itens importados do catálogo PMOC já chegam nesse formato, em vez de "verdadeiro/falso".',
        category: 'melhoria',
      },
      {
        title: 'Foto do ambiente nos contratos',
        description: 'Cada ambiente do contrato passou a aceitar uma foto, tanto na criação quanto na edição — útil para registrar e identificar o local atendido.',
        category: 'melhoria',
      },
      {
        title: 'Catálogo de Checklists mais acessível',
        description: 'O botão "Catálogo de Checklists" agora também aparece na lista de checklists: dá para escolher os modelos, dar um nome e já criar um checklist novo pronto. O visual do catálogo ficou mais claro, e a lista de checklists ganhou título e descrição.',
        category: 'melhoria',
      },
      {
        title: 'Local do equipamento na lista do contrato',
        description: 'Na lista de equipamentos de um ambiente, o local de cada equipamento aparece ao lado do nome, facilitando identificar qual é.',
        category: 'melhoria',
      },
      {
        title: 'Foto ampliada não fechava ao clicar fora',
        description: 'Ao ampliar uma foto, clicar fora da imagem (ou apertar Esc) volta a fechar a visualização normalmente.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.14.17',
    date: '21 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Checklists personalizados dentro de cada equipamento',
        description: 'No relatório de serviço PMOC, os checklists personalizados agora aparecem dentro do equipamento a que pertencem — com o nome real do checklist e logo depois dos itens da visita, organizados em seções com rótulo e divisória. No computador, a lista lateral de equipamentos passou a mostrar a foto de cada um, e clicar em um equipamento abre o checklist dele já na primeira pergunta.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.14.16',
    date: '21 de junho de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Catálogo de Checklists ao criar um checklist',
        description: 'Na tela de Serviços, ao montar um checklist, há agora um botão "Catálogo de Checklists" com modelos prontos para importar e ajustar. Para empresas de refrigeração/climatização, inclui os checklists do catálogo PMOC (por seção da norma) e modelos de serviço como Instalação de Split, Higienização de Split, Manutenção Preventiva e Carga de Gás — já com perguntas e descrições de exemplo. Um aviso lembra que são apenas sugestões, para cada empresa adequar aos seus processos.',
        category: 'recurso',
      },
      {
        title: 'Etapa de Ambientes do contrato mais prática',
        description: 'No cadastro de contrato PMOC: o campo de Área climatizada ganhou uma calculadora (largura × comprimento); cada equipamento aparece com a sua foto em círculo (toque para ampliar); e o botão de checklists do equipamento ficou ao lado de "Começa na visita". A separação entre ambientes e seus equipamentos também ficou mais clara.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.14.15',
    date: '21 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Abrir um checklist leva você direto até ele',
        description: 'Na ordem de serviço (e no relatório), ao abrir o checklist de um equipamento, a tela rola automaticamente até o início dele, deixando o nome no topo e já mostrando as primeiras perguntas — sem precisar procurar onde abriu.',
        category: 'melhoria',
      },
      {
        title: 'Cadastro de contrato mais à prova de erro',
        description: 'No cadastro de contrato: a carga térmica agora mostra o equivalente em BTUs dentro do próprio campo; o modal não fecha mais sem querer quando você clica fora dele (fecha só no X ou nos botões); e o catálogo de checklists da máquina ficou com a hierarquia mais clara entre cada seção e os seus itens.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.14.14',
    date: '21 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Checklist do relatório mais fácil de ler',
        description: 'No relatório da ordem de serviço, agora vem aberto por padrão apenas o primeiro equipamento, e abrir outro fecha o anterior — um de cada vez, para você não se perder. O nome do equipamento (ou do checklist) em foco fica fixo no topo enquanto você rola a tela. E a seção da visita PMOC ficou mais limpa, sem caixas em volta de cada equipamento.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.14.13',
    date: '21 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Checklist da visita PMOC mais claro no relatório',
        description: 'Os selos de Conforme, Não Conforme e N/A de cada item ficaram mais nítidos e compactos. Cada equipamento agora mostra a sua própria foto no checklist (toque para ampliar), com nome maior e em destaque. E, no computador, ao clicar num equipamento na lista lateral, o checklist dele já abre automaticamente — tanto na ordem de serviço quanto no relatório.',
        category: 'melhoria',
      },
      {
        title: 'Preenchimento da ordem de serviço mais prático',
        description: 'Ao preencher uma ordem de serviço, abrir o checklist de um equipamento agora fecha os outros, para você focar em um de cada vez, e o nome do equipamento fica fixo no topo enquanto você desce pela lista. No celular, uma barra fixa na parte de baixo traz o botão "Finalizar OS" sempre à mão, com um menu de três pontinhos para pausar, retomar e outras ações.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.14.12',
    date: '21 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Campos de número mais corretos em todo o sistema',
        description: 'Campos que devem conter apenas números (quantidades, medidas, área, carga térmica, ocupantes, distância, etc.) não aceitam mais texto. E foi corrigido o "0 grudado": ao apagar o conteúdo, o campo fica realmente vazio — antes sobrava um "0" que não dava para remover e fazia o valor virar, por exemplo, "048". Aplicado em todo o sistema (contratos, ambientes, estoque, orçamentos, ferramentas do técnico e mais).',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.14.11',
    date: '21 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Relatório de serviço mais organizado',
        description: 'No relatório da ordem de serviço, o checklist da visita PMOC agora aparece junto com o restante do relatório, e não mais numa seção separada à parte. Cada checklist personalizado passa a ser mostrado com o seu próprio nome, em vez de tudo aparecer agrupado como "Outros". E os campos de assinatura ficaram centralizados, tanto no preenchimento quanto no relatório.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.14.10',
    date: '21 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Status correto das faturas de cartão de crédito',
        description: 'Faturas cujo dia de fechamento já passou agora aparecem como "Fechada". Antes elas continuavam marcadas como "Aberta" mesmo depois de fechar. A fatura do mês atual, em andamento, segue como "Aberta", como esperado.',
        category: 'correcao',
      },
      {
        title: 'Ajustes visuais no app pelo celular',
        description: 'A aba selecionada de contas e cartões agora fica destacada na cor da própria conta, ficando mais fácil de identificar qual está aberta. E, na calculadora de capacitor, os seletores passaram a ficar um abaixo do outro no celular, sem texto sobreposto.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.14.9',
    date: '21 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Link da OS sobrevive à edição do contrato',
        description: 'Antes, ao editar um contrato, as visitas eram recriadas com links novos e os links que você já tinha enviado ao cliente paravam de funcionar. Agora o link de cada mês é preservado: ao recalcular as visitas, o mesmo link passa a apontar para a visita atualizada daquele mês. (Links antigos no formato comprido/UUID seguem a visita antiga; use os links atuais.)',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.14.8',
    date: '21 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Check-in pelo link curto da OS corrigido',
        description: 'Corrigido um erro ("formato inválido") que impedia o técnico de fazer check-in (e marcar "a caminho", pausar, retomar e finalizar) ao abrir a ordem de serviço pelo novo link curto. As respostas dos checklists e a avaliação do cliente abertas por esses links também voltaram a salvar corretamente.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.14.7',
    date: '20 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Links mais curtos e fáceis de reconhecer',
        description: 'Os links de contratos, ordens de serviço, clientes e equipamentos agora trazem o nome de quem se referem — o cliente, o serviço, o contrato ou o equipamento — no lugar de um código comprido e sem sentido. Ficam mais bonitos e fáceis de identificar na hora de compartilhar pelo WhatsApp. E o mais importante: todos os links antigos que você já enviou ou imprimiu, incluindo os QR Codes, continuam funcionando normalmente.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.14.6',
    date: '20 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Edição e exclusão de contratos PMOC mais seguras',
        description: 'Ao editar um contrato e recalcular as visitas, as novas passam a ser geradas antes de remover as antigas — assim o contrato nunca fica sem visitas se algo der errado no meio. Excluir um ambiente agora remove os equipamentos dele do contrato e das próximas visitas (com confirmação antes). E, se o mesmo contrato for alterado em outra aba ao mesmo tempo, o sistema avisa para você recarregar em vez de sobrescrever.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.14.5',
    date: '20 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Contrato PMOC sem visitas se conserta ao salvar',
        description: 'Corrigido: se um contrato PMOC ativo ficar sem visitas agendadas, agora basta abrir e salvar que as visitas são geradas automaticamente. E se algo falhar ao gerar as visitas, o sistema avisa, em vez de concluir o salvamento em silêncio com visitas faltando.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.14.4',
    date: '20 de junho de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Checklists personalizados por equipamento no PMOC',
        description: 'Agora, além dos checklists da norma, cada equipamento do contrato PMOC pode ter os seus próprios checklists. No menu de checklists da máquina há uma aba "Personalizados" com os checklists que você cria em Checklists — marque os que quiser e eles passam a ser feitos em toda visita daquele equipamento, junto com os do PMOC. No app do técnico, as perguntas aparecem no mesmo estilo do checklist da norma (conformidade, medição, foto, etc.).',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.14.3',
    date: '20 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Montar contrato PMOC ficou mais fácil e rápido',
        description: 'Os checklists do catálogo aparecem separados por tipo (ar-condicionado e grande porte), conforme o tipo de cada equipamento. A etapa de ambientes ficou mais organizada: busca de equipamento, rolagem (sem lista gigante), um ambiente/equipamento aberto por vez, e equipamentos já usados não se repetem entre ambientes. Dá para navegar clicando direto nas etapas, o campo de data tem um seletor próprio e o salvamento ficou bem mais rápido.',
        category: 'melhoria',
      },
      {
        title: 'Edição de contrato puxando todos os dados',
        description: 'Corrigido: ao editar um contrato, a carga térmica e o número de ocupantes dos ambientes voltam preenchidos com o que estava salvo.',
        category: 'correcao',
      },
      {
        title: 'Selo de PMOC na agenda',
        description: 'As ordens de serviço de contratos PMOC agora aparecem com um selo azul "PMOC" na agenda (no card, no resumo e no detalhe), facilitando identificar de relance.',
        category: 'melhoria',
      },
      {
        title: 'Relatório do cliente em OS pausada',
        description: 'Ao pausar uma ordem de serviço, o link do cliente já mostra o relatório dos equipamentos que foram concluídos (sem data de conclusão). Os equipamentos ainda não finalizados só aparecem quando o serviço é retomado e concluído.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.14.2',
    date: '20 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Correção na geração de visitas do PMOC',
        description: 'Corrigido um problema em contratos PMOC onde, ao editar o contrato, as visitas podiam ser geradas com atividades repetidas e com equipamentos faltando. Agora cada equipamento recebe exatamente a sua rotina, sem repetições. Além disso, o checklist de visitas grandes passou a mostrar todos os itens (antes podia cortar a lista em ordens muito extensas).',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.14.1',
    date: '20 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Navegação entre equipamentos nas visitas PMOC',
        description: 'No computador, as ordens de serviço de visita de contrato PMOC voltaram a mostrar a navegação lateral de equipamentos. Cada máquina aparece com foto e situação (concluído, pendente ou com pendência); ao clicar, a tela rola até ela e já abre o seu checklist — do mesmo jeito que acontece nas demais ordens de serviço.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.14.0',
    date: '20 de junho de 2026',
    type: 'minor',
    changes: [
      {
        title: 'PMOC com rotina por equipamento',
        description: 'O contrato PMOC ficou muito mais fiel à realidade: agora cada equipamento tem a sua própria rotina. Para cada máquina você define se ela segue só a parte de ar-condicionado (split comum) ou toda a norma (grande porte, como VRF, Chiller e torres de resfriamento), e em qual visita do ciclo ela começa — por padrão na revisão anual completa, mas você pode escolher começar pelo mensal, trimestral ou semestral. Cada máquina pode ainda ter os seus próprios checklists, escolhidos do catálogo PMOC (com "marcar todos" por categoria). Tudo configurável tanto na criação quanto na edição do contrato (inclusive pela aba Ambientes).',
        category: 'recurso',
      },
      {
        title: 'Planilha PMOC com frequências por equipamento',
        description: 'A Planilha PMOC em PDF passou a apresentar as rotinas e as frequências separadas por equipamento, mostrando o que cada máquina faz em cada visita do ano.',
        category: 'melhoria',
      },
      {
        title: 'Contrato não perde mais o preenchimento',
        description: 'Ao criar um contrato, o que você preenche (incluindo ambientes, equipamentos e a configuração de cada máquina) passa a ser guardado automaticamente. Se o app fechar sem querer, ao reabrir você retoma de onde parou.',
        category: 'melhoria',
      },
      {
        title: 'Planilha PMOC: rodapé corrigido',
        description: 'Corrigido um detalhe visual no rodapé da Planilha PMOC, onde uma linha aparecia sobre o logotipo.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.13.16',
    date: '20 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Tarefas: editar data e repetição em qualquer lugar',
        description: 'Agora dá para editar uma tarefa — data, repetição e demais campos — tanto na Agenda quanto na aba Tarefas da ficha do cliente. Ao mudar a repetição de uma tarefa que se repete, as próximas ocorrências são refeitas automaticamente com a nova frequência (as que já passaram ou foram concluídas ficam como estão). A aba Tarefas do cliente também ganhou editar e excluir.',
        category: 'melhoria',
      },
      {
        title: 'Financeiro do cliente com "A vencer" e detalhes',
        description: 'Na ficha do cliente, a aba Financeiro agora separa em Tudo, A vencer e Pagas — incluindo as contas a vencer lançadas para aquele cliente. Cada lançamento tem um botão de "olho" que abre todos os detalhes (valor, vencimento, forma de pagamento, parcela, observações e mais).',
        category: 'melhoria',
      },
      {
        title: 'Origem padronizada entre Clientes e Oportunidades',
        description: 'O campo Origem passou a usar a mesma lista no cadastro de cliente e no cadastro de oportunidade do CRM, gerenciável também em Configurações → Usabilidade. Quem está começando pode criar um conjunto de origens padrão com um clique e editar ou excluir cada uma à vontade.',
        category: 'melhoria',
      },
      {
        title: 'CRM mais fácil de começar',
        description: 'Quando o CRM ainda não tem colunas, a tela passou a oferecer um botão que cria as etapas padrão na hora, para você já começar a arrastar as oportunidades.',
        category: 'melhoria',
      },
      {
        title: 'WhatsApp direto na oportunidade',
        description: 'Ao abrir uma oportunidade no CRM, um botão leva direto para a conversa de WhatsApp do contato, igual já acontece na tela de clientes.',
        category: 'melhoria',
      },
      {
        title: 'Telas e listas vazias mais claras',
        description: 'Em todo o sistema, listas, abas e colunas sem registros agora mostram uma mensagem clara — muitas com um atalho para a próxima ação — em vez de aparecerem em branco.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.13.15',
    date: '20 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cálculo de Capacitor agora entende máquinas trifásicas',
        description: 'Ao escolher "Trifásico", a ferramenta para de sugerir capacitor (que essas máquinas não usam) e passa a calcular a contatora certa e o ajuste do relé térmico, a partir da corrente do motor/compressor ou da potência em CV.',
        category: 'recurso',
      },
      {
        title: 'Foto do componente em tela cheia',
        description: 'Nas ferramentas de Cálculo de Capacitor e Cabo Elétrico, basta tocar na foto do capacitor, da contatora ou do disjuntor para vê-la ampliada em tela cheia.',
        category: 'melhoria',
      },
      {
        title: 'Aviso de apoio nas ferramentas de cálculo',
        description: 'As ferramentas do técnico passaram a trazer um lembrete discreto no rodapé: os valores são estimativas de referência e devem ser conferidos com a placa do equipamento, os manuais do fabricante e as normas técnicas aplicáveis.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.13.14',
    date: '20 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Busca de código de erro no catálogo mais enxuta',
        description: 'Ao pesquisar um código de erro que aparece em muitos modelos (por exemplo "F1"), o catálogo agora mostra as primeiras máquinas e um botão "+N mais" para abrir o restante quando você quiser — sem aquele paredão de itens de uma vez só.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.13.13',
    date: '20 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Checklist da visita no relatório de serviço',
        description: 'O relatório de serviço da OS agora mostra o checklist da visita: cada item com a sua resposta (Conforme, Não-conforme ou N/A), os valores medidos e as fotos anexadas — visível também no link público compartilhado com o cliente.',
        category: 'recurso',
      },
      {
        title: 'Link da OS abre direto para o cliente',
        description: 'Quando o cliente abre o link da Ordem de Serviço sem estar logado, o sistema já entende que é a visão do cliente e abre a página pública automaticamente, com os dados da empresa e a pesquisa de satisfação.',
        category: 'correcao',
      },
      {
        title: 'Finalizar OS de PMOC com itens pendentes',
        description: 'Ao concluir uma OS de contrato PMOC que ainda tem itens do checklist sem resposta, o sistema avisa quantos faltam e deixa você escolher: voltar para preencher ou marcar os restantes como Conforme para concluir.',
        category: 'melhoria',
      },
      {
        title: 'Selos do contrato e da norma PMOC em destaque',
        description: 'No relatório de serviço, o selo do contrato e o selo de conformidade com a Lei Federal 13.589/2018 ganharam um azul mais forte, ficando mais visíveis.',
        category: 'melhoria',
      },
      {
        title: 'Pesquisa de satisfação mais clara',
        description: 'A nota de 0 a 10 da pesquisa de satisfação agora traz uma dica "Arraste aqui" abaixo do controle, ajudando o cliente a avaliar.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.13.12',
    date: '20 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Nova ferramenta: calculadora de Diluição de Produto',
        description: 'Chegou a calculadora de Diluição de Produto (nas Ferramentas do Técnico, disponível na Refrigeração e no novo segmento Estética Automotiva): informe a proporção (1:N) e o volume que você quer preparar e veja na hora quanto de produto e quanto de água usar — com uma ilustração do galão mostrando as partes. Também dá para fazer o caminho inverso, partindo da quantidade de produto que você já tem.',
        category: 'recurso',
      },
      {
        title: 'Novo segmento: Estética Automotiva',
        description: 'Adicionamos o segmento Estética Automotiva na escolha de área de atuação da empresa (nas Configurações e no cadastro), com suas próprias ferramentas.',
        category: 'recurso',
      },
      {
        title: 'Retrofit de Gás: substituto mais indicado em destaque',
        description: 'Na ferramenta de Retrofit de Gás, o substituto mais recomendado para cada gás agora aparece em primeiro e com um selo "Mais Indicado" — fica mais rápido escolher a troca certa.',
        category: 'melhoria',
      },
      {
        title: 'Catálogo de fluidos mais didático',
        description: 'Os fluidos refrigerantes agora vêm separados em "Puros" e "Misturas", com explicações ao toque sobre os tipos (HFC, HCFC, HFO, blends) e classes de segurança, além de um novo glossário de nomenclatura no início das Ferramentas. O campo "Substitui" foi reescrito para deixar claro quando é troca de geração (equipamento novo) e quando é troca direta no mesmo aparelho, e os botões de ficha técnica ficaram mais visíveis.',
        category: 'melhoria',
      },
      {
        title: 'Links e atualização de página nas Ferramentas do Técnico',
        description: 'Agora você pode compartilhar o link de uma ferramenta ou de um fluido/equipamento específico, e atualizar a página sem cair no início — a tela em que você está é mantida, e o voltar do celular funciona certinho.',
        category: 'melhoria',
      },
      {
        title: 'Agenda mostra a fatura do cartão, não cada compra',
        description: 'As compras parceladas no cartão de crédito deixaram de aparecer uma a uma na agenda. Agora aparece apenas a fatura do cartão, no dia do vencimento, com o valor total a pagar — as compras seguem registradas normalmente no Financeiro.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.13.11',
    date: '20 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Ilustração do Ciclo Básico mais clara',
        description: 'Na ferramenta Ciclo Básico de Refrigeração, o diagrama foi reorganizado: o compressor agora aparece na parte de baixo e os trocadores (evaporador e condensador) ficaram centralizados, com os rótulos mais bem distribuídos — fica mais fácil acompanhar o caminho do gás pelo sistema.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.13.10',
    date: '20 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Ambientes do contrato voltam a aparecer',
        description: 'Na tela do contrato PMOC, a aba Ambientes voltou a listar corretamente os ambientes cadastrados e os equipamentos vinculados a cada um.',
        category: 'correcao',
      },
      {
        title: 'Cronograma anual em formato de relatório',
        description: 'Ao imprimir o cronograma de 12 meses do contrato, o PDF agora vem como um relatório em tabela — data prevista, número da OS, situação e técnico de cada visita — bem mais fácil de ler e arquivar do que o calendário anterior.',
        category: 'melhoria',
      },
      {
        title: 'Criação de contrato mais clara',
        description: 'A etapa de Frequência ficou mais simples de entender, a janela abre maior no computador, e agora é preciso indicar ao menos um técnico ou equipe responsável pela execução antes de salvar.',
        category: 'melhoria',
      },
      {
        title: 'Padrão da norma PMOC protegido',
        description: 'Ao optar por seguir o padrão da norma, as atividades ficam travadas para garantir a conformidade. Para ajustar item a item, basta desativar o padrão e personalizar as atividades.',
        category: 'melhoria',
      },
      {
        title: 'Checklist da visita organizado por equipamento',
        description: 'Durante a visita PMOC, o checklist agora separa cada equipamento em um bloco que abre e fecha (o primeiro já vem aberto), com o nome em destaque e a foto do equipamento quando houver — fica mais rápido encontrar onde marcar.',
        category: 'melhoria',
      },
      {
        title: 'Botão Voltar sempre à mão na Ordem de Serviço',
        description: 'O cabeçalho com o número da OS agora fica fixo no topo ao rolar a tela, deixando o botão Voltar sempre acessível, tanto no celular quanto no computador.',
        category: 'melhoria',
      },
      {
        title: 'Trocar o responsável do contrato atualiza as visitas pendentes',
        description: 'Ao alterar o técnico ou a equipe responsável de um contrato, as ordens de serviço ainda não realizadas passam automaticamente para o novo responsável.',
        category: 'melhoria',
      },
      {
        title: 'Aviso mais claro do que falta para os documentos PMOC',
        description: 'Quando faltam dados para gerar a Planilha PMOC, o sistema agora avisa também quando é preciso vincular o cliente ao contrato ou completar o CNPJ e o endereço dele.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.13.9',
    date: '20 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Ferramentas do Técnico com o segmento da empresa',
        description: 'As Ferramentas do Técnico agora exibem, ao lado do título, o segmento da sua empresa. Tocando nele, abre um seletor com os demais segmentos da plataforma, para você conhecer o que mais dá para contratar.',
        category: 'melhoria',
      },
      {
        title: 'Escolha de tensão mais rápida nas calculadoras',
        description: 'Nas calculadoras de Cálculo de Capacitor e Cabo Elétrico, a tensão (110V/220V) virou uma alavanca: um toque para alternar, em vez de abrir uma lista.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.13.8',
    date: '19 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Importar estoque pela NF-e do fornecedor',
        description: 'No Estoque, o botão "Importar XML (NF-e)" lê a nota fiscal de compra do fornecedor: o sistema identifica o fornecedor (pelo CNPJ) e os produtos da nota, e abre uma tela de revisão onde você confirma cada item — casando com um material que já existe ou criando um novo, com quantidade e custo. Ao confirmar, os itens recebem entrada no estoque com o custo da nota e o fornecedor é vinculado. Se a mesma nota já tiver sido importada, o sistema avisa antes de duplicar.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.13.7',
    date: '19 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Tela de Compras repaginada',
        description: 'A tela de uma compra ficou com hierarquia mais clara (nome da compra em destaque, seções organizadas) e, em cada cotação, o fornecedor aparece em destaque e as ações ficam reunidas num menu "Ações". A lista de compras também ganhou um layout mais limpo, mostrando o fornecedor aceito quando houver.',
        category: 'melhoria',
      },
      {
        title: 'Filtro por situação e código das compras',
        description: 'A lista de Compras de Material agora pode ser filtrada por situação (aberta, concluída, cancelada) e cada compra passou a ter um código sequencial próprio (#1, #2, #3...), que também serve para busca.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.13.6',
    date: '19 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Criar cotação de compra mais rápido',
        description: 'Na compra, criar uma cotação agora é um único botão "Nova cotação" que abre tudo numa tela só: você escolhe (ou cadastra na hora) o fornecedor e já preenche os preços dos materiais — informando o valor unitário ou o total. Antes era preciso adicionar o fornecedor e depois editar os preços em uma etapa separada.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.13.5',
    date: '19 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Configurar campos do equipamento mais completo',
        description: 'A tela de configurar campos do equipamento foi repaginada: arraste para reordenar os campos, crie campos do tipo lista de opções (com os valores que você definir), edite o tipo de um campo já criado e marque campos como obrigatórios — agora exigidos de verdade no cadastro. Renomear ficou mais claro e, no celular, dá para configurar os campos direto pela tela de Equipamentos.',
        category: 'recurso',
      },
      {
        title: 'Campos personalizados no Portal do Cliente',
        description: 'Os campos personalizados que você cadastra no equipamento agora também aparecem no Portal do Cliente, com o nome e a ordem que você definiu.',
        category: 'melhoria',
      },
      {
        title: 'Emissão de NFS-e mais simples',
        description: 'Ao salvar os dados da empresa nas configurações fiscais, o registro para emissão passa a ser feito automaticamente. Os impostos por nota saíram da configuração da empresa e agora cada serviço guarda os próprios códigos fiscais: ao emitir uma nota, basta escolher o serviço que os códigos vêm preenchidos — e se você completar algum na hora, ele fica salvo no serviço para a próxima vez.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.13.4',
    date: '19 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Compra em tela própria e preços mais claros',
        description: 'Ao abrir uma compra, ela agora aparece em uma tela dedicada dentro de Compras de Material, com botão para voltar à lista — mais espaço e leitura melhor que a janela anterior. E o preenchimento de preços da cotação ficou mais intuitivo: o valor unitário e o valor total aparecem lado a lado e um é calculado automaticamente a partir do outro.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.13.3',
    date: '19 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Compras de Material reorganizado',
        description: 'A área de Compras agora trabalha por Compra: você cria uma compra com a lista de materiais (do estoque ou avulsos, com quantidade e unidade) e adiciona uma cotação para cada fornecedor. Em cada cotação, os preços são preenchidos numa planilha — informando valor unitário ou total, com o total calculado na hora. Compare as cotações, aceite ou recuse cada uma e, ao aceitar, registre a entrada no estoque com um clique.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.13.2',
    date: '19 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Filtro de materiais no histórico do estoque',
        description: 'No Histórico de Materiais (Kardex), o filtro por material agora lista todos os materiais cadastrados — inclusive os que ainda não tiveram nenhuma movimentação. Sem nada selecionado, continua mostrando tudo.',
        category: 'melhoria',
      },
      {
        title: 'Ações do estoque mais à mão',
        description: 'No computador, os botões de Cadastrar Material e Exportar passaram para a linha da busca, dentro da aba Estoque Atual, deixando o topo da tela mais limpo.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.13.1',
    date: '19 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cotações de compra mais completas',
        description: 'Na cotação de compra agora você pode incluir materiais que ainda não estão no estoque (basta informar o nome e a unidade), definir a quantidade e preencher o valor unitário OU o valor total — um calcula o outro automaticamente. Também dá para duplicar uma cotação. Ao registrar a entrada, os materiais novos são criados no estoque na hora.',
        category: 'melhoria',
      },
      {
        title: 'Navegação do Estoque mais organizada',
        description: 'A tela de Estoque passou a usar um menu lateral no computador e abas deslizantes no celular, com o título de cada seção sempre visível.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.13.0',
    date: '19 de junho de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Histórico de movimentações do estoque (Kardex)',
        description: 'O Estoque agora tem abas. Na nova aba "Histórico (Kardex)" você vê cada movimentação de cada material — entradas, saídas, ajustes e transferências — com quem fez, a data e o saldo antes e depois. Toda edição manual de quantidade passa a ficar registrada como ajuste, com filtros por período, material e tipo.',
        category: 'recurso',
      },
      {
        title: 'Compras de Material com cotação de fornecedores',
        description: 'Nova aba "Compras de Material": cadastre seus fornecedores e crie cotações lançando os materiais e o preço de cada fornecedor lado a lado. O sistema destaca o mais barato e você aprova a melhor proposta. Quando o material chega, um clique registra a entrada no estoque.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.12.53',
    date: '19 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Exportar o estoque em PDF ou Excel',
        description: 'A tela de Estoque ganhou um botão Exportar. Ao escolher PDF ou Excel, você seleciona quais materiais incluir (todos vêm marcados por padrão) e gera o relatório na hora. O PDF traz os dados da sua empresa no topo, a lista completa dos materiais com quantidades e preços, e o valor total em estoque.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.12.52',
    date: '19 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Fotos no checklist da visita de PMOC',
        description: 'Durante o preenchimento do checklist de uma visita de PMOC, o técnico agora pode anexar fotos em cada item para comprovar o serviço — quantas precisar, pela câmera ou pela galeria. Quando o item é marcado como não-conforme, o sistema destaca o anexo de foto como evidência recomendada.',
        category: 'recurso',
      },
      {
        title: 'Instruções de como executar cada atividade do PMOC',
        description: 'Cada atividade do checklist da visita de PMOC agora traz uma orientação curta de como executá-la, exibida logo abaixo do título — visível apenas para o técnico durante o preenchimento. Ajuda a padronizar o serviço em campo.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.51',
    date: '18 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Foto do disjuntor e do capacitor recomendado',
        description: 'Nas ferramentas Cabo Elétrico e Cálculo de Capacitor, agora aparece uma foto do componente recomendado (disjuntor ou capacitor) junto com as especificações — tipo, corrente/capacitância, tensão e padrão. Fica mais fácil reconhecer a peça certa na hora da compra.',
        category: 'melhoria',
      },
      {
        title: 'Barra de ferramentas centraliza no celular',
        description: 'Ao abrir uma ferramenta do técnico pelo celular, a barra de navegação agora rola sozinha para deixar a ferramenta atual à vista, em vez de ficar presa no começo.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.12.50',
    date: '18 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Retrofit de Gás virou ferramenta própria',
        description: 'O Retrofit de Gás saiu de dentro da Conversão e agora é uma ferramenta separada nas Ferramentas do Técnico, listada logo depois da Régua de Gases. Mesmo conteúdo, mais fácil de encontrar.',
        category: 'melhoria',
      },
      {
        title: 'Régua de Gases: alavanca Dew/Bubble mais clara',
        description: 'A alavanca de fórmula agora fica travada quando o gás não tem glide — nesses casos Dew e Bubble dão o mesmo resultado, então não fazia diferença alterná-la. A observação sobre quais gases têm glide também foi corrigida.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.12.49',
    date: '18 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Navegue entre marcas com setas no Catálogo',
        description: 'No Catálogo de Equipamentos, a faixa de marcas ganhou setas para os lados — dá pra passar de uma marca para a outra com um toque, sem precisar arrastar.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.48',
    date: '18 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Gases do compressor com cores e alerta de inflamável',
        description: 'Na ficha técnica de cada compressor, os gases compatíveis passaram a aparecer como badges individuais, cada um na cor do gás, com ícone de fogo (e aviso "Inflamável") quando o gás é inflamável. Na lista de compressores, os de câmara fria deixaram de exibir a longa lista de gases amontoada, deixando o card mais limpo.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.47',
    date: '18 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Selo "Câmara frigorífica" nos compressores',
        description: 'Os compressores de refrigeração comercial (semi-herméticos, scroll e herméticos comerciais) agora aparecem com um selo "Câmara frigorífica" no Catálogo de Equipamentos, separando-os dos de geladeira e de ar-condicionado. Também completamos a foto de mais modelos de compressor.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.46',
    date: '18 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Criação de contrato ainda mais organizada',
        description: 'Agora você define os equipamentos antes de escolher a frequência — a ordem natural: primeiro o que será mantido, depois com que frequência. Os campos de equipe e cobrança ganharam uma etapa só deles, e a primeira tela ficou bem enxuta.',
        category: 'melhoria',
      },
      {
        title: 'Transições suaves entre etapas',
        description: 'As telas que têm várias etapas — criação de contrato, ordem de serviço, cadastro e recuperação de senha — agora deslizam suavemente de uma etapa para a outra, deixando a navegação mais agradável. Quem prefere menos animações no aparelho continua sendo respeitado.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.45',
    date: '18 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Criação de contrato mais clara, passo a passo',
        description: 'Ao montar um contrato PMOC, o Responsável Técnico e o endereço da unidade agora ficam em uma etapa só deles — a primeira tela ficou mais enxuta e fácil de preencher, na ordem certa.',
        category: 'melhoria',
      },
      {
        title: 'Cadastre o equipamento na hora, dentro do ambiente',
        description: 'Ao definir os ambientes de um contrato, dá pra cadastrar um equipamento novo do cliente sem sair da tela — ele já entra vinculado àquele ambiente. Antes era preciso cadastrar o equipamento à parte primeiro.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.44',
    date: '18 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Alerta de gás inflamável e mais fotos de compressores',
        description: 'Na seção Fluidos Refrigerantes, os gases inflamáveis (como R-290, R-32, R-600a e R-1234yf) agora exibem um ícone de fogo na lista e no detalhe, deixando claro o cuidado necessário. Também completamos logos de fabricantes e fotos de mais compressores no catálogo.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.43',
    date: '18 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Contratos com serviços de frequências diferentes',
        description: 'Agora um mesmo contrato pode ter vários serviços com periodicidades diferentes — por exemplo, limpar o filtro todo mês, lavar a serpentina a cada trimestre e verificar o gás uma vez por ano. O sistema monta sozinho o calendário de visitas, juntando numa única visita do mês tudo que vence ali (a visita do 12º mês, por exemplo, já traz o mensal, o trimestral, o semestral e o anual de uma vez). Cada visita nasce com o checklist certo daquele período. Vale para qualquer contrato, não só PMOC.',
        category: 'recurso',
      },
      {
        title: 'Checklist por equipamento no app do técnico',
        description: 'Na ordem de serviço da visita, o técnico vê o checklist agrupado por equipamento, com as atividades daquele mês, campos de medição com a faixa esperada (avisa quando o valor sai da faixa) e a marcação de conforme / não conforme. O status de conformidade da ordem se atualiza sozinho.',
        category: 'recurso',
      },
      {
        title: 'PMOC pela norma + Planilha PMOC em PDF',
        description: 'Ao marcar um contrato como PMOC, o plano de manutenção já vem preenchido com as atividades e periodicidades previstas na norma (filtros, serpentinas, medições, etc.), tudo editável. E dá para gerar a Planilha PMOC em PDF — com a identificação, o responsável técnico, a relação dos equipamentos e o plano de manutenção por periodicidade ao longo de 12 meses — disponível avulsa e dentro do dossiê.',
        category: 'recurso',
      },
      {
        title: 'Gestão de contrato mais completa',
        description: 'Nova aba de Equipamentos no contrato (adicionar e remover aparelhos), botão de Renovar / Estender o contrato com um clique e um aviso quando o contrato está chegando ao fim. Ao editar datas ou frequência, as visitas futuras são recalculadas automaticamente — preservando as que já foram realizadas ou estão em andamento.',
        category: 'melhoria',
      },
      {
        title: 'Excluir contrato preserva os recebimentos',
        description: 'Ao excluir um contrato, os pagamentos já recebidos deixam de ser apagados — continuam no seu caixa e nos relatórios. Apenas as cobranças ainda em aberto são removidas.',
        category: 'correcao',
      },
      {
        title: 'Correções no app e na geração de documentos',
        description: 'Corrigimos o logo que podia aparecer invisível no topo do app no tema claro (celular) e uma falha que impedia gerar o dossiê PMOC quando a logomarca da empresa era um arquivo muito grande.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.12.42',
    date: '18 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Nova seção: Fluidos Refrigerantes',
        description: 'O Catálogo de Equipamentos ganhou a aba Fluidos Refrigerantes, com os gases mais usados (R-410A, R-32, R-22, R-404A, R-134a, R-290, R-600a, R-1234yf, amônia, CO2 e outros). Cada gás traz suas especificidades — composição, tipo, GWP, ODP, ponto de ebulição, classe de segurança, óleo compatível e qual gás ele substitui — e tem download da ficha técnica; quando disponível, também o guia oficial do fabricante.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.12.41',
    date: '18 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Manual técnico/de instalação no Catálogo de Equipamentos',
        description: 'Trocamos o manual da maioria dos ar-condicionados pelo manual técnico/de instalação oficial do fabricante — o documento que o técnico usa em campo, no lugar do manual do usuário. Também adicionamos o manual oficial em geladeiras e lavadoras que estavam sem. Cada item mostra que tipo de manual está disponível.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.40',
    date: '18 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Ferramentas do Técnico mais agradáveis no computador',
        description: 'No computador, os campos e resultados das Ferramentas do Técnico (Carga Térmica, Superaquecimento, Conversão, Capacitor, Cabo Elétrico, Régua de Gases e Ciclo de Refrigeração) deixaram de esticar por toda a largura da tela. Agora aparecem numa largura confortável e centralizada, mais fáceis de ler e preencher. O Catálogo de Equipamentos segue usando a tela inteira, por ser uma grade de itens.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.39',
    date: '17 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Lista de gás organizada em seções no Superaquecimento',
        description: 'A lista de fluido refrigerante da ferramenta de Superaquecimento agora vem organizada em seções (Atuais, Gases Legado e Substitutos), do mesmo jeito que já acontece na Régua de Gases. Assim fica mais fácil e rápido encontrar o gás certo.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.38',
    date: '17 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Diagnóstico passo a passo e Solução nos códigos de erro',
        description: 'Cada código de erro do Catálogo de Equipamentos agora traz um diagnóstico em passos — o que verificar e o que fazer, do mais provável e barato ao mais caro — e uma seção "Solução" com a ação final. Vale para ar-condicionado e linha branca (geladeiras e lavadoras), pensado para resolver mais rápido no campo.',
        category: 'recurso',
      },
      {
        title: 'Compressores de câmara frigorífica no catálogo',
        description: 'A seção de Compressores ganhou os modelos de refrigeração comercial e câmara frigorífica (Bitzer, Copeland, Danfoss/Maneurop e outros), separados por tipo (semi-hermético, scroll), com a aplicação (baixa ou média temperatura), o gás e a ficha técnica.',
        category: 'recurso',
      },
      {
        title: 'Consumo de energia revisado',
        description: 'Revisamos a potência (W) e o consumo (kWh/mês) de todos os ares-condicionados e geladeiras do catálogo, corrigindo valores fora do padrão para ficarem coerentes por capacidade e tecnologia — inverter consumindo menos que convencional de mesma capacidade.',
        category: 'melhoria',
      },
      {
        title: 'Tipo do manual em destaque',
        description: 'Cada equipamento agora indica que tipo de manual está disponível — Instalação, Serviço, Usuário, Guia Rápido ou Datasheet — direto no botão de download.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.37',
    date: '17 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'As ferramentas do técnico não perdem mais o cálculo',
        description: 'Antes, ao sair de uma ferramenta (como a de Carga Térmica) e voltar, os valores digitados sumiam e o cálculo era perdido. Agora as ferramentas — Carga Térmica, Superaquecimento, Régua de Gases, Capacitor, Cabo Elétrico, Conversão e Ciclo de Refrigeração — guardam o que você preencheu. Ao trocar de ferramenta e voltar, os valores e o resultado continuam lá. O conteúdo fica salvo enquanto o app está aberto.',
        category: 'correcao',
      },
      {
        title: 'Régua de Gases: digite a temperatura OU a pressão',
        description: 'Na Régua de Gases, agora você pode digitar tanto a temperatura quanto a pressão. Ao informar a pressão, a temperatura e a régua se ajustam sozinhas (e ao informar a temperatura, a pressão acompanha, como antes). Com isso, a consulta de "pressão para temperatura" — que ficava em uma aba separada no Superaquecimento — passa a viver na própria Régua, de forma mais simples e direta. A aba "Consulta P×T" do Superaquecimento foi removida.',
        category: 'melhoria',
      },
      {
        title: 'Retrofit de gás repaginado, com pressões de trabalho',
        description: 'A ferramenta de troca de gás (retrofit), dentro de Conversão, foi reformulada. Agora você escolhe o gás antigo (R-22, R-404A, R-12 ou R-502) e vê na hora quais refrigerantes podem substituí-lo, e — para os gases com dados confirmados — a pressão de trabalho de cada substituto na baixa (evaporação) e na alta (condensação), facilitando a comparação com o manifold. Vários desses gases também entraram na Régua de Gases, agora organizada em seções (Atuais, Gases Legado e Substitutos) para achar mais rápido.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.36',
    date: '17 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Selo da Lei do PMOC nas ordens de serviço',
        description: 'As ordens de serviço que fazem parte de um contrato de PMOC agora exibem o selo de conformidade com a Lei Federal 13.589/2018. Ele aparece tanto na hora de preencher ou abrir a ordem quanto no link público que o cliente recebe, deixando claro para todos que aquele atendimento faz parte de um plano de manutenção em conformidade com a lei. Ordens que não pertencem a um contrato de PMOC continuam sem o selo.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.35',
    date: '17 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Concluir cobranças direto na agenda',
        description: 'Os lembretes de cobrança dos contratos que aparecem na agenda (como "A Receber: Mensalidade") agora têm o botão "Concluir Cobrança". Assim, quem cuida das cobranças pode marcar um lembrete como resolvido — e reabrir, se precisar — sem precisar excluí-lo. O lembrete continua na agenda, agora marcado como concluído, igual a uma tarefa finalizada. Importante: concluir o lembrete não dá baixa no financeiro; a parcela continua normalmente em Contas a Receber.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.34',
    date: '17 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Endereço de serviço diferente do cadastro do cliente',
        description: 'Ao criar ou editar uma ordem de serviço, você agora pode informar um endereço de serviço próprio para aquele atendimento — útil quando o cliente é cadastrado em um endereço (a matriz, por exemplo) mas o serviço acontece em outro local, como uma filial, obra ou evento. Quando preenchido, o mapa da rota, o endereço exibido e os atalhos do Waze e do Google Maps passam a usar o endereço do atendimento; quando não, continuam usando o endereço do cliente, como antes.',
        category: 'recurso',
      },
      {
        title: 'Mapa da rota mais rápido',
        description: 'O endereço dos clientes passou a ser localizado e guardado, então o mapa da rota até o cliente abre na hora, sem precisar recalcular a localização a cada vez.',
        category: 'melhoria',
      },
      {
        title: 'Correção ao abrir ordens de serviço',
        description: 'Corrigimos um problema que, em alguns casos, impedia abrir uma ordem de serviço (a tela mostrava "Erro ao carregar"). Agora as OS abrem normalmente.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.12.33',
    date: '17 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Rota até o cliente ao iniciar o deslocamento',
        description: 'Ao marcar que está a caminho em uma ordem de serviço, o técnico agora vê o mapa da rota até o endereço do cliente — com um botão para abrir em tela cheia — e atalhos para abrir a navegação direto no Waze ou no Google Maps. (O mapa do app é uma prévia do trajeto; a navegação guiada por voz é feita pelo Waze/Google Maps.)',
        category: 'recurso',
      },
      {
        title: 'Melhorias de uso no celular e no Catálogo',
        description: 'A lista de OS Pausadas agora rola normalmente no celular; telas deixaram de ficar cobertas pela barra de status do iPhone; e, no Catálogo de Equipamentos, o consumo de energia ganhou ajuste de horas de uso por dia (com geladeiras consideradas em uso contínuo) e leitura mais clara.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.32',
    date: '16 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Consumo de energia mais coerente e que responde ao uso',
        description: 'No Catálogo de Equipamentos, o consumo por hora e por mês agora andam sempre juntos e respondem às horas de uso por dia: ao mudar a tarifa ou as horas no botão Ajustar de um equipamento, todos os equipamentos abertos recalculam na hora. As logos das marcas também ficaram padronizadas, com tamanho uniforme.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.31',
    date: '16 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Filtro por gás no Catálogo de Ar-Condicionado',
        description: 'A seção de ar-condicionado do Catálogo de Equipamentos agora tem um filtro por gás refrigerante: marque um ou mais gases para ver só os modelos que usam aquele fluido. Cada gás aparece com a sua cor e, quando é inflamável, com o ícone de fogo. Sem nada marcado, a lista mostra todos os modelos.',
        category: 'melhoria',
      },
      {
        title: 'Aba Retrofit de Gás mais fácil de usar',
        description: 'A aba Retrofit de Gás (na ferramenta de Conversão) foi reorganizada: você escolhe o gás atual em uma chave (R-22 ou R-404A) e vê apenas as opções de troca daquele gás, em cartões mais limpos, com o que pode ser trocado no próprio equipamento, o tipo de óleo, o comportamento de pressão e os cuidados.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.30',
    date: '16 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Aviso de gás inflamável nas Ferramentas do Técnico',
        description: 'Em todas as telas que mostram o gás refrigerante (Régua de Gases, Superaquecimento, Catálogo de Equipamentos, ficha de compressor e Retrofit de Gás), os gases inflamáveis passam a exibir um ícone de fogo ao lado do nome: vermelho para os altamente inflamáveis (como o R-290) e âmbar para os levemente inflamáveis (como o R-32). Toque no ícone para ver o aviso. Os gases não inflamáveis continuam sem marcação.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.29',
    date: '16 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Consumo de energia no Catálogo de Equipamentos',
        description: 'Ao abrir um ar-condicionado ou uma geladeira/lavadora no Catálogo de Equipamentos, agora aparece o consumo de energia do aparelho — por hora e por mês, em kWh e com o gasto estimado em reais. Você pode ajustar a tarifa (R$/kWh) e as horas de uso por dia, e essa preferência fica salva no seu aparelho. Quando o consumo de um modelo ainda não está cadastrado, o catálogo mostra "não informado" em vez de um valor estimado.',
        category: 'recurso',
      },
      {
        title: 'Retrofit de Gás na ferramenta de Conversão',
        description: 'A ferramenta de Conversão ganhou a aba Retrofit de Gás: uma tabela de consulta rápida para a troca de refrigerante do R-22 e do R-404A. Ela mostra quais gases substituem cada um, deixando claro o que pode ser trocado no próprio equipamento e o que só funciona em equipamento novo, além do tipo de óleo, do comportamento de pressão, dos cuidados e do aviso de gases inflamáveis.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.12.28',
    date: '16 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Catálogo de Equipamentos com carregamento de fotos mais suave',
        description: 'As fotos de marcas e equipamentos do Catálogo de Equipamentos agora carregam com mais elegância: enquanto a imagem chega, aparece um indicador discreto no lugar dela, e a foto surge com uma transição suave em vez de pular de repente na tela. Uma experiência mais agradável, principalmente em conexões mais lentas.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.27',
    date: '16 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Domiflix com visual renovado e navegação mais fácil no celular',
        description: 'A Domiflix ganhou um acabamento mais bonito e ficou mais fácil de usar no celular: agora tem uma barra de navegação na parte de baixo da tela e um menu rápido para chegar nos vídeos com menos toques. As capas dos conteúdos, o player de vídeo, a tela de detalhes e a página de perfil também foram atualizados para uma experiência mais agradável.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.26',
    date: '16 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Linha Branca com mais modelos e busca por código de erro',
        description: 'Adicionamos várias geladeiras e lavadoras das marcas mais conhecidas (Brastemp, Consul, Electrolux, LG e Samsung) à Linha Branca do Catálogo de Equipamentos, e as marcas mais populares agora aparecem primeiro na lista. Também corrigimos a busca por código de erro na Linha Branca: digite o código e veja na hora o significado e o modelo correspondente, como já acontece no Ar Condicionado.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.25',
    date: '16 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Catálogo de Equipamentos agora com Linha Branca',
        description: 'O Catálogo de Equipamentos, nas Ferramentas do Técnico, ganhou a seção de Linha Branca: geladeiras, lavadoras e lava e seca das marcas mais comuns. Cada equipamento traz foto, manual para baixar e a tabela de códigos de erro com o significado de cada código — para diagnosticar mais rápido. Quando um modelo não tem códigos publicados pelo fabricante, o catálogo deixa isso claro em vez de abrir uma lista vazia.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.12.24',
    date: '16 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Critérios da pesquisa de satisfação agora são seus',
        description: 'Nas Configurações de NPS você passa a montar os próprios critérios de estrela que aparecem na avaliação: pode criar novos, renomear, reordenar, ativar/desativar e remover. Os critérios de qualidade, pontualidade e profissionalismo já vêm prontos para você ajustar como quiser.',
        category: 'recurso',
      },
      {
        title: 'Avaliação do cliente mais simples e bonita',
        description: 'Ao abrir o link de acompanhamento de uma ordem de serviço concluída, a pesquisa de satisfação agora aparece já aberta para o cliente. E a nota de 0 a 10 ganhou um visual mais amigável: uma carinha que reage conforme a nota e uma régua colorida, bem mais fácil e agradável de responder no celular.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.23',
    date: '16 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Pesquisa de satisfação no acompanhamento da OS',
        description: 'Agora, quando uma ordem de serviço é concluída, o próprio link de acompanhamento que o cliente já tem passa a exibir uma avaliação rápida: ele dá uma nota de 0 a 10 com um toque e, se quiser, avalia qualidade, pontualidade e profissionalismo e deixa um comentário. Você define o texto da pergunta, escolhe se as estrelas são obrigatórias e decide se cada ordem de serviço gera a pesquisa ao ser finalizada — tudo nas Configurações de NPS.',
        category: 'recurso',
      },
      {
        title: 'Painel de NPS com ranking de técnicos',
        description: 'A aba NPS e Satisfação ficou mais completa: além das notas e gráficos, você acompanha o ranking dos técnicos (com média de nota e taxa de resposta), um feed de feedbacks que dá para filtrar por promotores, neutros e detratores, e um espaço com os clientes insatisfeitos que precisam de um retorno.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.12.22',
    date: '16 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Catálogo de Equipamentos com Compressores e Controles Remotos',
        description: 'O Catálogo de Equipamentos, nas Ferramentas do Técnico, cresceu. Além dos aparelhos de ar-condicionado, agora tem uma seção de Compressores — com ficha técnica completa (gás, capacidade, tensão, capacitores e mais) — e uma seção de Controles Remotos, com os detalhes técnicos de cada um: como configurar, como destravar, códigos para controle universal, explicação dos modos e símbolos e dicas para quando o controle não responde. Cada item com foto para facilitar a identificação.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.12.21',
    date: '15 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Níveis no módulo de Notas Fiscais',
        description: 'O módulo de Notas Fiscais agora trabalha com níveis, cada um com uma quantidade de notas fiscais por mês. Na tela de Notas Fiscais você acompanha quantas já emitiu no mês. Se atingir o limite do seu nível, dá para subir de nível na hora, com um clique — e a nota que você estava emitindo é concluída automaticamente, sem precisar digitar tudo de novo. Quem precisa de volume ilimitado também tem um nível para isso.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.12.20',
    date: '15 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Distribuição do saldo entre contas na Visão Geral',
        description: 'A Visão Geral do Financeiro agora mostra um gráfico de distribuição do seu saldo entre as contas, acompanhado de etiquetas coloridas com o valor de cada conta. Passe o mouse sobre uma fatia para ver o valor e o percentual que ela representa. No computador, o gráfico aparece ao lado do saldo total; no celular, logo abaixo dele.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.19',
    date: '15 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Termos de Uso disponíveis no sistema',
        description: 'Os Termos de Uso do Dominex agora ficam sempre disponíveis para consulta dentro do sistema, em Configurações › Empresa, com opção de baixar em PDF a qualquer momento. No primeiro acesso, pedimos a leitura e o aceite dos termos para continuar usando a plataforma — e a data do seu aceite fica registrada e visível.',
        category: 'recurso',
      },
      {
        title: 'Sino de notificações mais útil',
        description: 'O sino de notificações agora avisa você sobre novidades importantes — começando pelos Termos de Uso — com as notificações organizadas por data (Hoje, Ontem, Esta semana e Anteriores) para você encontrar tudo mais fácil.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.18',
    date: '15 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Catálogo de Equipamentos mais fácil de navegar',
        description: 'Dentro de uma marca você agora troca de marca por um carrossel (deslize para o lado) e pode buscar e filtrar por potência (BTUs) e tipo ali mesmo, com os modelos ordenados da menor para a maior potência. Cada equipamento ganhou um selo de tipo (Hi-Wall, Cassete, Piso-Teto, Janela...) e a tela mostra o total de equipamentos catalogados. Também adicionamos os aparelhos de janela (ACJ) ao catálogo.',
        category: 'melhoria',
      },
      {
        title: 'Novo ícone do aplicativo',
        description: 'O aplicativo ganhou um novo ícone. Se você já instalou o Dominex na tela inicial, pode ser necessário remover e adicionar novamente o atalho para ver o ícone atualizado.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.17',
    date: '14 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Catálogo de Equipamentos completo',
        description: 'O Catálogo de Equipamentos (Ferramentas do Técnico) agora traz a foto de cada modelo em destaque (toque para ampliar), manuais em PDF para baixar e códigos de erro com diagnóstico de 17 marcas populares. Você pode buscar e filtrar por potência (BTUs) e tipo (Hi-Wall, Cassete, Piso-Teto, Multi-Split) tanto no catálogo todo quanto dentro de uma marca, com os modelos ordenados da menor para a maior potência. Cada equipamento mostra marca, categoria e potência, com botões diretos de "Códigos de erro" e "Baixar manual".',
        category: 'recurso',
      },
      {
        title: 'Segmento de Atuação da empresa',
        description: 'Em Configurações › Empresa você agora define o Segmento de Atuação da sua empresa. As ferramentas específicas de refrigeração e climatização aparecem para empresas desse segmento.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.16',
    date: '14 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Termos de elétrica no glossário',
        description: 'A seção de termos técnicos (tela inicial das Ferramentas do Técnico) ganhou o grupo "Elétrica e Instalação", explicando em linguagem simples bitola do cabo, disjuntor, monopolar/bipolar, queda de tensão, ampacidade, corrente de projeto e NBR 5410 — os conceitos usados na ferramenta de Cabo Elétrico.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.15',
    date: '14 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cabo Elétrico nas Ferramentas do Técnico',
        description: 'Nova ferramenta "Cabo Elétrico": informe a capacidade (BTU), a tensão e a distância até o quadro elétrico, e veja a bitola do cabo (mm²) e o disjuntor recomendados, com base na NBR 5410. O campo de BTU permite escolher uma capacidade comum ou digitar uma personalizada, e a Conversão agora já abre com o valor "1" convertido para você ajustar a partir daí.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.12.14',
    date: '14 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Validade nos documentos do contrato (TRT e Certificado)',
        description: 'Os documentos de conformidade do contrato — TRT e Certificado de Conformidade — agora têm prazo de validade (por padrão, 1 ano a partir da emissão). Cada documento mostra "válido até" com um selo colorido indicando se está em dia, se vence em breve (faltando 30 dias) ou se já venceu, e o contrato exibe um aviso quando há algum documento vencido. Essa validade também aparece para o cliente no portal e entra automaticamente no texto do documento. Nas Configurações de documentos, você pode definir a duração da validade de cada tipo.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.12.13',
    date: '14 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Ciclo de Refrigeração nas Ferramentas do Técnico',
        description: 'Nova aba "Ciclo de Refrigeração": um diagrama interativo do ciclo — toque em cada parte (compressor, evaporador, condensador, válvula, linhas) para entender o que faz — com uma versão em imagem 2D que acompanha o tema, mais um glossário do ciclo. A seção de termos técnicos da tela inicial passou a agrupar por categorias e ganhou busca.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.12.12',
    date: '13 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Superaquecimento por modelo/fabricante',
        description: 'No Superaquecimento, escolha o modelo/fabricante do equipamento e o app indica a faixa ideal de superaquecimento e subresfriamento conforme a referência daquele fabricante — avisando quando a marca não publica esse dado. A tela ganhou uma ilustração do ciclo de refrigeração e avisos reforçados de que os valores são estimativas; sempre confira o manual do fabricante.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.11',
    date: '13 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Régua de Gases e Superaquecimento aprimorados',
        description: 'A Régua de Gases ganhou escala dupla (pressão e temperatura juntas), com seleção de gás e de fórmula (bolha/orvalho). E no Superaquecimento, quando a pressão informada está fora da faixa na unidade escolhida, o app avisa e oferece recalcular na unidade certa.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.10',
    date: '13 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Régua de Gases',
        description: 'Nova ferramenta: escolha a temperatura e veja na hora a pressão de saturação dos principais gases refrigerantes (R-410A, R-22, R-32, R-134a, R-290 e R-404A) — a régua do manômetro, agora digital. Também converte pressão em temperatura.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.12.9',
    date: '13 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Superaquecimento e Subresfriamento',
        description: 'Nova ferramenta para calcular o superaquecimento e o subresfriamento a partir da pressão e da temperatura medidas em campo, já indicando se está na faixa ideal — apoiada em tabelas de saturação dos principais refrigerantes.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.12.8',
    date: '13 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cálculo de Capacitor mais preciso',
        description: 'O Cálculo de Capacitor ganhou o modo Preciso: informe o LRA do compressor (na etiqueta) e veja o capacitor exato. O modo por BTU continua disponível como estimativa rápida.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.7',
    date: '13 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Atalhos nas Ferramentas do Técnico',
        description: 'A tela inicial das Ferramentas do Técnico passou a mostrar seus Favoritos e itens Recentes (conversões feitas e equipamentos abertos) para acesso rápido, e a Conversão ganhou atalhos para os pares mais usados (°C→°F, bar→psi, HP→BTU/h, mm→pol).',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.6',
    date: '13 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Tipo de serviço correto na agenda e nas ordens',
        description: 'Ao escolher o tipo de serviço de uma ordem (como Instalação Split, Garantia ou PMOC), agora é esse tipo que aparece na agenda, na lista de ordens, no app do técnico e no relatório — em vez de um tipo genérico. A cor do tipo continua a mesma.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.12.5',
    date: '13 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Segurança ao preencher OS pausada',
        description: 'Enquanto uma ordem de serviço estiver pausada, o preenchimento fica bloqueado com um aviso claro — é preciso retomar o atendimento antes de continuar, evitando registros por engano.',
        category: 'melhoria',
      },
      {
        title: 'Calculadoras com resultado em tempo real',
        description: 'A carga térmica e a conversão de unidades agora mostram o resultado na hora, conforme você digita ou ajusta os valores — sem precisar tocar em calcular.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.4',
    date: '13 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Tela inicial e Glossário nas Ferramentas do Técnico',
        description: 'A área de Ferramentas do Técnico ganhou uma tela inicial com acesso rápido a cada ferramenta e um glossário que explica os termos e unidades técnicas (BTU, capacitor, HP, pressão, temperatura e mais) com exemplos práticos.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.12.3',
    date: '13 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Busca no catálogo de equipamentos',
        description: 'No catálogo de equipamentos, agora dá para buscar por marca, modelo ou código de erro de uma vez — e ver em quais máquinas cada código de erro acontece.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.2',
    date: '13 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cálculo de Capacitor',
        description: 'Nova ferramenta: informe o BTU (modelos padrão ou personalizado) e a tensão e veja o capacitor recomendado, a corrente (amperagem) e a potência do equipamento.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.12.1',
    date: '13 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Ferramentas do Técnico dentro da ordem de serviço',
        description: 'Durante o preenchimento de uma OS, um botão abre as Ferramentas do Técnico em tela cheia sem sair da ordem — ao voltar, você retorna exatamente de onde parou, sem perder nada.',
        category: 'melhoria',
      },
      {
        title: 'Copiar link do cliente no menu de ações',
        description: 'O link público de acompanhamento da ordem de serviço passou para o menu de ações (três pontinhos) durante o preenchimento, deixando a tela mais limpa.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.12.0',
    date: '13 de junho de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Ferramentas do Técnico',
        description: 'Nova área no menu Operacional com utilidades para o dia a dia em campo: calcule a capacidade de BTUs ideal para o ambiente (carga térmica), converta unidades de temperatura, pressão, potência e comprimento, e consulte o catálogo de equipamentos de ar-condicionado com os códigos de erro e o diagnóstico. As calculadoras funcionam mesmo sem internet.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.11.31',
    date: '13 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Fotos da OS em carrossel',
        description: 'No preenchimento da ordem de serviço, as fotos já enviadas agora aparecem quadradas e, quando há mais de uma, em carrossel deslizável (igual ao relatório). Tocar na foto amplia em tela cheia.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.11.30',
    date: '13 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Ajuda para salvar a foto no iPhone',
        description: 'Ao salvar uma foto da ordem de serviço no iPhone, o app agora mostra uma ilustração indicando onde tocar em "Salvar Imagem".',
        category: 'melhoria',
      },
      {
        title: 'Ajustes visuais no celular',
        description: 'O rodapé com a versão do sistema agora tem o espaçamento certo em relação ao menu inferior em todas as telas — e a Agenda, que não exibia esse rodapé, passou a mostrá-lo como as demais.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.11.29',
    date: '13 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Campos de preço deixam digitar e apagar normalmente',
        description: 'Na tela de precificação de serviços, os campos de valores (impostos, lucro, custo por KM, desconto à vista e parcelas) agora deixam apagar o conteúdo e digitar à vontade — acabou aquele "0" que ficava preso na frente do número.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.11.28',
    date: '13 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Confirmação ao remover foto',
        description: 'Agora, ao tocar no "X" para remover uma foto da ordem de serviço, o app pede uma confirmação antes de apagar — para evitar perder uma foto sem querer no campo.',
        category: 'melhoria',
      },
      {
        title: 'Salvar foto no aparelho ficou mais claro',
        description: 'Ao tirar uma foto na ordem de serviço (com a opção ligada), o app pergunta na hora se você quer guardá-la no aparelho. No iPhone abre a opção "Salvar Imagem"; no Android baixa direto.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.11.27',
    date: '13 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Salvar foto da OS no aparelho ficou confiável',
        description: 'Agora cada foto tem um botão de salvar. Ao tocar, no iPhone abre a opção "Salvar Imagem" para guardar nas Fotos; no Android e no computador a imagem é baixada na hora.',
        category: 'correcao',
      },
      {
        title: 'Ajuste visual no checklist da OS',
        description: 'Corrigimos o selo "Concluído" que aparecia cortado no cabeçalho do checklist em telas estreitas.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.11.26',
    date: '13 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Salvar foto da OS no iPhone ficou direto',
        description: 'No iPhone, ao tirar uma foto durante o preenchimento da ordem de serviço com a opção de salvar no aparelho ligada, agora abre direto a tela para salvar a imagem nas suas Fotos — em vez de mostrar uma pré-visualização do arquivo. No Android e no computador, a foto continua sendo baixada normalmente.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.11.25',
    date: '13 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Sua identidade visual aparece na hora',
        description: 'Para empresas com cores e logo personalizados, corrigimos um detalhe em que, ao puxar a tela para atualizar, as cores da sua marca demoravam um instante para carregar. Agora elas aparecem imediatamente.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.11.24',
    date: '13 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'App se recupera sozinho após atualizações',
        description: 'Corrigimos um erro que, logo depois de uma atualização do sistema, podia travar a tela com uma mensagem técnica ao abrir uma ordem de serviço. Agora o aplicativo detecta isso e se recarrega sozinho, sem atrapalhar o atendimento.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.11.23',
    date: '13 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Salve as fotos da OS no seu aparelho',
        description: 'Agora, ao tirar uma foto durante o preenchimento de uma ordem de serviço, você pode guardar automaticamente uma cópia no seu celular. A opção já vem ligada e fica em Configurações › Usabilidade — é só desligar se não quiser que as fotos sejam salvas no aparelho.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.11.22',
    date: '13 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'A Agenda lembra como você gosta de visualizar',
        description: 'Agora a Agenda guarda, para cada pessoa, a forma de visualização escolhida — Dia, Semana ou Mês — e separada por aparelho: o jeito do seu celular e o do seu computador ficam independentes. Na próxima vez que você abrir, ela já aparece do seu jeito. Quem ainda não escolheu continua abrindo em Dia no celular e Mês no computador.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.11.21',
    date: '13 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Saldo após cada movimentação na conta',
        description: 'Ao abrir uma conta bancária, cada movimentação agora mostra o saldo que ficou na conta depois dela. A movimentação mais recente exibe o saldo atual da conta, e as anteriores mostram como o saldo estava a cada passo — fácil de acompanhar o extrato linha a linha.',
        category: 'recurso',
      },
      {
        title: 'Voltamos a gerar os documentos do contrato para quem tem acesso',
        description: 'Corrigimos um problema que impedia alguns usuários com acesso aos contratos de gerar e editar os documentos do contrato (Termo de Responsabilidade Técnica, Certificado de Conformidade, Cronograma Anual e Dossiê PMOC) e de atualizar o link do portal do cliente. Agora qualquer usuário com acesso aos contratos consegue.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.11.20',
    date: '13 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Movimentações mostra só o que já aconteceu',
        description: 'A tela de Movimentações passou a listar apenas o que já entrou ou saiu de fato (recebido ou pago). Tudo que ainda está por vencer — parcelas de contrato, contas a pagar e compras de cartão em aberto — fica na tela de Contas a Pagar/Receber. Assim os totais e as exportações em PDF e Excel refletem só o dinheiro que realmente movimentou.',
        category: 'correcao',
      },
      {
        title: 'Mensalidades de contrato aparecem no mês certo',
        description: 'As parcelas geradas a partir de um contrato passaram a aparecer no mês de cada vencimento, e não mais todas concentradas no mês em que foram criadas. Também acertamos as parcelas que já estavam cadastradas, sem alterar nenhum valor.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.11.19',
    date: '13 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Veja quem lançou cada movimentação',
        description: 'A lista de movimentações do Financeiro agora mostra a foto de quem cadastrou cada lançamento, logo depois da data. Ao passar o mouse sobre a foto, aparece o nome e o e-mail da pessoa — fica fácil saber a origem de cada entrada e saída.',
        category: 'recurso',
      },
      {
        title: 'Financeiro com cabeçalho colorido e saldo em destaque',
        description: 'O topo de cada conta e da Visão Geral virou um cartão colorido com o saldo bem grande: usa a cor da conta quando o saldo está positivo, fica escuro quando está zerado e vermelho quando está negativo — você bate o olho e entende a situação na hora.',
        category: 'melhoria',
      },
      {
        title: 'Contas e cartões de cor clara não somem mais',
        description: 'Quando uma conta ou cartão tinha uma cor clara, ao selecionar ou passar o mouse o nome e o valor ficavam ilegíveis (texto claro sobre fundo claro). Agora o texto se ajusta automaticamente para continuar sempre legível, com qualquer cor que você escolher.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.11.18',
    date: '13 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Faturamento e total recebido agora batem entre as telas',
        description: 'O "Faturamento" do início e o "Total Recebido / Total Pago" da tela de Contas a Pagar/Receber podiam mostrar valores diferentes, porque um contava pela data em que o dinheiro entrou e o outro pela data de vencimento. Padronizamos: agora os dois seguem sempre a data em que o valor foi recebido ou pago, então os números conversam entre si. Os totais de "Pendente", "Vencido" e "Próximos 7 dias" continuam olhando o vencimento, como antes.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.11.17',
    date: '12 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Dados da Empresa agora salvam de verdade, automaticamente',
        description: 'Em algumas empresas, as alterações feitas em Configurações → Dados da Empresa não eram gravadas — você editava, saía da tela e ao voltar estava tudo como antes, sem nenhum aviso. Corrigimos a causa: agora tudo que você digita é salvo automaticamente enquanto edita, e se algo impedir a gravação aparece um aviso claro em vez de silêncio.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.11.16',
    date: '12 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Entrar em um novo aparelho não desconecta mais os outros',
        description: 'Ao entrar ou sair da sua conta em um aparelho, as sessões abertas nos seus outros dispositivos eram encerradas sem você pedir. Corrigimos: agora suas outras sessões só são desconectadas se você marcar a opção "desconectar outras sessões" na hora do login.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.11.15',
    date: '11 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Portal do Contrato para todos os contratos, com link que você liga e desliga',
        description: 'Agora todo contrato — não só os de PMOC — pode ter um portal próprio com link e QR Code para o seu cliente acompanhar. Você liga ou desliga esse portal quando quiser, direto na tela do contrato. O cliente vê o cronograma, as ocorrências e o status do contrato (em dia, atenção ou atrasado); os contratos de PMOC continuam mostrando também os documentos. E quem é da sua equipe, logado, pode abrir e preencher as OSs direto pelo portal.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.11.14',
    date: '10 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Mapa de Rastreamento corrigido no computador',
        description: 'A tela "Mapa e Rastreamento" abria com o mapa em branco no computador, mesmo havendo técnicos em campo. Corrigimos a falha: agora o mapa carrega normalmente e continua acompanhando o tema claro ou escuro que você usa no sistema.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.11.13',
    date: '10 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Mapa de Rastreamento corrigido no celular',
        description: 'Em alguns celulares, a tela "Mapa e Rastreamento" abria com o mapa em branco — um quadrado cinza vazio. Agora o mapa se ajusta sozinho assim que a tela termina de abrir, toda vez que você volta para a aba do mapa e também quando você gira o aparelho ou abre o teclado. A posição dos técnicos volta a aparecer normalmente.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.11.12',
    date: '10 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Tela de Movimentações Financeiras mais enxuta',
        description: 'Demos uma faxina na tela: tiramos os botões repetidos do topo, deixando lá apenas o atalho de Categorias. Os botões para adicionar conta e cartão ficam agora no menu lateral, ao lado de cada seção — e a seção de Cartões aparece sempre, com o botão "Novo Cartão" à mão mesmo antes de você cadastrar o primeiro. Ao abrir uma conta, o cabeçalho fica limpo (só nome e saldo) e todas as ações — transferir, editar, ajustar saldo e excluir — ficam reunidas no menu de opções da conta.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.11.11',
    date: '10 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Tarefas na agenda agora respeitam quem pode ver',
        description: 'As tarefas da agenda passam a aparecer apenas para o responsável por elas e para quem tem acesso total à agenda. Criamos a permissão "Ver Toda a Agenda", que você liga ou desliga por usuário na tela de Usuários — assim cada pessoa vê só as tarefas que lhe dizem respeito, e quem precisa enxergar tudo continua enxergando.',
        category: 'melhoria',
      },
      {
        title: 'Perfil "Acesso Total" passa a incluir novidades automaticamente',
        description: 'Quem está no perfil de acesso "Acesso Total" agora recebe automaticamente as novas permissões sempre que lançamos um recurso novo — sem precisar reconfigurar usuário por usuário.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.11.10',
    date: '10 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Tela de Movimentações Financeiras mais clara e organizada',
        description: 'Reorganizamos a tela de movimentações: agora há uma aba "Visão Geral" que mostra de uma vez o saldo das suas contas e o total das faturas dos cartões. Ao escolher uma conta ou cartão, ele fica destacado na própria cor e a lista exibe só as movimentações daquela conta — mais limpa e direta. E os botões para adicionar conta e cartão ficaram junto de cada seção, mais fáceis de achar.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.11.9',
    date: '10 de junho de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Portal do cliente automático + QR da etiqueta abre o portal',
        description: 'Cada cliente já tem o portal pronto automaticamente — não precisa mais "gerar". E o QR Code da etiqueta de identificação do equipamento, ao ser escaneado, abre direto o portal do cliente já naquele equipamento (antes o código só levava a uma busca na internet). Na ficha do cliente é só copiar ou abrir o link do portal.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.11.8',
    date: '10 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Numeração de equipamentos agora é automática e nunca repete',
        description: 'O número de identificação de cada equipamento passou a ser gerado automaticamente de forma sequencial dentro da sua empresa (0001, 0002, 0003...). Corrigimos uma falha em que equipamentos diferentes podiam acabar com o mesmo número, e organizamos a numeração dos equipamentos já cadastrados.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.11.7',
    date: '10 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Correção: remover a permissão de Agenda de um técnico não tira mais o acesso dele',
        description: 'Quando o administrador desmarcava a permissão de "Agenda" de um técnico, ele acabava perdendo o acesso às demais telas (caía numa tela em branco). Corrigido: agora o técnico é levado para a primeira tela que tem permissão e continua acessando normalmente todas as suas funções.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.11.6',
    date: '10 de junho de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Desative usuários sem excluir',
        description: 'Agora dá pra desativar um usuário em vez de excluir de vez: ele perde o acesso na hora e libera uma vaga no seu plano, mas continua na lista e pode ser reativado quando você quiser (se houver vaga). A exclusão definitiva continua como uma opção separada.',
        category: 'recurso',
      },
      {
        title: 'Ao reduzir o plano, você escolhe quem fica',
        description: 'Se você baixar para um plano com menos usuários do que tem hoje, o sistema avisa e deixa você escolher quais usuários continuam — os demais são apenas desativados (reativáveis depois), nunca excluídos.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.11.5',
    date: '09 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Financeiro reorganizado em telas separadas',
        description: 'O menu "Financeiro" agora abre três telas: Relatório Financeiro (com Visão Geral e DRE), Contas a Pagar/Receber e Movimentações Financeiras. No celular ficou mais leve, sem telas empilhadas, e o carrossel de contas aparece na cor de cada conta.',
        category: 'melhoria',
      },
      {
        title: 'Relatório de movimentações em PDF',
        description: 'Ao exportar as movimentações em PDF, agora sai um relatório em páginas A4 (tudo junto no arquivo), com a logo e os dados da sua empresa, botão de voltar no celular, e respeitando o filtro que estiver na tela (conta, período e busca).',
        category: 'melhoria',
      },
      {
        title: 'Contrato já sai vinculado no financeiro',
        description: 'Ao lançar as parcelas de um contrato você define a conta, a categoria e o cliente de uma vez, e isso vale para todas as parcelas — com o botão "Aplicar a todas" para acertar contratos que já existem. O detalhe do contrato também ganhou uma aba "Financeiro" com o resumo do que foi previsto, recebido, pendente e em atraso.',
        category: 'melhoria',
      },
      {
        title: 'Correção: contrato aparecia "Sem cliente"',
        description: 'Ao vincular um contrato a um lançamento financeiro, o nome do cliente do contrato não aparecia. Corrigido — agora mostra o cliente certo.',
        category: 'correcao',
      },
      {
        title: 'Busca nas listas grandes',
        description: 'Campos de seleção com muitas opções (como equipamentos) agora têm busca, para você achar mais rápido sem rolar a lista inteira.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.11.4',
    date: '09 de junho de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Gerencie seu plano direto pelo sistema',
        description: 'Na tela de Assinatura, em "Gerenciar Meu Plano", você troca de plano (Start, Avançado ou Master) ou monta um plano personalizado escolhendo os módulos e a quantidade de usuários que precisa, no ciclo mensal ou anual. Subir de plano vale já na próxima cobrança; descer passa a valer no fim do período que você já pagou.',
        category: 'recurso',
      },
      {
        title: 'Histórico de pagamentos na sua Assinatura',
        description: 'A tela de Assinatura agora mostra o histórico dos seus pagamentos — data, valor, forma de pagamento e situação (pago, pendente, vencido) — com paginação.',
        category: 'recurso',
      },
      {
        title: 'Adicione módulos e usuários na hora que precisar',
        description: 'Quando você abrir uma tela que depende de um módulo que seu plano não inclui, dá pra adicionar aquele módulo direto pela tela de planos. E na tela de Usuários, ao chegar no limite, você pode contratar mais usuários — além de alternar a visualização entre lista e cards.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.11.3',
    date: '09 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Ajuste o saldo da conta sem criar despesa ou receita',
        description: 'Na conta, em "Ajustar saldo", você digita o valor que ela deveria ter e o sistema cria sozinho um lançamento de ajuste pra bater o saldo — sem precisar inventar uma despesa ou receita. Esse ajuste aparece no extrato da conta, mas não entra no seu resultado (DRE).',
        category: 'recurso',
      },
      {
        title: 'Financeiro mais organizado: tudo da conta num lugar só',
        description: 'As telas "Movimentações" e "Contas e Cartões" viraram uma só. Agora tem um menu com cada conta e cartão — é só clicar pra ver o extrato daquela conta na hora, editar, excluir ou transferir, tudo no mesmo lugar.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.11.2',
    date: '09 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Exporte suas movimentações em PDF e Excel',
        description: 'Na tela de Movimentações, o botão de exportar agora deixa você baixar em PDF — um relatório pronto pra imprimir, com a logo e os dados da sua empresa — ou em Excel, pra trabalhar a planilha no computador.',
        category: 'recurso',
      },
      {
        title: 'Busca nas Contas a pagar e a receber',
        description: 'Agora dá pra procurar uma conta pelo nome do cliente ou fornecedor, pela descrição ou pelo valor — mesmo que ela esteja em outro mês ou com outro status. Antes só era possível filtrar por categoria.',
        category: 'melhoria',
      },
      {
        title: 'Filtro de categoria mais organizado no Financeiro',
        description: 'O filtro de categoria virou um botão que abre as opções quando você clica, deixando a tela mais limpa em vez de mostrar todas as categorias abertas de uma vez.',
        category: 'melhoria',
      },
      {
        title: 'Correção no lançamento de despesas parceladas no cartão',
        description: 'Corrigimos um caso em que uma despesa parcelada no cartão podia ser registrada em duplicidade se você clicasse em salvar duas vezes seguidas.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.11.1',
    date: '09 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Copie ou abra o link do equipamento sem escanear o QR Code',
        description: 'Ao lado do QR Code de cada equipamento agora há dois botões: "Abrir link" e "Copiar link". Assim você compartilha com o seu cliente o acesso direto ao histórico daquele equipamento no portal, sem precisar escanear o código. Para clientes que ainda não têm portal ativo, os botões aparecem indisponíveis com um aviso.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.11.0',
    date: '08 de junho de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Assine e pague online, com ativação automática',
        description: 'Agora você contrata e paga sua assinatura direto pelo sistema — por PIX, cartão de crédito ou boleto. Assim que o pagamento é confirmado, seu acesso é liberado automaticamente e o vencimento é atualizado, sem precisar falar com ninguém. Quando o seu período acaba, é só escolher o plano e pagar pela própria tela.',
        category: 'recurso',
      },
      {
        title: 'Acompanhe e cancele sua assinatura quando quiser',
        description: 'Na tela de Assinatura você vê seu plano, o vencimento e pode cancelar a qualquer momento. Ao cancelar, as cobranças futuras param e você mantém o acesso normalmente até o fim do período que já pagou.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.10.5',
    date: '08 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Configurações da empresa salvam sozinhas e mostram o status',
        description: 'Na tela de Configurações, agora aparece na hora se suas alterações estão sendo salvas ("Salvando…") ou já foram guardadas ("Salvo"). E se você sair da tela logo depois de digitar, seus dados não se perdem mais — eles são salvos automaticamente antes de você sair.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.10.4',
    date: '07 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Documentos do contrato gerados automaticamente',
        description: 'Ao criar um contrato PMOC, o sistema já gera sozinho a primeira versão dos documentos — Termo de Responsabilidade Técnica, Certificado de Conformidade, Cronograma Anual e Dossiê PMOC. Você não precisa mais gerar cada um manualmente logo após criar o contrato (se algum dado obrigatório ainda estiver faltando, é só completar e gerar aquele documento).',
        category: 'recurso',
      },
      {
        title: 'Você controla quando o cliente vê os documentos no portal',
        description: 'Agora os documentos PMOC só aparecem no portal público da unidade quando você libera. Na aba Documentos do contrato, use "Liberar documentos no portal do cliente" (e "Ocultar documentos do portal" para esconder de novo). Enquanto não liberar, o cliente continua vendo o painel da unidade — status, próxima manutenção e histórico —, mas não os documentos.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.10.3',
    date: '07 de junho de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Geração de documentos PMOC corrigida',
        description: 'Corrigimos um erro que, em alguns casos, impedia a geração do Termo de Responsabilidade Técnica, do Certificado de Conformidade e do Dossiê PMOC. Agora os documentos voltam a ser gerados normalmente.',
        category: 'correcao',
      },
      {
        title: 'Certificado de Conformidade com geração e download individual',
        description: 'Agora você pode gerar e baixar o Certificado de Conformidade separadamente, direto pelo contrato, do mesmo jeito que já fazia com o Termo de Responsabilidade Técnica.',
        category: 'recurso',
      },
      {
        title: 'Cronograma anual agora faz parte do Dossiê PMOC',
        description: 'O cronograma de 12 meses passou a ser incluído automaticamente dentro do Dossiê PMOC, junto da capa, do Termo de Responsabilidade Técnica e do Certificado de Conformidade. Ele deixou de ser um documento separado.',
        category: 'melhoria',
      },
      {
        title: 'Modelos de documentos com visual mais claro',
        description: 'Na tela de Configurações de Contrato, os cards dos modelos padrão (Termo e Certificado) ficaram mais organizados e mostram se o texto está no padrão ou foi personalizado pela sua empresa.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.10.2',
    date: '06 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Prévia dos documentos mais realista',
        description: 'A prévia dos documentos PMOC agora mostra os campos preenchidos com dados de exemplo (como "NOME DA EMPRESA" e "(99) 99999-9999"), em vez de linhas em branco, e marca com um "X" o local onde fica a assinatura do Responsável Técnico. Assim fica mais fácil visualizar como o documento vai ficar de verdade. Quando você abre a prévia dentro de um contrato, os dados reais já cadastrados aparecem normalmente.',
        category: 'melhoria',
      },
      {
        title: 'Mais respiro nos documentos PMOC',
        description: 'Ajustamos o espaçamento entre as seções do Termo de Responsabilidade Técnica e do Certificado de Conformidade, aproveitando melhor o espaço em branco da página — mantendo o documento em uma única folha.',
        category: 'melhoria',
      },
      {
        title: 'Filtros mais flexíveis: escolha vários de uma vez',
        description: 'Os filtros das listas (como em Contratos, Financeiro e Ponto) agora começam vazios — mostrando tudo — e você marca quantas opções quiser para filtrar por elas. Dá para selecionar mais de um status, categoria, conta ou pessoa ao mesmo tempo; deixando tudo desmarcado, a lista volta a mostrar todos os itens.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.10.1',
    date: '06 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Prévia dos documentos antes de salvar',
        description: 'Ao editar os modelos de documento PMOC (Termo de Responsabilidade Técnica e Certificado de Conformidade), agora há um botão "Prévia" que abre uma folha A4 mostrando exatamente como o documento vai ficar, já com os dados preenchidos. Vale tanto nas Configurações de Contrato quanto no documento de um contrato específico.',
        category: 'recurso',
      },
      {
        title: 'Navegação das Configurações de Contrato mais prática',
        description: 'No computador, as seções (Documentos e Responsáveis Técnicos) agora aparecem em um menu lateral, mais fácil de navegar. No celular, um botão de engrenagem no topo da tela de Contratos leva direto para as configurações. E foi adicionado um botão "Voltar" para retornar à lista de contratos.',
        category: 'melhoria',
      },
      {
        title: 'Aviso de alterações não salvas só quando há mudança de verdade',
        description: 'Antes, ao abrir e fechar um documento sem editar nada, o sistema às vezes perguntava "Descartar alterações?" sem necessidade. Agora esse aviso só aparece quando você realmente alterou o texto.',
        category: 'correcao',
      },
      {
        title: 'Indicadores da tela de Orçamentos no novo visual',
        description: 'Os cartões de indicadores da tela de Orçamentos passaram para o mesmo visual moderno já usado na tela de Ordens de Serviço. Os valores em reais agora aparecem formatados corretamente (com o símbolo R$).',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.10.0',
    date: '06 de junho de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Nova tela "Configurações de Contrato" com modelos de documentos por empresa',
        description: 'Agora você define em um só lugar os modelos dos documentos PMOC da sua empresa — o Termo de Responsabilidade Técnica e o Certificado de Conformidade. Todo contrato novo já nasce com esses modelos prontos, e você ainda pode ajustar o texto de um contrato específico quando precisar, com um botão para puxar o modelo padrão da empresa de volta. Os Responsáveis Técnicos passaram a ficar nessa mesma tela, agora acessível pelo botão "Configurações de Contrato" na tela de Contratos.',
        category: 'recurso',
      },
      {
        title: 'Documentos PMOC mais limpos e com os dados do cliente',
        description: 'O Termo de Responsabilidade Técnica e o Certificado de Conformidade agora trazem os dados do cliente (nome, CNPJ e endereço) ao lado dos dados da sua empresa. Apenas o Responsável Técnico assina os documentos — removemos os campos de assinatura repetidos e os campos de assinatura da contratante e da contratada. O Certificado deixa claro que a sua empresa certifica o cliente, e o cabeçalho do Termo ficou mais limpo e padronizado.',
        category: 'melhoria',
      },
      {
        title: 'Link do painel público da unidade mais claro',
        description: 'O endereço do painel público que você compartilha com o cliente (ou exibe no QR Code da unidade) agora começa por "/contrato/unidade". Os QR Codes e links antigos que você já imprimiu ou enviou continuam funcionando normalmente.',
        category: 'melhoria',
      },
      {
        title: 'Concluir a ordem de serviço agora atualiza o andamento do contrato',
        description: 'Quando o técnico concluía uma ordem de serviço ligada a um contrato recorrente, a visita continuava marcada como "Agendada" e as barras de progresso do contrato ficavam zeradas. Agora, ao concluir (ou cancelar) a ordem de serviço, a manutenção correspondente do contrato é atualizada automaticamente — o andamento e o histórico do contrato passam a refletir o que já foi realizado. Ajustes manuais que você fez nas manutenções (remarcadas ou puladas) continuam preservados.',
        category: 'correcao',
      },
      {
        title: 'Ocorrências do contrato agora abrem a ordem de serviço e mostram a situação real',
        description: 'Na tela do contrato, a aba "Ocorrências" passou a listar as próprias ordens de serviço daquela unidade, com a situação real de cada uma sempre atualizada (agendada, em andamento, concluída, cancelada). Basta clicar em uma ocorrência para abrir a ordem de serviço daquela visita. E o botão de pular uma visita agora cancela a ordem de serviço correspondente, com confirmação, para que ela não continue aparecendo como pendente.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.9.40',
    date: '06 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'A busca de ordens de serviço agora encontra qualquer OS',
        description: 'Antes, ao pesquisar na lista de ordens de serviço, o sistema só procurava dentro do período e do status que estavam selecionados — então uma OS de outro mês ou de outra situação parecia ter sumido. Agora a busca é universal: ao digitar nome do cliente, número ou código da OS, tipo de serviço, equipamento ou título da tarefa, o sistema procura em todas as suas ordens de serviço, de qualquer mês e qualquer situação. Enquanto você pesquisa, um aviso indica que os filtros ficam pausados; ao apagar a busca, a lista volta a mostrar o período e os filtros que você escolheu.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.9.39',
    date: '06 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: '"Questionário" agora se chama "Checklist"',
        description: 'Renomeamos o recurso de "Questionário" para "Checklist" em todo o sistema — na tela de Serviços, no preenchimento e no resumo da ordem de serviço, no aplicativo do técnico, nos contratos e nas permissões. É exatamente o mesmo recurso, com um nome mais direto e fácil de entender. Tudo o que você já criou continua igual, só o nome mudou.',
        category: 'melhoria',
      },
      {
        title: 'Equipamentos e checklists do resumo da OS agora abrem e fecham',
        description: 'No resumo de uma ordem de serviço, cada equipamento/checklist virou uma seção recolhível. Por padrão, só a primeira já vem aberta (no celular e no computador) — as demais você abre tocando no título, e a setinha mostra se está aberta ou fechada. Fica bem mais fácil navegar em ordens de serviço com vários equipamentos.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.9.38',
    date: '06 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Fotos da ordem de serviço agora em carrossel deslizante no celular',
        description: 'No celular, ao abrir o resumo de uma ordem de serviço, as fotos não aparecem mais empilhadas em miniaturas pequenas. Agora cada foto aparece grande, uma de cada vez, e você arrasta para o lado para ver as próximas — com bolinhas indicando em qual você está. Vale tanto para as fotos gerais da OS quanto para as fotos de cada pergunta do checklist (antes, durante e depois do serviço). Tocar em qualquer foto continua abrindo ela em tela cheia.',
        category: 'melhoria',
      },
      {
        title: 'Aviso de conformidade PMOC mais destacado no preenchimento da OS',
        description: 'Quando a ordem de serviço pertence a um contrato PMOC, o bloco de classificação de conformidade que aparece no preenchimento agora tem um destaque azul mais forte, ficando mais fácil de notar que aquela OS exige a indicação de conformidade.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.9.37',
    date: '05 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Relógio com data e hora ao vivo no topo do sistema',
        description: 'Adicionamos um relógio ao vivo no topo do sistema, que mostra o dia da semana, a data e a hora atualizando a cada segundo — por exemplo, "qui., 04/06 19:12:16". A hora respeita o fuso horário do estado da sua empresa, então quem está em Manaus, Cuiabá, Rio Branco ou em qualquer outro estado vê sempre o horário local correto. Aparece na versão para computador quando você usa o menu lateral.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.9.36',
    date: '04 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Código do estoque agora é único por empresa (era único no sistema inteiro)',
        description: 'Bug crítico: ao tentar cadastrar um item no estoque com o código sugerido por padrão (EST-001), aparecia "Já existe um registro com esses dados" — mesmo se sua empresa não tinha nenhum item ainda. Isso acontecia porque o código (SKU) era único no banco INTEIRO, não por empresa. Como o sistema sugere EST-001 pra toda empresa nova, a primeira empresa que cadastrava EST-001 trancava esse código pra todas as outras. Agora cada empresa tem sua própria numeração independente — sua EST-001 não conflita com a de ninguém. Também ajustamos a mesma família de bug em outras duas configurações (campos de equipamento personalizados e status de OS personalizados) que tinham o mesmo problema latente esperando acontecer.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.9.35',
    date: '03 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Toque numa OS na Agenda mobile rola pro detalhe (era ativar modo "mover")',
        description: 'No celular, ao tocar numa OS ou tarefa no calendário, antes ativava por engano o modo "Toque no horário para mover" — bloqueando a navegação pro painel de detalhe. Agora um toque simples rola direto pro painel de detalhe abaixo do calendário, com cliente, horário, endereço e tudo. Pra reagendar a OS no celular, agora é toque longo + arrastar (mesmo padrão de apps de calendário nativos do iPhone e Android). Aplicado tanto na visão de Dia quanto de Semana.',
        category: 'correcao',
      },
      {
        title: 'Resumo do Dia não aparece mais duplicado na visão Dia',
        description: 'Na visão de Dia da Agenda mobile, embaixo do calendário do dia aparecia um "Resumo do Dia" com as MESMAS OSs já listadas em cima — informação repetida ocupando espaço da tela. Agora esse Resumo só aparece nas visões Semana e Mês (onde ajuda a ver o que tem pro dia selecionado). E o título dele ficou mais claro: "Resumo do Dia: 03 de junho de 2026" em vez de só a data solta.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.9.34',
    date: '03 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Tarefas no mesmo horário ficam lado a lado na Agenda do celular',
        description: 'Antes, na visão de Dia da Agenda no celular, quando 2 ou 3 OSs/tarefas estavam marcadas pro mesmo horário (ex: três tarefas às 08:00), elas apareciam empilhadas em cascata vertical — cada uma deslocada 48 pixels pra baixo. Resultado: parecia que estavam em horários diferentes (08:00, 08:48, 09:36 visualmente) e o texto de cada card ficava cortado. Agora ficam lado a lado, dividindo a largura igualmente — mesmo padrão do Google Calendar e Apple Calendar. Fica claro que são simultâneas e não corta texto.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.9.33',
    date: '03 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Agenda no celular com UX de app de calendário nativo',
        description: 'Três melhorias na Agenda pra ficar com cara de app de calendário no celular: (1) ao abrir a Agenda no mobile, começa direto na visão de Dia (antes começava em Mês — Mês fica reservado pro desktop, onde tem espaço pra visualizar 30+ células). Se você trocar manualmente pra Semana ou Mês depois, sua escolha é respeitada. (2) Arrastar o calendário pra um lado muda o dia (na visão Dia) ou a semana (na visão Semana). Igual a app de banco e calendário. (3) Ao clicar numa OS/tarefa no calendário, a tela rola sozinha pro painel de detalhe abaixo — você não precisa rolar pra ver as informações. Desktop continua exatamente igual.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.9.32',
    date: '03 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Última camada do padrão de pílulas no mobile aplicada',
        description: 'Mais 4 áreas com navegação por abas internas migradas pro padrão de pílulas roláveis no celular: Mapa ao Vivo (Mapa / Histórico), Curadoria Domiflix do painel master, Ponto Eletrônico administrativo e Sub-abas de Custos do orçamento (Mão de obra / Recursos / Materiais / Resumo). No Mapa ao Vivo, o botão Atualizar virou ícone e a contagem de técnicos ativos vira chip abaixo das abas — fica tudo no padrão app nativo. View-mode pickers (Dia / Semana / Mês na Agenda e Cronograma do contrato), micro toggles de gráficos (Mensal / Semanal etc.) e abas dentro de modais ficaram como estão — são padrões diferentes de UX. Agora 100% das telas full-page com navegação de abas internas estão consistentes no mobile.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.9.31',
    date: '03 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Abas internas padronizadas no mobile em mais 3 telas',
        description: 'O Portal do Cliente (Minhas OS / Equipamentos), a Agenda (Dia / Semana / Mês) e o Gerenciamento de Usuários (Usuários / Cargos) agora usam o mesmo formato de pílulas roláveis no celular que o resto do app já usa. Visual consistente em todas as telas com navegação interna. Desktop continua igual.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.9.30',
    date: '03 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Placeholder amigável quando uma foto não carrega',
        description: 'Antes, quando uma foto da OS não carregava (por algum motivo — link expirou, arquivo foi apagado, falha temporária de conexão), aparecia um "Erro" cru, parecendo problema do sistema. Agora aparece um quadradinho cinza com ícone de imagem riscada e o texto "Imagem indisponível", muito mais claro pro cliente entender que é só uma foto que não veio, não um problema no app. Aplicado em todas as fotos da tela de OS — do cliente, do equipamento, do técnico responsável, das respostas técnicas e da galeria de fotos.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.9.29',
    date: '03 de junho de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Hotfix: fotos da OS voltam a aparecer no link público do cliente',
        description: 'Em v1.9.27 fechamos pelo lado da segurança o armazenamento das fotos enviadas pelo técnico em respostas de OS. Mas o portal público de OS (link que o cliente acessa sem login pra acompanhar o serviço) precisa exibir essas fotos sem autenticação — viraram "Erro" nas miniaturas pra todos os clientes. Reabrimos o armazenamento dessas fotos pra recuperar a visualização. Vamos voltar a fechar esse armazenamento via edge function autenticada por token de OS numa próxima release com cuidado pra não quebrar mais nada.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.9.28',
    date: '03 de junho de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Bug do BDI / Precificação corrigido',
        description: 'Ao salvar as taxas do BDI em Orçamentos → Precificação, alguns clientes recebiam um erro técnico em inglês ("ON CONFLICT specification") e as alterações não eram salvas. Corrigimos o problema na estrutura do banco que causava isso. Agora salvar funciona normalmente em qualquer empresa.',
        category: 'correcao',
      },
      {
        title: 'Erros do sistema agora aparecem sempre em português',
        description: 'Antes, alguns erros do banco (problemas de permissão, valores duplicados, conexão perdida, etc.) vazavam pra tela como texto técnico em inglês — "row-level security violation", "duplicate key value", "PGRST116", coisas assim. Confuso pra qualquer um. Agora um interpretador interno reconhece esses códigos e devolve mensagens claras em PT-BR ("Você não tem permissão para realizar esta ação", "Já existe um registro com esses dados", "Sessão expirou — faça login novamente", etc.). Cobre 17 categorias de erro do banco mais um detector de "isso parece inglês técnico" que captura qualquer caso não previsto e devolve uma mensagem genérica amigável. Revisamos 39 telas e hooks, com atenção especial pros fluxos mais sensíveis: reset de senha, OS no campo (técnico mobile), pagamento de folha, criação de orçamento.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.9.27',
    date: '03 de junho de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Fotos de equipe e de OS exigem login pra acessar',
        description: 'Auditoria de segurança identificou que algumas fotos do sistema (foto da equipe, fotos enviadas pelo técnico em respostas de OS) ficavam disponíveis via URL pública — em teoria, qualquer pessoa com o link acessava sem estar logado. Agora essas fotos só carregam pra quem está autenticado no sistema. Imagens são geradas com link temporário que expira automaticamente. Fotos de equipamento, foto do cliente e logo da empresa continuam públicas por design (precisam aparecer em portais públicos de OS e PDFs de orçamento, onde o cliente final acessa sem login).',
        category: 'seguranca',
      },
      {
        title: 'Selfie do Ponto Eletrônico volta a aparecer no detalhe do dia',
        description: 'Bug silencioso descoberto durante a auditoria: a foto do colaborador batendo ponto não aparecia mais no modal de detalhe do dia desde quando esse bucket virou privado. A miniatura ficava como um quadradinho quebrado. Agora renderiza normalmente via link temporário autenticado.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.9.26',
    date: '03 de junho de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Notificações em tempo real isoladas por empresa',
        description: 'Auditoria de segurança identificou que algumas notificações em tempo real (Ponto Eletrônico administrativo, Mapa ao Vivo dos técnicos e rastreamento público da OS) chegavam ao navegador sem filtro de empresa — em teoria, um usuário mal-intencionado poderia abusar pra ver eventos de outras empresas. Aplicamos filtro no servidor que garante que cada empresa só recebe os eventos dela. Mais leve no tráfego, mais seguro na privacidade.',
        category: 'seguranca',
      },
      {
        title: 'Tabelas do painel master com regras de acesso reforçadas',
        description: 'No painel administrativo do Auctus, as tabelas internas (CRM master, financeiro interno do Auctus, etapas de CRM) tinham brechas onde algumas operações exigiam ser super admin mesmo pra usuários autorizados no painel. Reapertamos: agora qualquer operação nessas tabelas exige super admin OU usuário com permissão explícita no painel (admin_permissions). Impossível usuário tenant comum ler/escrever lá.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.9.25',
    date: '02 de junho de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Usuário Master volta a conseguir cadastrar em todas as telas',
        description: 'Bug crítico corrigido: ao tentar cadastrar um item de estoque (ou cliente, equipamento, ordem de serviço, funcionário, etc.), o usuário Master (admin da empresa) tomava o erro "Você não tem permissão para realizar esta ação", mesmo tendo todas as permissões. O problema acontecia porque o sistema esquecia de mandar uma etiqueta interna que identifica de qual empresa o cadastro pertence — e a regra de segurança do banco bloqueava por precaução. Aplicamos uma rede de segurança no banco que preenche essa etiqueta automaticamente em TODAS as operações de cadastro (43 tabelas cobertas de uma vez). Previne qualquer erro deste tipo no futuro.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.9.24',
    date: '27 de maio de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Faturas de cartão agora respeitam o filtro de período',
        description: 'Em Contas a Pagar, ao selecionar "Este mês" (por exemplo, maio), antes apareciam faturas de TODOS os meses (maio, junho, julho...). Agora só aparecem as faturas cujo vencimento cai dentro do período selecionado. Os cards de resumo no topo (Pendente, Vencido, Próximos 7 dias, Pago) também foram corrigidos pra respeitar o mesmo filtro.',
        category: 'correcao',
      },
      {
        title: 'Filtro por categoria em Contas a Pagar/Receber',
        description: 'Agora tem um seletor de categoria acima da lista de transações. Escolha uma categoria (ex: "Funcionários") e a lista filtra na hora, mostrando um resumo com o total pago e a quantidade de lançamentos daquela categoria. Útil pra conferir rapidinho "quanto gastei com funcionários esse mês". Ao selecionar uma categoria, as faturas de cartão ficam ocultas (porque cada fatura agrupa várias categorias — filtra só as transações individuais).',
        category: 'recurso',
      },
      {
        title: 'Vendedores Auctus agora veem a aba Atividade das empresas',
        description: 'No painel administrativo, ao abrir uma empresa e ir na aba "Atividade", vendedores (que não são super admin) agora conseguem ver os dados de atividade normalmente. Antes aparecia tudo zerado porque a permissão de leitura dos eventos de uso estava restrita a super admins.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.9.23',
    date: '24 de maio de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Cards no topo da tela Ordens de Serviço repensados',
        description: 'Antes apareciam 7 cards de status (Agendada, Pendente, A Caminho, Em Andamento, Pausada, Concluída, Cancelada) lado a lado — visualmente bagunçado e pouco acionável. Agora são 4 cards grandes no mesmo estilo dos do Dashboard (cor sólida, valor em destaque, halo decorativo): OS Abertas (laranja — tudo que não está concluído nem cancelado), Concluídas (verde — feitas no período), Atrasadas (vermelho — passou da data e ainda não foi feita) e Próximos 7 dias (azul — agendadas pros próximos dias). Os 4 cards respeitam o filtro de período. No mobile, carrossel horizontal com snap; no desktop, grade de 4 colunas.',
        category: 'melhoria',
      },
      {
        title: 'Filtro por status migrado pro botão Filtros',
        description: 'Os 7 status (Agendada, Pendente, A Caminho, Em Andamento, Pausada, Concluída, Cancelada) deixaram de ser cards clicáveis no topo da tela e ficam agora dentro do botão Filtros (onde já estavam disponíveis também). Você seleciona quais status quer ver pelos checkboxes do painel de filtros — comportamento idêntico ao que já existia, só consolidou num lugar só.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.9.22',
    date: '24 de maio de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Categorias do Financeiro deixou de ser tela dedicada',
        description: 'A aba "Configurações" do Financeiro (que só tinha a gestão de categorias) saiu do menu. Agora em "Contas e Cartões" tem um botão "Categorias" no header — clica nele e abre uma janela com toda a lista de categorias de receita e despesa pra você gerenciar (criar, editar, excluir, reordenar). O módulo Financeiro foi de 6 abas pra 5, mais limpo e direto. Quem tinha link salvo pra /financeiro/configuracoes cai automaticamente em "Contas e Cartões" (onde o botão Categorias está visível).',
        category: 'melhoria',
      },
      {
        title: 'Criar categoria nova direto do lançamento de transação',
        description: 'Em "Nova Transação", ao lado do campo "Categoria" agora tem um botão "+". Clica nele pra criar uma categoria nova na hora, sem precisar fechar o formulário e ir até a tela de categorias. Quando você salva, a categoria nova já vem selecionada na transação que estava criando. Funciona pra receita e despesa.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.9.21',
    date: '24 de maio de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Abas laterais do Financeiro e do Contrato PMOC padronizadas com o resto do sistema',
        description: 'Antes, as abas laterais do módulo Financeiro e do detalhe do Contrato PMOC tinham um visual diferente do resto do sistema (borda fina à esquerda + fundo bem suave). Agora estão idênticas às demais telas que já usam barra lateral de abas (Configurações, Funcionários, Orçamentos, Ordens de Serviço, Serviços, Painel Auctus): item ativo com fundo primário sólido e texto branco. Mobile mantém o padrão de pílulas roláveis no topo. Mesma cara em todo o app — fica mais fácil bater o olho e saber onde está.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.9.20',
    date: '24 de maio de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Criar contrato com OSs agora cria as OSs de verdade',
        description: 'Antes, ao criar um contrato (PMOC ou comum) com várias ocorrências — por exemplo, 17 manutenções trimestrais em 48 meses — o sistema mostrava "17 ocorrências" no resumo do contrato, mas nenhuma OS aparecia na agenda, no portal PMOC ou em Contas a Receber. As OSs eram bloqueadas silenciosamente por uma regra de segurança interna porque faltava a referência da empresa no momento da criação. Agora cada OS é criada com a referência correta e aparece tudo certinho. Mesma correção aplicada ao botão "Gerar OSs agora" da aba Cronograma do contrato — se você tem contratos antigos sem as OSs criadas, basta abrir o contrato, ir na aba Cronograma e clicar nesse botão, que ele recupera tudo de uma vez.',
        category: 'correcao',
      },
      {
        title: 'Aba Cronograma do contrato com painel lateral no desktop',
        description: 'Ao abrir um contrato e ir na aba Cronograma, agora o calendário fica à esquerda e um painel lateral à direita mostra as OSs do dia selecionado — com informações do cliente, equipamento, status, técnico responsável e botão pra ir direto preencher a OS. Mesma experiência da tela de Agenda principal. Clica num dia do calendário pra ver tudo daquele dia. No celular, clicar numa OS continua abrindo direto o detalhe.',
        category: 'melhoria',
      },
      {
        title: 'Cores semânticas no calendário do contrato',
        description: 'As OSs no calendário da aba Cronograma agora aparecem coloridas pelo status: verde quando concluída, laranja quando pendente (no prazo) e vermelho quando atrasada (passou da data e ainda não foi feita). Texto branco em todos os casos pra ficar legível. Bate a olho qual OS precisa de atenção imediata.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.9.19',
    date: '24 de maio de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Módulo Financeiro reunido numa única tela com abas',
        description: 'Antes, o Financeiro abria como 6 telas separadas no menu lateral (Visão Geral, Movimentações, Contas a Pagar/Receber, Contas e Cartões, DRE, Configurações), cada uma com suas próprias sub-abas e filtros — dava sensação de tudo espalhado. Agora vira UMA tela "Financeiro" com 6 abas. No computador, as abas ficam numa barra lateral à esquerda (igual ao detalhe do contrato PMOC). No celular, viram pílulas roláveis fixas no topo. Toda a lógica de cada tela continua exatamente igual — você não perde nenhum filtro nem funcionalidade.',
        category: 'melhoria',
      },
      {
        title: 'Menu lateral, menu superior e drawer mobile mais limpos',
        description: 'O grupo "Financeiro" no menu lateral (e nos menus do topo e do drawer mobile) deixou de ser um grupo expansível com 6 sub-itens. Agora é só 1 item "Financeiro" que leva direto pra tela unificada. A navegação entre as áreas (Visão Geral, Movimentações, Contas, Cartões, DRE, Configurações) acontece dentro da própria tela, pelas abas. Menu lateral fica visualmente menos pesado.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.9.18',
    date: '24 de maio de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Botão "Zerar Sistema" pro dono da empresa (Configurações → Empresa)',
        description: 'No final da aba "Empresa" em Configurações aparece uma nova "Zona de Perigo" — visível apenas pro administrador da empresa. Lá tem o botão "Zerar Sistema" que abre uma janela com 11 caixinhas pra escolher exatamente o que apagar: Clientes, Equipamentos, Orçamentos, Contratos, Ordens de Serviço, Cadastro de Materiais, Estoque, Movimentações Financeiras, Categorias Financeiras, Funcionários e RH, e Configurações Personalizadas. Tem "Selecionar tudo" e exige digitar o nome da empresa pra confirmar (proteção contra clique acidental). Marcar "Cadastro de Materiais" auto-marca "Estoque" (não dá pra ter movimentação sem material). A empresa, seus usuários e o histórico de pagamentos da assinatura nunca são tocados — o sistema volta ao estado inicial, como se a empresa tivesse acabado de ser criada. Toda zerada fica registrada em log de auditoria.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.9.17',
    date: '24 de maio de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Visão Geral mostra o saldo certo do cartão de crédito',
        description: 'Antes, o quadro do cartão de crédito na Visão Geral do Financeiro aparecia sempre zerado, mesmo com fatura em aberto e várias despesas lançadas. Agora mostra o valor real da fatura aberta (despesas - reembolsos), em vermelho quando há saldo a pagar. Bate certinho com o que a tela "Caixas e Cartões" já mostrava.',
        category: 'correcao',
      },
      {
        title: 'Parcela (1/6) de despesa no cartão para de "sumir" do filtro Pendentes',
        description: 'Antes, ao lançar uma despesa parcelada (ex: 6x no cartão), o sistema marcava automaticamente a primeira parcela como "paga", e ela sumia do filtro Pendentes em Contas a Pagar — você via só (2/6) a (6/6) e ficava com a impressão de que o sistema pulou a primeira. Agora nenhuma parcela de cartão entra como paga. Quem fica "pago" é a fatura inteira, quando você quita ela. Todas as parcelas aparecem direitinho.',
        category: 'correcao',
      },
      {
        title: 'Contas a Pagar agora agrupa despesas de cartão como UMA linha de fatura',
        description: 'Antes, se você tinha 30 compras no cartão num mês, apareciam 30 linhas em Contas a Pagar — virava bagunça pra rolar. Agora aparece um bloco "Faturas de Cartão" no topo, com uma linha destacada por fatura (ícone do cartão, etiqueta com a quantidade de despesas, valor total). Clicar abre o detalhe com a lista completa de despesas dentro daquela fatura. O botão "Pagar Fatura" fica bloqueado (com cadeado e dica explicando) até a data de fechamento do cartão — depois dela libera, e você paga a fatura inteira escolhendo de qual conta sai o dinheiro.',
        category: 'recurso',
      },
      {
        title: 'Faturas em Contas e Cartões ordenadas da mais próxima vencer pro fim',
        description: 'Ao clicar em "Ver Faturas" de um cartão na tela Caixas e Cartões, as faturas agora aparecem em ordem crescente de vencimento — a próxima a vencer fica no topo, e as faturas já pagas vão pro fim. Antes vinham da mais recente pra mais antiga, o que não ajudava a priorizar o que pagar primeiro.',
        category: 'melhoria',
      },
      {
        title: 'Faturas em 2 colunas no desktop',
        description: 'Na tela Caixas e Cartões, ao ver as faturas de um cartão no desktop, agora aparecem em grade de 2 colunas (em vez de uma linha por fatura ocupando a tela inteira). Você vê mais faturas de uma vez, sem rolar tanto. Mobile mantém o formato em coluna única.',
        category: 'melhoria',
      },
      {
        title: 'Card "Pago" e "Recebido" agora considera valor já quitado das faturas',
        description: 'Em Contas a Pagar e a Receber, o card verde "Total Pago/Recebido" agora soma também o que você já pagou das faturas de cartão (não só as despesas comuns). Antes, quem pagava tudo via cartão via "R$ 0 pago" no card mesmo depois de quitar várias faturas — agora reflete o movimento financeiro real.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.9.16',
    date: '24 de maio de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Etiquetas coloridas pras variáveis no editor dos documentos PMOC',
        description: 'No editor do Termo de Responsabilidade Técnica e do Certificado, onde antes apareciam valores tipo "Glacial Cold Brasil" ou "34.901.457/0001-99" misturados ao texto, agora aparecem etiquetas coloridas: azul quando o sistema tem o dado cadastrado, vermelho quando o dado está em branco no cadastro (ex: CFT/CREA do RT não preenchido). Fica visualmente óbvio o que vai aparecer no PDF e o que precisa ser cadastrado antes de gerar.',
        category: 'recurso',
      },
      {
        title: 'Botão "Inserir variável" com 19 variáveis disponíveis',
        description: 'A barra de ferramentas do editor ganhou um botão "Inserir variável" (ícone de etiqueta). Toque pra abrir um menu agrupado: Empresa (nome, razão social, CNPJ, endereço, cidade, estado, telefone, email), Responsável Técnico (nome, modalidade, CFT/CREA, registro), Cliente (nome, endereço, cidade), Contrato (nome, vigência, frequência) e Data (data de hoje por extenso). Escolha onde inserir uma variável: ela vira uma etiqueta que troca pelo valor real só na hora de gerar o PDF.',
        category: 'recurso',
      },
      {
        title: 'Espaçamento maior entre blocos de assinatura no PDF do Termo RT',
        description: 'Os 3 blocos de assinatura no PDF (CONTRATANTE / EMPRESA / RESPONSÁVEL TÉCNICO) ficavam visualmente apertados — sem espaço pra assinar à caneta no papel impresso. Aumentamos o respiro entre eles. Quando o RT tem assinatura cadastrada (upload de imagem ou desenho), a imagem continua aparecendo embedada acima da linha do bloco do RT como antes.',
        category: 'melhoria',
      },
      {
        title: 'Substituição de variáveis acontece no servidor (cache forçado a regenerar)',
        description: 'A substituição das variáveis pelos valores reais agora acontece no momento exato em que o PDF é gerado, no servidor. Como a lógica mudou, todos os documentos PMOC vão regenerar automaticamente da próxima vez que você clicar em "Gerar TRT" ou "Gerar Dossiê" (vai aparecer "Versão 2" mesmo sem mudança no texto editado). Versões antigas continuam baixáveis no histórico de versões.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.9.15',
    date: '23 de maio de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Receber uma conta a receber parcialmente',
        description: 'Antes, ao marcar uma conta a receber como recebida, só dava pra confirmar o valor cheio — se o cliente pagasse só uma parte, você não tinha como registrar sem trapacear. Agora aparece um campo "Valor recebido" no modal (já preenchido com o que falta receber). Se você digitar menos que o total, o sistema pede o novo vencimento do saldo restante e mostra um resumo em tempo real: Valor da conta / Já recebido / Recebendo agora / Restante após este recebimento. A conta continua na listagem com um badge amarelo "Parcial" e o texto "Recebido: R$ X de R$ Y" abaixo do valor. Quando você marcar os restantes, ela vira "Paga" automaticamente. Dentro do detalhe da conta parcial, você vê o histórico de todos os recebimentos (data, valor, forma de pagamento, conta destino) com botão pra estornar qualquer um — o saldo volta a ficar pendente. Vale só pra contas únicas; parceladas continuam quitando parcela por parcela. Funciona em mobile e desktop.',
        category: 'recurso',
      },
      {
        title: 'Tarifas de máquina não aparecem mais como linhas soltas na listagem',
        description: 'Quando você marcava uma conta como recebida com tarifa de máquina (ex: 2% no Pix, taxa do cartão), aparecia uma linha separada na listagem chamada "Tarifa do recebimento" que confundia — parecia uma conta a pagar autônoma. Agora a tarifa fica vinculada à conta-mãe e aparece só dentro do detalhe dela (e continua no histórico de transações relacionadas). A listagem principal de Contas a Pagar/a Receber fica mais limpa. O cálculo de receitas/despesas no DRE e no saldo das contas bancárias segue somando tudo normalmente — zero perda de informação contábil.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.9.14',
    date: '23 de maio de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Vale na tela de Funcionários agora pergunta de qual conta sai o dinheiro',
        description: 'Ao registrar um vale para um colaborador, o sistema agora pede pra você escolher de qual conta ou caixa o dinheiro está saindo (cartão de crédito não aparece — vale sai de dinheiro real). Antes, o vale criava uma despesa "solta", sem vínculo com conta, e por isso sumia do extrato da conta. Agora aparece direitinho no extrato e no saldo. Se algo der errado (ex: nenhuma conta cadastrada), aparece uma mensagem clara em vermelho explicando o motivo, em vez de falhar em silêncio.',
        category: 'correcao',
      },
      {
        title: 'Bônus não cria mais entrada fantasma no financeiro',
        description: 'Antes, ao registrar um bônus para um funcionário, o sistema criava uma "entrada" fantasma no financeiro que não fazia sentido — bônus não é receita da empresa, é um crédito interno do colaborador. Agora o bônus fica só no saldo do funcionário e entra na conta apenas na hora do pagamento do salário (somado ao subtotal, como sempre foi).',
        category: 'correcao',
      },
      {
        title: 'Editar uma transação financeira agora permite trocar a forma de pagamento',
        description: 'Em Movimentações, ao editar uma transação, agora aparece um campo "Forma de pagamento" pra você poder trocar (ex: lançou como PIX e era cartão, ou vice-versa). Quando você troca, o sistema confirma com um aviso explicando que vai recriar a despesa, apaga TODAS as parcelas antigas do grupo (sem deixar parcela órfã), e cria as novas com a forma de pagamento certa — preservando os comprovantes anexados. Resolve o caso clássico de "lancei errado e não conseguia mais consertar".',
        category: 'recurso',
      },
      {
        title: 'Novo card "Total Pago" e "Total Recebido" em Contas a Pagar / a Receber',
        description: 'Em Contas a Pagar e Contas a Receber, agora aparece um 4º card verde (com ícone de check) somando o total já pago (na aba A Pagar) ou já recebido (na aba A Receber) no período selecionado. Útil pra ver rapidinho "quanto já saiu/entrou esse mês" mesmo quando você está olhando a aba de Pendentes. Funciona em mobile (no carrossel de cards) e em desktop (na grade de cards).',
        category: 'recurso',
      },
      {
        title: 'Editor de textos do PMOC agora respeita parágrafos e títulos',
        description: 'Ao editar o Termo de Responsabilidade Técnica ou o Certificado de Conformidade no contrato PMOC, o texto ficava todo grudado — parágrafos colados, títulos sem espaço acima, seções sem respiro visual. Faltava ativar o módulo de tipografia do sistema. Corrigido: agora os blocos têm o espaçamento natural entre eles, e o texto fica legível tanto no editor quanto nos Termos de Uso e Política de Privacidade (que herdavam o mesmo problema).',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.9.13',
    date: '23 de maio de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Navegação lateral no detalhe do contrato PMOC (desktop)',
        description: 'No desktop, abrir um contrato PMOC agora mostra uma barra lateral à esquerda com as abas (Visão Geral / Documentos / Cronograma). Item ativo destacado com borda primary à esquerda e fundo translúcido. Conteúdo principal preenche o resto da tela. Mobile mantém abas no topo (espaço vertical é valioso no celular).',
        category: 'melhoria',
      },
      {
        title: 'Editor de textos dos documentos PMOC com largura grande no desktop',
        description: 'Ao editar o Termo de Responsabilidade Técnica ou o Certificado, o editor agora abre num modal de ~1024px (em vez dos ~600px antigos), com 520px de altura mínima e barra de ferramentas fixa no topo (não some ao rolar texto longo). Edição mais confortável pra textos jurídicos longos. Mobile continua como drawer full-height.',
        category: 'melhoria',
      },
      {
        title: '"Imprimir PDF Anual" do Cronograma agora gera o PDF de verdade',
        description: 'Antes, clicar em "Imprimir PDF Anual" na aba Cronograma só navegava de volta pra aba Documentos sem gerar nada. Agora chama diretamente o gerador, mostra loader enquanto trabalha, e abre o PDF de 12 meses em uma nova aba. Sem desvio.',
        category: 'correcao',
      },
      {
        title: '"Responsável Técnico" e "Técnico Executor" são campos distintos no contrato',
        description: 'Antes, o formulário de contrato tinha 2 campos com o mesmo nome "Responsável Técnico" — um era pra escolher quem executa as OSs em campo, e o outro era o RT do PMOC (com CFT/CREA). Confuso. Agora ficam claros: "Técnicos Executores" pra quem vai a campo, e "Responsável Técnico (RT)" só na seção PMOC com tooltip explicando a Lei 13.589/2018. Na revisão (passo 4 do wizard), os dois campos aparecem em linhas separadas com seus dados respectivos.',
        category: 'melhoria',
      },
      {
        title: 'Mensagens de erro humanas ao gerar documentos PMOC',
        description: 'Antes, se você tentava gerar um TRT sem CNPJ cadastrado, aparecia um toast vermelho com a palavra técnica "cnpj_missing". Agora aparece "CNPJ da empresa não cadastrado" como título, com descrição explicando o motivo (Lei 13.589/2018 exige) e botão "Ir pra Configurações" que leva direto pra resolver. Mesma melhoria pra 12 outros erros: RT não atribuído, RT sem CFT, contrato sem cliente, permissão insuficiente, sessão expirada, etc. E quando o PDF é gerado mas com algum campo opcional em branco (CFT, endereço), aparece um aviso amarelo dizendo "PDF gerado, mas o CFT está em branco — aparece como linha pontilhada no documento".',
        category: 'melhoria',
      },
      {
        title: 'Aviso quando vai abrir o editor sem dados completos',
        description: 'Na aba "Documentos" do contrato PMOC, se faltar algum campo obrigatório dos textos (CNPJ da empresa, nome ou modalidade do RT), aparece um banner amarelo no topo listando exatamente o que falta, com links clicáveis pra ir resolver. Evita que você abra o editor, escreva tudo, e só descubra na hora de gerar o PDF que tem dado faltando.',
        category: 'melhoria',
      },
      {
        title: 'Caixas de confirmação não abrem mais vazias no computador',
        description: 'Em alguns momentos — por exemplo ao tentar abrir uma nova movimentação no Financeiro com um rascunho salvo, ou ao confirmar exclusões — a janela de confirmação podia abrir totalmente vazia no desktop, travando a tela e exigindo recarregar a página. Corrigido: agora o conteúdo aparece normalmente em todas as confirmações do sistema.',
        category: 'correcao',
      },
      {
        title: 'Ícone do calendário visível no modo escuro',
        description: 'O ícone do calendário ao lado dos campos de data (em "Novo Contrato", "Nova Movimentação", filtros de período, etc.) aparecia preto sobre fundo preto no tema escuro, ficando quase invisível. Agora todo o sistema avisa o navegador que está no tema escuro, e os controles nativos — ícone de calendário, seletor de data, barras de rolagem — usam automaticamente a paleta clara apropriada.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.9.12',
    date: '23 de maio de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Contratos PMOC agora geram OSs imediatamente, igual contratos comuns',
        description: 'Antes, contratos PMOC esperavam um processo automático diário pra criar as Ordens de Serviço aos poucos. Agora, ao criar um contrato PMOC (com horizonte de 12 meses e frequência mensal, por exemplo), o sistema gera as 12 OSs na hora — exatamente igual a um contrato comum. Você vê as próximas manutenções na agenda imediatamente após cadastrar o contrato. O alerta antigo que aparecia no toggle "É PMOC?" sobre "geração automática pelo cron" foi substituído por um alerta novo listando o que o PMOC desbloqueia (RT, Dossiê, Cronograma, portal público, QR Code, selo Lei 13.589).',
        category: 'recurso',
      },
      {
        title: 'Botão "Responsáveis Técnicos" no topo da tela de Contratos',
        description: 'Adicionamos um botão "Responsáveis Técnicos" ao lado de "+ Novo Contrato" no topo da tela de Contratos (no desktop). Acesso direto à tela completa de gestão de RTs (com upload de assinatura, carimbo, edição completa). O cadastro rápido pelo botão "+" dentro do modal de contrato continua disponível pra criação ágil.',
        category: 'melhoria',
      },
      {
        title: 'Contador de OSs antes de excluir contrato',
        description: 'Ao excluir um contrato (PMOC ou comum), o pop-up de confirmação agora mostra um aviso: "X OSs vinculadas serão apagadas junto." Após confirmar, a mensagem de sucesso detalha: "Y OSs futuras apagadas · Z OSs passadas mantidas no histórico". Mais transparência sobre o impacto da exclusão.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.9.11',
    date: '23 de maio de 2026',
    type: 'minor',
    changes: [
      {
        title: 'TRT como documento separado no contrato PMOC',
        description: 'O Termo de Responsabilidade Técnica (TRT) agora é um documento próprio na aba "Documentos" do contrato PMOC — você baixa ele individualmente (PDF de 1 página, mais leve que o Dossiê inteiro). Continua também presente como página 2 do Dossiê PMOC consolidado pra quem quer tudo num documento só. Versionado igual aos outros: cada geração fica salva como v1, v2, v3...',
        category: 'recurso',
      },
      {
        title: 'Assinatura digital do RT embedada automaticamente em todos os PDFs',
        description: 'Quando o Responsável Técnico tem assinatura cadastrada (upload de imagem ou desenhada no canvas), agora ela aparece automaticamente impressa em TODOS os documentos PMOC gerados: TRT, Termo no Dossiê e Certificado. Sem precisar imprimir e assinar à mão. Você define a assinatura uma vez, e ela vai pra todos os documentos daquele contrato. Se atualizar a assinatura do RT, todos os PDFs do contrato regeneram automaticamente na próxima vez que forem solicitados (versão+1).',
        category: 'recurso',
      },
      {
        title: 'Botão "Adicionar assinatura agora" direto do contrato',
        description: 'Se o TRT foi gerado mas o RT desse contrato não tinha assinatura cadastrada, o card mostra um aviso amarelo "Sem assinatura — pendente" com botão laranja "Adicionar assinatura agora". Toque → abre uma janela com 2 opções: enviar imagem (foto da assinatura no papel — recomendado juridicamente) ou desenhar agora (mouse/dedo). Salvou? O TRT e o Dossiê viram disponíveis pra regerar com a assinatura aplicada.',
        category: 'recurso',
      },
      {
        title: 'Status visual de assinatura em cada documento',
        description: 'Cada card de documento PMOC agora mostra um pequeno badge indicando o status da assinatura: verde "Assinado" (quando a assinatura está embedada no PDF), amarelo "Sem assinatura" (gerado mas pendente — RT pode assinar à mão depois de imprimir), cinza "Não gerado" (ainda não foi gerado). Vale pro TRT e pro Dossiê. O Cronograma não tem campo de assinatura (são 12 páginas de calendário), então não mostra badge.',
        category: 'melhoria',
      },
      {
        title: 'Portal público mostra status de assinatura',
        description: 'Quando o cliente final escaneia o QR Code e abre o portal PMOC público da unidade, agora ele vê 3 cards de documentos disponíveis (TRT, Dossiê, Cronograma). Se algum tem assinatura pendente, aparece um chip discreto "Assinatura pendente" — mas o download continua liberado (cliente final pode imprimir e levar pro RT assinar à mão se preferir). Transparência total pra fiscalização.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.9.10',
    date: '23 de maio de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Botão "Filtros" único em 10 telas do sistema',
        description: 'Replicamos sistema-wide o padrão que já existia em Contratos: telas com vários filtros agora têm um único botão "Filtros" no canto direito da busca, com badge mostrando quantos filtros ativos. Toque pra abrir a gaveta lateral com tudo agrupado. Telas atualizadas: Ordens de Serviço, Estoque, Agenda, Live Tracking (mapa de técnicos), CRM (pipeline), Orçamentos, Equipamentos, Movimentações Financeiras, Relatório de Ponto e Histórico de Ponto. Mais limpo, mais consistente entre as telas.',
        category: 'melhoria',
      },
      {
        title: 'Tabelas ordenáveis em mais 5 telas',
        description: 'Adicionamos ordenação clicável nos títulos das colunas em mais 5 listagens: tabela de Contas a Pagar/Receber (ordene por vencimento, valor, status), Histórico de Ponto (data, funcionário, entrada/saída), tabela de Empresas no painel master Auctus (vencimento, valor mensal, plano, segmento), tabela de Vendedores no painel Auctus (comissão, meta, saldo), e Ordens de Serviço agora ordena Data e Status pela ordem correta (data por timestamp real, status pela ordem natural do fluxo). Toque uma vez sobe, outra desce.',
        category: 'melhoria',
      },
      {
        title: '30 gráficos refeitos com degradês suaves',
        description: 'Os gráficos do sistema (barras, pizzas, linhas, áreas) agora usam degradês leves no lugar de cores chapadas — bate o olho e parece mais moderno, sem perder legibilidade. Gráficos refeitos: Distribuição NPS, OS por Status, OS por Tipo, Volume ao Longo do Tempo, Faturamento, OS por Dia da Semana, Fluxo de Caixa, Distribuição por Categoria, Evolução Receita × Despesas (DRE), Distribuição por Cargo, Horas por dia, Origem dos Novos Clientes, Forma de Pagamento, Receita Mensal/Semanal, Churn Rate, Clientes por Segmento, Clientes por Plano, DRE Evolution, Vendas vs Meta, Origem dos Clientes, Evolução de Vendas, Atividade por Dia. Cores semânticas (verde sucesso, vermelho perigo, amarelo atenção) preservadas.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.9.9',
    date: '23 de maio de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Cabeçalho do app no computador com sino de notificações',
        description: 'No computador agora aparece uma barra fixa no topo (mesmo que em apps de gestão modernos) com o sino de notificações no canto direito — você vê quantas novidades têm sem precisar abrir nenhum menu. Atalhos pra perfil e sair também ficaram no topo, sempre acessíveis. No celular tudo continua igual.',
        category: 'melhoria',
      },
      {
        title: 'Dashboard repaginado com cards coloridos e gráficos com degradê',
        description: 'Os cards principais (OS Abertas, Taxa de Conclusão, Faturamento) agora têm fundo colorido saturado com ícone branco — bate o olho e você lê os números mais rápido. Os gráficos de barras e pizza ganharam degradês suaves (em vez de cores chapadas) — visual mais moderno, sem perder legibilidade. E o mapa de "Equipe em Campo" agora aparece sempre, com aviso flutuante quando ninguém está em campo no momento.',
        category: 'melhoria',
      },
      {
        title: 'Tela de Contratos: filtros num botão único, lupa no lugar certo, colunas ordenáveis',
        description: 'A tela de Contratos ganhou 3 ajustes: (1) a lupa de busca agora vive dentro da barra de busca (antes ficava solta na tela), (2) os 3 filtros de Status/Saúde/Tipo foram consolidados num único botão "Filtros" que abre uma gaveta lateral (igual no celular), com badge mostrando quantos filtros ativos, (3) todos os títulos da tabela (Contrato, Cliente, Frequência, Status, Saúde, Próxima OS, Itens) agora são clicáveis pra ordenar — uma vez sobe, outra desce.',
        category: 'melhoria',
      },
      {
        title: 'Cadastro rápido de Responsável Técnico direto no contrato',
        description: 'Ao criar um contrato PMOC, se você ainda não cadastrou o Responsável Técnico, agora aparece um botão "+" ao lado do select. Toque e abre um cadastro enxuto com só os campos essenciais (nome, CFT/CREA, modalidade, registro). Cadastra, e o novo RT já fica selecionado no contrato — sem precisar sair da tela. Removemos "Responsáveis Técnicos" do menu lateral porque o cadastro rápido aqui resolve 90% dos casos. A tela completa de gestão (com upload de assinatura, carimbo, etc) continua acessível pela URL direta.',
        category: 'recurso',
      },
      {
        title: 'Assinatura do Responsável Técnico: agora dá pra desenhar à mão',
        description: 'Ao cadastrar/editar um Responsável Técnico, a assinatura tem 2 modos: (1) Upload de imagem — fotografe a assinatura no papel e envie (recomendado pra fins jurídicos), (2) Desenhar agora — desenhe com o dedo no celular ou mouse no computador. Pra carimbo, mantemos só o upload (carimbo desenhado não faz sentido).',
        category: 'recurso',
      },
      {
        title: 'Busca de OS na Agenda do computador com modal paginado',
        description: 'Na Agenda do computador agora tem uma lupa no topo (faltava antes — só tinha no celular). Toque na lupa: abre um modal com campo de busca focado, e os resultados aparecem em cards paginados (10 por vez) mostrando número da OS, cliente, data e status colorido. A busca cobre número da OS, cliente, descrição, técnico atribuído, título de tarefa e tipo de serviço. Toque num resultado: o modal fecha, o calendário pula pro mês/dia correto, e o detalhe da OS aparece no painel lateral. Útil quando você sabe que a OS existe mas não lembra exatamente quando foi.',
        category: 'recurso',
      },
      {
        title: 'Legendas da Agenda no computador agora ficam abaixo do calendário',
        description: 'Pequeno ajuste: as legendas de cores por tipo de serviço (chips coloridos + Feriado) agora aparecem abaixo do calendário no computador, em vez de espremidas acima. Mais respiração visual e ordem natural de leitura. No celular continua igual (sheet de baixo).',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.9.8',
    date: '23 de maio de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Checklist sanitário PMOC nas Ordens de Serviço',
        description: 'OSs vinculadas a contratos PMOC agora capturam dados técnicos exigidos pela Lei 13.589/2018: temperatura de insuflamento e retorno, tensão, corrente, pressão de gás refrigerante e vazão. Quando o técnico digita um valor fora da faixa esperada do equipamento, o app mostra um aviso amarelo discreto pedindo conferência — sem bloquear o salvamento. Os 3 templates padrão (Split, Central de Água Gelada, Fancoil) já vêm prontos pra cada empresa, e você pode duplicar e personalizar.',
        category: 'recurso',
      },
      {
        title: 'Classificação de conformidade ao finalizar OS PMOC',
        description: 'Antes de fechar uma OS PMOC, o técnico classifica se o serviço ficou "Conforme" (tudo dentro do esperado), "Parcial" (alguma medida fora da faixa mas operacional) ou "Não-conforme" (problema técnico a registrar). Nos casos parcial ou não-conforme, o app pede uma nota explicativa obrigatória. O status fica visível no card de detalhes da OS e no histórico do portal público.',
        category: 'recurso',
      },
      {
        title: 'Limpeza definitiva do PMOC antigo',
        description: 'Removemos definitivamente as tabelas internas do sistema PMOC antigo (que estavam em modo somente-leitura desde a versão 1.9.0, quando migramos tudo pra Contratos). Nenhum dado se perdeu — tudo já vivia no formato novo. Liberamos espaço e simplificamos o banco.',
        category: 'melhoria',
      },
      {
        title: 'Correção de vazamento entre empresas em templates de formulários',
        description: 'Auditoria de segurança identificou e corrigiu uma falha onde um administrador de uma empresa poderia, em tese, editar templates de formulários de outra empresa se conhecesse o ID. A regra de acesso (Row Level Security) agora obriga conferência da empresa antes de qualquer alteração em templates ou perguntas. Vetor de vazamento entre tenants fechado.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.9.7',
    date: '23 de maio de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Dossiê PMOC em PDF — Capa + Termo + Certificado, com 1 toque',
        description: 'Cada contrato PMOC agora gera o Dossiê em PDF (3 páginas): uma capa preta profissional com sua marca, o Termo de Responsabilidade Técnica preenchido com seus dados (empresa, CNPJ, RT, CFT, cidade) puxados do banco, e o Certificado de Conformidade com a Lei Federal 13.589/2018. Pronto pra entregar ao cliente final ou ao fiscal sanitário. Cada geração fica salva com versão (v1, v2, v3...) — você sempre pode baixar versões antigas.',
        category: 'recurso',
      },
      {
        title: 'Edição livre dos textos antes de gerar o PDF',
        description: 'Você não fica preso ao texto padrão. Na aba "Documentos" do contrato PMOC, toque em "Editar" no Termo de Responsabilidade Técnica ou no Certificado — abre um editor estilo Word/Notion (negrito, itálico, listas, títulos, links). Os dados da sua empresa já vêm preenchidos automaticamente, mas você pode corrigir cláusulas, adicionar observações, reescrever frases ou personalizar como quiser. Cada contrato tem seu texto independente. Mudou de ideia? Botão "Restaurar texto padrão" volta tudo ao original.',
        category: 'recurso',
      },
      {
        title: 'Cronograma Anual em PDF — 12 meses de uma vez',
        description: 'Toque em "Gerar PDF Anual" e baixe um PDF de 12 páginas (1 mês por página) com todas as manutenções daquele contrato marcadas no calendário, com cores por status (verde = concluída, vermelho = atrasada, azul = agendada). Pronto pra entregar pra fiscalização anual ou planejamento interno. Também versionado.',
        category: 'recurso',
      },
      {
        title: 'Aba "Cronograma" no contrato PMOC com calendário interativo',
        description: 'Dentro de qualquer contrato PMOC, abra a aba "Cronograma" e veja o calendário visual (mês/semana/dia) com todas as OSs daquele contrato — igual à tela de Agenda que você já conhece, mas filtrado pelo contrato. Toque numa OS pra ver detalhes. No celular o calendário se adapta com altura confortável e scroll vertical interno.',
        category: 'recurso',
      },
      {
        title: 'Portal PMOC público mostra PDFs reais e cronograma do cliente',
        description: 'Os 4 cards "Disponível em breve" no portal público (URL única do contrato) viraram 2 cards reais com botão "Baixar PDF": Dossiê PMOC e Cronograma Anual. Cada link de download é seguro e expira em 24h — quem tem o QR Code físico baixa direto. O portal também ganhou uma seção "Cronograma de manutenções" mostrando o calendário do contrato em modo somente-leitura, pro cliente final acompanhar quando vão ser as próximas visitas.',
        category: 'recurso',
      },
      {
        title: 'Segurança reforçada nos termos editados',
        description: 'O editor de texto bloqueia automaticamente qualquer tentativa de injetar código malicioso (HTML perigoso, scripts, iframes). A sanitização acontece em 2 camadas: no navegador antes de salvar, e novamente no servidor antes de gerar o PDF. Mesmo se algo escapar pela UI, o servidor descarta. Também limitamos o tamanho do texto em 50KB por documento (proteção contra abuso).',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.9.6',
    date: '23 de maio de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Seta de voltar no topo do app celular',
        description: 'Agora no celular aparece uma seta no canto superior esquerdo do app que te leva pra tela anterior, igual aplicativos nativos de iPhone e Android. A seta some quando você está na tela Início (não tem pra onde voltar).',
        category: 'recurso',
      },
      {
        title: 'Puxar a tela pra baixo recarrega o conteúdo (pull-to-refresh)',
        description: 'Padrão clássico de aplicativos nativos: agora, em qualquer tela do app no celular, basta puxar a página pra baixo a partir do topo que o conteúdo recarrega automaticamente — útil pra ver dados atualizados (novas OS, novos pagamentos, novos leads, etc.) sem precisar voltar ao menu e abrir de novo. Aparece um indicador circular que cresce conforme você puxa; ao soltar passado o limite, ele gira indicando que tá carregando.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.9.5',
    date: '23 de maio de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Portal PMOC público — cada contrato PMOC tem um link só dele',
        description: 'Toda contrato PMOC agora gera automaticamente uma URL pública única (algo como /pmoc/unidade/abc123...). Compartilhe esse link com seu cliente ou exiba na parede da loja: qualquer pessoa que abrir vê o painel completo da unidade — nome da unidade, status atual (Em dia / Manutenção pendente / Necessita atenção), Responsável Técnico com CFT/CREA, próxima manutenção agendada e histórico completo de manutenções realizadas com fotos. Tudo sem precisar de login. O portal funciona perfeito no celular pra quem escanear pelo QR Code físico.',
        category: 'recurso',
      },
      {
        title: 'QR Code imprimível em A4 pra colar no quadro físico da unidade',
        description: 'Dentro do contrato PMOC, na aba "Portal Público", você gera um PDF profissional pronto pra impressão: logo da sua empresa no topo, nome da unidade, QR Code grande no centro (7,8cm), URL legível embaixo (pra quem prefere digitar), e selo "Conforme Lei Federal 13.589/2018" no rodapé. O cliente cola na parede e qualquer fiscal sanitário/anvisa que passar escaneia direto e vê tudo.',
        category: 'recurso',
      },
      {
        title: 'Acesso público é por token — pode regenerar se vazar',
        description: 'A URL do portal tem um token único de 128 bits (impossível de adivinhar). Mas se algum dia você quiser invalidar — exemplo: o cliente cancelou contrato, ou o QR Code físico ficou perdido por aí — basta tocar em "Regenerar token" no contrato (só admin e gestor podem). O QR antigo deixa de funcionar instantaneamente e você imprime um novo. Toda confirmação destrutiva tem aviso claro pra evitar acidente.',
        category: 'seguranca',
      },
      {
        title: 'Selo "Conforme Lei 13.589/2018" no portal e nas OSs PMOC',
        description: 'O portal público da unidade exibe o selo de conformidade legal no topo (faixa horizontal) e no rodapé. As Ordens de Serviço vinculadas a contratos PMOC já mostravam o selo desde a versão anterior — agora ele também aparece em todos os documentos públicos. Marketing orgânico: o fiscal lê o selo, e quem vê o portal sabe que o sistema garante a conformidade.',
        category: 'recurso',
      },
      {
        title: 'Aviso ao editar descrição de OS PMOC',
        description: 'Quando você edita uma Ordem de Serviço que pertence a um contrato PMOC, agora aparece um aviso amarelo discreto acima do campo "Descrição": "Os primeiros 200 caracteres podem aparecer no portal público — escreva pensando em quem está do outro lado (cliente, fiscal)". O aviso não bloqueia salvar nada — é só um lembrete pra evitar que linguagem interna ("cliente chato", gírias) acabe no portal público.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.9.4',
    date: '23 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Login no celular ganha título "LOGIN", rodapé com versão, e textos em CAPS',
        description: 'Pequenos ajustes no novo login mobile: agora aparece o título "LOGIN" em cima do formulário (igual a versão do computador), os links "ESQUECI MINHA SENHA" e "AINDA NÃO TEM CONTA? CADASTRE-SE" estão em caixa alta com espaçamento de letras, e o rodapé com versão do sistema, copyright e botão de atualizar voltou pro fim da gaveta de login. A gaveta também ganhou uma margem inferior um pouco maior pra ficar mais confortável visualmente.',
        category: 'melhoria',
      },
      {
        title: 'Tela de Cadastro com mesmo visual de aplicativo no celular',
        description: 'A tela de cadastro de empresa nova no celular agora segue o mesmo padrão da tela de login: o formulário aparece em uma "gaveta" que desliza de baixo com cantos arredondados, alça de toque no topo, e o logo do Dominex flutua sobre o fundo escuro animado. As 4 etapas do cadastro (Telefone, Email, Dados, Senha) continuam funcionando exatamente como antes, só ganharam visual mais nativo.',
        category: 'melhoria',
      },
      {
        title: 'Fluxo de "Esqueci minha senha" no celular agora aparece legível',
        description: 'Quando você toca em "Esqueci minha senha" no celular, o fluxo de recuperação de senha (informar email → receber código → criar nova senha) aparece dentro da mesma gaveta do login. Antes os textos ficavam quase invisíveis porque estavam herdando estilo de tela escura mas o fundo da gaveta é claro. Agora todos os textos, inputs e botões usam estilo claro consistente.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.9.3',
    date: '23 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Detalhe de Empresa e Vendedor (painel Auctus) também ganham visual de aplicativo no celular',
        description: 'Auditamos as telas de detalhe e duas estavam com visual desktop no celular: detalhe da Empresa (painel master Auctus) tinha título grande de 3rem que dominava a tela e abas em barra desktop, e detalhe do Vendedor tinha 4 abas em grid apertado. Agora as duas usam pílulas horizontais pra trocar de aba (mesmo padrão do resto do sistema), os botões de ação (Voltar/WhatsApp/Editar/Excluir) virou ícones compactos no mobile (com label só no computador), e o título reduziu pra "text-xl" no celular. Detalhe de Cliente, Equipamento, Contrato e Checklist já estavam OK.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.9.2',
    date: '23 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Abas em pílulas também nas telas de detalhe de Cliente, Equipamento e listagem de Equipamentos',
        description: 'O novo visual de pílulas horizontais pra trocar de aba que entrou em 1.9.1 agora também aparece nas telas que ainda estavam com o menu suspenso: detalhe do Cliente (abas Geral, Equipamentos, Histórico de OS, Tarefas, Chamados, Contratos, Financeiro), detalhe do Equipamento (Geral, Anexos, Tarefas) e listagem de Equipamentos (Equipamentos, Categorias). Tudo padronizado agora — o sistema inteiro usa o mesmo padrão de troca de aba no celular.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.9.1',
    date: '23 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Busca de tarefa/OS direto na Agenda no celular',
        description: 'No celular, ao tocar no ícone de lupa no topo da Agenda, agora a busca abre direto na própria tela — em vez de te jogar pra tela de Ordens de Serviço. Aparece um campo onde você digita parte do título da tarefa, nome do cliente, tipo de serviço, número da OS ou nome do equipamento, e a agenda filtra os eventos visíveis na hora. Toque no X pra fechar e voltar pro título "Agenda".',
        category: 'melhoria',
      },
      {
        title: 'Trocas de aba no celular com visual mais de aplicativo',
        description: 'Telas que têm várias abas internas (Ordens de Serviço, Equipamentos, Orçamentos, Funcionários, Usuários, Catálogo de Serviços, Financeiro, Contratos PMOC, Admin de Empresas, Admin Financeiro, Admin CRM, Admin Domiflix) usavam um menu suspenso pra trocar de aba no celular. Agora viraram pílulas horizontais que você rola de lado e toca pra trocar — visual mais nativo e direto, sem precisar abrir um menu suspenso.',
        category: 'melhoria',
      },
      {
        title: 'Ícones de ação do detalhe da OS agora respeitam o tema claro',
        description: 'No tema claro, os ícones de ação no detalhe de uma Ordem de Serviço (Pausar, Finalizar, Editar, Excluir, Link, etc.) tinham fundo levemente colorido que ficava parecendo "lavado". Agora no tema claro o fundo é branco com borda fina colorida e ícone saturado da cor da ação, deixando o visual mais limpo. No tema escuro, o fundo colorido continua igual.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.9.0',
    date: '23 de maio de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Contratos PMOC chegaram (Lei Federal 13.589/2018)',
        description: 'Agora você pode marcar qualquer contrato como PMOC ligando o toggle "É um contrato PMOC?" no formulário. Ao ativar, você escolhe o Responsável Técnico (engenheiro/técnico com CFT/CREA que supervisiona o PMOC) e o contrato passa a operar no modo PMOC: as ordens de serviço são geradas automaticamente pelo nosso sistema todo dia (conforme a periodicidade que você definiu) e saem com o selo "Conforme Lei Federal 13.589/2018". Não precisa mais ficar criando OS manualmente.',
        category: 'recurso',
      },
      {
        title: 'Cadastro de Responsáveis Técnicos da sua empresa',
        description: 'Nova tela em Gestão → Responsáveis Técnicos. Cadastre uma vez cada engenheiro/técnico com nome, CFT/CREA, modalidade, número de registro ART/TRT, foto de assinatura e carimbo. Depois é só selecionar em cada contrato PMOC. Pode ativar e desativar conforme o profissional entra e sai da equipe — ninguém precisa preencher esses dados de novo a cada contrato.',
        category: 'recurso',
      },
      {
        title: 'Indicador de saúde em todos os contratos',
        description: 'Cada contrato agora mostra um indicador de saúde calculado em tempo real, baseado nas ordens de serviço em atraso vinculadas a ele: 🟢 Em dia (nenhuma OS atrasada), 🟡 Manutenção pendente (1 OS atrasada), 🔴 Necessita atenção (2 ou mais OSs atrasadas). Vale pra contrato PMOC e comum. Bate o olho na lista e já sabe quais contratos pedem atenção sua.',
        category: 'recurso',
      },
      {
        title: 'Selo "Conforme Lei Federal 13.589/2018" nas OSs PMOC',
        description: 'Toda ordem de serviço vinculada a um contrato PMOC agora exibe o selo de conformidade — no card da OS na lista e no detalhe completo. É um sinal visual rápido que essa OS faz parte de um plano de manutenção regulado por lei. Nas próximas versões esse selo vai sair também nos relatórios em PDF e no portal público do PMOC.',
        category: 'recurso',
      },
      {
        title: 'Filtros novos na tela de Contratos',
        description: 'Adicionamos dois filtros: "Saúde" (todas, em dia, pendente, atenção) e "Tipo" (todos, PMOC, comum). Combine com o filtro de status que já existia. No celular, tudo entra no mesmo painel de filtros. O link da tela aceita parâmetros, ex: /contratos?tipo=pmoc abre direto filtrando só PMOC — útil pra compartilhar entre equipe.',
        category: 'melhoria',
      },
      {
        title: 'A tela antiga de PMOC virou atalho',
        description: 'A página antiga de PMOC (que vivia separada) agora redireciona automaticamente pra tela de Contratos com filtro PMOC ligado. Tudo num lugar só. Os links que você tinha salvos pra /pmoc continuam funcionando.',
        category: 'melhoria',
      },
      {
        title: 'Geração de OS PMOC pelo sistema diariamente',
        description: 'Um serviço automático nosso roda todo dia e verifica quais contratos PMOC têm OSs a gerar (com base na periodicidade e na data da próxima geração). Quando chega a hora, ele cria a OS sozinho, com o técnico responsável já vinculado e o selo de conformidade aplicado. Você acompanha tudo na tela de Ordens de Serviço como sempre.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.8.51',
    date: '21 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Fim do "flash" do cabeçalho grande ao recarregar a Agenda',
        description: 'Ao dar refresh na Agenda no celular, o cabeçalho grande de computador aparecia por um instante antes do cabeçalho compacto de aplicativo tomar conta. Isso acontecia porque a tela de carregamento usava o cabeçalho antigo. Agora ela usa o mesmo cabeçalho compacto direto, sem piscada.',
        category: 'correcao',
      },
      {
        title: 'Foco automático da busca ao vir da Agenda funciona de verdade',
        description: 'O atalho da lupa na Agenda agora foca corretamente na caixa de busca da tela de Ordens de Serviço quando a tela acaba de carregar — antes o foco tentava acontecer antes do campo existir e falhava silenciosamente. Pequeno delay de 80ms espera o campo aparecer e foca.',
        category: 'correcao',
      },
      {
        title: 'Busca de OS encontra também tarefas e equipamentos',
        description: 'A busca de Ordens de Serviço agora cobre, além de cliente e número da OS, o tipo de serviço (ex: "Geladeira", "Higienização"), o título da tarefa e o nome do equipamento. Útil pra encontrar rápido todas as OS de um tipo específico, todas as tarefas com determinado título, ou todas as visitas a um equipamento específico.',
        category: 'melhoria',
      },
      {
        title: 'Transição suave entre telas no app',
        description: 'Ao navegar entre telas do sistema, agora a tela nova entra com um leve efeito de fade (200ms), em vez de "trocar instantaneamente". Detalhe sutil que ajuda na sensação de aplicativo nativo. Vale pra todas as telas do sistema.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.8.50',
    date: '21 de maio de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Tela de login no celular com cara de aplicativo nativo',
        description: 'A tela de login no celular foi redesenhada pro pattern de bottom sheet: o fundo continua com o efeito "veil" escuro animado da marca, o logo aparece flutuando na parte superior, e o formulário sobe como uma gaveta arredondada de baixo (com handle de toque e tema claro de app nativo). Inputs ganharam altura confortável pra toque (48px), o botão "Entrar" ficou grande e centralizado, e o link "Esqueci minha senha" ficou ao lado do "Lembrar-me". No computador, a tela de login continua exatamente como era (card escuro centralizado).',
        category: 'melhoria',
      },
      {
        title: 'Atalho de busca de OS direto da Agenda',
        description: 'Na tela de Agenda no celular, ao lado do ícone de OS Pausadas, agora aparece um ícone de lupa. Toque nele e o app abre a tela de Ordens de Serviço já com a caixa de busca aberta e o teclado pronto pra digitar — útil pra encontrar rápido uma OS específica sem precisar abrir o menu OS e tocar na busca depois.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.8.49',
    date: '21 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Agenda Dia e Semana com altura menor e rolagem por horário no celular',
        description: 'A visão de Dia e a visão de Semana da Agenda estavam ocupando a tela inteira no celular (com 14 horários em cards altos), forçando o usuário a rolar muito. Agora a agenda fica numa altura fixa (60% da tela), com rolagem vertical interna pra navegar pelos horários — fica mais compacta e dá pra ver o resumo do dia mais rápido. Os horários ficaram um pouco mais baixos (de 80 pra 56 pixels) também, pra caber mais conteúdo na tela sem perder legibilidade. Na visão de Mês e no computador, tudo segue como antes.',
        category: 'melhoria',
      },
      {
        title: 'Botões do detalhe da OS no celular ficaram com cara de app',
        description: 'Refinamos o detalhe da OS (que abre ao tocar numa Ordem de Serviço na lista): em vez de 6 botões grandes empilhados verticalmente, agora as ações secundárias (Pausar, Retomar, Finalizar, Reabrir, Editar, Excluir, Link, Avaliação) aparecem como ícones coloridos compactos em uma grade de 4 colunas. O botão principal "Preencher OS" continua grande no rodapé. Resultado: o detalhe respira mais e tem visual de aplicativo nativo (iOS Mail / iFood / banco) em vez de formulário web empilhado.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.8.48',
    date: '21 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Ao tocar em uma OS, dá pra agir direto sem fechar o detalhe',
        description: 'Antes, ao tocar em uma Ordem de Serviço para ver os detalhes no celular, só aparecia o botão de copiar link de avaliação (e só pra OS concluída). Agora o detalhe traz o mesmo conjunto de botões que aparece no painel da Agenda: Preencher OS (ou Relatório de Serviço se já concluída), Finalizar OS, Reabrir OS, Pausar/Retomar OS, Editar, Excluir, e Copiar link de acompanhamento. Cada botão aparece só nos status onde faz sentido (ex: Pausar só se a OS está em andamento). Permissões respeitadas: quem não pode editar/excluir não vê os botões.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.8.47',
    date: '21 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Legenda da Agenda no celular para de entulhar a tela',
        description: 'A lista de cores e tipos de serviço que aparece no rodapé da Agenda estava ocupando metade da tela no celular quando havia muitos tipos cadastrados. Agora aparece um botão compacto "Legenda" com um número mostrando quantos tipos existem; toque pra abrir uma gaveta de baixo com a lista organizada em duas colunas. No computador, a legenda continua aparecendo inline como antes.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.8.46',
    date: '21 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cartões de status e botão flutuante mais bonitos no celular',
        description: 'Refinamos dois pontos visuais do celular em todas as telas: (1) Os cartões coloridos de status no topo das telas (Ordens de Serviço, Estoque, Orçamentos, etc.) agora têm o ícone centralizado em cima, a etiqueta no meio e o número embaixo, todos alinhados ao centro — visual mais limpo e mais "app de verdade". Ficaram um pouco mais altos para dar espaço, mas a leitura ficou mais clara. (2) O botão flutuante de "Novo X" no canto inferior direito ficou mais minimalista, com nome curto: agora aparece "Cliente", "Material", "OS", "Funcionário", "Orçamento", etc. (em vez de "Novo Cliente", "Cadastrar Material", "Nova OS"...) — o ícone de + à esquerda já deixa claro que é pra criar.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.8.45',
    date: '21 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Polish final do visual mobile no sistema',
        description: 'Aplicamos o visual de aplicativo nativo nos últimos pedaços que ficaram fora das ondas anteriores: o Controle de Ponto Eletrônico (dentro de Funcionários), as Faturas de Cartão (dentro do Financeiro), as Temporadas e Episódios do Domiflix (quando o admin abre o detalhe de um título-série), o painel compartilhado de Checklists, os Custos Globais (dentro de Orçamentos) e a gestão de Categorias e Campos Customizados de Equipamento. Em todos os casos, o celular ganhou cabeçalho compacto, lista no estilo iOS/Android com arrastar pra editar/excluir e ícone de três pontinhos, e botão flutuante de "Novo X" quando aplicável. No computador, tudo continua exatamente como antes.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.8.44',
    date: '21 de maio de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Todas as telas do sistema com visual de aplicativo nativo no celular',
        description: 'Fechamos o capítulo mobile-first do Dominex: 18 telas foram redesenhadas pra ter o mesmo visual de aplicativo nativo que Ordens de Serviço, Clientes e Equipamentos já tinham. As telas atualizadas agora têm cabeçalho compacto, lista no estilo iOS/Android (arrastar pra editar/excluir + ícone de três pontinhos com menu), botão flutuante de "Novo X" no canto inferior direito, filtros agrupados em gaveta de baixo, e contadores em chips coloridos que rolam de lado. Telas refatoradas: Agenda, PMOC, Rastreamento de Técnicos, Catálogo de Serviços, Estoque, Checklists, Financeiro (tabs de listagem), Orçamentos, Contratos, CRM (kanban + opção de lista), Funcionários, Usuários, Equipes, e os painéis de administração da Auctus (Empresas, Vendedores, Financeiro Auctus, CRM Auctus, Catálogo Domiflix). No computador, todas continuam exatamente como antes. Listagens com kanban (CRM) e árvores aninhadas (Domiflix) foram tratadas com cuidado pra preservar a funcionalidade existente.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.8.43',
    date: '21 de maio de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Clientes e Equipamentos no celular ganharam cara de aplicativo',
        description: 'As telas de Clientes e Equipamentos no celular foram redesenhadas para terem o mesmo visual de aplicativo nativo que a tela de Ordens de Serviço já tem: cabeçalho compacto, busca fixa no topo, lista no estilo iOS/Android (cada cliente/equipamento como uma linha alta com foto ou ícone à esquerda, nome em destaque, telefone+cidade ou categoria+cliente embaixo). Arrasta um item pra esquerda → aparecem os botões Editar (laranja) e Excluir (vermelho); ou toca no ícone de três pontinhos para abrir o menu de ações. Botão "Novo Cliente" e "Novo Equipamento" viraram botão flutuante no canto inferior direito. Em Equipamentos, os contadores por categoria viram chips coloridos que rolam de lado no topo, e o filtro por categoria/cliente entra numa gaveta de baixo. As permissões de criar/editar/excluir agora aparecem corretamente — quem não tem permissão não vê os botões. No computador, ambas as telas continuam exatamente como antes.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.8.42',
    date: '21 de maio de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Todas as janelas do app no celular agora deslizam de baixo',
        description: 'Antes, ao confirmar uma exclusão, abrir um cadastro ou ver detalhes de algo no celular, aparecia uma janela retangular no meio da tela — comum em sites, mas estranha em aplicativo. Agora todas essas janelas (de confirmação, formulário, alerta) deslizam de baixo pra cima como gaveta, com cantos arredondados no topo e botões cheios espalmados — igual app nativo de iOS e Android. Os botões de Cancelar e Confirmar ficam empilhados, com a ação principal embaixo, mais perto do polegar. No computador, as janelas continuam aparecendo no centro como antes. Mudança vale automaticamente pra todas as janelas do sistema, sem precisar atualizar tela por tela.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.8.41',
    date: '21 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Fotos da Ordem de Serviço abrem dentro do app',
        description: 'Antes, ao tocar em uma foto na visualização da Ordem de Serviço, o navegador abria a imagem em uma nova aba — quebrava o fluxo, especialmente no celular. Agora a foto abre em um visualizador sutil em cima da tela: imagem grande centralizada, fundo escurecido, setas para passar entre fotos do mesmo grupo, botão para baixar e botão para fechar. Vale tanto para as fotos uploadadas direto na OS quanto para as fotos enviadas nas respostas do checklist do técnico.',
        category: 'correcao',
      },
      {
        title: 'Carrossel de status da OS no celular mais polido',
        description: 'Os cartões coloridos de status no topo da tela de Ordens de Serviço (no celular) ficaram um pouco mais altos, com layout redesenhado: ícone colorido no canto superior esquerdo, nome do status na direita e o número grande embaixo em destaque. O cartão ativo ganhou uma sombra suave para ficar mais óbvio. E agora o próximo cartão aparece "cortado pela metade" na borda direita — fica claro que dá pra rolar de lado pra ver mais status.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.8.40',
    date: '21 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Botão Editar volta para a cor laranja da marca',
        description: 'O botão Editar no menu de três pontinhos e no swipe das Ordens de Serviço no celular estava aparecendo em azul, fora do padrão visual do Dominex. Voltou para o laranja oficial da marca, igual aos botões Editar das outras telas do sistema.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.8.39',
    date: '21 de maio de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Atalhos rápidos nas Ordens de Serviço no celular',
        description: 'Cada Ordem de Serviço na lista do celular agora tem duas formas de acessar as ações sem precisar abrir o detalhe: (1) Toque no ícone de três pontinhos (⋮) no canto direito do item — abre um menu com Visualizar, Abrir como técnico, Editar (se você tem permissão) e Excluir (se você tem permissão). (2) Arraste o item pra esquerda — aparecem dois botões coloridos: Editar (azul) e Excluir (vermelho), basta tocar pra disparar. Padrão de Gmail, iOS Mail e Telegram. Tocar na linha continua abrindo a tela de detalhes como antes.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.8.38',
    date: '21 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Novo loading com a cor da marca',
        description: 'O carregamento de telas e do app inteiro foi atualizado: agora aparece um círculo verde Dominex girando de forma mais elegante (anel completo, mais fluido), no lugar do spinner de borda tracejada anterior. O visual fica mais consistente com a identidade da marca e parece mais com aplicativo nativo.',
        category: 'melhoria',
      },
      {
        title: 'Acertos visuais da tela de Ordens de Serviço no celular',
        description: 'Três ajustes finos no celular: (1) o botão flutuante "Nova OS" sumia atrás do menu "Mais" e de outras janelas — agora desaparece automaticamente quando qualquer menu, gaveta ou diálogo é aberto. (2) Subimos o botão flutuante um pouco mais alto para não ficar colado no menu inferior. (3) Aumentamos o espaço entre as Ordens de Serviço na lista para dar visual mais de aplicativo nativo, com cada item respirando melhor.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.8.37',
    date: '21 de maio de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Tela de Ordens de Serviço com cara de aplicativo no celular',
        description: 'A tela de Ordens de Serviço foi redesenhada pra ficar com visual de aplicativo no celular: cabeçalho mais compacto, os contadores de status (Agendada, Pendente, A Caminho, Em Andamento, Pausada, Concluída, Cancelada) agora ficam numa fileira que desliza pro lado, os filtros foram agrupados num botão "Filtros" que abre uma gaveta de baixo (com período, status, alternar entre Lista/Kanban e gerenciar status, tudo num só lugar), a busca fica fixa no topo, e o botão "Nova OS" virou um botão flutuante no canto inferior direito. A lista de OS ficou mais limpa: cada item mostra o número, cliente, tipo de serviço e data — toque na linha pra abrir os detalhes e trocar status, editar ou excluir. No computador, a tela continua exatamente como era antes, com a tabela completa e todos os botões inline.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.8.35',
    date: '21 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Rodapé com versão e botão de atualizar voltou no celular',
        description: 'O rodapé com a versão do sistema, copyright e botão de atualizar (limpa cache e recarrega) tinha sumido do celular e tablet depois da reformulação do menu lateral. Agora voltou em dois lugares: no fim de cada tela do app (rolando até o final) e no rodapé do menu "Mais". Quem usa no computador continua vendo o rodapé como antes.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.8.34',
    date: '21 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Erro de localização ao finalizar OS em locais com sinal fraco',
        description: 'Quando o técnico estava num local com sinal de celular fraco ou em ambiente fechado, o app esperava 15 segundos pelo GPS e mostrava erro "A localização demorou demais para responder", impedindo a finalização da OS. Agora o app tenta uma segunda estratégia automaticamente: se o GPS não responde no tempo, busca a localização via rede do celular/Wi-Fi com tolerância maior (até 30 segundos e aceitando posição capturada nos últimos 60 segundos). Só mostra erro se as duas tentativas falharem — o que cobre praticamente todos os casos reais de campo.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.8.32',
    date: '20 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Item "Configurações" duplicado removido do menu lateral',
        description: 'O item "Configurações" foi removido da lista de navegação do menu lateral porque já existe um botão de Configurações maior, lado a lado com o botão Sair, no rodapé do próprio menu. A funcionalidade segue a mesma — só tirou a duplicação.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.8.31',
    date: '20 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Troca de conta no menu de perfil funcionando direito',
        description: 'Corrigida uma condição de corrida que afetava o switcher de contas: ao clicar numa conta salva, em alguns casos a sessão recém-aberta era apagada e você voltava pra tela de login. Agora a troca funciona como esperado — clique numa conta e ela carrega imediatamente. Se uma conta estiver expirada, ela é removida da lista e você vai pra tela de login com o email já preenchido (comportamento que já existia, agora confiável).',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.8.30',
    date: '20 de maio de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Menu de troca de contas mais bonito e sempre disponível',
        description: 'O switcher de contas foi reformulado: agora abre direto dentro do menu do perfil quando você clica no avatar, com layout mais limpo (sua conta no topo, outras embaixo, "+ Adicionar conta" e "Sair de todas"). Disponível pra qualquer usuário do sistema (não só para administradores). Ao clicar em "Adicionar conta", você vai direto pra tela de login pra entrar com a outra credencial. Sessões expiradas somem da lista automaticamente, e se você clicar em uma conta que precisa relogin, a tela de login já abre com o email preenchido. Limite de 5 contas salvas por navegador, agora com criptografia simples no armazenamento.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.8.29',
    date: '20 de maio de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Várias contas no mesmo navegador, troca com 1 clique',
        description: 'Se você usa o Dominex com mais de uma conta — administrador e técnico, conta principal e conta de demonstração — agora dá pra salvar até 5 contas no menu do perfil e alternar entre elas com um único clique, sem precisar fazer logout e login de novo. A conta que você está usando agora aparece no topo do menu; as outras ficam listadas embaixo. Clique em "Adicionar conta" pra incluir mais uma. As contas salvas ficam só nesse navegador (não sincronizam entre dispositivos) e podem ser removidas quando você quiser.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.8.28',
    date: '20 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cabeçalho padronizado em todas as telas principais',
        description: 'Os títulos e subtítulos das telas principais (Dashboard, Ordens de Serviço, Clientes, Equipamentos, Agenda, Financeiro, CRM, Estoque, Orçamentos, Contratos, Configurações e Perfil) agora seguem um padrão visual único — mesmo tamanho, peso e espaçamento em todas elas. Cada tela ganhou também um ícone identificador no cabeçalho, deixando mais fácil reconhecer onde você está. Mudança puramente visual, não altera nenhuma função.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.8.26',
    date: '20 de maio de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Nova navegação no app: barra lateral, barra superior e atalho de Agenda no celular',
        description: 'A navegação do sistema foi redesenhada para ficar mais rápida e consistente em qualquer dispositivo. No computador, você pode escolher entre a barra lateral à esquerda (padrão) ou uma barra horizontal no topo (alternativa), alternando em Configurações → Aparência — a preferência agora fica salva na sua conta e segue você entre dispositivos. No tablet, um botão de Menu no topo abre o menu completo em painel lateral. No celular, uma barra fixa na parte inferior dá acesso direto às telas principais (Início, OS, Clientes), com um botão destacado em verde no centro que leva direto pra Agenda, e um botão Menu que abre uma gaveta com todas as outras opções e o seu perfil. A página antiga /menu foi substituída por essa gaveta — não tem mais reload, abre por cima da tela.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.8.22',
    date: '18 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Nome da empresa não aparece mais errado no cabeçalho da OS',
        description: 'Em alguns casos, ao trocar de uma OS para outra pela agenda sem recarregar a página, o cabeçalho da tela continuava mostrando o nome da empresa anterior por alguns instantes — ou até persistia, caso a próxima OS não tivesse uma empresa vinculada. Corrigido: agora o cabeçalho sempre limpa primeiro e mostra apenas a empresa correta da OS aberta.',
        category: 'correcao',
      },
      {
        title: 'Erros do GPS no check-in agora aparecem em português',
        description: 'Quando o técnico tentava fazer check-in e o GPS falhava (sem sinal, sem permissão ou demorando demais), o sistema mostrava uma mensagem em inglês como "Position update is unavailable". Agora aparecem mensagens em português com orientação prática para cada caso: "verifique se o GPS está ligado", "libere a permissão de localização", "tente daqui a alguns segundos". Também foi adicionado um tempo limite de 15 segundos para evitar espera infinita quando o sinal está ruim.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.8.21',
    date: '18 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Vários checklists no mesmo equipamento',
        description: 'Ao criar ou editar uma OS, agora dá pra adicionar mais de um checklist no mesmo equipamento — igual já funcionava em OS sem equipamento vinculado. Útil quando o atendimento exige checklists separados no mesmo aparelho (por exemplo: PMOC obrigatório por lei + checklist interno da empresa + NPS final). Cada checklist fica como um "badge" que pode ser adicionado ou removido livremente. O app do técnico em campo, o modal "Ver OS" e o relatório final mostram cada checklist separadamente, sem misturar respostas. OS antigas com um único checklist continuam funcionando normalmente, sem alteração.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.8.20',
    date: '18 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Foto na OS agora abre a câmera no Android',
        description: 'No campo de foto de uma pergunta da OS, o botão único "Enviar Foto" foi substituído por dois botões lado a lado: "Tirar Foto" (abre a câmera do celular direto) e "Galeria" (escolhe uma foto já existente). Antes, no Chrome do Android, o botão único abria apenas a galeria, o que obrigava o técnico a tirar a foto fora do aplicativo e depois voltar. Quando a pergunta foi configurada para exigir câmera, segue aparecendo só o botão "Tirar Foto" (o de galeria some).',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.8.19',
    date: '16 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Botões da página de preços agora dizem "14 dias grátis"',
        description: 'Os três botões "Testar X Dias Grátis" da seção de preços da página pública ainda diziam "7 dias", desalinhados com a duração real do teste gratuito (14 dias) e com o restante da landing — o FAQ já havia sido corrigido na versão anterior. Agora todos os botões mostram "Testar 14 Dias Grátis", coerentes com o tempo real de trial.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.8.18',
    date: '15 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Teste gratuito agora libera todos os módulos',
        description: 'Empresas no período de teste gratuito passam a ter acesso a todos os módulos do Dominex enquanto o trial estiver ativo. Quando o teste acaba ou a empresa contrata um plano, o acesso volta a respeitar os módulos contratados. Antes, o acesso durante o teste já era limitado ao que estava configurado para o plano escolhido — agora você pode experimentar tudo antes de decidir.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.8.17',
    date: '13 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'CRM do painel master mostra todos os leads ao abrir',
        description: 'A tela do CRM master abria com um filtro de data ativo ("este mês") que escondia leads criados em outros períodos — mas os contadores no topo (Total de Leads, Em Negociação) ignoravam esse filtro e somavam todos os leads, criando inconsistência: o card dizia "3 leads" enquanto o kanban mostrava "Nenhum lead". Corrigido. Agora a tela abre mostrando todos os leads e, quando você aplica um filtro, contadores e kanban refletem o mesmo conjunto.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.8.16',
    date: '13 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'FAQ da página pública agora menciona 14 dias de teste grátis',
        description: 'O FAQ da landing page ainda dizia "7 dias" no card "Como funciona o teste grátis?", desalinhado com o resto da página e com a duração real do trial (14 dias). Corrigido.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.8.15',
    date: '12 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Vendedores voltam a aparecer nos dropdowns do painel master',
        description: 'No painel administrativo, vendedores admin não conseguiam mais ver a lista de vendedores ao gerar links de cadastro, criar ou editar empresas, ou vincular usuários admin a vendedores. Os dropdowns vinham vazios. Corrigido — agora qualquer administrador do painel master enxerga a lista de vendedores para fazer essas operações de rotina, mantendo dados sensíveis (salário, meta) acessíveis somente para super administrador.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.8.14',
    date: '05 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Compras no dia do fechamento do cartão agora vão para a fatura correta',
        description: 'Antes, uma compra feita exatamente no dia em que o cartão fecha entrava na fatura corrente — quando deveria entrar na próxima (regra padrão dos bancos). Em alguns casos, isso fazia parcelas sumirem do mês esperado. Corrigimos: agora compras feitas no próprio dia do fechamento ou depois entram na próxima fatura, igual ao seu banco faz. Compras feitas no dia anterior ao fechamento continuam na fatura corrente.',
        category: 'correcao',
      },
      {
        title: 'Vencimento da fatura agora respeita o dia configurado no cartão',
        description: 'Em alguns cenários, o vencimento da fatura agregada do cartão estava sendo calculado pela quantidade de dias após o fechamento em vez do dia configurado de vencimento. Despesas individuais já apareciam no mês correto, mas a fatura "fechada" mostrava data de vencimento divergente. Corrigido.',
        category: 'correcao',
      },
      {
        title: 'Botão "Recalcular faturas" nos cartões existentes',
        description: 'Cartões cadastrados antes desta correção podem ter despesas em faturas erradas. Adicionamos um botão "Recalcular faturas" no card de cada cartão de crédito (em Contas e Cartões) que reorganiza automaticamente as despesas para a fatura certa. Os valores e as despesas em si não mudam — só a fatura em que cada uma aparece. Pode ser executado quantas vezes quiser; rodar duas vezes seguidas não muda nada.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.8.13',
    date: '05 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Veja as movimentações de cada conta com 1 clique',
        description: 'No card de cada conta bancária na tela "Contas e Cartões", agora aparece um botão "Ver movimentações" que leva direto para o histórico filtrado por aquela conta. Aparece um resumo no topo com saldo inicial, entradas e saídas no período e saldo atual — assim você entende exatamente de onde veio o saldo da conta. O filtro pode ser combinado com período, categoria, status e tipo, e o link da página pode ser compartilhado: o filtro é preservado.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.8.12',
    date: '05 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Parcelas de cartão aparecem no mês correto também em Contas a Pagar/Receber',
        description: 'A correção que aplicamos na tela de Movimentações na versão anterior (parcelas aparecerem no mês da fatura do cartão) agora vale também para Contas a Pagar/Receber, DRE e Visão Geral. Antes, uma compra parcelada feita em abril aparecia em Contas a Pagar do mês de maio com a numeração da segunda parcela; agora aparece com a primeira parcela, junto com as outras compras que entram na mesma fatura. A lógica foi centralizada para evitar que esse problema apareça em outras telas no futuro.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.8.11',
    date: '05 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Comprovantes em despesas parceladas vão para todas as parcelas',
        description: 'Ao registrar uma despesa parcelada (no cartão ou recorrente), o sistema bloqueava o envio de anexos na criação e pedia para você editar parcela por parcela — e mesmo assim o anexo ficava só na parcela que você editava. Agora você anexa os comprovantes diretamente na hora de criar a despesa parcelada e o sistema vincula o mesmo arquivo a todas as parcelas automaticamente. Ao remover um anexo, ele some apenas da parcela em que foi removido — as outras continuam com o comprovante intacto.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.8.10',
    date: '05 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Veja todas as OS pausadas em qualquer data e retome com 1 clique',
        description: 'Agora você consegue ver todas as OS pausadas em qualquer mês ou ano sem precisar voltar pela agenda. Use o botão "OS Pausadas" no topo da agenda para abrir a lista completa, busque pelo cliente ou número da OS e retome quando quiser. Ao retomar uma OS antiga, ela passa a aparecer tanto na data original (preservando o histórico) quanto na agenda do dia atual, com um destaque visual para você não confundir.',
        category: 'recurso',
      },
      {
        title: 'Linha do tempo completa em cada OS',
        description: 'No detalhe de cada OS você passa a ver a linha do tempo completa: quando começou a obra, quando foi pausada, quando foi retomada e quando foi finalizada. Útil para auditoria e para acompanhar o progresso de obras longas.',
        category: 'recurso',
      },
      {
        title: 'Múltiplos comprovantes em uma transação financeira',
        description: 'Ao registrar uma transação financeira você passa a poder anexar várias fotos e PDFs (nota fiscal, recibo, foto do produto) em vez de só um arquivo. Também é possível adicionar ou remover anexos depois, ao editar a transação.',
        category: 'recurso',
      },
      {
        title: 'Parcelas de cartão aparecem no mês correto em Movimentações',
        description: 'Despesas parceladas no cartão de crédito apareciam com a numeração e o mês trocados na lista de Movimentações. Agora a parcela aparece no mês da fatura correspondente, com indicação clara de que é uma despesa de cartão. Ao passar o mouse, você vê a data original da compra.',
        category: 'correcao',
      },
      {
        title: 'Atualizações chegam automaticamente sem precisar limpar cache',
        description: 'Algumas instalações ficavam com versões antigas do app armazenadas e exigiam limpeza manual de cache toda vez que saía uma atualização. A partir desta versão, qualquer atualização nova é baixada e ativada automaticamente quando o app é aberto, sem nenhuma ação sua.',
        category: 'correcao',
      },
      {
        title: 'Modal de edição de conta a pagar agora rola em telas pequenas',
        description: 'Ao editar uma conta a pagar ou a receber em telas menores (celular, tablet, notebook compacto), o conteúdo do modal cortava o botão Salvar. Agora o miolo do modal rola e os botões Cancelar e Salvar ficam sempre visíveis.',
        category: 'melhoria',
      },
      {
        title: 'Tela de login mais resistente a travamentos',
        description: 'Reforçamos de vez a tela de login para eliminar o problema do carregamento infinito em situações específicas (login em outra aba, troca rápida de usuário, conexão lenta). Agora o sistema descarta dados de carregamento que ficaram pra trás e libera a tela em até 5 segundos mesmo se algum serviço externo demorar.',
        category: 'correcao',
      },
      {
        title: 'Ícone do app aparece corretamente em todos os navegadores',
        description: 'Em alguns navegadores e instalações, o ícone (favicon) do Dominex não carregava na aba do navegador. Adicionamos referências adicionais para garantir que o ícone apareça em todos os contextos.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.8.9',
    date: '05 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Tela de login não trava mais em carregamento',
        description: 'Para alguns usuários, a tela de login ficava presa no estado de carregamento (com os campos em cinza) e nunca aparecia o formulário. O problema foi corrigido. Também adicionamos uma proteção que garante que a tela sempre saia do carregamento mesmo se ocorrer qualquer falha inesperada no futuro.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.8.8',
    date: '04 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Página inicial mais focada no vídeo',
        description: 'No celular, o vídeo de demonstração agora aparece antes do texto, e o título principal ficou maior e centralizado. No computador, o vídeo passa a ser exibido em um quadro vertical à direita, valorizando a apresentação.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.8.7',
    date: '04 de maio de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Vídeo de demonstração no destaque da página inicial',
        description: 'O destaque da página pública passou a exibir um vídeo de apresentação do Dominex no lugar do mockup ilustrativo. Funciona em celular e computador, com áudio ao dar play.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.8.6',
    date: '04 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Editar funcionário não trava mais ao salvar',
        description: 'Ao editar um funcionário e clicar em Salvar, a tela fechava e o botão ficava carregando para sempre, deixando a página escura. Agora o salvamento conclui imediatamente — a sincronização da foto com o usuário vinculado roda em segundo plano sem prender a tela.',
        category: 'correcao',
      },
      {
        title: 'Texto digitado no funcionário não é mais reiniciado',
        description: 'O formulário de edição de funcionário deixou de ser reiniciado quando uma atualização chega em segundo plano. Você pode digitar tranquilamente sem perder o que estava preenchendo.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.8.5',
    date: '01 de maio de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Edição de leads do painel master unificada',
        description: 'Ao clicar em Editar no detalhe do lead, agora abre a mesma tela usada para criar um novo lead — com todos os campos visíveis, sem duplicação. Antes, dois formulários diferentes podiam ficar fora de sincronia.',
        category: 'melhoria',
      },
      {
        title: 'Não perde mais o que está digitando no lead',
        description: 'A edição de leads no painel master deixou de ser reiniciada quando uma atualização chega em segundo plano. Você pode digitar Observações tranquilamente sem o texto sumir.',
        category: 'correcao',
      },
      {
        title: 'Campo Motivo da perda',
        description: 'Quando a etapa do lead é de perda, aparece um campo dedicado para registrar o motivo. O detalhe do lead também passa a exibir esse motivo logo abaixo das observações.',
        category: 'recurso',
      },
      {
        title: 'Confirmação visível ao salvar lead',
        description: 'Cada salvamento de lead no painel master agora mostra um aviso de sucesso. Em caso de erro, a tela continua aberta para você tentar de novo sem perder o que digitou.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.8.4',
    date: '29 de abril de 2026',
    type: 'patch',
    changes: [
      {
        title: 'CRM admin liberado para vendedores com permissão',
        description: 'Usuários admin não-master com a permissão admin_crm agora veem e gerenciam todas as oportunidades do CRM (leads, etapas e interações), independentemente de estarem ou não atribuídos como responsáveis. Antes a RLS limitava o acesso apenas ao master, deixando a tela vazia.',
        category: 'correcao',
      },
      {
        title: 'White-label não vaza mais entre empresas',
        description: 'O painel do master deixou de carregar branding de outro tenant durante hard refresh — a query de company_settings espera as roles carregarem e ignora dados de tenant para super_admin. Cache passou a ser por usuário, evitando reuso entre contas.',
        category: 'seguranca',
      },
      {
        title: 'Logout limpa branding e tema',
        description: 'Ao sair, as variáveis CSS de white-label, o tema escuro e o cache de queries são reiniciados. A tela de login volta ao branding padrão do Dominex em vez de manter a aparência da empresa anterior.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.8.3',
    date: '29 de abril de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Vendedores admin enxergam o painel administrativo',
        description: 'Usuários admin não-master (vendedores) agora veem a sidebar do painel administrativo filtrada pelas suas permissões em admin_permissions, e são redirecionados para a primeira tela admin disponível ao logar — antes ficavam com sidebar vazia em /perfil.',
        category: 'correcao',
      },
      {
        title: 'Botão Sair fora do menu de perfil',
        description: 'O botão Sair foi movido do dropdown do perfil para um ícone dedicado ao lado do avatar na sidebar (com tooltip e destaque vermelho no hover), tornando o logout um clique mais rápido. Vale para sidebar do tenant e do admin.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.7.0',
    date: '18 de abril de 2026',
    type: 'minor',
    changes: [
      {
        title: 'CRUD de usuários admin com permissões',
        description: 'Nova aba em Configurações do admin para criar, editar permissões e remover usuários do painel administrativo. Permissões granulares por tela (Dashboard, CRM, Empresas, Vendedores, Assinaturas, Financeiro, Configurações, Usuários) e por função (lançamentos, totais, ver todos os vendedores).',
        category: 'recurso',
      },
      {
        title: 'Vendedor vinculado a usuário admin',
        description: 'No formulário de vendedor é possível vincular um usuário admin. Quando vinculado e sem a permissão "ver todos os vendedores", o usuário acessa diretamente o próprio dashboard, sem ver os demais.',
        category: 'recurso',
      },
      {
        title: 'Financeiro admin completo (DRE, gráficos e categorias)',
        description: 'Novo financeiro com filtro de período padronizado, gráfico de pizza por categoria (receitas/despesas), seções dedicadas com mini-stats de Vendas e Renovações, DRE colapsável (Receita Bruta → Impostos → Receita Líquida → OPEX → EBITDA) com exportação HTML, e CRUD de categorias dinâmicas.',
        category: 'recurso',
      },
      {
        title: 'Categorias financeiras admin dinâmicas',
        description: 'O modal de nova movimentação agora usa as categorias cadastradas pelo admin, permitindo personalizar receitas e despesas usadas no DRE e nos gráficos.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.6.0',
    date: '18 de abril de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Dashboard avançado de vendedores',
        description: 'Nova página de detalhes do vendedor com filtro por período, gráficos de desempenho (vendas vs. meta, origem dos clientes, evolução semanal) e estatísticas detalhadas.',
        category: 'recurso',
      },
      {
        title: 'Controle de pagamento de vendedores',
        description: 'Gestão financeira mensal com comparativo lado a lado, edição inline de salário, registro de vales e modal de confirmação que calcula salário + comissão - vales.',
        category: 'recurso',
      },
      {
        title: 'Links de venda com checkout direto',
        description: 'Gerador de links de afiliado com parâmetros de plano, preço, meses promocionais e vendedor. Após cadastro, o usuário é levado direto para o pagamento; se não pagar, ao logar é redirecionado novamente para finalizar.',
        category: 'recurso',
      },
      {
        title: 'Preços personalizados em empresas',
        description: 'Modal de empresa permite definir valor personalizado, com opção de promoção por X meses ou permanente. Após o período, retorna automaticamente ao valor original do plano.',
        category: 'recurso',
      },
      {
        title: 'Limpeza automática ao excluir funcionário',
        description: 'Ao excluir um funcionário, ele agora é removido automaticamente das equipes e das ordens de serviço em que estava vinculado.',
        category: 'melhoria',
      },
      {
        title: 'Limites de plano corrigidos',
        description: 'Plano Master ajustado para 15 usuários. Campo "máx. usuários" passa a refletir o limite real do plano em vez de valores genéricos.',
        category: 'melhoria',
      },
      {
        title: 'Senha aleatória sob demanda',
        description: 'Removido preenchimento automático de senha aleatória nos formulários de criação de empresa/usuário. A senha só é gerada ao clicar em "Gerar".',
        category: 'melhoria',
      },
      {
        title: 'UI alinhada e responsiva no admin',
        description: 'Padronização de altura e espaçamento dos inputs e selects nos modais de empresa, com layout totalmente responsivo no painel administrativo.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.5.23',
    date: '9 de abril de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Controle de cobranças na agenda',
        description: 'Novo toggle na tela de contrato para mostrar ou ocultar as contas a receber na agenda. Cobranças agora aparecem como Tarefas (não como OS).',
        category: 'recurso',
      },
      {
        title: 'Exclusão completa de contrato',
        description: 'Ao excluir um contrato, todas as OSs, transações financeiras, ocorrências e itens são removidos automaticamente. Modal de confirmação exige digitar o nome do contrato.',
        category: 'melhoria',
      },
      {
        title: 'Correção de upload de fotos no celular',
        description: 'Corrigido erro "Load failed" ao enviar fotos durante o preenchimento de OS em dispositivos móveis.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.5.22',
    date: '8 de abril de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Múltiplos responsáveis no contrato',
        description: 'Agora é possível selecionar vários técnicos e/ou equipes como responsáveis ao criar ou editar um contrato. Todos os selecionados recebem as OSs geradas em suas agendas automaticamente.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.5.21',
    date: '8 de abril de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Status "Pausada" para Ordens de Serviço',
        description: 'Novo status que permite ao técnico pausar uma OS em andamento para continuar o preenchimento em outro dia. Disponível na agenda, resumo da OS e na tela de preenchimento do técnico.',
        category: 'recurso',
      },
      {
        title: 'Botão de retomar OS pausada',
        description: 'OSs pausadas exibem botão para retomar o atendimento, voltando ao status "Em Andamento" e permitindo continuar checklists e assinaturas.',
        category: 'recurso',
      },
      {
        title: 'Filtro por status "Pausada" na agenda',
        description: 'Adicionado o filtro "Pausada" nos filtros de status da agenda para facilitar a visualização de OSs que precisam ser retomadas.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.5.20',
    date: '7 de abril de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Correção do filtro "Este ano" no financeiro',
        description: 'O filtro anual agora inclui datas futuras até o final do ano, corrigindo o cálculo de totais pendentes.',
        category: 'correcao',
      },
      {
        title: 'Recorrência anual em tarefas e OSs',
        description: 'Adicionada opção de recorrência anual na criação de tarefas e ordens de serviço na agenda.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.5.19',
    date: '7 de abril de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Aba de Tarefas no perfil do cliente',
        description: 'Agora é possível criar e visualizar tarefas diretamente pelo perfil do cliente, já vinculadas automaticamente.',
        category: 'recurso',
      },
      {
        title: 'Editar e excluir contas a receber no contrato',
        description: 'Adicionados botões de editar, excluir e marcar como pago nas contas a receber dentro do detalhe do contrato, com opção de edição em lote.',
        category: 'recurso',
      },
      {
        title: 'Paginação no financeiro',
        description: 'Lista de contas a pagar e receber agora possui paginação para melhor navegação.',
        category: 'melhoria',
      },
      {
        title: 'Responsividade da tela de contratos',
        description: 'Tela de detalhe do contrato agora é 100% responsiva em dispositivos móveis.',
        category: 'melhoria',
      },
      {
        title: 'Correção de datas com fuso horário',
        description: 'Corrigido bug onde datas de vencimento apareciam um dia antes do correto (ex: dia 15 exibido como 14).',
        category: 'correcao',
      },
      {
        title: 'Filtro de datas no financeiro',
        description: 'Filtro de período agora filtra corretamente por data de vencimento.',
        category: 'correcao',
      },
      {
        title: 'Upload de foto de funcionário',
        description: 'Corrigido erro ao anexar foto na criação do perfil do funcionário.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.5.18',
    date: '7 de abril de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Selecionar todos os equipamentos na OS',
        description: 'Adicionado botão "Selecionar todos" na etapa de equipamentos ao criar ou editar uma Ordem de Serviço.',
        category: 'recurso',
      },
      {
        title: 'Indicador visual de OS concluída na agenda',
        description: 'Ordens de Serviço finalizadas agora exibem ícone de check e opacidade reduzida nos cards da agenda para fácil identificação.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.5.17',
    date: '4 de abril de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Salvamento automático nas configurações',
        description: 'Os dados da empresa agora são salvos automaticamente ao alterar qualquer campo, sem necessidade de clicar em botão.',
        category: 'melhoria',
      },
      {
        title: 'Cabeçalho White Label nos documentos',
        description: 'Recibos e extratos de funcionários agora utilizam o mesmo cabeçalho personalizado do relatório de OS quando a empresa possui White Label ativo.',
        category: 'recurso',
      },
      {
        title: 'Detalhamento de pagamento no extrato',
        description: 'A linha de pagamento no extrato do funcionário agora exibe o detalhamento completo (salário, bônus, vales, faltas) expandido por padrão, com botão para gerar recibo.',
        category: 'melhoria',
      },
      {
        title: 'Correção de visibilidade nos documentos',
        description: 'Corrigido bug onde o endereço aparecia nos documentos gerados mesmo com a opção "Exibir em documentos" desativada nas configurações.',
        category: 'correcao',
      },
      {
        title: 'Preview de tema escuro corrigido',
        description: 'O preview do tema escuro nas configurações de aparência agora utiliza as cores reais do sistema.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.5.15',
    date: '4 de abril de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Pagamento de funcionário redesenhado',
        description: 'Novo modal de pagamento com resumo financeiro completo (salário, bônus, faltas), campo editável para escolher quanto descontar dos vales e seleção da conta financeira para débito.',
        category: 'recurso',
      },
      {
        title: 'Reset automático de saldo após pagamento',
        description: 'Ao confirmar o pagamento, o sistema registra o pagamento, faz um ajuste automático para resetar o saldo ao salário base e relança eventuais vales não descontados.',
        category: 'melhoria',
      },
      {
        title: 'Integração financeira no pagamento',
        description: 'O pagamento de funcionário agora registra a saída diretamente na conta bancária/caixa selecionada, mantendo o saldo atualizado.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.5.14',
    date: '26 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Texto preservado em perguntas combinadas',
        description: 'Corrigido bug onde o envio de foto em perguntas com múltiplos tipos de resposta (foto + texto) apagava o texto já digitado pelo técnico.',
        category: 'correcao',
      },
      {
        title: 'Categoria e marca no cabeçalho dos checklists',
        description: 'O cabeçalho de cada equipamento nos checklists agora exibe badge colorido da categoria, marca/modelo e localização — tanto na visão do técnico, link público e relatório PDF.',
        category: 'melhoria',
      },
      {
        title: 'Equipamentos com accordion no link público',
        description: 'Quando a OS tem mais de 3 equipamentos, a lista é exibida dentro de um accordion fechado por padrão. Agora também mostra foto clicável, categoria, marca e local.',
        category: 'melhoria',
      },
      {
        title: 'Ordenação correta dos checklists',
        description: 'As respostas dos checklists no link público e na visualização interna agora respeitam a ordem de posição configurada no template.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.5.13',
    date: '24 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Financeiro como seção no menu',
        description: 'O módulo financeiro agora é uma seção expansível no menu lateral (como Operacional e Gestão), com cada sub-área (Visão Geral, Movimentações, Contas, Caixas e Bancos, Categorias, DRE) acessível por rota própria.',
        category: 'melhoria',
      },
      {
        title: 'Títulos individuais por página financeira',
        description: 'Cada sub-página do financeiro agora exibe título e descrição próprios no cabeçalho e na aba do navegador, facilitando a identificação.',
        category: 'melhoria',
      },
      {
        title: 'Remoção da forma de pagamento',
        description: 'Campo "Forma de Pagamento" removido do formulário de transação. A informação relevante agora é apenas a conta bancária/caixa utilizada.',
        category: 'melhoria',
      },
      {
        title: 'Coluna "Conta" nas movimentações',
        description: 'A listagem de transações agora exibe a conta bancária/caixa associada com cor e ícone, substituindo a antiga coluna de pagamento.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.5.12',
    date: '24 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Contas bancárias e centros de custo',
        description: 'Nova aba "Caixas e Bancos" no financeiro para cadastrar contas (caixa, banco, cartão), acompanhar saldo individual por conta e realizar transferências internas entre contas.',
        category: 'recurso',
      },
      {
        title: 'Categorias com drag & drop',
        description: 'As categorias financeiras agora podem ser reordenadas via arrastar e soltar, com ícones de editar/excluir visíveis apenas ao passar o mouse.',
        category: 'melhoria',
      },
      {
        title: 'Preferências do formulário financeiro',
        description: 'O formulário de nova transação agora lembra automaticamente a última forma de pagamento e a última conta utilizada.',
        category: 'melhoria',
      },
      {
        title: 'Centralização de movimentações',
        description: 'As abas separadas de Receitas e Despesas foram unificadas na aba Movimentações com filtro integrado por tipo.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.5.11',
    date: '24 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Parcelamento de transações',
        description: 'Ao criar uma receita ou despesa, agora é possível parcelar em N vezes. O sistema gera automaticamente as parcelas com vencimentos mensais e indicação visual (ex: 2/6).',
        category: 'recurso',
      },
      {
        title: 'Upload de comprovantes',
        description: 'Transações financeiras agora permitem anexar comprovantes e notas fiscais (imagens ou PDF). Comprovantes ficam visíveis na listagem com ícone clicável.',
        category: 'recurso',
      },
      {
        title: 'Método de pagamento',
        description: 'Novo campo para registrar a forma de pagamento (PIX, boleto, cartão de crédito/débito, dinheiro, transferência) com filtro na listagem.',
        category: 'recurso',
      },
      {
        title: 'Exportação CSV com filtros',
        description: 'Transações financeiras agora podem ser exportadas em CSV respeitando os filtros ativos (busca, categoria, status, método de pagamento).',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.5.10',
    date: '24 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Gráfico de fluxo de caixa mensal',
        description: 'A visão geral do financeiro agora inclui um gráfico de barras com entradas vs saídas por mês, facilitando a análise de tendências.',
        category: 'recurso',
      },
      {
        title: 'Máscara monetária no valor',
        description: 'O campo de valor nas transações financeiras agora usa máscara automática no formato R$ (ex: 1.234,56) ao invés de input numérico simples.',
        category: 'melhoria',
      },
      {
        title: 'Campo de observações nas transações',
        description: 'Adicionado campo de notas/observações no formulário de criação e edição de transações financeiras.',
        category: 'melhoria',
      },
      {
        title: 'Filtros avançados na listagem',
        description: 'Listagem de transações agora conta com filtros por categoria e status (pago/pendente) além da busca textual.',
        category: 'melhoria',
      },
      {
        title: 'Cards clicáveis A Pagar / A Receber',
        description: 'Cards de resumo "A Pagar" e "A Receber" na visão geral agora são clicáveis e direcionam para a aba de contas.',
        category: 'melhoria',
      },
      {
        title: 'Categorias financeiras padrão por empresa',
        description: 'Toda nova empresa já recebe categorias financeiras padrão personalizáveis, com "Impostos e Taxas" fixa e integrada ao DRE como deduções.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.5.9',
    date: '23 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Correção de erro ao abrir OS pelo técnico',
        description: 'Corrigido erro "a is not a function" que impedia a abertura da OS em alguns cenários, causado por dados de checklist retornados em formato inesperado.',
        category: 'correcao',
      },
      {
        title: 'Correção de respostas duplicadas entre equipamentos',
        description: 'Respostas de checklist agora são filtradas corretamente por template, evitando que respostas de um equipamento apareçam em outro.',
        category: 'correcao',
      },
      {
        title: 'Fotos clicáveis em tela cheia no link público',
        description: 'Fotos de respostas de checklists e fotos da OS no link de acompanhamento do cliente agora podem ser ampliadas ao clicar.',
        category: 'melhoria',
      },
      {
        title: 'Foto e dados do cliente no link público',
        description: 'O card de cliente no link de acompanhamento agora exibe a foto do cliente (clicável para ampliar) ao lado do nome.',
        category: 'melhoria',
      },
      {
        title: 'Técnico identificado no check-in público',
        description: 'A seção de check-in no link de acompanhamento do cliente agora mostra nome e foto do técnico responsável.',
        category: 'melhoria',
      },
      {
        title: 'Edição e remoção de respostas e fotos',
        description: 'Técnicos agora podem editar respostas já dadas (ícone de lápis) e remover fotos adicionadas a perguntas do checklist.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.5.8',
    date: '23 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Exclusão de OS recorrentes',
        description: 'Ao excluir uma OS que pertence a um grupo de recorrência, o sistema pergunta se deseja excluir apenas aquela ou todas as OS da recorrência.',
        category: 'recurso',
      },
      {
        title: 'Permissão para reabrir OS',
        description: 'Nova permissão "Reabrir OS" (fn:reopen_os) na categoria Serviços. Usuários com essa permissão podem reabrir OS concluídas para edição dos campos preenchidos.',
        category: 'recurso',
      },
      {
        title: 'Botão de reabrir na agenda',
        description: 'No resumo lateral da agenda, OS concluídas exibem o botão "Reabrir OS" para usuários com a permissão correspondente.',
        category: 'melhoria',
      },
      {
        title: 'Assinatura com fundo branco no tema escuro',
        description: 'O campo de assinatura agora mantém fundo branco e traço preto independentemente do tema do usuário, garantindo legibilidade.',
        category: 'correcao',
      },
      {
        title: 'Botão finalizar OS reposicionado',
        description: 'O botão "Finalizar OS" agora aparece ao final do formulário, após as assinaturas obrigatórias, em vez de ficar fixo no rodapé.',
        category: 'melhoria',
      },
      {
        title: 'Recorrência ao criar OS e tarefas',
        description: 'Ao criar uma nova OS ou tarefa, é possível ativar recorrência (diária, semanal, quinzenal, mensal ou personalizada) para gerar automaticamente eventos futuros.',
        category: 'recurso',
      },
      {
        title: 'Propagação de datas em contratos',
        description: 'Ao editar a data de uma OS de contrato, o sistema pergunta se deseja alterar apenas aquela ou todas as ocorrências futuras da recorrência.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.5.7',
    date: '23 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Sincronização de equipes com OSs',
        description: 'Ao adicionar ou remover membros de uma equipe, todas as OSs vinculadas à equipe são atualizadas automaticamente, garantindo que apenas membros ativos vejam as ordens de serviço.',
        category: 'recurso',
      },
      {
        title: 'Visibilidade de OS para técnicos em contratos',
        description: 'OSs geradas por contratos agora criam assignees automaticamente, permitindo que técnicos e equipes vejam as OS mesmo sem perfil "interno".',
        category: 'correcao',
      },
      {
        title: 'Check-in em OS agendadas',
        description: 'Técnicos agora podem fazer check-in e iniciar deslocamento em ordens de serviço com status "Agendada".',
        category: 'correcao',
      },
      {
        title: 'Checklists em accordion na OS do técnico',
        description: 'O preenchimento da OS exibe checklists por equipamento em formato de accordion com indicador visual de conclusão, foto e local do equipamento.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.5.6',
    date: '21 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Checkout de renovação direto',
        description: 'Ao clicar em "Pagar agora" com assinatura ativa, o checkout pula a seleção de plano e vai direto para o pagamento.',
        category: 'melhoria',
      },
      {
        title: 'Busca inteligente com espaços',
        description: 'Todos os campos de pesquisa do sistema agora tratam espaços extras e permitem buscar termos concatenados (ex: "daluz" encontra "da luz").',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.5.5',
    date: '21 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Foto do cliente e técnico na OS',
        description: 'O relatório da OS agora exibe a foto do cliente ao lado dos dados e a foto/nome do técnico nas seções de check-in e check-out.',
        category: 'melhoria',
      },
      {
        title: 'Branding Dominex fora do relatório',
        description: 'O logo e site da Dominex agora aparecem abaixo dos botões de ação, fora do corpo do relatório, para uma apresentação mais limpa.',
        category: 'melhoria',
      },
      {
        title: 'Cor personalizada do fundo do logo',
        description: 'Na personalização do cabeçalho da OS, agora é possível escolher a cor de fundo atrás do logo ao invés de apenas branco.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.5.4',
    date: '21 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Resumo do orçamento sem módulo de precificação',
        description: 'O resumo financeiro do orçamento agora aparece para todos os planos, exibindo subtotais de serviços, materiais, desconto e total. O detalhamento de BDI permanece exclusivo do módulo de Precificação Avançada.',
        category: 'melhoria',
      },
      {
        title: 'Materiais manuais no orçamento',
        description: 'Agora é possível adicionar materiais digitando o nome livremente, sem necessidade de cadastrar previamente no estoque.',
        category: 'recurso',
      },
      {
        title: 'White Label — imagem social personalizada',
        description: 'Ao compartilhar links de propostas no WhatsApp ou Instagram, a imagem de pré-visualização usa o logo da empresa ao invés do logo padrão quando White Label está ativo.',
        category: 'recurso',
      },
      {
        title: 'Download de fotos no relatório do serviço',
        description: 'Adicionado botão de download ao visualizar fotos no relatório de OS, disponível no desktop e mobile.',
        category: 'melhoria',
      },
      {
        title: 'Custos dos serviços — seleção automática',
        description: 'A aba de custos dos serviços agora abre com o primeiro tipo de serviço já selecionado automaticamente.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.5.3',
    date: '21 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Sistema modular de assinatura',
        description: 'Novo sistema de módulos contratáveis (Básico, RH, CRM, NFS-e, Financeiro Avançado, Precificação, Portal do Cliente, White Label) com planos pré-montados e personalizado.',
        category: 'recurso',
      },
      {
        title: 'Feature gating por módulo',
        description: 'Telas e funcionalidades habilitadas/desabilitadas conforme módulos contratados, com modal de upsell ao acessar recurso não contratado.',
        category: 'recurso',
      },
      {
        title: 'Checkout modular',
        description: 'Checkout reformulado com planos pré-montados (Essencial, Avançado, Master) ou montagem personalizada com cálculo automático.',
        category: 'recurso',
      },
      {
        title: 'Gating financeiro e precificação',
        description: 'Abas de DRE e Contas exigem Financeiro Avançado. BDI, custos globais e precificação exigem Precificação Avançada.',
        category: 'melhoria',
      },
      {
        title: 'Gating de CRM, RH e Portal do Cliente',
        description: 'Menu, rotas e botões de CRM, Funcionários e Portal do Cliente ocultados quando o módulo não está ativo.',
        category: 'melhoria',
      },
      {
        title: 'Correção do PDF de relatório de OS',
        description: 'Corrigido problema que gerava PDFs com páginas em branco ao finalizar uma OS.',
        category: 'correcao',
      },
      {
        title: 'Correção na conversão de orçamento em OS',
        description: 'Removido campo inexistente do payload de criação de OS a partir de orçamento aprovado.',
        category: 'correcao',
      },
      {
        title: 'Correção de títulos duplicados em Orçamentos',
        description: 'Removida duplicação de título e ícone na tela de orçamentos sem módulo de precificação.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.5.12',
    date: '19 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Permissão de financeiro do cliente',
        description: 'Nova permissão "Ver Financeiro do Cliente" controla a visibilidade da aba financeira na ficha do cliente.',
        category: 'recurso',
      },
      {
        title: 'Correção ao salvar White Label no mobile',
        description: 'Corrigido erro "Cannot coerce to single JSON object" ao salvar configurações de white label pelo celular.',
        category: 'correcao',
      },
      {
        title: 'Soft delete de checklists',
        description: 'Checklists agora são desativados em vez de excluídos, preservando o histórico de OS vinculadas.',
        category: 'melhoria',
      },
      {
        title: 'Scroll no modal de cargos',
        description: 'Corrigido o scroll vertical no modal de configuração de cargos em dispositivos móveis.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.5.11',
    date: '19 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Exclusão de checklists com mensagem tratada',
        description: 'Erros de vínculo ao tentar excluir checklists agora são interpretados corretamente e exibidos com mensagem amigável em português.',
        category: 'correcao',
      },
      {
        title: 'Leitura mais robusta de erros do banco',
        description: 'O sistema agora considera detalhes adicionais do erro técnico para mapear melhor constraints e evitar mensagens cruas na interface.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.5.10',
    date: '16 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Múltiplos responsáveis em OS e Tarefas',
        description: 'Agora é possível atribuir vários técnicos e equipes a uma OS ou tarefa usando a nova seleção múltipla.',
        category: 'recurso',
      },
      {
        title: 'Recorrência personalizada',
        description: 'Adicionada opção "Personalizado" na recorrência de tarefas, permitindo escolher dias específicos da semana.',
        category: 'recurso',
      },
      {
        title: 'Diferenciação visual OS vs Tarefas',
        description: 'Cards de tarefas na agenda agora exibem borda roxa e ícone distinto para fácil identificação.',
        category: 'melhoria',
      },
      {
        title: 'Filtro de agenda por perfil',
        description: 'Técnicos veem apenas suas OS/tarefas atribuídas, enquanto gestores e admins veem toda a agenda.',
        category: 'melhoria',
      },
      {
        title: 'Edição de OS em etapas',
        description: 'O modal de edição de OS agora segue o mesmo fluxo em etapas da criação (Cliente, Equipamento, Detalhes).',
        category: 'melhoria',
      },
      {
        title: 'Validação de rascunhos aprimorada',
        description: 'O modal de "rascunho encontrado" não aparece mais quando nenhum dado foi preenchido.',
        category: 'correcao',
      },
      {
        title: 'Responsáveis expandidos',
        description: 'Qualquer usuário da empresa pode ser atribuído como responsável, não apenas técnicos.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.5.9',
    date: '16 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Dashboard otimizado com 3 KPIs',
        description: 'Removidos os cards "Clientes Ativos" e "Em Campo Agora" para dar mais espaço aos KPIs principais (OS Abertas, Taxa de Conclusão e Faturamento).',
        category: 'melhoria',
      },
      {
        title: 'Técnicos em campo no gráfico de equipe',
        description: 'A informação de técnicos ativos em campo agora aparece no canto inferior do card "Desempenho da Equipe" com indicador pulsante em tempo real.',
        category: 'melhoria',
      },
      {
        title: 'Inputs visíveis no teclado mobile',
        description: 'Ao focar em campos dentro de drawers no mobile, o input agora rola automaticamente para o centro da tela, permanecendo sempre visível sobre o teclado.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.5.8',
    date: '16 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Finalizar OS pela agenda',
        description: 'Gestores agora podem finalizar ordens de serviço diretamente pelo resumo da OS na agenda, independentemente do status atual.',
        category: 'recurso',
      },
      {
        title: 'Selecionar todos os equipamentos',
        description: 'Opção "Selecionar todos" adicionada nos seletores de equipamentos ao criar OS, contratos e outros formulários.',
        category: 'melhoria',
      },
      {
        title: 'Equipamentos do Contrato com paginação',
        description: 'A seção de itens do contrato foi renomeada para "Equipamentos do Contrato" e agora exibe os equipamentos com paginação (5 por página).',
        category: 'melhoria',
      },
      {
        title: 'Foto nos recursos de custos globais',
        description: 'Agora é possível adicionar uma foto opcional ao cadastrar veículos, ferramentas, EPIs e outros recursos globais.',
        category: 'recurso',
      },
      {
        title: 'Custos completos no orçamento',
        description: 'Ao inserir um serviço no orçamento, agora são puxados também os custos de recursos vinculados (veículos, ferramentas, EPIs) e brindes configurados.',
        category: 'correcao',
      },
      {
        title: 'Calculadora de depreciação corrigida',
        description: 'Os campos da calculadora de depreciação agora aceitam formato brasileiro (200.000) e exibem o valor interpretado para confirmação.',
        category: 'correcao',
      },
      {
        title: 'Cards responsivos em custos',
        description: 'Os cards de custos globais e custos dos serviços agora se ajustam melhor em telas menores, exibindo 1 ou 2 por linha conforme o espaço disponível.',
        category: 'melhoria',
      },
      {
        title: 'Mensagens de erro em português',
        description: 'Erros do sistema como violações de chave estrangeira e campos calculados agora exibem mensagens claras em português do Brasil.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.5.7',
    date: '15 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Fotos de técnicos nos cards da agenda',
        description: 'Os cards de OS na agenda agora exibem os avatares dos técnicos e membros de equipe atribuídos. O resumo da OS também mostra a seção "Responsáveis" com fotos.',
        category: 'recurso',
      },
      {
        title: 'Upload de foto e seletor de ícone para equipes',
        description: 'Ao criar ou editar uma equipe, é possível enviar uma foto personalizada ou escolher entre 17 ícones temáticos. O visual agora usa fundo saturado com ícone branco.',
        category: 'recurso',
      },
      {
        title: 'Logo corrigido no modo escuro (checkout e mobile)',
        description: 'O logo no checkout e no header mobile agora usa a versão verde horizontal quando o tema escuro está ativo, consistente com o sidebar.',
        category: 'correcao',
      },
      {
        title: 'Dashboard responsivo para telas menores',
        description: 'KPIs adaptados com grid progressivo (2→3→5 colunas), seletor de período padrão (DateRangeFilter), títulos centralizados no mobile e cards sem overflow.',
        category: 'melhoria',
      },
      {
        title: 'Coluna "Criador" na lista de OS',
        description: 'Nova coluna com avatar do usuário que criou a OS, com nome exibido no hover.',
        category: 'melhoria',
      },
      {
        title: 'Combobox com busca nos selects de OS',
        description: 'Os campos de técnico/equipe e tipo de serviço no formulário de OS agora são pesquisáveis, com avatares e cores inline.',
        category: 'melhoria',
      },
      {
        title: 'Mapas com tema escuro automático',
        description: 'Os mapas agora detectam automaticamente o tema do sistema e aplicam tiles escuros quando o modo noturno está ativo.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.5.6',
    date: '13 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Atalhos de teclado configuráveis',
        description: 'Nova aba "Atalhos" nas Configurações com navegação rápida via Shift + letra (ex: Shift+D para Dashboard, Shift+O para OS). Atalhos podem ser ativados/desativados.',
        category: 'recurso',
      },
      {
        title: 'Títulos dinâmicos na aba do navegador',
        description: 'O título da aba do navegador agora reflete a tela atual (ex: "Dashboard | Dominex", "Clientes | Dominex").',
        category: 'melhoria',
      },
      {
        title: 'Novo favicon e logo atualizado',
        description: 'Favicon atualizado para o ícone verde da Dominex. Logo no login e cadastro agora usa a versão horizontal verde, igual ao header da landing page.',
        category: 'melhoria',
      },
      {
        title: 'Origem automática no cadastro',
        description: 'A etapa de origem no cadastro é pulada automaticamente, registrando "Site/Google" por padrão. Parâmetros de URL (?origem=...) sobrescrevem o valor.',
        category: 'melhoria',
      },
      {
        title: 'Botão "Criar Conta" na landing page',
        description: 'O botão "Agendar Demo" no header da landing page foi alterado para "Criar Conta" com link direto ao cadastro.',
        category: 'melhoria',
      },
      {
        title: 'Skeleton loading no login',
        description: 'Tela de login agora exibe skeletons animados enquanto o estado de autenticação carrega, em vez de um spinner simples.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.5.5',
    date: '12 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Colunas ordenáveis na lista de equipamentos',
        description: 'A tabela de equipamentos agora permite ordenar por nome, cliente, categoria e status clicando nos cabeçalhos das colunas.',
        category: 'melhoria',
      },
      {
        title: 'Seleção de cliente com busca (Combobox)',
        description: 'Os campos de seleção de cliente em OS, Equipamentos, CRM e PMOC agora possuem busca integrada, facilitando encontrar clientes pelo nome, documento ou e-mail.',
        category: 'melhoria',
      },
      {
        title: 'Correção de scroll em selects dentro de modais',
        description: 'Corrigido problema onde a lista de opções do select de cliente não permitia rolar verticalmente em dispositivos móveis dentro de modais e drawers.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.5.4',
    date: '12 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Correção de upload de anexos em equipamentos',
        description: 'Corrigido erro "Invalid key" ao anexar arquivos com caracteres especiais ou acentos no nome (ex: imagens do WhatsApp). Os nomes são agora sanitizados automaticamente.',
        category: 'correcao',
      },
      {
        title: 'Persistência da foto ao criar/editar equipamento',
        description: 'Corrigido problema onde a foto selecionada desaparecia durante o cadastro ou edição do equipamento. A imagem agora é mantida corretamente até o envio do formulário.',
        category: 'correcao',
      },
      {
        title: 'Padronização de caminhos de storage',
        description: 'Criado utilitário centralizado para geração de caminhos seguros no storage, eliminando falhas com nomes de arquivo problemáticos em todo o sistema.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.5.3',
    date: '10 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Error Boundary global',
        description: 'Adicionada proteção contra tela branca: quando ocorre um erro inesperado, o sistema exibe uma mensagem amigável com botão para recarregar ao invés de travar completamente.',
        category: 'melhoria',
      },
      {
        title: 'Correção de tela branca ao abrir diálogos',
        description: 'Corrigido problema que podia causar tela em branco ao abrir formulários como "Novo Cliente". Ajustada compatibilidade com Radix UI e importação de ícones.',
        category: 'correcao',
      },
      {
        title: 'Feriados na agenda com melhor contraste',
        description: 'Os feriados na agenda agora usam fundo escuro com texto branco e ícone de estrela para melhor legibilidade. Adicionado item "Feriado" na legenda.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.5.2',
    date: '09 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Feriados nacionais e municipais na agenda',
        description: 'A agenda exibe automaticamente feriados nacionais e municipais (baseados na cidade/UF da empresa). Configurável em Usabilidade > Agenda.',
        category: 'recurso',
      },
      {
        title: 'Base da empresa no mapa ao vivo',
        description: 'O mapa ao vivo agora exibe a localização da sede da empresa com um marcador distinto, calculado a partir do endereço cadastrado.',
        category: 'recurso',
      },
      {
        title: 'Tooltips persistentes no mapa',
        description: 'Ao clicar em um ponto no mapa ao vivo, o popup permanece fixo até o usuário fechar. Hover continua mostrando preview rápido.',
        category: 'melhoria',
      },
      {
        title: 'Ordenação por colunas em todas as tabelas restantes',
        description: 'Adicionada ordenação por colunas em Checklists, Detalhe do Cliente, Detalhe do Equipamento, Detalhe do Contrato, Tipos de Serviço e Extrato de Funcionários.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.5.0',
    date: '09 de março de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Tela dedicada de Ponto Eletrônico',
        description: 'Nova tela "Ponto Eletrônico" no menu Operacional, exclusiva para o usuário registrar seu ponto. Acessível automaticamente por qualquer usuário vinculado a um funcionário, sem necessidade de permissão específica.',
        category: 'recurso',
      },
      {
        title: 'Controle de Ponto na tela de Funcionários',
        description: 'A aba "Controle de Ponto" com todas as subabas administrativas (Hoje, Histórico, Relatórios, Configurações) agora fica dentro da tela Funcionários, visível apenas para quem tem permissão de gestão.',
        category: 'recurso',
      },
      {
        title: 'Filtro de data padrão no Histórico de Ponto',
        description: 'O histórico de ponto agora utiliza o componente DateRangeFilter padrão do sistema, com preset "Este mês" por padrão, mantendo consistência visual com Dashboard e Financeiro.',
        category: 'melhoria',
      },
      {
        title: 'Botão de visualizar detalhes no Histórico',
        description: 'Adicionado botão de visualização na coluna de ações do histórico de ponto, abrindo o mesmo modal de detalhes disponível na aba "Hoje".',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.4.20',
    date: '09 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Correção do botão de ação após jornada concluída',
        description: 'Corrigido bug que exibia o botão "Iniciar Intervalo" mesmo após a jornada ser concluída. Agora nenhum botão de ação é exibido após o encerramento.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.4.19',
    date: '09 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Vinculação automática de funcionário no registro de ponto',
        description: 'Os registros de ponto agora incluem automaticamente o employee_id do funcionário vinculado ao usuário, garantindo que o histórico apareça corretamente na gestão administrativa.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.4.18',
    date: '09 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Correção de perfil de usuário sem empresa',
        description: 'Corrigido problema onde perfis de usuários vinculados a funcionários não tinham company_id definido, impedindo o registro de ponto.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.4.17',
    date: '09 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Automação de criação de usuário para funcionário',
        description: 'Ao criar um funcionário, o sistema permite criar automaticamente um usuário vinculado com preset de permissões e role, sincronizando e-mail e foto de perfil.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.4.16',
    date: '09 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Sincronia bidirecional de fotos',
        description: 'Fotos de perfil são sincronizadas automaticamente entre o cadastro de funcionário e o perfil de usuário vinculado, em ambas as direções.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.4.15',
    date: '09 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Resolução de conflito de e-mail',
        description: 'Ao vincular funcionário e usuário com e-mails diferentes, o administrador pode escolher qual endereço prevalecerá em ambos os cadastros.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.4.14',
    date: '09 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Dashboard de funcionários aprimorado',
        description: 'Dashboard com métricas de total de funcionários, salário médio, folha mensal e contagem de inativos, com cards visuais e indicadores.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.4.13',
    date: '09 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Extrato financeiro do funcionário',
        description: 'Extrato detalhado com paginação mostrando vales, bônus, faltas e pagamentos, com cálculo automático de saldo acumulado.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.4.12',
    date: '09 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Pagamento mensal de funcionário',
        description: 'Modal de pagamento que calcula automaticamente salário base + bônus - vales - faltas, com seleção de método de pagamento.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.4.11',
    date: '09 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Movimentações financeiras de funcionários',
        description: 'Registro de adiantamentos, bônus, faltas e descontos com histórico completo e atualização automática de saldo.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.4.10',
    date: '09 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Relatório mensal de ponto com calendário visual',
        description: 'Calendário visual colorido no relatório mensal mostrando status de cada dia com gráficos de resumo.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.4.9',
    date: '09 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Exportação de folha de ponto em CSV',
        description: 'Botão de exportação CSV no histórico de ponto com dados de funcionário, data, entrada, saída, trabalhado e saldo.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.4.8',
    date: '09 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Configurações de jornada de trabalho',
        description: 'Painel de configurações com horário padrão, tolerância de atraso, exigência de selfie/geolocalização e raio máximo.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.4.7',
    date: '09 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Escalas individuais por funcionário',
        description: 'Configuração de escala semanal personalizada por funcionário, definindo dias úteis, horários e duração de intervalo.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.4.6',
    date: '09 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Registro manual de ponto pelo admin',
        description: 'Administradores podem registrar pontos manualmente para funcionários com justificativa obrigatória.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.4.5',
    date: '09 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Modal de detalhes do dia',
        description: 'Ao clicar no ícone de visualização de um funcionário, abre modal com timeline de todos os registros do dia, incluindo horário, tipo, localização e foto.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.4.4',
    date: '09 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'KPIs de presença em tempo real',
        description: 'Painel administrativo com contadores em tempo real de presentes, ausentes, em intervalo e jornadas concluídas, atualizado via Realtime.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.4.3',
    date: '09 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Histórico de ponto com filtros',
        description: 'Subaba "Histórico" no controle de ponto com filtros por funcionário, período e status, exibindo saldos acumulados.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.4.2',
    date: '09 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Painel administrativo de ponto por funcionário',
        description: 'Aba "Controle de Ponto" movida para a tela Funcionários, organizando o gerenciamento de ponto por vínculo empregatício.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.4.1',
    date: '08 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Persistência dos dados da empresa',
        description: 'Corrigido salvamento dos campos bairro, complemento e white label nas configurações. Valores vazios agora limpam corretamente no banco de dados.',
        category: 'correcao',
      },
      {
        title: 'Menu topbar alinhado ao sidebar',
        description: 'O menu superior (topbar) agora possui a mesma estrutura do sidebar, com os grupos "Operacional" e "Gestão" e todos os itens idênticos.',
        category: 'correcao',
      },
      {
        title: 'Aba de configurações persistente',
        description: 'Ao trocar entre sidebar e topbar na aba Aparência, a aba ativa das configurações é mantida via URL, sem resetar para "Empresa".',
        category: 'correcao',
      },
      {
        title: 'Loading skeleton nos logos',
        description: 'Adicionado skeleton animado no sidebar, topbar e headers mobile enquanto os dados da empresa carregam, evitando piscadas de logo.',
        category: 'melhoria',
      },
      {
        title: 'Botão único de salvar na empresa',
        description: 'Removido botão separado "Salvar White Label". Todas as configurações da empresa e white label são salvas por um único botão.',
        category: 'melhoria',
      },
      {
        title: 'Remoção de botão duplicado no sidebar',
        description: 'Removido botão duplicado de collapse/expand do sidebar, mantendo apenas o do cabeçalho.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.4.0',
    date: '08 de março de 2026',
    type: 'major',
    changes: [
      {
        title: 'Controle de Ponto Eletrônico',
        description: 'Módulo completo de ponto na aba "Controle de Ponto" dentro de Usuários. Registro via geolocalização + selfie, painel admin com KPIs em tempo real, histórico, relatórios mensais com calendário visual e gráficos, configurações de jornada e exportação CSV.',
        category: 'recurso',
      },
      {
        title: 'Interface Mobile para Técnicos',
        description: 'Tela mobile-first com botão grande por estado (entrada, intervalo, saída), fluxo de 3 etapas (localização → selfie → confirmação), histórico recente e vibração ao confirmar.',
        category: 'recurso',
      },
      {
        title: 'Modais responsivos aprimorados',
        description: 'ResponsiveModal agora suporta footer fixo e max-width customizável. Modais no desktop, drawers no mobile.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.3.0',
    date: '08 de março de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Portal do Cliente (Self-Service)',
        description: 'Página pública acessível via link gerado na tela do cliente. Abertura de chamados, acompanhamento de OS em tempo real e histórico de equipamentos.',
        category: 'recurso',
      },
      {
        title: 'Editar e excluir contratos',
        description: 'Botões de editar e excluir no topo da tela de contrato, com modal de confirmação listando tudo que será apagado (OSs, ocorrências, transações).',
        category: 'recurso',
      },
      {
        title: 'Renovar contrato',
        description: 'Botão de renovação no resumo do contrato que clona as configurações com nova data de início.',
        category: 'recurso',
      },
      {
        title: 'Câmera obrigatória em fotos',
        description: 'Toggle para exigir que a foto seja tirada com a câmera do dispositivo, bloqueando upload da galeria.',
        category: 'recurso',
      },
      {
        title: 'Edição de perguntas por modal',
        description: 'Ao editar uma pergunta do checklist, abre um modal completo ao invés de edição inline.',
        category: 'melhoria',
      },
      {
        title: 'WhatsApp nos contatos do cliente',
        description: 'Botão com ícone oficial do WhatsApp nos responsáveis no local, quando há telefone preenchido.',
        category: 'melhoria',
      },
      {
        title: 'Scrollbar personalizada',
        description: 'Scroll customizado com cor da marca em todas as áreas roláveis do sistema.',
        category: 'melhoria',
      },
      {
        title: 'Paginação padrão de 10 itens',
        description: 'Todas as tabelas paginadas agora exibem 10 itens por padrão.',
        category: 'melhoria',
      },
      {
        title: 'Correção na edição de contrato',
        description: 'Ao clicar em editar contrato, agora os dados reais do contrato são carregados no formulário.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.2.10',
    date: '08 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Contatos do Cliente (Responsável no Local)',
        description: 'Novo campo "Responsável no Local (falar com)" na aba Geral do cliente, com nome, telefone e email corporativo. Modal para adicionar, editar e excluir contatos.',
        category: 'recurso',
      },
      {
        title: 'Remoção do banner de instalação PWA',
        description: 'Removido o toast/banner de instalação do PWA que aparecia ao acessar o sistema.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.2.9',
    date: '08 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Correção do gerenciamento de sessões',
        description: 'Corrigido o fluxo de login com detecção de sessões ativas. Agora ao logar com sessão ativa em outro dispositivo, o sistema exibe o aviso corretamente antes de prosseguir.',
        category: 'correcao',
      },
      {
        title: 'Desconectar outras sessões',
        description: 'Opção de desconectar todos os outros dispositivos ao fazer login, com encerramento forçado via realtime.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.2.8',
    date: '08 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Mapa do cliente com Google Maps',
        description: 'Embed do Google Maps na aba Geral do cliente, com links diretos para rota no Google Maps e Waze.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.2.7',
    date: '08 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'PWA — Progressive Web App',
        description: 'Sistema transformado em PWA instalável com suporte offline, cache inteligente (Workbox) e indicador de status de conexão.',
        category: 'recurso',
      },
      {
        title: 'Botão de limpar cache no rodapé',
        description: 'Ícone de refresh no rodapé que limpa cache, service workers e faz hard reload do sistema.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.2.6',
    date: '08 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Monitoramento de sessões ativas',
        description: 'Tabela de sessões ativas com detecção de login simultâneo, device info e último acesso. Forced logout em tempo real via Supabase Realtime.',
        category: 'seguranca',
      },
    ],
  },
  {
    version: '1.2.5',
    date: '08 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Módulo de Funcionários',
        description: 'CRUD completo de funcionários com foto, CPF, cargo, salário, Pix e endereço. Dashboard com métricas e extrato financeiro individual.',
        category: 'recurso',
      },
      {
        title: 'Movimentações de Funcionários',
        description: 'Registro de adiantamentos, pagamentos e descontos com cálculo automático de saldo e histórico completo.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.2.4',
    date: '08 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Rastreamento de Técnicos em tempo real',
        description: 'Mapa ao vivo com localização dos técnicos em campo, atualizado em tempo real via geolocalização.',
        category: 'recurso',
      },
      {
        title: 'Distância do técnico ao cliente',
        description: 'Badge com distância estimada entre técnico e endereço do cliente na criação/edição de OS.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.2.3',
    date: '08 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Equipes de Técnicos',
        description: 'Criação e gestão de equipes com membros, cores e atribuição de OS por equipe.',
        category: 'recurso',
      },
      {
        title: 'SLA por tipo de serviço',
        description: 'Configuração de prazo máximo (em horas) para atendimento por tipo de serviço, com indicador visual de SLA na agenda.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.2.2',
    date: '08 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Status de OS personalizáveis',
        description: 'Gerenciador de status com cores, posição e campos obrigatórios por status. Status padrão configurável.',
        category: 'recurso',
      },
      {
        title: 'Campos obrigatórios por status',
        description: 'Configuração de quais campos devem ser preenchidos para que uma OS possa avançar para determinado status.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.2.1',
    date: '08 de março de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Contas a Pagar e Receber',
        description: 'Visão separada de contas a pagar e a receber no módulo financeiro, com filtros de período e status de pagamento.',
        category: 'recurso',
      },
      {
        title: 'Ícones nas categorias financeiras',
        description: 'Seletor de ícones (Lucide) para categorias financeiras, exibidos na listagem e nos gráficos.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.2.0',
    date: '08 de março de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Módulo Financeiro Completo',
        description: 'Redesign do módulo financeiro com navegação lateral (sidebar), visão geral com gráficos, receitas, despesas e DRE.',
        category: 'recurso',
      },
      {
        title: 'Categorias Financeiras',
        description: 'CRUD de categorias para organizar receitas e despesas, com cores e tipos personalizáveis.',
        category: 'recurso',
      },
      {
        title: 'DRE - Demonstrativo de Resultado',
        description: 'Demonstrativo financeiro automático com cálculo de receita bruta, líquida, lucro bruto, OPEX e resultado final (EBITDA).',
        category: 'recurso',
      },
      {
        title: 'Gráficos Financeiros',
        description: 'Gráfico de distribuição por categoria (donut) e evolução receita × despesas ao longo dos meses.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.1.0',
    date: '08 de março de 2026',
    type: 'minor',
    changes: [
      {
        title: 'Sistema de Permissões Granulares',
        description: 'Controle de acesso por telas e funções com chaves de permissão individuais por usuário.',
        category: 'recurso',
      },
      {
        title: 'Gestão de Cargos (Presets)',
        description: 'Criação de cargos com kits de permissões pré-definidos que podem ser atribuídos aos usuários.',
        category: 'recurso',
      },
      {
        title: 'CRUD completo de Usuários',
        description: 'Interface moderna para criar, editar, ativar/desativar usuários e configurar permissões individuais.',
        category: 'recurso',
      },
      {
        title: 'Criação de usuários via admin',
        description: 'Administradores podem criar usuários diretamente com e-mail e senha, sem necessidade de confirmação por e-mail.',
        category: 'recurso',
      },
      {
        title: 'Menu filtrado por permissões',
        description: 'Itens do menu lateral e da navegação mobile são exibidos dinamicamente conforme as permissões do usuário.',
        category: 'melhoria',
      },
      {
        title: 'Layout mobile do login corrigido',
        description: '"Lembrar-me" e "Esqueci minha senha" agora aparecem em linhas separadas no mobile, evitando sobreposição.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.0.15',
    date: '28 de fevereiro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Contraste de cores em eventos sobrepostos',
        description: 'Eventos do mesmo tipo de serviço sobrepostos na visão semanal agora exibem tons levemente diferentes para melhor diferenciação visual.',
        category: 'melhoria',
      },
      {
        title: 'Cascata vertical ampliada na visão semanal',
        description: 'Aumento do deslocamento vertical entre eventos sobrepostos na visão semanal para melhor legibilidade.',
        category: 'melhoria',
      },
      {
        title: 'Ocultar descrição e detalhes em OS concluída',
        description: 'O relatório de OS finalizada não exibe mais "Descrição do Chamado" e "Detalhes do Serviço", que são visíveis apenas durante o preenchimento.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.0.14',
    date: '28 de fevereiro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Drag & Drop sobre eventos sobrepostos',
        description: 'O reagendamento via arraste agora funciona mesmo ao soltar sobre outro card, calculando o horário pela posição vertical do mouse.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.0.13',
    date: '28 de fevereiro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Eventos lado a lado na visão diária',
        description: 'Quando duas ou mais OS se sobrepõem no horário, elas são exibidas em colunas lado a lado na visão diária da agenda.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.0.12',
    date: '28 de fevereiro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Cascata vertical na visão semanal',
        description: 'Eventos sobrepostos na visão semanal são exibidos em cascata vertical com deslocamento progressivo.',
        category: 'recurso',
      },
      {
        title: 'Drag & Drop na visão semanal',
        description: 'Suporte completo a drag & drop para reagendamento de OS na visão semanal, incluindo sobre cards sobrepostos.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.0.11',
    date: '28 de fevereiro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Duração proporcional nos calendários',
        description: 'Eventos nas visões diária e semanal agora ocupam espaço proporcional à duração configurada da OS.',
        category: 'melhoria',
      },
      {
        title: 'Layout do resumo lateral corrigido',
        description: 'Correção de overflow no painel de resumo da OS na agenda, evitando que textos longos ultrapassem a largura.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.0.10',
    date: '28 de fevereiro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Tipo de serviço no relatório',
        description: 'O nome do tipo de serviço agora aparece na seção "Descrição do Chamado" do relatório da OS.',
        category: 'melhoria',
      },
      {
        title: 'Múltiplos checklists no relatório',
        description: 'O relatório de OS concluída agora exibe respostas de todos os checklists vinculados, não apenas o primeiro.',
        category: 'correcao',
      },
    ],
  },
  {
    version: '1.0.9',
    date: '28 de fevereiro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Auto-preenchimento de cliente em equipamento',
        description: 'Ao criar equipamento pela aba de um cliente, o campo de cliente é preenchido automaticamente.',
        category: 'melhoria',
      },
    ],
  },
  {
    version: '1.0.8',
    date: '28 de fevereiro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Relatório profissional de OS',
        description: 'Relatório completo com layout profissional para OS concluídas, incluindo cabeçalho da empresa, fotos, checklist e assinaturas.',
        category: 'recurso',
      },
      {
        title: 'Exportação para PDF',
        description: 'Download do relatório de OS em PDF formatado para A4 com alta qualidade de impressão.',
        category: 'recurso',
      },
      {
        title: 'Link de compartilhamento',
        description: 'Botão para copiar o link direto do relatório da OS para compartilhamento.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.0.7',
    date: '28 de fevereiro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Execução de OS pelo técnico',
        description: 'Fluxo completo de execução: check-in com geolocalização, preenchimento de formulário dinâmico, fotos antes/durante/depois e check-out.',
        category: 'recurso',
      },
      {
        title: 'Assinatura digital',
        description: 'Captura de assinatura do técnico e do cliente diretamente na tela de execução da OS.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.0.6',
    date: '28 de fevereiro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Formulários dinâmicos (Checklists)',
        description: 'Criação de templates de formulário com perguntas de múltiplos tipos: texto, número, booleano, seleção, foto e assinatura.',
        category: 'recurso',
      },
      {
        title: 'Vinculação de formulários a tipos de serviço',
        description: 'Templates de formulário podem ser associados a tipos de serviço para aplicação automática nas OS.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.0.5',
    date: '28 de fevereiro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'PMOC — Planos e Contratos',
        description: 'Gestão de contratos PMOC com frequência configurável e geração automática de OS de manutenção preventiva.',
        category: 'recurso',
      },
      {
        title: 'Geração automática de OS via PMOC',
        description: 'Edge function para criação automática de ordens de serviço com base nos planos PMOC ativos.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.0.4',
    date: '28 de fevereiro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Módulo Financeiro',
        description: 'Controle de entradas e saídas financeiras vinculadas a clientes e OS, com filtros por período e categoria.',
        category: 'recurso',
      },
      {
        title: 'Módulo de Estoque',
        description: 'Gestão de inventário com controle de quantidade mínima, movimentações e vínculo com OS.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.0.3',
    date: '28 de fevereiro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'CRM — Pipeline de Vendas',
        description: 'Kanban de leads com estágios personalizáveis, registro de interações e conversão para cliente.',
        category: 'recurso',
      },
      {
        title: 'Categorias de Equipamento',
        description: 'Organização de equipamentos por categorias com cores personalizáveis.',
        category: 'recurso',
      },
      {
        title: 'Campos customizados em equipamentos',
        description: 'Configuração de campos adicionais dinâmicos para fichas de equipamento.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.0.2',
    date: '28 de fevereiro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Agenda Técnica Inteligente',
        description: 'Calendário com visões Mês, Semana e Dia, filtros por técnico/cliente/status, drag & drop e Quick Action.',
        category: 'recurso',
      },
      {
        title: 'Tipos de Serviço Configuráveis',
        description: 'Cadastro de tipos de serviço com cores personalizáveis e vinculação com formulários.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.0.1',
    date: '28 de fevereiro de 2026',
    type: 'patch',
    changes: [
      {
        title: 'Sistema de Versionamento e Changelog',
        description: 'Histórico de versões com changelog filtrável por categoria, acessível pelo rodapé do sistema.',
        category: 'melhoria',
      },
      {
        title: 'Background animado no Login',
        description: 'Substituição de imagem estática por animação WebGL DarkVeil nas telas de autenticação.',
        category: 'melhoria',
      },
      {
        title: 'Gestão de Usuários e Perfis',
        description: 'Cadastro de usuários com papéis (admin, gestor, técnico, comercial, financeiro) e gerenciamento de acessos.',
        category: 'recurso',
      },
    ],
  },
  {
    version: '1.0.0',
    date: '28 de fevereiro de 2026',
    type: 'major',
    changes: [
      {
        title: 'Lançamento do Sistema',
        description: 'Versão inicial com estrutura base, autenticação, layout responsivo e navegação principal.',
        category: 'recurso',
      },
      {
        title: 'Módulo de Clientes',
        description: 'Cadastro completo de clientes PF/PJ com endereço, documentos, e detalhamento individual.',
        category: 'recurso',
      },
      {
        title: 'Módulo de Equipamentos',
        description: 'Registro de equipamentos vinculados a clientes com dados técnicos, fotos e anexos.',
        category: 'recurso',
      },
      {
        title: 'Ordens de Serviço',
        description: 'Criação e gestão de OS com tipos (preventiva, corretiva, instalação, visita), status configuráveis e vínculo com clientes e equipamentos.',
        category: 'recurso',
      },
      {
        title: 'Configurações da Empresa',
        description: 'Painel de configuração com dados da empresa, logo e informações de contato exibidas nos relatórios.',
        category: 'recurso',
      },
      {
        title: 'Autenticação e Segurança',
        description: 'Login seguro com confirmação de e-mail, recuperação de senha e controle de acesso baseado em papéis (RLS).',
        category: 'seguranca',
      },
    ],
  },
];

export default function Changelog() {
  const { locale } = useAppLocaleContext();
  const t = MESSAGES[locale].app.settings.changelog;

  const categoryConfig: Record<ChangeCategory, { label: string; icon: LucideIcon; iconClass: string; textClass: string }> = {
    recurso: { label: t.categoryRecurso, icon: CATEGORY_ICONS.recurso, iconClass: 'bg-success', textClass: 'text-success' },
    melhoria: { label: t.categoryMelhoria, icon: CATEGORY_ICONS.melhoria, iconClass: 'bg-info', textClass: 'text-info' },
    correcao: { label: t.categoryCorrecao, icon: CATEGORY_ICONS.correcao, iconClass: 'bg-destructive', textClass: 'text-destructive' },
    seguranca: { label: t.categorySeguranca, icon: CATEGORY_ICONS.seguranca, iconClass: 'bg-secondary', textClass: 'text-secondary-foreground' },
  };

  const filterConfig: { value: ChangeCategory | 'all'; label: string; icon: LucideIcon | null }[] = [
    { value: 'all', label: t.filterAll, icon: null },
    { value: 'recurso', label: t.filterRecurso, icon: Sparkles },
    { value: 'melhoria', label: t.filterMelhoria, icon: Wrench },
    { value: 'correcao', label: t.filterCorrecao, icon: Bug },
    { value: 'seguranca', label: t.filterSeguranca, icon: Shield },
  ];

  const [searchTerm, setSearchTerm] = useState('');
  const [activeFilter, setActiveFilter] = useState<ChangeCategory | 'all'>('all');
  const [expandedVersions, setExpandedVersions] = useState<Set<string>>(new Set([APP_VERSION]));

  const filteredChangelog = useMemo(() => {
    return changelog
      .map((entry) => {
        const filtered = entry.changes.filter((change) => {
          const matchesFilter = activeFilter === 'all' || change.category === activeFilter;
          const matchesSearch = fuzzyIncludesAny([change.title, change.description], searchTerm);
          return matchesFilter && matchesSearch;
        });
        return { ...entry, changes: filtered };
      })
      .filter((entry) => entry.changes.length > 0);
  }, [searchTerm, activeFilter]);

  const totalResults = filteredChangelog.reduce((acc, e) => acc + e.changes.length, 0);

  const toggleVersion = (version: string) => {
    setExpandedVersions((prev) => {
      const next = new Set(prev);
      if (next.has(version)) next.delete(version);
      else next.add(version);
      return next;
    });
  };

  const typeLabel: Record<string, string> = {
    major: 'Lançamento',
    minor: 'Atualização',
    patch: 'Correção',
  };

  const isFiltering = Boolean(searchTerm.trim() || activeFilter !== 'all');

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 py-2 sm:py-4">
      <header className="flex flex-col gap-5 border-b border-border pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Novidades da Dominex</p>
          <h1 className="text-balance text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{t.pageTitle}</h1>
          <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">Recursos, melhorias e correções explicados de forma direta para quem usa a plataforma.</p>
        </div>
        <div className="inline-flex w-fit shrink-0 items-center gap-2 rounded-full border border-border bg-background px-3 py-2 text-xs text-muted-foreground shadow-sm">
          <History className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>{t.currentVersionBadge} <strong className="font-semibold text-foreground">v{APP_VERSION}</strong></span>
        </div>
      </header>

      <section className="space-y-4 border-b border-border pb-6" aria-label="Buscar e filtrar atualizações">
        <div className="relative max-w-2xl">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            placeholder={t.searchPlaceholder}
            className="h-11 rounded-lg border-border bg-background pl-10 pr-10 shadow-none"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          {searchTerm && (
            <button type="button" onClick={() => setSearchTerm('')} aria-label="Limpar busca" className="absolute right-3 top-1/2 -translate-y-1/2 rounded-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2" aria-label="Filtrar por categoria">
          {filterConfig.map((filter) => {
            const isActive = activeFilter === filter.value;
            return (
              <button
                key={filter.value}
                type="button"
                aria-pressed={isActive}
                onClick={() => setActiveFilter(filter.value)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  isActive ? 'border-foreground bg-foreground text-background' : 'border-border text-muted-foreground hover:bg-muted hover:text-foreground'
                )}
              >
                {filter.icon && <filter.icon className="h-3.5 w-3.5" aria-hidden="true" />}
                {filter.label}
              </button>
            );
          })}
        </div>

        <p className="text-xs text-muted-foreground" aria-live="polite">
          {totalResults === 1
            ? t.changesCount_one.replace('{count}', String(totalResults))
            : t.changesCount_other.replace('{count}', String(totalResults))}
          {' '}em {filteredChangelog.length} {filteredChangelog.length === 1 ? 'versão' : 'versões'}
        </p>
      </section>

      {filteredChangelog.length === 0 ? (
        <div className="flex min-h-56 flex-col items-center justify-center gap-2 border-y border-border py-12 text-center">
          <Search className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
          <h2 className="font-semibold text-foreground">{t.emptyTitle}</h2>
          <p className="text-sm text-muted-foreground">{t.emptyDesc}</p>
          <button type="button" onClick={() => { setSearchTerm(''); setActiveFilter('all'); }} className="mt-2 rounded-md border border-border px-3 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Limpar filtros</button>
        </div>
      ) : (
        <ol className="divide-y divide-border border-y border-border">
          {filteredChangelog.map((entry, entryIndex) => {
            const isExpanded = isFiltering || expandedVersions.has(entry.version);
            const isCurrent = entry.version === APP_VERSION;
            const releaseId = `release-${entry.version.replace(/\./g, '-')}-${entryIndex}`;

            return (
              <li key={`${entry.version}-${entry.date}-${entryIndex}`} className="grid md:grid-cols-[10.5rem_minmax(0,1fr)]">
                <div className="flex items-center justify-between gap-4 py-4 md:block md:py-6 md:pr-7">
                  <div>
                    <span className={cn('text-[0.65rem] font-semibold uppercase tracking-[0.16em]', isCurrent ? 'text-primary' : 'text-muted-foreground')}>
                      {isCurrent ? t.currentVersionBadge : typeLabel[entry.type]}
                    </span>
                    <p className="mt-1 font-mono text-base font-semibold text-foreground">v{entry.version}</p>
                  </div>
                  <time className="text-xs text-muted-foreground md:mt-2 md:block">{entry.date}</time>
                </div>

                <section className="border-t border-border md:border-l md:border-t-0">
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    aria-controls={releaseId}
                    disabled={isFiltering}
                    onClick={() => toggleVersion(entry.version)}
                    className="flex w-full items-center justify-between gap-4 px-0 py-4 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:cursor-default md:px-7 md:py-6"
                  >
                    <span>
                      <strong className="block text-sm font-semibold text-foreground">{isCurrent ? t.currentVersionBadge : typeLabel[entry.type]}</strong>
                      <small className="mt-1 block text-xs text-muted-foreground">{entry.changes.length} {entry.changes.length === 1 ? 'mudança' : 'mudanças'}</small>
                    </span>
                    <ChevronDown className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform', isExpanded && 'rotate-180')} aria-hidden="true" />
                  </button>

                  {isExpanded && (
                    <div id={releaseId} className="divide-y divide-border border-t border-border md:ml-7">
                      {entry.changes.map((change) => {
                        const config = categoryConfig[change.category];
                        const Icon = config.icon;
                        return (
                          <article key={`${entry.version}-${change.title}`} className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-3 py-5 md:gap-4 md:py-6">
                            <span className={cn('flex h-9 w-9 items-center justify-center rounded-full text-white shadow-sm', config.iconClass)}>
                              <Icon className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                              <button type="button" onClick={() => setActiveFilter(change.category)} className={cn('text-[0.65rem] font-semibold uppercase tracking-[0.16em] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', config.textClass)}>
                                {config.label}
                              </button>
                              <h2 className="mt-1 text-base font-semibold leading-snug text-foreground">{change.title}</h2>
                              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{change.description}</p>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>
              </li>
            );
          })}
        </ol>
      )}

      <aside className="border-y border-border py-6">
        <h2 className="text-sm font-semibold text-foreground">Como funciona o versionamento?</h2>
        <div className="mt-4 grid gap-5 text-sm sm:grid-cols-3 sm:divide-x sm:divide-border">
          <div>
            <strong className="text-foreground">Versão Principal (X.0.0)</strong>
            <p className="mt-1 text-muted-foreground">Mudanças grandes no sistema, como redesign completo ou novas funcionalidades principais.</p>
          </div>
          <div className="sm:pl-5">
            <strong className="text-foreground">Nova Versão (0.X.0)</strong>
            <p className="mt-1 text-muted-foreground">Novas funcionalidades e melhorias importantes no sistema.</p>
          </div>
          <div className="sm:pl-5">
            <strong className="text-foreground">Atualização (0.0.X)</strong>
            <p className="mt-1 text-muted-foreground">Correções de bugs e pequenas melhorias de usabilidade.</p>
          </div>
        </div>
      </aside>
    </div>
  );
}
