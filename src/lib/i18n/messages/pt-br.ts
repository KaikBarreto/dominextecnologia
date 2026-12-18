// ─────────────────────────────────────────────────────────────────────────────
// i18n, strings de UI do SITE PÚBLICO (pt-br é a FONTE da verdade do shape).
//
// pt-br carrega o texto EXATO que hoje está cravado no JSX (nada reescrito aqui:
// é só mover string pra chave). en traduz; es/fr caem no fallback pt-br por ora.
//
// Organização por ÁREA (sustentável conforme o site cresce):
//   • nav        → LandingNavbar (labels, mega-menus, taglines, CTAs)
//   • footer     → LandingFooter (colunas, copy, tagline)
//   • segmentLabels / moduleLabels → nomes exibidos no mega-menu/rodapé,
//     chaveados pelo SLUG (estável entre idiomas; o slug NUNCA muda).
//   • home       → seções da Landing (hero, features, pricing, faq, etc.)
//   • quemSomos  → página institucional /quem-somos
//   • privacidade / termos → páginas legais (tradução automática; ver relatório)
//
// Conteúdo longo de segmento/módulo/blog NÃO vem por aqui, é dados por idioma
// em content/<locale>.ts (outra frente).
//
// APP LOGADO: o namespace `app` NÃO vive mais inline aqui, ele é organizado por
// DOMÍNIO em `messages/app/*.ts` (cada arquivo com os 4 locales juntos) e agregado
// por `appByLocale` (messages/app/index.ts). pt-br usa `appByLocale['pt-br']`;
// en/es/fr recebem sua fatia em messages/index.ts (não sobrescrevem `app` inline).
// ─────────────────────────────────────────────────────────────────────────────

import { appByLocale } from './app';

