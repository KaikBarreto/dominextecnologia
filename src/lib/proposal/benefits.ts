export const PROPOSAL_SUPPORT_HOURS = "Segunda a sexta-feira: de 08h a 15h.";

/** Textos comerciais usados pela página e pela proposta em PDF. */
export const REVALOR_BENEFIT = {
  referencePrice: 1500,
  title:
    "Consultoria com um contador especialista da Revalor®",
  description:
    "Tire suas dúvidas sobre emissão de notas fiscais, reforma tributária e rotina fiscal com um contador especialista.",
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
    title: "Grupo de suporte exclusivo no WhatsApp",
    description: PROPOSAL_SUPPORT_HOURS,
  },
  {
    icon: "devices",
    title: "Acesso em qualquer dispositivo: computador, celular e tablet",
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
    title: "Infraestrutura em nuvem com atualizações e melhorias constantes",
  },
  { icon: "payment", title: "Pagamento seguro via Asaas com nota fiscal" },
  {
    icon: "privacy",
    title:
      "Dados protegidos e criptografados, com privacidade assegurada pela LGPD (Lei Geral de Proteção de Dados)",
  },
  {
    icon: "ease",
    title: "Sistema fácil de usar e amigável para leigos em tecnologia",
  },
] as const;

/** Referência comercial do pacote; não participa da cobrança da assinatura. */
export const PROPOSAL_ONBOARDING_BENEFIT = {
  referencePriceMin: 15000,
  referencePriceMax: 30000,
  title: "Implantação (orientação inicial e suporte exclusivo)",
  description: "Comece no seu ritmo com os tutoriais gravados e conte com o grupo exclusivo da sua empresa no WhatsApp, com acesso direto e prioritário ao nosso time para tirar dúvidas sempre que precisar.",
  supportHours: PROPOSAL_SUPPORT_HOURS,
} as const;
