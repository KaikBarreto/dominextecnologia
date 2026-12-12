import { PROPOSAL_SUPPORT_HOURS } from "@/lib/proposal/benefits";
import { proposalModuleCopy } from "@/lib/proposal/moduleCopy";
import type { ModulePresentation, OfferBenefit, OfferFaqItem } from "./ProposalOfferSections";

const PRESENTATIONS: Record<string, ModulePresentation> = {
  "os-digital": {
    "headline": "Sua equipe em campo. Você por dentro de cada serviço.",
    "outcomes": [
      "Organize ordens de serviço e agenda.",
      "Acompanhe a execução e os registros do atendimento.",
      "Mantenha o histórico do cliente acessível."
    ],
    "example": "O técnico recebe a ordem, registra o atendimento e a equipe acompanha as informações do serviço no mesmo fluxo.",
    "art": { "lead": "Ordens de serviço e agenda.", "strong": "Cada atendimento sob controle." },
    "workflow": [
      { "title": "Receba o chamado", "detail": "Cliente, serviço e data viram uma ordem." },
      { "title": "Mande para o técnico", "detail": "A equipe sabe onde e quando atender." },
      { "title": "Acompanhe até finalizar", "detail": "Tudo registrado no histórico do cliente." }
    ]
  },
  "sistema-de-orcamentos": {
    "headline": "Orçamentos organizados para negociar com clareza.",
    "outcomes": [
      "Reúna serviços e valores em uma proposta.",
      "Organize custos para formar seus preços.",
      "Mantenha o contexto da negociação disponível."
    ],
    "example": "Prepare um orçamento com os serviços previstos e consulte os valores antes de apresentar a proposta ao cliente.",
    "art": { "lead": "Orçamento rápido e profissional.", "strong": "Do pedido à proposta enviada." },
    "workflow": [
      { "title": "Monte o orçamento", "detail": "Serviços, peças e valores no lugar." },
      { "title": "Envie para o cliente", "detail": "Proposta clara, com a sua marca." },
      { "title": "Negocie com base", "detail": "Custos e margens sempre à vista." }
    ]
  },
  "sistema-crm": {
    "headline": "Oportunidades comerciais com o próximo passo à vista.",
    "outcomes": [
      "Acompanhe negociações no funil comercial.",
      "Organize contatos e etapas de venda.",
      "Mantenha valores e contexto da oportunidade acessíveis."
    ],
    "example": "Uma solicitação vira oportunidade e avança pelas etapas do funil até a decisão do cliente.",
    "art": { "lead": "Nenhuma negociação esquecida.", "strong": "Seu funil de vendas sempre à vista." },
    "workflow": [
      { "title": "Anote o contato", "detail": "Quem é, o que quer e quanto vale." },
      { "title": "Avance etapa por etapa", "detail": "Cada negociação no estágio certo do funil." },
      { "title": "Feche com o histórico na mão", "detail": "Toda a conversa registrada no mesmo lugar." }
    ]
  },
  "gestao-de-contratos": {
    "headline": "Uma rotina mais clara para os serviços recorrentes.",
    "outcomes": [
      "Organize informações e vigências dos contratos.",
      "Planeje atendimentos e visitas da operação.",
      "Consulte o histórico do relacionamento."
    ],
    "example": "Um contrato de manutenção reúne o que foi combinado e ajuda a organizar os serviços previstos para o cliente.",
    "art": { "lead": "Serviços recorrentes em dia.", "strong": "Contratos e visitas sob controle." },
    "workflow": [
      { "title": "Cadastre o contrato", "detail": "O que foi combinado e a vigência." },
      { "title": "Programe as visitas", "detail": "Atendimentos previstos já na agenda." },
      { "title": "Acompanhe o relacionamento", "detail": "Histórico completo de cada cliente." }
    ]
  },
  "sistema-pmoc": {
    "headline": "Manutenção e documentação acompanhadas no mesmo lugar.",
    "outcomes": [
      "Organize equipamentos e rotinas de manutenção.",
      "Acompanhe os registros das visitas.",
      "Mantenha a documentação acessível para consulta."
    ],
    "example": "Na manutenção de um equipamento, o técnico registra a execução e a empresa mantém o histórico vinculado ao atendimento.",
    "art": { "lead": "PMOC sem papelada.", "strong": "Manutenção e documentos em dia." },
    "workflow": [
      { "title": "Cadastre os equipamentos", "detail": "Cada aparelho com sua rotina." },
      { "title": "Registre as manutenções", "detail": "O técnico marca a execução na visita." },
      { "title": "Documentação pronta", "detail": "Histórico acessível quando precisar." }
    ]
  },
  "portal-do-cliente": {
    "headline": "O cliente acompanha. Sua equipe ganha contexto.",
    "outcomes": [
      "Disponibilize informações dos serviços online.",
      "Facilite o acompanhamento pelo próprio cliente.",
      "Centralize o que foi registrado no atendimento."
    ],
    "example": "O cliente acessa o portal para acompanhar as informações disponibilizadas pela sua empresa sobre os serviços.",
    "art": { "lead": "Seu cliente acompanha sozinho.", "strong": "Um portal com as informações dele." },
    "workflow": [
      { "title": "Você libera o acesso", "detail": "Cada cliente com seu login." },
      { "title": "Ele acompanha pela internet", "detail": "Serviços e informações quando quiser." },
      { "title": "Menos mensagens para a equipe", "detail": "As dúvidas comuns se resolvem no portal." }
    ]
  },
  "controle-de-estoque": {
    "headline": "Saiba o que tem antes de prometer o próximo serviço.",
    "outcomes": [
      "Acompanhe o saldo dos produtos.",
      "Consulte entradas e saídas do estoque.",
      "Conecte materiais à rotina da empresa."
    ],
    "example": "Antes de um atendimento, confira a disponibilidade do material e registre a movimentação para manter o saldo atualizado.",
    "art": { "lead": "Peças e materiais contados.", "strong": "Saiba o que tem antes de prometer." },
    "workflow": [
      { "title": "Cadastre os produtos", "detail": "Peças e materiais da sua operação." },
      { "title": "Registre entradas e saídas", "detail": "O saldo atualiza a cada movimento." },
      { "title": "Confira antes do serviço", "detail": "Sem surpresa na hora do atendimento." }
    ]
  },
  "pdv-e-loja": {
    "headline": "Venda, caixa e estoque no mesmo fluxo.",
    "outcomes": [
      "Registre as vendas do balcão.",
      "Acompanhe os recebimentos e o caixa.",
      "Mantenha as saídas de produtos organizadas."
    ],
    "example": "Uma venda registrada no balcão reúne os itens e o pagamento para a equipe acompanhar a operação da loja.",
    "art": { "lead": "Venda de balcão organizada.", "strong": "Caixa e estoque no mesmo fluxo." },
    "workflow": [
      { "title": "Atenda no balcão", "detail": "Itens e pagamento em poucos cliques." },
      { "title": "O sistema baixa o estoque", "detail": "Saídas registradas na hora." },
      { "title": "Confira o caixa do dia", "detail": "Quanto entrou e o que foi vendido." }
    ]
  },
  "controle-financeiro": {
    "headline": "Mais clareza sobre o que entra, sai e está pendente.",
    "outcomes": [
      "Organize contas a pagar e a receber.",
      "Acompanhe recebimentos e despesas.",
      "Consulte os números da operação sem controles soltos."
    ],
    "example": "Ao receber um serviço, registre a baixa e acompanhe o que ainda está em aberto no financeiro.",
    "art": { "lead": "O dinheiro sob controle.", "strong": "Entradas, saídas e pendências claras." },
    "workflow": [
      { "title": "Organize as contas", "detail": "A pagar e a receber no sistema." },
      { "title": "Registre os pagamentos", "detail": "Baixas na hora em que acontecem." },
      { "title": "Veja o que está em aberto", "detail": "Sem controles soltos em papel." }
    ]
  },
  "cobrancas-automaticas": {
    "headline": "Da cobrança ao pagamento, com acompanhamento.",
    "outcomes": [
      "Centralize as cobranças da operação.",
      "Disponibilize meios de pagamento ao cliente.",
      "Acompanhe a situação dos recebimentos."
    ],
    "example": "Após um serviço, gere a cobrança e acompanhe a situação do pagamento no mesmo ambiente.",
    "art": { "lead": "Cobrança sem constrangimento.", "strong": "Do serviço feito ao pagamento." },
    "workflow": [
      { "title": "Gere a cobrança", "detail": "Pix, boleto ou cartão para o cliente." },
      { "title": "O cliente paga como preferir", "detail": "Link de pagamento direto para ele." },
      { "title": "Acompanhe o recebimento", "detail": "A situação de cada cobrança à vista." }
    ]
  },
  "integracao-whatsapp": {
    "headline": "Mantenha o cliente informado com menos mensagens repetidas.",
    "outcomes": [
      "Conecte a comunicação à rotina da empresa.",
      "Envie avisos automáticos configurados.",
      "Dê continuidade ao atendimento com mais contexto."
    ],
    "example": "Uma atualização do atendimento pode gerar um aviso configurado para manter o cliente informado pelo WhatsApp.",
    "art": { "lead": "Cliente informado sem esforço.", "strong": "Avisos automáticos pelo WhatsApp." },
    "workflow": [
      { "title": "Configure os avisos", "detail": "Uma vez só, do seu jeito." },
      { "title": "O sistema envia sozinho", "detail": "A cada atualização do atendimento." },
      { "title": "Cliente tranquilo", "detail": "Menos mensagens repetidas para a equipe." }
    ]
  },
  "emissao-de-nota-fiscal": {
    "headline": "Faturamento e documentos perto da operação.",
    "outcomes": [
      "Centralize as informações para emissão.",
      "Reduza a redigitação no faturamento.",
      "Consulte os documentos fiscais emitidos."
    ],
    "example": "Depois do serviço, utilize as informações da operação para preparar a emissão e manter o documento disponível.",
    "art": { "lead": "Nota fiscal sem dor de cabeça.", "strong": "Emitida direto do serviço." },
    "workflow": [
      { "title": "Finalize o serviço", "detail": "Os dados já ficam prontos para a nota." },
      { "title": "Emita em poucos cliques", "detail": "Sem redigitar as informações." },
      { "title": "Tudo guardado no lugar", "detail": "Fácil de achar quando o contador pedir." }
    ]
  },
  "ponto-e-folha": {
    "headline": "A equipe organizada, da jornada ao acerto.",
    "outcomes": [
      "Mantenha os dados dos funcionários acessíveis.",
      "Acompanhe os registros de ponto.",
      "Organize as informações da rotina de RH."
    ],
    "example": "No fechamento do período, a gestão consulta os registros da jornada para conferir as informações da equipe.",
    "art": { "lead": "Ponto, vales e acertos.", "strong": "A equipe em ordem, sem caderninho." },
    "workflow": [
      { "title": "Marque o ponto do dia", "detail": "Entradas, saídas e faltas de cada um." },
      { "title": "Acompanhe a jornada", "detail": "Registros no nome de cada funcionário." },
      { "title": "Feche o período sem surpresa", "detail": "As informações prontas para o acerto." }
    ]
  },
  "area-do-tecnico": {
    "headline": "As informações do atendimento acompanham o técnico.",
    "outcomes": [
      "Acesse os serviços da rotina em campo.",
      "Registre informações durante a execução.",
      "Mantenha o histórico disponível para a equipe."
    ],
    "example": "O técnico consulta o atendimento no celular e reúne os registros do serviço para a empresa acompanhar a execução.",
    "art": { "lead": "O atendimento no bolso do técnico.", "strong": "Tudo pelo celular, em campo." },
    "workflow": [
      { "title": "O técnico recebe o serviço", "detail": "Cliente, endereço e detalhes no celular." },
      { "title": "Registra na hora", "detail": "Fotos, checklists e observações." },
      { "title": "A empresa acompanha", "detail": "A execução visível para quem coordena." }
    ]
  },
  "white_label": {
    "headline": "Seu sistema com a identidade da sua empresa.",
    "outcomes": [
      "Use logo e cores da sua marca.",
      "Mantenha uma apresentação consistente.",
      "Reforce sua identidade nos ambientes personalizados."
    ],
    "example": "Seu cliente e sua equipe encontram a identidade visual da sua empresa nos ambientes que recebem a personalização.",
    "art": { "lead": "O sistema com a sua cara.", "strong": "Seu logo e suas cores em cada tela." },
    "workflow": [
      { "title": "Envie seu logo e suas cores", "detail": "Nossa equipe aplica a identidade." },
      { "title": "O sistema veste a sua marca", "detail": "Telas e documentos personalizados." },
      { "title": "Sua marca todos os dias", "detail": "Equipe e clientes veem a sua empresa." }
    ]
  },
  "video_questions": {
    "headline": "Explique uma vez. Deixe a orientação junto do checklist.",
    "outcomes": [
      "Inclua orientações em vídeo nos checklists.",
      "Ajude a equipe a entender as etapas do serviço.",
      "Mantenha a referência disponível durante a execução."
    ],
    "example": "Uma etapa do checklist contém uma orientação em vídeo para o técnico consultar enquanto executa o atendimento.",
    "art": { "lead": "Explique uma vez, em vídeo.", "strong": "A orientação fica no checklist." },
    "workflow": [
      { "title": "Grave a orientação", "detail": "Mostre como a etapa deve ser feita." },
      { "title": "Inclua no checklist", "detail": "O vídeo fica na etapa certa do serviço." },
      { "title": "O técnico consulta na hora", "detail": "Menos dúvida durante a execução." }
    ]
  }
};
Object.assign(PRESENTATIONS, {
  "core:services:0": {
    "headline": "Sua agenda e suas ordens de serviço no mesmo ritmo.",
    "outcomes": [
      "Organize os atendimentos e acompanhe as ordens de serviço.",
      "Consulte a programação da equipe.",
      "Mantenha o histórico dos serviços disponível."
    ],
    "example": "Ao receber uma solicitação, registre a ordem de serviço e programe o atendimento na agenda da equipe.",
    "art": { "lead": "Agenda e ordens de serviço.", "strong": "O dia da equipe organizado." },
    "workflow": [
      { "title": "Receba a solicitação", "detail": "O pedido vira ordem de serviço." },
      { "title": "Agende a equipe", "detail": "Cada técnico sabe o seu roteiro." },
      { "title": "Acompanhe o serviço", "detail": "Do agendamento à conclusão." }
    ]
  },
  "core:services:1": {
    "headline": "Conheça o cliente e o equipamento antes do atendimento.",
    "outcomes": [
      "Mantenha os cadastros de clientes e equipamentos.",
      "Organize os serviços de cada atendimento.",
      "Disponibilize as informações para quem executa o trabalho."
    ],
    "example": "O técnico consulta os dados do cliente e do equipamento para preparar o atendimento e registrar o serviço realizado.",
    "art": { "lead": "Clientes e equipamentos.", "strong": "Tudo sobre o atendimento à mão." },
    "workflow": [
      { "title": "Cadastre o cliente", "detail": "Contatos e endereços organizados." },
      { "title": "Vincule o equipamento", "detail": "O histórico de cada aparelho." },
      { "title": "Registre o atendimento", "detail": "A próxima visita já tem contexto." }
    ]
  },
  "core:services:2": {
    "headline": "Da proposta ao recebimento, com os controles conectados.",
    "outcomes": [
      "Prepare os orçamentos dos serviços.",
      "Acompanhe o estoque de peças e materiais.",
      "Organize os recebimentos e pagamentos."
    ],
    "example": "Prepare um orçamento com as peças e os serviços necessários, consulte o estoque e acompanhe a parte financeira.",
    "art": { "lead": "Orçamento, estoque e financeiro.", "strong": "Da proposta ao recebimento." },
    "workflow": [
      { "title": "Prepare o orçamento", "detail": "Peças e serviços com valores." },
      { "title": "Confira os materiais", "detail": "Estoque atualizado antes do serviço." },
      { "title": "Acompanhe o financeiro", "detail": "Recebimentos e pagamentos em dia." }
    ]
  },
  "core:services:3": {
    "headline": "Cliente e equipe acompanham cada etapa.",
    "outcomes": [
      "Ofereça ao cliente um portal para acompanhar as informações.",
      "Disponibilize os atendimentos para a equipe técnica.",
      "Concentre a comunicação sobre o serviço."
    ],
    "example": "Enquanto o cliente acompanha as informações pelo portal, o técnico consulta os atendimentos na sua área.",
    "art": { "lead": "Cliente e equipe conectados.", "strong": "Cada etapa acompanhada." },
    "workflow": [
      { "title": "Compartilhe o acesso", "detail": "O cliente acompanha pelo portal." },
      { "title": "Execute o atendimento", "detail": "O técnico registra pela área dele." },
      { "title": "Acompanhe a evolução", "detail": "A comunicação concentrada no serviço." }
    ]
  }
});

