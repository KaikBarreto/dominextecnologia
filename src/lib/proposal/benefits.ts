export const PROPOSAL_SUPPORT_HOURS = "Segunda a sexta-feira: de 08h a 15h.";

/** Textos comerciais usados pela página e pela proposta em PDF. */
const REVALOR_EBOOK_TITLE = "Reforma Tributária";

export const REVALOR_BENEFIT = {
  ebookTitle: REVALOR_EBOOK_TITLE,
  referencePrice: 1500,
  ebookReferencePrice: 397,
  title:
    "Consultoria contábil + e-book da Revalor®",
  description:
    `Tire suas dúvidas com um contador especialista e receba o e-book “${REVALOR_EBOOK_TITLE}”.`,
} as const;
export const PROPOSAL_GUARANTEE = {
  title:
    "Use na sua operação por 14 dias. Se não atender, devolvemos seu dinheiro.",
  description:
    "Conte com tutoriais e suporte para testar o sistema na rotina da sua equipe e decidir com tranquilidade.",
} as const;
export const PROPOSAL_BENEFITS = [
  {
    icon: "education",
    title: "Aprenda a usar todo o sistema do zero com tutoriais gravados",
  },
  {
    icon: "whatsapp",
    title: "Grupo Exclusivo de Suporte no WhatsApp",
    description: PROPOSAL_SUPPORT_HOURS,
  },
  {
    icon: "devices",
    title: "Acesse pelo computador, celular ou tablet",
  },
] as const;
export const PROPOSAL_MORE_BENEFITS = [
  {
    icon: "sector",
    title: "Sistema desenvolvido para a sua operação",
    services:
      "Sistema desenvolvido para empresas de serviços e equipes em campo",
    retail: "Sistema desenvolvido para a gestão de lojas e vendas",
  },
  {
    icon: "conditions",
    title: "Sem fidelidade, multa, carência ou custo de implantação",
  },
  {
    icon: "cloud",
    title: "Sistema em nuvem, sempre atualizado",
  },
  { icon: "payment", title: "Pagamento seguro via Asaas com nota fiscal" },
  {
    icon: "privacy",
    title:
      "Dados criptografados e protegidos pela LGPD",
  },
  {
    icon: "ease",
    title: "Fácil de usar, mesmo sem experiência",
  },
] as const;

/** Referência comercial do pacote; não participa da cobrança da assinatura. */
export const PROPOSAL_ONBOARDING_BENEFIT = {
  referencePriceMin: 15000,
  referencePriceMax: 30000,
  title: "Implantação (orientação inicial e suporte exclusivo)",
  description: "Tutoriais e grupo da sua empresa no WhatsApp, com acesso prioritário ao nosso time.",
  supportHours: PROPOSAL_SUPPORT_HOURS,
} as const;
