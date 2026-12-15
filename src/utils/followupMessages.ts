/**
 * Mensagens pré-prontas da cadência de follow-up (passos 1 a 10).
 *
 * Usadas pra pré-preencher a conversa do WhatsApp quando o operador clica em
 * "WhatsApp" numa tarefa de follow-up. O operador confere e envia; nada é
 * disparado automaticamente. Tarefas de outros tipos abrem o WhatsApp sem texto.
 *
 * A chave é o `admin_tasks.followup_step` (1 a 10). Passo fora desse range = sem texto.
 *
 * Um assunto por passo:
 *   1 apresentação (com o nome de quem envia)   6 "a implantação a gente faz junto"
 *   2 OS no celular, do checklist ao relatório  7 teste grátis de 7 dias
 *   3 Reforma Tributária (IBS e CBS na nota)    8 agenda da semana
 *   4 prova social                              9 como você acompanha OS e PMOC hoje
 *   5 "esqueceu de mim?"                       10 despedida com a porta aberta
 *
 * REGRA DE FATO do passo 3: afirma só o que o produto faz (a NFS-e tem os
 * campos de IBS e CBS, com os códigos definidos pelo contador, ver
 * `NfseIbsCbsFields.tsx`) e o calendário geral da reforma (CBS no lugar de PIS
 * e Cofins a partir de 2027, EC 132/2023 e LC 214/2025). Não cita alíquota nem
 * prazo municipal, que mudam por etapa e por cidade. Revisado em 15/12/2026.
 *
 * Sem travessão e sem "mês que vem": o texto não pode envelhecer na virada do ano.
 */
export const FOLLOWUP_MESSAGES: Record<number, string> = {
  1: "Oi! 👋 Aqui é da *Dominex*.\n\nTô retomando nosso contato sobre o sistema de gestão pra empresas de serviço em campo. Ele organiza as *ordens de serviço*, a *equipe em campo* e o *financeiro* num lugar só.\n\nPra eu te mostrar o que mais te ajuda: hoje você controla as OS no *WhatsApp*, em *planilha* ou já usa algum sistema?",
  2: "Oi, tudo bem? Voltando de onde a gente parou 🙂\n\nUma coisa que costuma chamar atenção na *Dominex*: o técnico abre a OS no celular, preenche o checklist, anexa as fotos e colhe a assinatura do cliente na hora. Tudo em campo, e o relatório sai prontinho.\n\nQuer que eu te mostre como ficaria na sua operação?",
  3: "Oi! Uma pergunta rápida: sua empresa já está pronta pra *Reforma Tributária*?\n\nAs notas fiscais passaram a destacar os novos impostos, *IBS e CBS*, e a partir de 2027 a CBS entra de verdade no lugar do PIS e da Cofins.\n\nNa *Dominex* a nota de serviço já sai com os campos de IBS e CBS, _com os códigos que o seu contador definir_.\n\nQuer que eu te mostre como fica na prática?",
  4: "Olá! 😊 Várias empresas que trabalham com serviço em campo já tocam o dia a dia na *Dominex*.\n\nTeve cliente que me disse: _'parei de perder serviço anotado em caderno e agora sei onde cada técnico está'_.\n\nFaz sentido pro seu cenário? Posso te mostrar exatamente essa parte.",
  5: "Oi, esqueceu de mim? 😅\n\nAinda tô por aqui, na torcida pra te ajudar a organizar a empresa. Se for um momento corrido, me avisa que eu retomo mais pra frente, sem problema nenhum.\n\nMas se quiser, dá pra ver o essencial em _10 minutinhos_.",
  6: "Oi! Sei que trocar de sistema (ou sair do caderno e da planilha) parece trabalhoso, mas *a implantação a gente faz junto com você*, e a equipe entra rápido porque é bem visual, parece um app.\n\nSem dor de cabeça pra começar. Topa eu te mostrar o primeiro passo?",
  7: "Oi! Sem pressão nenhuma 🙂\n\nSe preferir sentir na prática antes de decidir, eu libero *7 dias de teste grátis* pra você usar com a sua operação de verdade. E fico à disposição aqui no WhatsApp durante o teste todo.\n\nQuer que eu libere pra você?",
  8: "Oi, tudo bem? Tô organizando minha agenda desta semana e queria reservar um horário pra te mostrar a *Dominex* com calma.\n\nPrefere _amanhã de manhã_ ou _no fim da tarde_? É rapidinho e você já sai com uma ideia clara se faz sentido pra sua operação.",
  9: "Oi! Não quero ser chato 🙏\n\nMas me conta: hoje como você acompanha as *OS*, os *PMOC* e o que cada técnico fez no dia? Se isso ainda vive no WhatsApp, no caderno ou na planilha, é exatamente o tipo de bagunça que a *Dominex* resolve.\n\nSe fizer sentido, me dá um sinal que eu te mostro em poucos minutos. E se não for a hora, me fala francamente que eu entendo.",
  10: "Oi! Esse é meu último contato por aqui 🙏 Não vou mais te incomodar.\n\nMas a porta fica aberta: se um dia quiser organizar as *OS*, a *equipe* e os *PMOC* da sua empresa num lugar só, é só me chamar que eu te atendo na hora.\n\nObrigado e sucesso na sua empresa! 🤝",
};

/** Abertura do passo 1 quando NÃO se sabe quem está enviando. */
const STEP_1_ANONYMOUS_OPENING = "Oi! 👋 Aqui é da *Dominex*.";

/** Primeiro nome com inicial maiúscula ("kaik barreto" vira "Kaik"). */
function firstNameOf(fullName: string | null | undefined): string | null {
  const first = fullName?.trim().split(/\s+/)[0];
  if (!first) return null;
  return first.charAt(0).toLocaleUpperCase('pt-BR') + first.slice(1);
}

/**
 * Resolve a mensagem de follow-up de uma tarefa. Retorna a mensagem do passo
 * quando a tarefa é follow-up e o passo está em 1 a 10; caso contrário
 * `undefined` (abre o WhatsApp sem texto, como nos demais tipos de tarefa).
 *
 * `senderName` é o nome de quem está logado, dono do WhatsApp que vai enviar.
 * Só o passo 1 usa, e sem nome ele sai com a abertura genérica.
 */
export function getFollowupMessage(
  type: string | null | undefined,
  step: number | null | undefined,
  senderName?: string | null,
): string | undefined {
  if (type !== 'follow-up') return undefined;
  if (step == null) return undefined;
  const message = FOLLOWUP_MESSAGES[step];
  if (!message) return undefined;

  const firstName = firstNameOf(senderName);
  if (step === 1 && firstName) {
    return message.replace(
      STEP_1_ANONYMOUS_OPENING,
      `Oi! 👋 Meu nome é ${firstName}, sou da *Dominex*.`,
    );
  }
  return message;
}