const ALIASES: Record<string, string> = {
  "basic": "os-digital",
  "customer_portal": "portal-do-cliente",
  "pricing_advanced": "sistema-de-orcamentos",
  "finance_advanced": "controle-financeiro",
  "contracts": "gestao-de-contratos",
  "rh": "ponto-e-folha",
  "crm": "sistema-crm",
  "nfe": "emissao-de-nota-fiscal",
  "cobrancas": "cobrancas-automaticas",
  "whatsapp": "integracao-whatsapp",
  "pdv": "pdv-e-loja",
  "service_operations": "os-digital"
};

export function getModulePresentation(key: string, name: string, description?: string): ModulePresentation {
 if (key.startsWith("core:retail:")) key = ["pdv-e-loja", "sistema-de-orcamentos", "controle-de-estoque", "controle-financeiro"][Number(key.split(":")[2])] ?? key;
 return PRESENTATIONS[key] ?? PRESENTATIONS[ALIASES[key]] ?? {
  headline: `${name} conectado à sua operação.`,
  outcomes: [description || "Amplie sua configuração com este recurso integrado.", "Mantenha as informações disponíveis para a sua equipe.", "Consulte os detalhes do recurso com seu consultor."],
  example: `Conheça as possibilidades de ${name} para a rotina da sua empresa e confirme o uso que faz sentido para sua operação.`,
  art: { lead: "Mais um recurso do seu plano.", strong: "Integrado ao restante do sistema." },
  workflow: [
    { title: "Ative o recurso", detail: "Com o apoio do nosso time." },
    { title: "Use na sua rotina", detail: "Junto do que você já faz no sistema." },
    { title: "Acompanhe os resultados", detail: "As informações ficam sempre à mão." },
  ],
 };
}

