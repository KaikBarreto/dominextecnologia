import rayellenPhoto from "@/assets/proposal-reviews/rayellen.webp";
import mauroPhoto from "@/assets/proposal-reviews/mauro.webp";
import glacialPhoto from "@/assets/proposal-reviews/glacial.webp";

export const PROPOSAL_REVIEWS_URL = "https://share.google/R3e9d4ETiAIax5l5P";

export interface ProposalReview {
  id: string;
  name: string;
  rating: 5;
  photo: string;
  text: string;
  /** Trecho literal para a proposta impressa e para relatos extensos na tela. */
  excerpt: string;
  highlights: readonly string[];
}

// Fonte: avaliações do perfil Dominex enviadas pelo usuário em 12/12/2026.
// Estrelas individuais confirmadas nos prints; não representam nota/total agregado.
export const PROPOSAL_REVIEWS: readonly ProposalReview[] = [
  {
    id: "rayellen-prudencio",
    name: "Rayellen Prudêncio",
    rating: 5,
    photo: rayellenPhoto,
    text: "A Dominex foi um verdadeiro divisor de águas na minha empresa! O sistema é extremamente organizado, completo e reúne tudo o que uma empresa precisa em um só lugar. Minha rotina de trabalho mudou completamente: hoje tenho muito mais praticidade, agilidade e controle sobre os processos.\nAlém de ser super intuitivo e fácil de usar, foi um investimento que valeu cada centavo.\nSinceramente, hoje não consigo mais imaginar meu dia a dia sem a Dominex!",
    excerpt: "A Dominex foi um verdadeiro divisor de águas na minha empresa! O sistema é extremamente organizado, completo e reúne tudo o que uma empresa precisa em um só lugar.",
    highlights: ["muito mais praticidade, agilidade e controle sobre os processos", "super intuitivo e fácil de usar"],
  },
  {
    id: "glacial-cold-brasil",
    name: "Glacial Cold Brasil",
    rating: 5,
    photo: glacialPhoto,
    text: "Antes de contratar a Dominex, a nossa empresa sofria muito com falta de organização. As Ordens de Serviço eram descentralizadas, o acompanhamento das equipes em campo era difícil, perdíamos tempo procurando informações de clientes e o controle das manutenções preventivas era praticamente manual. Isso gerava retrabalho, atrasos e uma dificuldade enorme para escalar a empresa.\n\nOutro problema era a gestão dos contratos de PMOC. Controlar vencimentos, acompanhar quais equipamentos já haviam recebido manutenção, gerar relatórios para os clientes e manter um histórico organizado consumia muitas horas da equipe administrativa.\n\nDepois que implantamos a Dominex, nossa operação mudou completamente. Hoje conseguimos abrir e acompanhar todas as OS em tempo real, saber onde cada técnico está, acompanhar o andamento dos serviços, anexar fotos, assinaturas e relatórios, além de manter todo o histórico do cliente em um único lugar.\n\nA gestão financeira e operacional ficou muito mais simples. Conseguimos controlar contratos, organizar preventivas, reduzir retrabalho, aumentar a produtividade da equipe e transmitir muito mais profissionalismo para os clientes.\n\nAlém do ganho interno, a experiência do cliente também melhorou bastante. Hoje entregamos relatórios organizados, histórico completo das manutenções e temos muito mais agilidade no atendimento.\n\nA Dominex deixou de ser apenas um sistema de OS. Ela se tornou o centro da operação da Glacial Cold Brasil, permitindo que a empresa crescesse com organização, controle e processos padronizados.\n\nMinha avaliação é 10/10. É uma ferramenta que eu recomendaria para qualquer empresário que precisa de controlar a gestão de suas empresas, não só da área de refrigeração mas em diversos nichos! Hoje consigo dedicar muito mais tempo à gestão e ao crescimento da empresa, graças à Dominex!!! Super RECOMENDO!",
    excerpt: "A gestão financeira e operacional ficou muito mais simples. Conseguimos controlar contratos, organizar preventivas, reduzir retrabalho, aumentar a produtividade da equipe e transmitir muito mais profissionalismo para os clientes.",
    highlights: ["reduzir retrabalho, aumentar a produtividade da equipe", "o centro da operação da Glacial Cold Brasil"],
  },
  {
    id: "mauro-rossoni",
    name: "Mauro Rossoni",
    rating: 5,
    photo: mauroPhoto,
    text: "Serviços de alta qualidade. Recomendo.",
    excerpt: "Serviços de alta qualidade. Recomendo.",
    highlights: ["alta qualidade"],
  },
];
