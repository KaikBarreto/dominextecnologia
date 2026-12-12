import rayellenPhoto from "@/assets/proposal-reviews/rayellen.webp";
import mauroPhoto from "@/assets/proposal-reviews/mauro.webp";
import glacialPhoto from "@/assets/proposal-reviews/glacial.webp";
import alexAlmeidaPhoto from "@/assets/proposal-reviews/alex-almeida.webp";
import geanEstevesPhoto from "@/assets/proposal-reviews/gean-esteves.webp";
import maiconSilvaPhoto from "@/assets/proposal-reviews/maicon-silva.webp";
import mirelaOliveiraPhoto from "@/assets/proposal-reviews/mirela-oliveira.webp";
import augustoc9contabilPhoto from "@/assets/proposal-reviews/augustoc9contabil.webp";
import luizaAguiarMirandaDiasPhoto from "@/assets/proposal-reviews/luiza-aguiar-miranda-dias.webp";
import ramizlaMadeiraPhoto from "@/assets/proposal-reviews/ramizla-madeira.webp";
import jessicaPhoto from "@/assets/proposal-reviews/jessica.webp";
import liviaSantosPhoto from "@/assets/proposal-reviews/livia-santos.webp";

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

// Fonte: perfil Google da Dominex, consultado em 12/12/2026 (26 avaliações).
// Inclui as 12 avaliações de cinco estrelas com texto; relatos longos confirmados nos prints do usuário.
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
  {
    id: "alex-almeida",
    name: "Alex Almeida",
    rating: 5,
    photo: alexAlmeidaPhoto,
    text: "Empresa muito séria.\nProfissionais com muita qualidade técnica.\nSe preocupam com os detalhes pós realização do serviço.",
    excerpt: "Empresa muito séria.\nProfissionais com muita qualidade técnica.\nSe preocupam com os detalhes pós realização do serviço.",
    highlights: ["muita qualidade técnica"],
  },
  {
    id: "gean-esteves",
    name: "Gean Esteves",
    rating: 5,
    photo: geanEstevesPhoto,
    text: "Excelente sistema. Recomendo",
    excerpt: "Excelente sistema. Recomendo",
    highlights: ["Excelente sistema"],
  },
  {
    id: "maicon-silva",
    name: "Maicon Silva",
    rating: 5,
    photo: maiconSilvaPhoto,
    text: "A melhor empresa de serviço SaaS do Brasil, muita qualidade, e que plataforma bem desenvolvida.",
    excerpt: "A melhor empresa de serviço SaaS do Brasil, muita qualidade, e que plataforma bem desenvolvida.",
    highlights: ["plataforma bem desenvolvida"],
  },
  {
    id: "mirela-oliveira",
    name: "Mirela Oliveira",
    rating: 5,
    photo: mirelaOliveiraPhoto,
    text: "Melhor empresa do Brasil!",
    excerpt: "Melhor empresa do Brasil!",
    highlights: [],
  },
  {
    id: "augustoc9contabil",
    name: "augustoc9contabil",
    rating: 5,
    photo: augustoc9contabilPhoto,
    text: "Atendimento de excelência!",
    excerpt: "Atendimento de excelência!",
    highlights: [],
  },
  {
    id: "luiza-aguiar-miranda-dias",
    name: "Luiza Aguiar Miranda Dias",
    rating: 5,
    photo: luizaAguiarMirandaDiasPhoto,
    text: "O Melhor sistema!",
    excerpt: "O Melhor sistema!",
    highlights: [],
  },
  {
    id: "ramizla-madeira",
    name: "Ramizla De Araújo Madeira",
    rating: 5,
    photo: ramizlaMadeiraPhoto,
    text: "Muito bom!!!",
    excerpt: "Muito bom!!!",
    highlights: [],
  },
  {
    id: "jessica",
    name: "jessica jessica",
    rating: 5,
    photo: jessicaPhoto,
    text: "Excelente 👏",
    excerpt: "Excelente 👏",
    highlights: [],
  },
  {
    id: "livia-santos",
    name: "Livia Santos (Baixinha)",
    rating: 5,
    photo: liviaSantosPhoto,
    text: "Muito bom",
    excerpt: "Muito bom",
    highlights: [],
  },
];

// Seleção editorial do PDF: mantém os relatos detalhados e a extensão do documento.
export const PROPOSAL_PDF_REVIEWS = PROPOSAL_REVIEWS.filter(review =>
  ["rayellen-prudencio", "glacial-cold-brasil", "mauro-rossoni"].includes(review.id),
);