export const OFFER_FAQ: OfferFaqItem[] = [
  {
    "question": "Minha equipe consegue usar mesmo sem experiência com tecnologia?",
    "answer": "O sistema foi pensado para uma rotina prática. Você conta com tutoriais gravados para aprender do zero e com suporte humano para esclarecer as dúvidas que surgirem durante o uso."
  },
  {
    "question": "Como funciona o suporte?",
    "answer": `Você conta com um grupo de suporte exclusivo no WhatsApp. Atendimento humano: ${PROPOSAL_SUPPORT_HOURS}`
  },
  {
    "question": "Preciso pagar implantação ou assumir fidelidade?",
    "answer": "Não há custo de implantação, fidelidade, multa ou carência. Os valores e o período escolhido ficam apresentados no resumo da sua proposta."
  },
  {
    "question": "Como funciona a garantia de 14 dias?",
    "answer": "Use o sistema na rotina da sua empresa. Se não atender às suas necessidades nos primeiros 14 dias, fale com nossa equipe para solicitar o reembolso integral do valor pago."
  },
  {
    "question": "Consigo trazer os dados do sistema que já uso?",
    "answer": "Sim! Podemos trazer os dados que você já tem para o nosso sistema e facilitar sua migração, seja de uma planilha, PDF ou outro formato de arquivo. Basta enviar o material para nossa equipe. Importamos as informações que estiverem no arquivo; dados que não constam nele precisam ser fornecidos por você."
  },
  {
    "question": "O que está incluído na consultoria com a Revalor®?",
    "answer": "Uma consultoria gratuita com um contador especialista para tirar dúvidas sobre emissão de notas fiscais, reforma tributária e rotina fiscal. Na aba Consultoria grátis você encontra os temas e as orientações para aproveitar o benefício."
  },
  {
    "question": "Como comparar o plano anual, o bianual e as outras formas de pagamento?",
    "answer": "Selecione Anual ou Bianual no resumo para conferir os valores do período e o desconto aplicado à sua configuração. As alternativas mensais e de parcelamento ficam dentro de Opções."
  }
];

