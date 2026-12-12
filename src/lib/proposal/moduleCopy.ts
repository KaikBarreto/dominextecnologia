import {
  Building2,
  ClipboardCheck,
  FileText,
  Wallet,
  Users,
  MessageCircle,
  Network,
  Paintbrush,
  Video,
  Store,
  Package,
  Calculator,
} from "lucide-react";
const COPY: Record<string, { description: string; icon: typeof Building2 }> = {
  basic: {
    icon: Building2,
    description:
      "Organize toda a operação em um só lugar. Da agenda ao financeiro, sua equipe ganha clareza e você acompanha o que precisa de atenção.",
  },
  customer_portal: {
    icon: ClipboardCheck,
    description:
      "Dê autonomia ao cliente para acompanhar os serviços e consultar informações, reduzindo mensagens e retrabalho da equipe.",
  },
  contracts: {
    icon: FileText,
    description:
      "Transforme contratos recorrentes e PMOC em uma rotina organizada, com planejamento das visitas e documentação acessível.",
  },
  rh: {
    icon: Users,
    description:
      "Acompanhe funcionários, jornadas e ponto para organizar a equipe com mais segurança e menos controles paralelos.",
  },
  crm: {
    icon: Network,
    description:
      "Visualize cada oportunidade no funil comercial e acompanhe o próximo passo para não deixar vendas pelo caminho.",
  },
  nfe: {
    icon: FileText,
    description:
      "Emita notas fiscais a partir da operação e centralize os documentos para reduzir digitação e agilizar o faturamento.",
  },
  cobrancas: {
    icon: Wallet,
    description:
      "Facilite o recebimento com Pix, boleto e cartão. Centralize cobranças e acompanhe pagamentos com menos trabalho manual.",
  },
  whatsapp: {
    icon: MessageCircle,
    description:
      "Mantenha seus clientes informados com avisos automáticos pelo WhatsApp e reduza o tempo gasto em mensagens repetidas.",
  },
  white_label: {
    icon: Paintbrush,
    description:
      "Apresente o sistema com a identidade da sua empresa, reforçando sua marca em cada contato com o cliente.",
  },
  video_questions: {
    icon: Video,
    description:
      "Explique etapas em vídeo nos checklists e ajude a equipe a executar os serviços com mais consistência.",
  },
  pricing_advanced: {
    icon: Calculator,
    description:
      "Monte orçamentos com mais agilidade e clareza de custos para negociar com confiança e proteger sua margem.",
  },
  pdv: {
    icon: Store,
    description:
      "Atenda no balcão, registre vendas e acompanhe caixa e estoque no mesmo fluxo, com mais agilidade no atendimento.",
  },
  service_operations: {
    icon: ClipboardCheck,
    description:
      "Conecte a loja à prestação de serviços, com ordens de serviço, agenda e acompanhamento da equipe em campo.",
  },
};
export function proposalModuleCopy(code: string, fallback?: string | null) {
  return (
    COPY[code] ?? {
      icon: Package,
      description:
        fallback ||
        "Amplie as possibilidades da sua operação com este módulo integrado ao seu plano.",
    }
  );
}