export const ptBr = {
  languageSelector: {
    label: 'Idioma',
    ariaLabel: 'Selecionar idioma',
  },

  // ── Navbar ──────────────────────────────────────────────────────────────
  nav: {
    platform: 'Plataforma',
    solutions: 'Funcionalidades',
    segments: 'Segmentos',
    pricing: 'Preços',
    blog: 'Blog',
    login: 'Entrar',
    signup: 'Falar no WhatsApp',
    trialSticky: 'Falar no WhatsApp',
    openMenu: 'Menu',
    openMenuAria: 'Abrir menu',
    closeMenuAria: 'Fechar menu',
    solutionsMenuAria: 'Nossas soluções',
    solutionsMenuHeader: 'Tudo o que a plataforma conecta',
    segmentsMenuAria: 'Nossos segmentos',
    segmentsMenuHeader: 'Nossos segmentos',
    // Taglines do mega-menu Soluções, chaveadas pelo slug do módulo.
    solutionTaglines: {
      'os-digital': 'OS no app, agenda organizada e equipe no mapa ao vivo.',
      'sistema-pmoc': 'Relatório PMOC automático pela Lei 13.589/2018.',
      'sistema-crm': 'Funil de clientes e propostas até fechar o negócio.',
      'controle-financeiro': 'Contas a pagar, a receber e fluxo de caixa no controle.',
      'ponto-e-folha': 'Ponto da equipe, vales e folha sem planilha paralela.',
      'emissao-de-nota-fiscal': 'NFS-e, NF-e e NFC-e ligadas a clientes, vendas e financeiro.',
      'portal-do-cliente': 'Seu cliente acompanha OS, orçamentos e histórico online.',
      'controle-de-estoque': 'Peças e materiais com baixa automática a cada OS.',
      'sistema-de-orcamentos': 'Precificação, proposta por link e conversão em OS.',
      'gestao-de-contratos': 'Recorrências, documentos e visitas geradas no prazo.',
      'rastreamento-de-equipes': 'Equipe no mapa ao vivo e rota do dia organizada.',
      'area-do-tecnico': 'Calculadoras, gases e catálogo de equipamentos no bolso.',
      'integracao-whatsapp': 'Avisos automáticos de OS e cobranças no número da empresa.',
      'cobrancas-automaticas': 'Pix, boleto, cartão e recorrência ligados ao financeiro.',
      'pdv-e-loja': 'Venda, caixa, fiado e estoque na mesma operação.',
    },
    // Taglines do mega-menu Segmentos, chaveadas pelo slug do segmento.
    segmentTaglines: {
      'sistema-para-refrigeracao': 'OS, PMOC e controle de gás por equipamento.',
      'sistema-para-eletricistas': 'Laudos, ART e instalações sob controle.',
      'sistema-para-energia-solar': 'Projeto, instalação e O&M de usinas.',
      'sistema-para-provedores': 'Instalação, suporte e visita técnica de FTTH.',
      'sistema-para-cftv': 'Câmeras, alarmes e ronda com histórico.',
      'sistema-para-construcao-civil': 'Obras, equipes e medições no campo.',
      'sistema-para-elevadores': 'Manutenção preventiva e chamados em dia.',
      'sistema-para-limpeza-conservacao': 'Postos, rondas e equipes organizados.',
      'sistema-para-dedetizacao': 'Certificados, MIP e contratos recorrentes.',
      'sistema-para-assistencia-tecnica': 'Entrada de aparelho, diagnóstico e orçamento por link.',
    },
  },

  // ── Nomes exibidos dos módulos no menu/rodapé, chaveados pelo slug ────────
  moduleLabels: {
    'os-digital': 'OS Digital, Agenda e Rastreamento',
    'sistema-pmoc': 'PMOC',
    'sistema-crm': 'CRM & Vendas',
    'controle-financeiro': 'Financeiro',
    'ponto-e-folha': 'Funcionários (RH)',
    'emissao-de-nota-fiscal': 'Emissão de Nota Fiscal',
    'portal-do-cliente': 'Portal do Cliente',
    'controle-de-estoque': 'Estoque',
    'sistema-de-orcamentos': 'Orçamentos',
    'gestao-de-contratos': 'Contratos',
    'rastreamento-de-equipes': 'Rastreamento & Agenda',
    'area-do-tecnico': 'Área do Técnico™',
    'integracao-whatsapp': 'WhatsApp integrado',
    'cobrancas-automaticas': 'Cobranças',
    'pdv-e-loja': 'PDV (Loja)',
  },

  // ── Nomes exibidos dos segmentos no menu/rodapé/home, pelo slug ───────────
  segmentLabels: {
    'sistema-para-refrigeracao': 'Refrigeração e Climatização',
    'sistema-para-eletricistas': 'Instalações Elétricas',
    'sistema-para-energia-solar': 'Energia Solar',
    'sistema-para-provedores': 'Telecomunicações / Provedores',
    'sistema-para-cftv': 'CFTV e Segurança Eletrônica',
    'sistema-para-construcao-civil': 'Construção Civil',
    'sistema-para-elevadores': 'Elevadores',
    'sistema-para-limpeza-conservacao': 'Limpeza e Conservação',
    'sistema-para-dedetizacao': 'Dedetização',
    'sistema-para-assistencia-tecnica': 'Assistência Técnica (TI)',
  },

  // ── Rodapé ────────────────────────────────────────────────────────────────
  footer: {
    tagline: 'Domine a execução do seu negócio.',
    solutions: 'Funcionalidades',
    segments: 'Segmentos',
    institutional: 'Institucional',
    linkAbout: 'Quem somos',
    linkBlog: 'Blog',
    linkDevelopers: 'Para desenvolvedores / API',
    linkTerms: 'Termos de uso',
    linkPrivacy: 'Política de Privacidade',
    copyright: 'Todos os direitos reservados. Feito para quem domina o campo.',
  },

  // ── Chrome das páginas de segmento/módulo (strings cravadas no JSX) ────────
  // Reutilizado por SegmentLandingPage e ModuleLandingPage. Só o "chrome"
  // (headings/labels de seção/CTAs); o conteúdo dos itens vem de content/<locale>.
  pageChrome: {
    ctaTrial: 'Falar no WhatsApp',
    seePlans: 'Conhecer recursos',
    seeAllPlans: 'Ver todos os planos',
    faqHeading: 'Perguntas frequentes',
    problemLabel: 'O problema',
    withDominex: 'Com a Dominex',
    // Planos (ponte). Valores comerciais são apresentados somente no atendimento.
    pricing: {
      heading: 'Planos para cada fase da sua operação',
      subtitle:
        'Conheça os recursos de cada plano e fale no WhatsApp para receber uma proposta adequada à sua operação.',
    },
    // Só do SEGMENTO (no módulo essas seções vêm do data.*).
    segment: {
      painsHeading: 'As dores do dia a dia, resolvidas',
      painsSubheading: 'Onde a operação trava no improviso, a Dominex entra no controle',
      featuresHeading: 'Tudo que sua operação precisa, em um só lugar',
      featuresSubheading:
        'Do chamado ao relatório, a Dominex cobre cada etapa do serviço em campo',
      testimonialsHeading: 'Quem usa a Dominex, não volta para o improviso',
    },
    // Seletor de nicho (Área do Técnico™).
    nicheSearchPlaceholder: 'Buscar nicho...',
    nicheEmpty: 'Nenhum nicho encontrado.',
    moduleNav: {
      overview: 'Visão geral',
      workflow: 'Como funciona',
      resources: 'Recursos',
      faq: 'Dúvidas',
    },
    motionMock: {
      label: 'Vídeo explicativo',
      status: 'Motion em produção',
      placeholder: 'Espaço reservado · vertical 9:16',
      play: 'Reproduzir demonstração',
      storyboard: 'Roteiro visual do módulo',
      previewTitle: '{module} na Dominex',
      sectionEyebrow: 'Demonstração da função',
      sectionTitle: 'Veja {module} funcionando na prática',
      sectionReady:
        'Veja o fluxo desta função em um motion vertical, com leitura confortável no celular e presença no desktop.',
      sectionPending:
        'O vídeo motion vertical vai mostrar o fluxo desta função em menos de um minuto, com leitura confortável no celular e presença no desktop.',
      sectionFormat: 'Formato vertical · 9:16 · com legendas',
      frameStatus: 'Vídeo motion em produção',
      framePlaceholder: 'Espaço reservado em 9:16',
      videoAria: 'Demonstração em vídeo de {module}',
      unsupported: 'Seu navegador não oferece suporte a vídeo HTML5.',
    },
    featureCarousel: {
      eyebrow: 'Recursos',
      pageChooser: 'Selecionar página do carrossel',
      goToPage: 'Ir para a página {page} de {total}',
      previous: 'Ver recursos anteriores',
      next: 'Ver próximos recursos',
      status: 'Página {page} de {total}. Exibindo recursos {from} a {to} de {count}.',
      empty: 'Os recursos desta solução serão apresentados em breve.',
    },
    whatsappFloat: {
      regionAria: 'Atendimento pelo WhatsApp',
      responseTime: 'Respondemos em até 5 min',
      buttonAria: 'Fale conosco no WhatsApp',
      signupMessage: 'Oi! Vim pelo site da Dominex e estou fazendo meu cadastro (ref {ref}).',
    },
    areaTechnician: {
      heroPrefix: 'Cada serviço e ferramenta técnica',
      heroHighlight: 'no mesmo app',
      heroSubtitle:
        'Da ordem de serviço ao cálculo técnico, sua equipe resolve o trabalho em campo pelo celular, com recursos pensados para cada segmento.',
      exploreTools: 'Explorar ferramentas',
      videoEyebrow: 'Veja funcionando',
      videoTitle: 'O atendimento inteiro cabe na mão do técnico',
      videoSubtitle:
        'Veja como a equipe abre a OS, consulta informações e conclui o serviço em uma experiência feita para o celular.',
      videoBadges: ['Vídeo vertical 9:16', 'Controle de som', 'Sem reprodução automática'],
      videoAria: 'Demonstração em vídeo da Área do Técnico',
      videoUnsupported: 'Seu navegador não oferece suporte a vídeo HTML5.',
      toolsEyebrow: 'Ferramentas por segmento',
      toolsTitle: 'A mesma Área do Técnico, adaptada ao trabalho de cada equipe',
      toolsSubtitle:
        'Escolha um segmento para conhecer as ferramentas, o que cada uma resolve e o que já está disponível no produto.',
      segmentPicker: 'Escolha um segmento',
      available: 'Disponível agora',
      planned: 'Em planejamento',
      toolSingular: 'ferramenta',
      toolPlural: 'ferramentas',
      toolListTitle: 'O que o técnico encontra aqui',
      plannedNote: 'Prévia do conjunto planejado para este segmento.',
      genericSegmentDescription: 'Ferramentas pensadas para o trabalho diário de {segment}.',
      realPreviewAlt: 'Tela real das ferramentas para {segment}',
      plannedPreviewAlt: 'Prévia da seleção de ferramentas na Área do Técnico',
      toolsCta: 'Quero ver a Área do Técnico na minha empresa',
      flowEyebrow: 'Do chamado à entrega',
      flowTitle: 'O campo trabalha sem depender do escritório',
      flowSubtitle:
        'Informação pronta para executar, evidências organizadas e uma conclusão profissional na frente do cliente.',
      flowSteps: [
        {
          title: 'Recebe a OS completa',
          description: 'Cliente, endereço, equipamento, histórico e checklist chegam organizados no celular.',
          alt: 'Tela inicial real da Área do Técnico com as ordens de serviço',
        },
        {
          title: 'Resolve sem improviso',
          description: 'Ferramentas e referências do segmento ajudam o técnico a decidir e calcular no local.',
          alt: 'Tela real das ferramentas disponíveis na Área do Técnico',
        },
        {
          title: 'Entrega na hora',
          description: 'O cliente confere, assina no celular e recebe um atendimento com começo, meio e fim.',
          alt: 'Tela real do relatório compartilhado ao concluir a ordem de serviço',
        },
      ],
      flowBadges: ['Instala pelo navegador', 'Fotos dentro da OS', 'Ferramentas no mesmo acesso'],
    },
  },

  // ── Home ────────────────────────────────────────────────────────────────
  home: {
    hero: {
      typedPre: 'Domine a execução do ',
      typedHighlight: 'seu negócio.',
      srHeadline:
        'Sistema de ordem de serviço, PMOC e gestão para refrigeração e equipes de campo. Domine a execução do seu negócio.',
      subtitle:
        'Chega de planilhas soltas, informação espalhada e retrabalho. A Dominex conecta atendimento, campo, WhatsApp, cobranças, financeiro, estoque e loja para sua empresa crescer com controle.',
      ctaPrimary: 'Falar no WhatsApp',
      ctaSecondary: 'Conhecer recursos',
      videoUnsupported: 'Seu navegador não suporta vídeo HTML5.',
      videoLabel: 'Demonstração da Dominex',
    },
    problemSolution: {
      problemsTitle: 'Sua operação travada no improviso?',
      solutionsTitle: 'Com a Dominex, você tem controle total',
      problems: [
        'OS em papel ou Excel perdido',
        'Técnico sem informação no campo',
        'Cliente sem aviso sobre técnico, serviço ou cobrança',
        'Relatórios feitos na mão, horas depois',
        'Sem visibilidade do que está acontecendo agora',
      ],
      solutions: [
        'OS digital criada em segundos',
        'App para o técnico com tudo que precisa',
        'WhatsApp e rastreamento atualizando o cliente',
        'Relatórios automáticos ao finalizar',
        'Dashboard com KPIs ao vivo',
      ],
    },
    features: {
      heading: 'Tudo que sua operação precisa, em um só lugar',
      subheading: 'Do chamado ao faturamento, a Dominex cobre cada etapa do serviço',
      cta: 'Falar no WhatsApp',
      items: [
        {
          title: 'OS Digital, Agenda e Rastreamento',
          description:
            'Crie e acompanhe OS com fotos, checklist e assinatura. Organize a agenda, distribua os chamados e veja a equipe no mapa ao vivo.',
        },
        {
          title: 'App do técnico em campo',
          description:
            'Aplicativo instalável no celular: o técnico recebe a OS, faz check-in, tira fotos e coleta a assinatura do cliente, direto do campo.',
        },
        {
          title: 'PMOC automático',
          description:
            'Gere o PMOC pela Lei 13.589/2018 por equipamento, com visitas, checklist e a planilha pronta. Preventivas recorrentes no piloto automático.',
        },
        {
          title: 'CRM e vendas',
          description:
            'Funil de clientes, orçamentos e propostas até fechar o negócio. Acompanhe cada oportunidade sem perder o ponto do follow-up.',
        },
        {
          title: 'Financeiro completo',
          description:
            'Contas a pagar e a receber, fluxo de caixa, cartões e categorias. Saiba quanto entra, quanto sai e o que sobra de verdade.',
        },
        {
          title: 'Funcionários (RH)',
          description:
            'Controle de ponto da equipe, vales, bônus e folha de pagamento. Recibos prontos, sem planilha paralela.',
        },
        {
          title: 'Emissão de Nota Fiscal',
          description:
            'Emita NFS-e, NF-e e NFC-e direto pela plataforma, com clientes, vendas e financeiro no mesmo fluxo.',
        },
        {
          title: 'Portal do cliente',
          description:
            'Seu cliente acompanha OS, orçamentos e histórico por link, sem precisar ligar. Mais transparência, menos telefone tocando.',
        },
        {
          title: 'Controle de estoque',
          description:
            'Peças e materiais com baixa automática a cada OS. Saiba o que tem em mãos antes de prometer prazo ao cliente.',
        },
        {
          title: 'Orçamentos',
          description:
            'Forme o preço com custos e BDI, envie a proposta por link e transforme a aprovação em OS sem digitar tudo de novo.',
        },
        {
          title: 'Contratos',
          description:
            'Organize vigência, unidades e documentos. A recorrência gera as próximas visitas e mantém o histórico do contrato em dia.',
        },
        {
          title: 'Área do Técnico™',
          description:
            'Calculadoras, tabelas de gases e catálogo de equipamentos no bolso do técnico. É a caixa de ferramentas que faltava no celular dele.',
        },
        {
          title: 'Relatórios e indicadores',
          description:
            'Painel com OS por status, tempo médio de atendimento e avaliação dos clientes. Decisões baseadas em dados, não no achismo.',
        },
        {
          title: 'WhatsApp integrado',
          description:
            'Conecte o número da empresa por QR Code e automatize avisos de técnico a caminho, serviço iniciado, OS concluída e etapas da cobrança.',
        },
        {
          title: 'Cobranças com Pix, boleto e cartão',
          description:
            'Gere cobranças avulsas ou recorrentes, compartilhe o link de pagamento e mantenha o recebimento conciliado com o financeiro.',
        },
        {
          title: 'PDV (Loja), caixa e operação de balcão',
          description:
            'Venda no balcão com código de barras, pagamento misto, fiado, baixa de estoque e controle do turno de caixa na mesma operação.',
        },
      ],
    },
    howItWorks: {
      heading: 'Simples de começar, poderoso para escalar',
      steps: [
        {
          title: 'Cadastre seus clientes e técnicos',
          desc: 'Importe ou cadastre em minutos. Configure grupos, regiões e permissões para cada perfil.',
        },
        {
          title: 'Crie e distribua ordens de serviço',
          desc: 'Abra uma OS em segundos, atribua ao técnico certo e acompanhe em tempo real no painel.',
        },
        {
          title: 'Analise e cresça',
          desc: 'Relatórios automáticos, avaliações de clientes e métricas de desempenho para decisões mais rápidas.',
        },
      ],
    },
    productMockup: {
      heading: 'O painel que seu time vai amar usar',
      subheading:
        'Interface intuitiva e poderosa, projetada para gestores de equipes de campo',
      searchPlaceholder: 'Buscar OS...',
      filters: 'Filtros',
      liveMap: 'Mapa ao vivo',
      sidebar: {
        dashboard: 'Dashboard',
        serviceOrders: 'Ordens de Serviço',
        schedule: 'Agenda',
        clients: 'Clientes',
        settings: 'Configurações',
      },
      status: {
        open: 'Aberta',
        inProgress: 'Em andamento',
        done: 'Concluída',
        blocked: 'Impedida',
      },
    },
    testimonials: {
      heading: 'Quem usa a Dominex, não volta para o improviso',
      items: [
        {
          quote:
            'Antes perdíamos 3 horas por dia com relatórios manuais. Hoje fechamos tudo em 15 minutos. Resultado real.',
          role: 'Gestor de Operações',
        },
        {
          quote:
            'A equipe de campo ganhou autonomia e nosso cliente passou a confiar mais no nosso serviço.',
          role: 'Diretora',
        },
        {
          quote:
            'Em 2 semanas já tínhamos visibilidade total das OS. Nunca mais um chamado perdido.',
          role: 'Fundador',
        },
      ],
    },
    segments: {
      heading: 'Para qualquer empresa com equipe em campo',
      subheading: 'Atendemos diversos segmentos de serviços externos',
      hoverHint: 'Clique para ver mais',
      ariaSuffix: 'ver Dominex para esse segmento',
      imageAltPrefix: 'Dominex para',
    },
    pricing: {
      heading: 'Planos que crescem com a sua operação',
      contactForPricing: 'Planos a partir de R$ 97/mês, com opções para equipes de 3 a 15 usuários.',
      perMonth: '/mês',
      mostPopular: '⭐ Mais popular',
      featuresLabel: 'Recursos',
      ctaTrial: 'Falar no WhatsApp',
      enterpriseBadge: 'Enterprise',
      plans: {
        excecao: {
          name: 'EXCEÇÃO',
          desc: 'Operação essencial e enxuta para equipes pequenas',
          features: [
            'Ordens de Serviço e Rastreamento',
            'Agenda e Tarefas',
            'Clientes',
            'Equipamentos',
            '3 usuários inclusos',
            'Sem Orçamentos, Portal do Cliente e Financeiro',
          ],
        },
        start: {
          name: 'Essencial',
          desc: 'Gestão básica para pequenas equipes',
          features: [
            'OS ilimitadas',
            '5 usuários inclusos',
            'App para técnicos',
            'Agenda e calendário',
            'Portal do cliente',
            'Precificação avançada (BDI)',
            'Perguntas em vídeo nos checklists',
            'Financeiro completo: contas, DRE e DFC',
            'Suporte por email',
          ],
        },
        avancado: {
          name: 'Pro',
          desc: 'Para empresas que precisam de RH e finanças',
          features: [
            'Tudo do Essencial +',
            '10 usuários inclusos',
            'Módulo Funcionários / RH',
            'Gestão de Contratos e PMOC',
          ],
        },
        master: {
          name: 'Business',
          desc: 'Operação completa com CRM e portal',
          features: [
            'Tudo do Pro +',
            '15 usuários inclusos',
            'CRM / Funil de vendas',
            'Emissão de Nota Fiscal',
            'White Label (sua marca)',
            'Suporte prioritário',
          ],
        },
        enterprise: {
          name: 'Plano Enterprise',
          desc: 'Personalize seu plano sob medida para a sua operação.',
          cta: 'Falar com Consultor',
        },
      },
    },
    faq: {
      heading: 'Perguntas frequentes',
      items: [
        {
          q: 'A Dominex serve para qual tipo de empresa?',
          a: 'Para empresas que prestam serviços técnicos em campo: refrigeração e climatização, PMOC, manutenção predial, elétrica, dedetização, telecom, segurança eletrônica, instalações, assistência técnica e qualquer operação que envolva equipes externas e ordens de serviço.',
        },
        {
          q: 'Funciona em celular? Tem app para o técnico?',
          a: 'Sim. A plataforma é 100% web e responsiva (funciona em qualquer navegador) e o técnico acessa por um app PWA instalável no Android e iOS, com check-in/out, fotos, assinatura digital e checklists.',
        },
        {
          q: 'Como funciona o teste grátis?',
          a: 'São 7 dias com acesso a todos os módulos, sem precisar de cartão de crédito. A DomiFlix destaca como trilha principal a base do sistema e as funções do plano escolhido; os demais módulos ficam livres para você conhecer antes de decidir.',
        },
        {
          q: 'Os dados das ordens de serviço ficam guardados para sempre?',
          a: 'Sim. Mantemos o histórico completo de OS, equipamentos, clientes e relatórios sem limite de retenção enquanto sua assinatura estiver ativa, garantindo rastreabilidade para garantias, auditorias e PMOC.',
        },
        {
          q: 'Consigo controlar PMOC e contratos recorrentes?',
          a: 'Sim. A Dominex gera automaticamente as ordens de serviço dos contratos de manutenção (mensal, bimestral, trimestral etc.) e mantém o calendário PMOC organizado por equipamento e cliente.',
        },
        {
          q: 'Posso personalizar formulários, checklists e relatórios?',
          a: 'Sim. Em todos os planos, inclusive no Essencial, você cria templates de checklists por tipo de serviço, define campos obrigatórios, fotos, assinatura e respostas em vídeo. O técnico pode gravar clipes curtos (até 15 segundos) direto do celular em campo, e o cliente vê os vídeos no link da OS. Os relatórios de OS são gerados em PDF com a sua marca, cores e logotipo.',
        },
        {
          q: 'Tem CRM e funil de vendas integrado?',
          a: 'Sim. O plano Business inclui um CRM completo com funil Kanban, etapas customizáveis, webhooks para captação de leads e conversão direta em orçamentos e ordens de serviço.',
        },
        {
          q: 'Consigo controlar o financeiro, contas a pagar e DRE?',
          a: 'Sim. A partir do plano Essencial você tem o financeiro completo: contas a pagar/receber, múltiplas contas bancárias, fluxo de caixa, recorrências, conciliação por categoria, DRE e DFC. Cobranças online por Pix, boleto ou cartão e assinaturas recorrentes fazem parte do módulo adicional Cobranças. Apenas o plano Exceção não inclui a área financeira.',
        },
        {
          q: 'Como funciona o controle de ponto e folha dos funcionários?',
          a: 'O módulo de RH permite registro de ponto pelo próprio funcionário, controle de horas, faltas, vales, bônus e geração de extratos individuais com cálculo proporcional à jornada.',
        },
        {
          q: 'Posso ter mais usuários do que o plano permite?',
          a: 'Sim. Você pode adicionar usuários extras a qualquer plano por uma taxa mensal adicional, ou migrar para um plano superior quando precisar de mais recursos.',
        },
        {
          q: 'Como é o suporte? Falo com gente de verdade?',
          a: 'Sim. Atendimento humano via WhatsApp e e-mail em horário comercial. Os planos Business e Enterprise contam com suporte prioritário e gestor de conta dedicado.',
        },
        {
          q: 'Meus dados estão seguros? E a LGPD?',
          a: 'Utilizamos infraestrutura em nuvem (Supabase) com criptografia em trânsito e em repouso, backups automáticos e isolamento entre empresas (multi-tenant). Estamos em processo de adequação contínua à LGPD. Você pode acessar nossa Política de Privacidade para detalhes sobre coleta, uso e seus direitos como titular.',
        },
      ],
    },
    ctaFinal: {
      heading: 'Comece hoje. Resultados em dias.',
      subtitle:
        '7 dias grátis, sem cartão, sem burocracia. Configure em minutos e veja sua equipe ganhar produtividade.',
      ctaPrimary: 'Falar no WhatsApp',
      ctaSecondary: 'Tirar dúvidas pelo WhatsApp',
    },
  },

  // ── Quem somos ────────────────────────────────────────────────────────────
  quemSomos: {
    heroBadge: 'Sobre a Dominex',
    heroTitlePre: 'Quem domina o campo,',
    heroTitleHighlight: 'domina a operação',
    heroSubtitle:
      'A Dominex existe para tirar da papelada o trabalho de quem presta serviço de campo. Um sistema só, no celular e no computador, pra conduzir a operação do orçamento ao recibo.',
    ctaTrial: 'Falar no WhatsApp',
    ctaPricing: 'Conhecer recursos',
    missionTitle: 'Nossa missão',
    missionP1Strong: 'ordem de serviço, PMOC e gestão',
    missionP1:
      'A Dominex é um sistema de {strong} feito para empresas de serviço e equipes de campo: refrigeração e climatização, elétrica, energia solar, CFTV, provedores de internet, elevadores, dedetização, limpeza, construção e muito mais.',
    missionP2:
      'Acreditamos que o técnico não deveria perder tempo com ordem de serviço em papel, nem o gestor deveria ficar no escuro sobre o que acontece na rua. Por isso reunimos num lugar só o que antes vivia espalhado em caderno, grupo de WhatsApp e planilha: CRM, orçamento, contrato, ordem de serviço, PMOC, rastreamento de equipe, controle de estoque, financeiro e folha.',
    missionP3:
      'Nosso compromisso é simples: deixar a operação organizada, rastreável e fácil de tocar. Assim, você foca no serviço bem feito, não na burocracia.',
    valuesTitle: 'No que a gente acredita',
    valuesSubtitle: 'Os princípios que guiam cada decisão sobre o produto.',
    values: [
      {
        title: 'Tudo no celular do técnico',
        body: 'Equipe em campo precisa de tudo na mão. O app é instalável no celular e o técnico abre a ordem de serviço, registra foto, checklist e assinatura direto no local do serviço, sem papel e sem voltar pro escritório.',
      },
      {
        title: 'Feito pra quem domina o campo',
        body: 'Nascemos perto da operação de serviço, não da planilha. Cada tela é pensada pro técnico na rua e pro gestor que precisa enxergar tudo de longe.',
      },
      {
        title: 'Rápido de começar',
        body: 'Sem implantação interminável. Você cria a conta, cadastra sua equipe e já está emitindo ordem de serviço no mesmo dia, sem cartão pra testar.',
      },
      {
        title: 'Seus dados são seus',
        body: 'Isolamento por empresa, controle de acesso por permissão e documentos sempre rastreáveis. Cada cliente vê só o que é dele.',
      },
      {
        title: 'Do orçamento ao recibo',
        body: 'CRM, orçamento, ordem de serviço, PMOC, financeiro e folha no mesmo lugar. Um sistema só pra conduzir o serviço de ponta a ponta.',
      },
      {
        title: 'Suporte que entende o ramo',
        body: 'Falamos a língua de quem presta serviço de campo. Quando você chama, do outro lado tem gente que conhece a sua rotina.',
      },
    ],
    finalCtaTitle: 'Experimente a Dominex na sua operação',
    finalCtaSubtitle:
      'São 7 dias grátis, sem cartão de crédito. Cadastre sua equipe e comece a emitir ordem de serviço hoje mesmo.',
  },

  // ── Política de Privacidade (texto jurídico, validar antes de oficializar) ─
  privacidade: {
    back: '← Voltar',
    title: 'Política de Privacidade',
    version: 'Versão 1.1. Última atualização: dezembro de 2026',
    s1Title: '1. Identificação do Controlador',
    s1P1Strong: 'Dominex Tecnologia',
    s1P1: '{strong} é a controladora dos dados pessoais tratados nesta plataforma, nos termos da Lei nº 13.709/2018 (LGPD).',
    s1DpoStrong: 'Encarregado de Dados (DPO):',
    s1Dpo: 'Em processo de nomeação conforme Art. 41 da LGPD.',
    s1Contact: 'Canal de contato:',
    s2Title: '2. Dados Pessoais Coletados',
    s2Intro: 'Coletamos as seguintes categorias de dados pessoais:',
    s2Items: [
      { strong: 'Cadastrais:', rest: 'nome, e-mail, telefone, CPF/CNPJ' },
      { strong: 'De acesso:', rest: 'logs de login, endereço IP, user-agent, sessões ativas' },
      { strong: 'De funcionários:', rest: 'nome, CPF, telefone, endereço, chave PIX, salário, jornada' },
      { strong: 'De geolocalização:', rest: 'coordenadas GPS dos técnicos durante atendimentos (a cada 30s)' },
      { strong: 'Biométricos/imagem:', rest: 'selfies para registro de ponto eletrônico e fotos de equipamentos' },
      { strong: 'De clientes da empresa-usuária:', rest: 'nome, CPF/CNPJ, e-mail, telefone, endereço, equipamentos' },
      { strong: 'De cadastro iniciado no site:', rest: 'nome, WhatsApp, e-mail e nome da empresa informados no formulário de cadastro antes de concluir a conta (só campos completos), com a campanha de origem do anúncio' },
      { strong: 'Financeiros:', rest: 'registros de transações (sem dados de cartão de crédito, processados por gateways externos)' },
    ],
    s3Title: '3. Finalidades e Bases Legais (Art. 7º e 11 LGPD)',
    s3ColPurpose: 'Finalidade',
    s3ColBasis: 'Base Legal',
    s3Rows: [
      ['Prestação do serviço de gestão de OS e equipes', 'Execução de contrato (Art. 7º V)'],
      ['Controle de ponto e jornada de trabalho', 'Cumprimento de obrigação legal (Art. 7º II)'],
      ['Rastreamento de técnicos em campo durante atendimentos', 'Legítimo interesse + consentimento (Art. 7º IX e I)'],
      ['Registro de ponto com selfie (biometria)', 'Consentimento específico (Art. 11 I)'],
      ['Comunicação sobre o serviço contratado', 'Execução de contrato (Art. 7º V)'],
      ['Melhoria e segurança da plataforma', 'Legítimo interesse (Art. 7º IX)'],
      ['Contato comercial sobre o teste gratuito, quando o cadastro é iniciado e não concluído', 'Legítimo interesse (Art. 7º IX)'],
      ['Medição dos resultados dos nossos anúncios no site público', 'Legítimo interesse (Art. 7º IX)'],
      ['Cumprimento de obrigações fiscais e contábeis', 'Cumprimento de obrigação legal (Art. 7º II)'],
    ] as [string, string][],
    s4Title: '4. Compartilhamento com Terceiros (Sub-processadores)',
    s4Items: [
      { strong: 'Supabase Inc.', rest: '(EUA), banco de dados, autenticação e armazenamento de arquivos. Transferência internacional baseada em cláusulas contratuais padrão (Art. 33 LGPD).' },
      { strong: 'OpenStreetMap/Nominatim:', rest: 'geocodificação de endereços (proxiado pelo servidor, sem envio direto do IP do usuário).' },
      { strong: 'ViaCEP:', rest: 'consulta de CEP para autopreenchimento de endereço.' },
      { strong: 'Gateways de pagamento', rest: '(Stripe/Pagar.me/Mercado Pago), processamento de cobranças. Não temos acesso a dados de cartão.' },
    ],
    s4Note: 'Não vendemos nem alugamos dados pessoais. No site público, para medir o resultado dos nossos anúncios, o e-mail e o telefone de quem conclui ou inicia o cadastro podem ser enviados à Meta e ao Google em formato criptografado (hash), nunca em texto aberto e nunca dados de dentro da plataforma.',
    s5Title: '5. Retenção de Dados',
    s5Items: [
      'Dados da conta: enquanto o contrato estiver ativo + 90 dias após encerramento',
      'Registros fiscais e financeiros: 5 anos (obrigação legal)',
      'Logs de acesso: 6 meses',
      'Cadastro iniciado no site e não concluído: apagado em até 90 dias',
      'Dados de geolocalização: 12 meses',
      'Dados de ponto eletrônico: 5 anos (obrigação trabalhista)',
    ],
    s6Title: '6. Direitos do Titular (Art. 18 LGPD)',
    s6Intro: 'Você tem os seguintes direitos em relação aos seus dados pessoais:',
    s6Items: [
      'Confirmação da existência de tratamento',
      'Acesso aos dados',
      'Correção de dados incompletos, inexatos ou desatualizados',
      'Anonimização, bloqueio ou eliminação de dados desnecessários',
      'Portabilidade dos dados (formato estruturado)',
      'Eliminação dos dados tratados com base em consentimento',
      'Informação sobre compartilhamento com terceiros',
      'Revogação do consentimento',
    ],
    s6OutroPre: 'Para exercer seus direitos, acesse a ',
    s6OutroLink: 'Central de Dados',
    s6OutroMid: ' ou envie e-mail para ',
    s6OutroPost: '.',
    s7Title: '7. Cookies e Tecnologias de Rastreamento',
    s7P: 'Dentro da plataforma utilizamos apenas cookies essenciais para o funcionamento (autenticação e preferências de sessão), sem rastreamento publicitário. No site público (páginas de marketing, blog e cadastro) carregamos a tag do Google Ads e o Pixel da Meta, que gravam cookies de publicidade para medir quantas pessoas chegaram até nós pelos nossos anúncios e quantas concluíram o cadastro. Essas tags não são carregadas dentro da plataforma: sua navegação como cliente não é compartilhada com o Google nem com a Meta. A fonte Montserrat é carregada localmente, sem conexão ao Google Fonts.',
    s8Title: '8. Segurança',
    s8P: 'Adotamos medidas técnicas e organizacionais para proteger seus dados: criptografia TLS em trânsito, controle de acesso por empresa (multi-tenant com RLS no banco), autenticação segura e monitoramento de segurança.',
    s9Title: '9. Alterações nesta Política',
    s9P: 'Esta política pode ser atualizada periodicamente. Quando ocorrerem mudanças significativas, notificaremos por e-mail ou aviso na plataforma. A versão e data de atualização estão sempre indicadas no topo.',
    s10Title: '10. Contato e DPO',
    s10P: 'Para dúvidas, solicitações ou reclamações relacionadas à privacidade e proteção de dados:',
    s10NotePre: 'Você também pode registrar reclamação junto à ANPD (Autoridade Nacional de Proteção de Dados) em ',
    s10NoteUrl: 'https://www.gov.br/anpd',
    s10NoteUrlLabel: 'www.gov.br/anpd',
    s10NotePost: '.',
  },

  // ── Termos de Uso (texto jurídico, validar antes de oficializar) ──────────
  termos: {
    back: '← Voltar',
    title: 'Termos de Uso',
    version: 'Versão 1.0. Última atualização: abril de 2026',
    s1Title: '1. Aceitação dos Termos',
    s1Pre: 'Ao se cadastrar e utilizar a plataforma Dominex, você ("Usuário") concorda com estes Termos de Uso e com nossa ',
    s1Link: 'Política de Privacidade',
    s1Post: '. Caso não concorde, não utilize o serviço.',
    s2Title: '2. Descrição do Serviço',
    s2P: 'A Dominex é uma plataforma SaaS (Software as a Service) para gestão de equipes de campo, ordens de serviço, clientes, equipamentos, financeiro e recursos humanos, destinada a empresas prestadoras de serviços técnicos.',
    s3Title: '3. Cadastro e Conta',
    s3Items: [
      'O Usuário é responsável pela veracidade das informações fornecidas no cadastro.',
      'A conta é pessoal e intransferível. Não compartilhe suas credenciais.',
      'O Usuário é responsável por todas as atividades realizadas com sua conta.',
      'Informe imediatamente qualquer acesso não autorizado à sua conta.',
    ],
    s4Title: '4. Período de Teste',
    s4P: 'Oferecemos um período gratuito de 7 dias com acesso aos módulos disponíveis para avaliação. O plano selecionado orienta a trilha principal de onboarding e a futura contratação. Ao término do período, a conta é suspensa automaticamente caso não haja assinatura ativa. Os dados são mantidos por 90 dias adicionais para eventual reativação.',
    s5Title: '5. Propriedade dos Dados',
    s5Pre: 'Os dados inseridos na plataforma (clientes, ordens de serviço, funcionários, financeiro) são de propriedade da empresa-usuária. A Dominex os processa exclusivamente para prestar o serviço contratado, nos termos da ',
    s5Link: 'Política de Privacidade',
    s5Post: '.',
    s6Title: '6. Uso Aceitável',
    s6Intro: 'É vedado utilizar a plataforma para:',
    s6Items: [
      'Atividades ilegais ou que violem direitos de terceiros',
      'Envio de spam ou conteúdo malicioso',
      'Tentativas de acesso não autorizado a sistemas ou dados',
      'Revenda ou sublicenciamento do serviço sem autorização',
      'Engenharia reversa ou extração do código-fonte',
    ],
    s7Title: '7. Disponibilidade e SLA',
    s7P: 'Nos esforçamos para manter a plataforma disponível 24/7, porém não garantimos disponibilidade ininterrupta. Manutenções programadas serão comunicadas com antecedência mínima de 24 horas.',
    s8Title: '8. Suspensão e Cancelamento',
    s8P: 'Reservamo-nos o direito de suspender ou encerrar contas que violem estes Termos, após notificação ao Usuário. O cancelamento voluntário pode ser feito a qualquer momento nas configurações da conta.',
    s9Title: '9. Limitação de Responsabilidade',
    s9P: 'A Dominex não se responsabiliza por danos indiretos, perda de dados por falha do Usuário em realizar backups próprios, ou interrupções causadas por força maior ou falhas de terceiros (provedores de internet, infraestrutura de nuvem).',
    s10Title: '10. Alterações nos Termos',
    s10P: 'Podemos atualizar estes Termos periodicamente. Alterações significativas serão comunicadas com antecedência mínima de 30 dias por e-mail. O uso continuado do serviço após as alterações implica aceitação.',
    s11Title: '11. Foro e Lei Aplicável',
    s11P: 'Estes Termos são regidos pelas leis brasileiras. Fica eleito o foro da Comarca de São Paulo/SP para dirimir quaisquer controvérsias.',
    s12Title: '12. Contato',
    s12Pre: 'Dúvidas sobre estes Termos: ',
  },

  // ── Cadastro (/cadastro), stepper de 5 etapas ─────────────────────────────
  // Texto EXATO cravado hoje no Registration.tsx (só movido pra chave). Site
  // público: sem white-label, marca "Dominex". en/es/fr traduzem; ausências
  // caem no pt-br.
  registration: {
    // Logo + header
    logoTagline: 'Domine a execução do seu negócio.',
    title: 'Cadastro',
    subtitle: 'Teste grátis por 7 dias · Sem compromisso · Acesso total',

    // Rótulos das etapas (stepper). "steps" = versão completa (5 passos);
    // "stepsNoOrigin" = quando a origem vem da URL e a etapa Origem some.
    steps: {
      data: 'Dados',
      segment: 'Segmento',
      origin: 'Origem',
      access: 'Acesso',
      success: 'Sucesso',
    },

    // Etapa 1, Dados da empresa
    companyName: 'Nome da Empresa*',
    companyNamePlaceholder: 'Ex: Minha Empresa Ltda',
    country: 'País da empresa*',
    countryPlaceholder: 'Selecione o país',
    countrySearchPlaceholder: 'Buscar país ou moeda',
    countryEmpty: 'Nenhum país encontrado.',
    countryHint: 'Usaremos o país para sugerir idioma, moeda e fuso horário. Você poderá ajustar tudo depois.',
    contactName: 'Seu Nome Completo*',
    contactNamePlaceholder: 'Ex: João Silva',
    email: 'Email*',
    emailPlaceholder: 'email@exemplo.com',
    phone: 'Telefone*',
    phonePlaceholder: '(21) 98765-4321',
    emailChecking: 'Verificando disponibilidade…',
    emailTaken: 'Este e-mail já está em uso. Faça login ou use outro e-mail.',

    // Endereço (opcional, accordion)
    addressTitle: 'Endereço da empresa',
    addressOptional: '(opcional)',
    cep: 'CEP',
    cepPlaceholder: '00000-000',
    street: 'Logradouro',
    streetPlaceholder: 'Rua, avenida...',
    number: 'Número',
    numberPlaceholder: '123',
    complement: 'Complemento',
    complementPlaceholder: 'Sala, bloco...',
    neighborhood: 'Bairro',
    neighborhoodPlaceholder: 'Bairro',
    city: 'Cidade',
    cityPlaceholder: 'Cidade',
    state: 'UF',
    statePlaceholder: 'UF',

    // Etapa 2, Segmento
    segmentTitle: 'Qual o segmento do seu negócio?',
    segmentSubtitle: 'Selecione pra personalizar sua experiência',

    // Etapa 3, Origem
    originTitle: 'Como você nos conheceu?',
    originSubtitle: 'Selecione de onde você veio',

    // Etapa 4, Acesso
    accessEmailLabel: 'Email de acesso:',
    password: 'Senha*',
    passwordPlaceholder: 'Crie sua senha',
    confirmPassword: 'Confirmar Senha*',
    confirmPasswordPlaceholder: 'Repita a senha',
    trialLine1: '7 dias grátis com acesso total',
    trialLine2: 'Sem cartão de crédito, sem compromisso',

    // Aviso de aceite dos termos (etapa Acesso, junto ao botão Criar Conta).
    // Montado em partes pra intercalar os dois links (Termos / Privacidade).
    termsNoticePrefix: 'Ao criar sua conta, você concorda com os ',
    termsNoticeTermsLink: 'Termos de Uso',
    termsNoticeAnd: ' e a ',
    termsNoticePrivacyLink: 'Política de Privacidade',
    termsNoticeSuffix: '.',

    // Botões
    back: 'Voltar',
    continue: 'Continuar',
    createAccount: 'Criar Conta',
    creating: 'Cadastrando...',

    // Rodapé
    haveAccount: 'Já tem uma conta?',
    doLogin: 'Fazer login',

    // Plano personalizado (link de venda)
    customPlanTitle: 'Seu plano personalizado',
    customPlanMonthly: 'Condição comercial informada diretamente pelo WhatsApp.',
    customPlanPromoSuffix: (months: string) => ` pelos primeiros ${months} meses`,

    // Toasts / validações (título + descrição)
    toastCepNotFound: 'CEP não encontrado',
    toastCepNotFoundDesc: 'Confira o número e tente de novo.',
    toastCepError: 'Não foi possível buscar o CEP',
    toastCepErrorDesc: 'Preencha o endereço manualmente.',
    toastSuccess: 'Cadastro realizado!',
    toastRedirectingPayment: 'Redirecionando para o pagamento...',
    toastRedirecting: 'Redirecionando...',
    toastEmailTakenTitle: 'Email já cadastrado',
    toastEmailTakenDesc: 'Faça login ou use outro email.',
    toastError: 'Erro no cadastro',
    toastErrorFallback: 'Erro ao realizar cadastro',
    toastSelectSegment: 'Selecione o segmento',
    toastSelectSegmentDesc: 'Informe o segmento de atuação da sua empresa.',
    toastSelectOrigin: 'Selecione uma origem',
    toastSelectOriginDesc: 'Como você nos conheceu?',
    toastPasswordMismatch: 'Senhas não coincidem',
    toastPasswordWeak: 'Senha fraca',
    toastPasswordWeakDesc:
      'Use ao menos 8 caracteres com letras maiúsculas, minúsculas, números e/ou caracteres especiais.',

    // Mensagens de validação inline (react-hook-form)
    errorCompanyNameRequired: 'Nome da empresa é obrigatório',
    errorContactNameRequired: 'Nome é obrigatório',
    errorEmailRequired: 'Email é obrigatório',
    errorEmailInvalid: 'Email inválido',
    errorPhoneRequired: 'Telefone é obrigatório',
    errorPhoneInvalid: 'Informe um telefone válido, com código do país quando necessário',
    errorPasswordRequired: 'Senha é obrigatória',
    errorPasswordMinReqs: 'Senha não atende aos requisitos mínimos',
    errorConfirmPasswordRequired: 'Confirme a senha',
  },

  // ── Login (/login) + Recuperar senha (/reset-password) ─────────────────────
  // Texto EXATO cravado hoje no Auth.tsx, ResetPassword.tsx e ForgotPasswordFlow
  // (só movido pra chave). Site público: sem white-label, marca "Dominex".
  // en/es/fr traduzem; ausências caem no pt-br. `gotrueErrors` mapeia os erros
  // crus (inglês) do Supabase Auth pra mensagem localizada.
  auth: {
    // Header / branding
    logoTagline: 'Domine a execução do seu negócio.',
    orDivider: 'ou',

    // Login (form)
    loginTitle: 'Login',
    emailLabel: 'Email',
    emailPlaceholder: 'seu@email.com',
    passwordLabel: 'Senha',
    passwordPlaceholder: '••••••••',
    rememberMe: 'Lembrar-me',
    forgotPassword: 'Esqueci minha senha',
    signIn: 'Entrar',
    signingIn: 'Entrando...',
    continueWithGoogle: 'Continuar com Google',
    noAccount: 'Ainda não tem conta?',
    signUp: 'Cadastre-se',

    // Validações inline do login (react-hook-form)
    errorEmailRequired: 'Email é obrigatório',
    errorEmailInvalid: 'Email inválido',
    errorPasswordRequired: 'Senha é obrigatória',

    // Toasts do login
    toastWelcomeTitle: 'Bem-vindo!',
    toastWelcomeDesc: 'Login realizado com sucesso',
    toastPendingPaymentTitle: 'Pagamento pendente',
    toastPendingPaymentDesc: 'Finalize o pagamento para acessar a plataforma.',
    toastOtherSessionsDisconnected: 'Outras sessões desconectadas',
    toastLoginCanceled: 'Login cancelado',

    // Erros do login (Alert)
    errorUnexpected: 'Ocorreu um erro inesperado. Tente novamente.',
    errorContinueLogin: 'Erro ao continuar login.',
    errorLoginTimeout: 'Não foi possível conectar ao servidor. O serviço está temporariamente indisponível; tente novamente em instantes.',
    errorSessionRestore: 'Não foi possível restaurar sua sessão agora. Atualize o aplicativo e tente novamente.',
    refreshAndRetry: 'Atualizar e tentar novamente',
    refreshingConnection: 'Atualizando conexão...',

    // Mensagens de erro do Supabase Auth (recebidas em inglês) → localizadas.
    // Casamento por substring; `generic` é o fallback quando nada bate.
    gotrueErrors: {
      invalidCredentials: 'Email ou senha incorretos. Verifique suas credenciais e tente novamente.',
      emailNotConfirmed: 'Email não confirmado. Verifique sua caixa de entrada.',
      rateLimited: 'Muitas tentativas. Aguarde alguns instantes e tente novamente.',
      networkError: 'Sem conexão com a internet. Verifique sua rede e tente novamente.',
      generic: 'Ocorreu um erro inesperado. Tente novamente.',
    },

    // ── Recuperar senha embutida no login (ForgotPasswordFlow) ──────────────
    forgot: {
      // Etapa email
      emailStepTitle: 'Recuperar senha',
      emailStepSubtitle: 'Informe seu email para receber o código',
      emailLabel: 'Email',
      emailPlaceholder: 'seu@email.com',
      sendCode: 'ENVIAR CÓDIGO',
      sending: 'Enviando...',
      backToLogin: 'Voltar ao login',
      errorEmailInvalid: 'Email inválido',

      // Etapa código
      codeStepTitle: 'Digite o código',
      // Ex.: "Enviamos um código de 8 dígitos para"
      codeStepSubtitle: (length: string) => `Enviamos um código de ${length} dígitos para`,
      verifyContinue: 'CONTINUAR',
      verifying: 'Verificando...',
      resendIn: (seconds: string) => `Reenviar em ${seconds}s`,
      resendCode: 'Reenviar código',
      changeEmail: 'Trocar email',

      // Etapa nova senha
      passwordStepTitle: 'Nova senha',
      passwordStepSubtitle: 'Defina sua nova senha de acesso',
      newPasswordLabel: 'Nova senha',
      newPasswordPlaceholder: 'Mínimo 6 caracteres',
      confirmPasswordLabel: 'Confirmar senha',
      confirmPasswordPlaceholder: 'Repita a senha',
      submit: 'REDEFINIR SENHA',
      submitting: 'Redefinindo...',
      back: 'Voltar',
      errorPasswordMin: 'Senha deve ter no mínimo 6 caracteres',
      errorPasswordMismatch: 'As senhas não conferem',

      // Etapa concluída
      doneTitle: 'Senha redefinida!',
      doneSubtitle: 'Você já pode entrar com a nova senha.',

      // Toasts
      toastCodeSentTitle: 'Código enviado',
      toastCodeSentDesc: 'Verifique seu email. O envio pode levar até 1 minuto.',
      toastErrorTitle: 'Erro',
      toastSendCodeFallback: 'Não foi possível enviar o código',
      toastInvalidCodeTitle: 'Código inválido',
      toastInvalidCodeFallback: 'Verifique e tente novamente',
      toastResetErrorTitle: 'Erro ao redefinir senha',
      toastResetFallback: 'Tente novamente',
    },

    // ── Tela dedicada de redefinição (/reset-password) ──────────────────────
    reset: {
      verifying: 'Validando seu link de recuperação…',
      invalidTitle: 'Link inválido',
      invalidLinkMessage: 'Link inválido. Solicite uma nova recuperação no login.',
      invalidCodeFallback: 'Código inválido ou expirado',
      invalidValidateFallback: 'Falha ao validar código',
      backToLogin: 'Voltar ao login',
      successTitle: 'Senha redefinida!',
      successSubtitle: 'Entrando no sistema…',
      readyTitle: 'Nova Senha',
      readySubtitlePre: 'Recuperação validada para',
      newPasswordLabel: 'Nova Senha',
      newPasswordPlaceholder: 'Crie uma senha segura',
      confirmPasswordLabel: 'Confirmar Senha',
      confirmPasswordPlaceholder: 'Repita a senha',
      submit: 'REDEFINIR SENHA',
      submitting: 'Redefinindo...',
      errorPasswordMin: 'Senha deve ter no mínimo 8 caracteres',
      errorPasswordReqs: 'Senha não atende aos requisitos mínimos',
      errorPasswordMismatch: 'Senhas não conferem',
      resetErrorFallback: 'Erro ao redefinir senha',
      toastResetTitle: 'Senha redefinida',
      toastResetDesc: 'Faça login com a nova senha.',
      toastErrorTitle: 'Erro',
    },
  },

  // ── Blog (chrome/layout: Blog.tsx + BlogSidebar + BlogNavbar + blogShared) ──
  // Só o "chrome" (badges, títulos de seção, busca, empty states, CTA da sidebar
  // e rótulos de card). O CONTEÚDO dos posts vem do banco, filtrado por locale,
  // e NÃO passa por aqui. Texto EXATO cravado hoje no JSX (só movido pra chave).
  // Site público: marca "Dominex", sem white-label e sem travessão na copy.
  blog: {
    // Cabeçalho da listagem
    badge: 'Blog da Dominex',
    heroLine1: 'Conteúdo pra quem',
    heroHighlight: 'domina o campo',
    subtitle: 'Ordem de serviço, PMOC, gestão de equipe e como tirar a operação do papel.',
    searchPlaceholder: 'Buscar artigos...',
    metaTitle: 'Blog | Dominex | Gestão para equipes de campo',
    metaDescription:
      'Artigos práticos sobre ordem de serviço, PMOC, gestão de equipe e como tirar a operação de campo do papel. Conteúdo da Dominex.',
    allCategories: 'Todos',
    categoriesAriaLabel: 'Categorias do blog',

    // Linha de resultado da busca: "N resultado(s) para “q”"
    resultsSingular: (query: string) => `resultado para “${query}”`,
    resultsPlural: (query: string) => `resultados para “${query}”`,

    // Seções e filtro de categoria
    featured: 'Em destaque',
    recent: 'Recentes',

    // Empty states da grade
    emptySearch: 'Nenhum artigo encontrado pra essa busca.',
    emptyAll: 'Nenhum artigo ainda. Volte em breve.',
    emptyCategory: 'Nenhum artigo nessa categoria.',

    // CTA inline (mobile) da listagem
    ctaMobileTitle: 'Tire sua operação do papel',
    ctaMobileBody: 'Fale no WhatsApp e veja como a Dominex funciona na sua operação.',
    ctaTrialNoCard: 'Falar no WhatsApp',

    // Sidebar (BlogSidebar)
    sidebar: {
      eyebrow: 'Pra equipes de campo',
      ctaTitle: 'Quer tirar a operação do papel?',
      ctaBody:
        'A Dominex coloca ordem de serviço, PMOC e equipe no celular do técnico, sem caderno e sem grupo de WhatsApp.',
      ctaButton: 'Falar no WhatsApp',
      noCard: 'Atendimento direto pelo WhatsApp.',
      mostRead: 'Mais lidos',
      // Sufixo de leituras: "1.234 leituras"
      reads: 'leituras',
      empty: 'Ainda não há artigos.',
    },

    // Navbar do blog (BlogNavbar)
    backToSite: 'Voltar ao site',

    // Rótulos de card compartilhados (blogShared)
    defaultAuthor: 'Equipe Dominex',
    // Sufixo do tempo de leitura no card: "5 min"
    minSuffix: 'min',

    // ── Chrome da página de post individual (BlogPost.tsx) ─────────────────
    backToBlog: 'Voltar ao blog',
    postNotFoundTitle: 'Artigo não encontrado',
    postNotFoundBody: 'Esse artigo pode ter sido removido ou o endereço está errado.',
    shareSuccess: 'Link copiado!',
    shareError: 'Não foi possível copiar o link.',

    // Contagem inline no rodapé do artigo: "N comentário(s)"
    commentCount: (n: number) => `${n} comentário${n === 1 ? '' : 's'}`,

    // Seção de comentários
    commentsTitle: (n: number) => `Comentários (${n})`,
    commentSentBanner:
      'Comentário enviado! Ele aparece aqui assim que for aprovado pela nossa equipe.',
    commentNamePlaceholder: 'Seu nome',
    commentContentPlaceholder: 'Deixe seu comentário...',
    commentDisclaimer: 'Seu comentário passa por aprovação antes de aparecer.',
    commentSubmit: 'Comentar',
    commentEmpty: 'Nenhum comentário ainda. Seja o primeiro!',

    // Toasts do formulário de comentário
    toastCommentSent: 'Comentário enviado! Aguardando aprovação.',
    toastCommentError: 'Não foi possível enviar o comentário. Tente novamente.',

    // CTA final do artigo
    postCtaTitle: 'Pronto pra tirar a operação do papel?',
    postCtaBody:
      'Fale no WhatsApp e veja como a Dominex funciona na sua operação.',
    postCtaButton: 'Falar no WhatsApp',

    // Índice de navegação do artigo (BlogTableOfContents)
    tocLabel: 'Neste artigo',

    // Relacionados (RelatedPosts)
    relatedTitle: 'Leia também',

    // Leituras (sidebar "Mais lidos"): singular/plural por idioma
    readsSingular: 'leitura',
    readsPlural: 'leituras',
  },

  // ── Rodapé do sistema (SystemFooter) ────────────────────────────────────────
  // Usado no login/cadastro (páginas públicas, i18n-aware sob /en, /es, /fr) e
  // no app logado (rotas sem prefixo → cai no pt-br, que é o idioma do app hoje).
  // "Dominex vX" (marca/versão) não traduz.
  systemFooter: {
    // "Copyright © 2026 | Todos os Direitos Reservados"
    rights: 'Todos os Direitos Reservados',
    refreshTitle: 'Atualizar sistema',
    refreshing: 'Atualizando sistema...',
  },

  // ── APP LOGADO (i18n) ───────────────────────────────────────────────────────
  // Namespace do sistema APÓS o login, organizado por DOMÍNIO em messages/app/*.
  // pt-br é a fatia-base (`appByLocale['pt-br']`); en/es/fr recebem SUA fatia em
  // messages/index.ts (o `app` NÃO é sobrescrito inline nos overrides de locale).
  // Como adicionar um domínio: ver messages/app/index.ts.
  app: appByLocale['pt-br'],
} as const;

/** Shape canônico das mensagens de UI. en/es/fr fazem fallback pra ele. */
export type Messages = typeof ptBr;

export default ptBr;