export const OFFER_BENEFITS: OfferBenefit[] = [
  {
    "icon": "education",
    "title": "Aprenda a usar todo o sistema do zero com tutoriais gravados"
  },
  {
    "icon": "support",
    "title": "Grupo de suporte exclusivo no WhatsApp",
    "description": PROPOSAL_SUPPORT_HOURS
  },
  {
    "icon": "devices",
    "title": "Acesso em qualquer dispositivo: computador, celular e tablet"
  },
  {
    "icon": "conditions",
    "title": "Sem fidelidade, multa, carência ou custo de implantação"
  },
  {
    "icon": "cloud",
    "title": "Infraestrutura em nuvem com atualizações e melhorias constantes"
  },
  {
    "icon": "payment",
    "title": "Pagamento seguro via Asaas com nota fiscal"
  },
  {
    "icon": "privacy",
    "title": "Dados protegidos e criptografados, com privacidade assegurada pela LGPD (Lei Geral de Proteção de Dados)"
  },
  {
    "icon": "ease",
    "title": "Sistema fácil de usar, inclusive para leigos em tecnologia"
  },
  {
    "icon": "guarantee",
    "title": "14 dias de garantia de reembolso integral"
  },
  {
    "icon": "sector",
    "title": "Desenvolvido para a rotina da sua operação"
  }
];

export function getOfferModuleIcon(key: string) {
  const coreIcons: Record<string, string> = {
    "core:services:0": "basic", "core:services:1": "customer_portal",
    "core:services:2": "finance_advanced", "core:services:3": "customer_portal",
    "core:retail:0": "pdv", "core:retail:1": "pricing_advanced",
    "core:retail:2": "inventory", "core:retail:3": "finance_advanced",
  };
  const code = coreIcons[key] ?? Object.keys(ALIASES).find(code => ALIASES[code] === key) ?? key;
  return proposalModuleCopy(code).icon;
}
