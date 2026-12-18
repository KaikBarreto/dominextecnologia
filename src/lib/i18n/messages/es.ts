// Fase 6: español GENERALIZADO (sin ley/impuesto/órgano específico de ningún país).
// Override parcial sobre el pt-br (fuente). Marca "Dominex" mantenida.
// En la copy, usar coma, punto o punto y coma en vez de raya.
//
// Los institucionales legales (privacidad/términos) son TRADUCCIÓN AUTOMÁTICA de
// texto jurídico, generalizada; necesitan revisión profesional antes de volverse
// oficiales (ver informe de entrega).
import type { MessagesOverride } from './index';

export const esOverrides: MessagesOverride = {
  languageSelector: {
    label: 'Idioma',
    ariaLabel: 'Seleccionar idioma',
  },

  // ── Registro (/cadastro) ───────────────────────────────────────────────────
  registration: {
    logoTagline: 'Domina la ejecución de tu negocio.',
    title: 'Registro',
    subtitle: 'Prueba gratis por 7 días · Sin compromiso · Acceso total',

    steps: {
      data: 'Datos',
      segment: 'Sector',
      origin: 'Origen',
      access: 'Acceso',
      success: 'Listo',
    },

    companyName: 'Nombre de la Empresa*',
    companyNamePlaceholder: 'Ej: Mi Empresa S.L.',
    country: 'País de la empresa*',
    countryPlaceholder: 'Seleccionar país',
    countrySearchPlaceholder: 'Buscar país o moneda',
    countryEmpty: 'No se encontró ningún país.',
    countryHint: 'Usamos el país para sugerir idioma, moneda y zona horaria. Puedes ajustarlos después.',
    contactName: 'Tu Nombre Completo*',
    contactNamePlaceholder: 'Ej: Juan Pérez',
    email: 'Correo*',
    emailPlaceholder: 'correo@ejemplo.com',
    phone: 'Teléfono*',
    phonePlaceholder: '+34 612 345 678',
    emailChecking: 'Verificando disponibilidad…',
    emailTaken: 'Este correo ya está en uso. Inicia sesión o usa otro correo.',

    addressTitle: 'Dirección de la empresa',
    addressOptional: '(opcional)',
    cep: 'Código postal',
    cepPlaceholder: '00000',
    street: 'Calle',
    streetPlaceholder: 'Calle, avenida...',
    number: 'Número',
    numberPlaceholder: '123',
    complement: 'Complemento',
    complementPlaceholder: 'Piso, bloque...',
    neighborhood: 'Barrio',
    neighborhoodPlaceholder: 'Barrio',
    city: 'Ciudad',
    cityPlaceholder: 'Ciudad',
    state: 'Provincia',
    statePlaceholder: 'Provincia',

    segmentTitle: '¿A qué se dedica tu negocio?',
    segmentSubtitle: 'Selecciona para personalizar tu experiencia',

    originTitle: '¿Cómo nos conociste?',
    originSubtitle: 'Selecciona de dónde vienes',

    accessEmailLabel: 'Correo de acceso:',
    password: 'Contraseña*',
    passwordPlaceholder: 'Crea tu contraseña',
    confirmPassword: 'Confirmar Contraseña*',
    confirmPasswordPlaceholder: 'Repite la contraseña',
    trialLine1: '7 días gratis con acceso total',
    trialLine2: 'Sin tarjeta de crédito, sin compromiso',

    back: 'Volver',
    continue: 'Continuar',
    createAccount: 'Crear Cuenta',
    creating: 'Registrando...',

    haveAccount: '¿Ya tienes una cuenta?',
    doLogin: 'Iniciar sesión',

    customPlanTitle: 'Tu plan personalizado',
    customPlanMonthly: 'Las condiciones comerciales se informan directamente por WhatsApp.',
    customPlanPromoSuffix: (months: string) => ` durante los primeros ${months} meses`,

    toastCepNotFound: 'Código postal no encontrado',
    toastCepNotFoundDesc: 'Revisa el código e inténtalo de nuevo.',
    toastCepError: 'No se pudo buscar el código postal',
    toastCepErrorDesc: 'Completa la dirección manualmente.',
    toastSuccess: '¡Cuenta creada!',
    toastRedirectingPayment: 'Redirigiendo al pago...',
    toastRedirecting: 'Redirigiendo...',
    toastEmailTakenTitle: 'Correo ya registrado',
    toastEmailTakenDesc: 'Inicia sesión o usa otro correo.',
    toastError: 'Error en el registro',
    toastErrorFallback: 'No se pudo completar el registro',
    toastSelectSegment: 'Selecciona tu sector',
    toastSelectSegmentDesc: 'Indica a qué se dedica tu empresa.',
    toastSelectOrigin: 'Selecciona un origen',
    toastSelectOriginDesc: '¿Cómo nos conociste?',
    toastPasswordMismatch: 'Las contraseñas no coinciden',
    toastPasswordWeak: 'Contraseña débil',
    toastPasswordWeakDesc:
      'Usa al menos 8 caracteres con mayúsculas, minúsculas, números y/o caracteres especiales.',

    errorCompanyNameRequired: 'El nombre de la empresa es obligatorio',
    errorContactNameRequired: 'El nombre es obligatorio',
    errorEmailRequired: 'El correo es obligatorio',
    errorEmailInvalid: 'Correo no válido',
    errorPhoneRequired: 'El teléfono es obligatorio',
    errorPhoneInvalid: 'Introduce un teléfono válido, con código de país cuando sea necesario',
    errorPasswordRequired: 'La contraseña es obligatoria',
    errorPasswordMinReqs: 'La contraseña no cumple los requisitos mínimos',
    errorConfirmPasswordRequired: 'Confirma la contraseña',

    // Aviso de aceptación de los términos (paso Acceso, junto al botón Crear Cuenta).
    termsNoticePrefix: 'Al crear tu cuenta, aceptas los ',
    termsNoticeTermsLink: 'Términos de Uso',
    termsNoticeAnd: ' y la ',
    termsNoticePrivacyLink: 'Política de Privacidad',
    termsNoticeSuffix: '.',
  },

  // ── Iniciar sesión (/login) + Restablecer contraseña (/reset-password) ─────
  auth: {
    logoTagline: 'Domina la ejecución de tu negocio.',
    orDivider: 'o',

    loginTitle: 'Iniciar sesión',
    emailLabel: 'Correo electrónico',
    emailPlaceholder: 'tu@correo.com',
    passwordLabel: 'Contraseña',
    passwordPlaceholder: '••••••••',
    rememberMe: 'Recordarme',
    forgotPassword: 'Olvidé mi contraseña',
    signIn: 'Entrar',
    signingIn: 'Entrando...',
    continueWithGoogle: 'Continuar con Google',
    noAccount: '¿Aún no tienes cuenta?',
    signUp: 'Regístrate',

    errorEmailRequired: 'El correo es obligatorio',
    errorEmailInvalid: 'Correo inválido',
    errorPasswordRequired: 'La contraseña es obligatoria',

    toastWelcomeTitle: '¡Bienvenido!',
    toastWelcomeDesc: 'Sesión iniciada correctamente',
    toastPendingPaymentTitle: 'Pago pendiente',
    toastPendingPaymentDesc: 'Completa el pago para acceder a la plataforma.',
    toastOtherSessionsDisconnected: 'Otras sesiones desconectadas',
    toastLoginCanceled: 'Inicio de sesión cancelado',

    errorUnexpected: 'Ocurrió un error inesperado. Inténtalo de nuevo.',
    errorContinueLogin: 'Error al continuar el inicio de sesión.',
    errorLoginTimeout: 'No fue posible conectar con el servidor. El servicio no está disponible temporalmente; inténtalo de nuevo en unos instantes.',
    errorSessionRestore: 'No fue posible restaurar tu sesión ahora. Actualiza la aplicación e inténtalo de nuevo.',
    refreshAndRetry: 'Actualizar e intentar de nuevo',
    refreshingConnection: 'Actualizando conexión...',

    gotrueErrors: {
      invalidCredentials: 'Correo o contraseña incorrectos. Verifica tus credenciales e inténtalo de nuevo.',
      emailNotConfirmed: 'Correo no confirmado. Revisa tu bandeja de entrada.',
      rateLimited: 'Demasiados intentos. Espera un momento e inténtalo de nuevo.',
      networkError: 'Sin conexión a internet. Verifica tu red e inténtalo de nuevo.',
      generic: 'Ocurrió un error inesperado. Inténtalo de nuevo.',
    },

    forgot: {
      emailStepTitle: 'Restablecer contraseña',
      emailStepSubtitle: 'Ingresa tu correo para recibir el código',
      emailLabel: 'Correo electrónico',
      emailPlaceholder: 'tu@correo.com',
      sendCode: 'ENVIAR CÓDIGO',
      sending: 'Enviando...',
      backToLogin: 'Volver al inicio de sesión',
      errorEmailInvalid: 'Correo inválido',

      codeStepTitle: 'Ingresa el código',
      codeStepSubtitle: (length: string) => `Enviamos un código de ${length} dígitos a`,
      verifyContinue: 'CONTINUAR',
      verifying: 'Verificando...',
      resendIn: (seconds: string) => `Reenviar en ${seconds}s`,
      resendCode: 'Reenviar código',
      changeEmail: 'Cambiar correo',

      passwordStepTitle: 'Nueva contraseña',
      passwordStepSubtitle: 'Define tu nueva contraseña de acceso',
      newPasswordLabel: 'Nueva contraseña',
      newPasswordPlaceholder: 'Mínimo 6 caracteres',
      confirmPasswordLabel: 'Confirmar contraseña',
      confirmPasswordPlaceholder: 'Repite la contraseña',
      submit: 'RESTABLECER CONTRASEÑA',
      submitting: 'Restableciendo...',
      back: 'Volver',
      errorPasswordMin: 'La contraseña debe tener al menos 6 caracteres',
      errorPasswordMismatch: 'Las contraseñas no coinciden',

      doneTitle: '¡Contraseña restablecida!',
      doneSubtitle: 'Ya puedes entrar con tu nueva contraseña.',

      toastCodeSentTitle: 'Código enviado',
      toastCodeSentDesc: 'Revisa tu correo, puede tardar hasta 1 minuto.',
      toastErrorTitle: 'Error',
      toastSendCodeFallback: 'No fue posible enviar el código',
      toastInvalidCodeTitle: 'Código inválido',
      toastInvalidCodeFallback: 'Verifícalo e inténtalo de nuevo',
      toastResetErrorTitle: 'Error al restablecer la contraseña',
      toastResetFallback: 'Inténtalo de nuevo',
    },

    reset: {
      verifying: 'Validando tu enlace de recuperación…',
      invalidTitle: 'Enlace inválido',
      invalidLinkMessage: 'Enlace inválido. Solicita una nueva recuperación en el inicio de sesión.',
      invalidCodeFallback: 'Código inválido o expirado',
      invalidValidateFallback: 'No se pudo validar el código',
      backToLogin: 'Volver al inicio de sesión',
      successTitle: '¡Contraseña restablecida!',
      successSubtitle: 'Iniciando sesión…',
      readyTitle: 'Nueva Contraseña',
      readySubtitlePre: 'Recuperación validada para',
      newPasswordLabel: 'Nueva Contraseña',
      newPasswordPlaceholder: 'Crea una contraseña segura',
      confirmPasswordLabel: 'Confirmar Contraseña',
      confirmPasswordPlaceholder: 'Repite la contraseña',
      submit: 'RESTABLECER CONTRASEÑA',
      submitting: 'Restableciendo...',
      errorPasswordMin: 'La contraseña debe tener al menos 8 caracteres',
      errorPasswordReqs: 'La contraseña no cumple los requisitos mínimos',
      errorPasswordMismatch: 'Las contraseñas no coinciden',
      resetErrorFallback: 'Error al restablecer la contraseña',
      toastResetTitle: 'Contraseña restablecida',
      toastResetDesc: 'Inicia sesión con tu nueva contraseña.',
      toastErrorTitle: 'Error',
    },
  },

  nav: {
    platform: 'Plataforma',
    solutions: 'Soluciones',
    segments: 'Sectores',
    pricing: 'Precios',
    blog: 'Blog',
    login: 'Iniciar sesión',
    signup: 'Hablar por WhatsApp',
    trialSticky: 'Hablar por WhatsApp',
    openMenu: 'Menú',
    openMenuAria: 'Abrir menú',
    closeMenuAria: 'Cerrar menú',
    solutionsMenuAria: 'Nuestras soluciones',
    solutionsMenuHeader: 'Todo lo que hace la plataforma',
    segmentsMenuAria: 'Nuestros sectores',
    segmentsMenuHeader: 'Nuestros sectores',
    solutionTaglines: {
      'os-digital': 'Órdenes en la app, agenda organizada y equipo en el mapa en vivo.',
      'sistema-pmoc': 'Planes de mantenimiento automáticos por equipo, en el calendario.',
      'sistema-crm': 'Embudo de clientes y propuestas hasta cerrar la venta.',
      'controle-financeiro': 'Cuentas por pagar, por cobrar y flujo de caja bajo control.',
      'ponto-e-folha': 'Control de asistencia del equipo, anticipos y nómina sin planillas aparte.',
      'emissao-de-nota-fiscal': 'Emite NFS-e, NF-e y NFC-e conectadas con ventas y finanzas.',
      'portal-do-cliente': 'Tu cliente sigue órdenes de trabajo, presupuestos e historial en línea.',
      'controle-de-estoque': 'Piezas y materiales descontados automáticamente en cada orden.',
      'sistema-de-orcamentos': 'Precios, propuestas por enlace y conversión en orden de trabajo.',
      'gestao-de-contratos': 'Visitas recurrentes, documentos y renovaciones en un solo lugar.',
      'rastreamento-de-equipes': 'Equipo en mapa en vivo y la ruta del día organizada.',
      'area-do-tecnico': 'Calculadoras, tablas de gases y catálogo de equipos en tu bolsillo.',
    },
    segmentTaglines: {
      'sistema-para-refrigeracao': 'Órdenes de trabajo, planes de mantenimiento y control de gases por unidad.',
      'sistema-para-eletricistas': 'Informes, permisos e instalaciones bajo control.',
      'sistema-para-energia-solar': 'Diseño, instalación y O&M de plantas solares.',
      'sistema-para-provedores': 'Instalación de fibra, soporte y visitas técnicas.',
      'sistema-para-cftv': 'Cámaras, alarmas y rondas con historial completo.',
      'sistema-para-construcao-civil': 'Obras, cuadrillas y mediciones en campo.',
      'sistema-para-elevadores': 'Mantenimiento preventivo y avisos de avería a tiempo.',
      'sistema-para-limpeza-conservacao': 'Sitios, rondas y cuadrillas organizados.',
      'sistema-para-dedetizacao': 'Certificados, control de plagas y contratos recurrentes.',
      'sistema-para-assistencia-tecnica': 'Registro de entrada, diagnóstico y presupuestos por enlace.',
    },
  },

  moduleLabels: {
    'os-digital': 'Órdenes, Agenda y Rastreo',
    'sistema-pmoc': 'Planes de Mantenimiento',
    'sistema-crm': 'CRM y Ventas',
    'controle-financeiro': 'Finanzas',
    'ponto-e-folha': 'Empleados (RR. HH.)',
    'emissao-de-nota-fiscal': 'Emisión de Facturas',
    'portal-do-cliente': 'Portal del Cliente',
    'controle-de-estoque': 'Inventario',
    'sistema-de-orcamentos': 'Presupuestos',
    'gestao-de-contratos': 'Contratos',
    'rastreamento-de-equipes': 'Rastreo y Programación',
    'area-do-tecnico': 'Kit del Técnico™',
  },

  segmentLabels: {
    'sistema-para-refrigeracao': 'Refrigeración y Climatización',
    'sistema-para-eletricistas': 'Instalaciones Eléctricas',
    'sistema-para-energia-solar': 'Energía Solar',
    'sistema-para-provedores': 'Telecomunicaciones / ISP',
    'sistema-para-cftv': 'CCTV y Seguridad Electrónica',
    'sistema-para-construcao-civil': 'Construcción',
    'sistema-para-elevadores': 'Ascensores',
    'sistema-para-limpeza-conservacao': 'Limpieza y Facilities',
    'sistema-para-dedetizacao': 'Control de Plagas',
    'sistema-para-assistencia-tecnica': 'Servicio Técnico / Reparación IT',
  },

  footer: {
    tagline: 'Domina cómo funciona tu negocio.',
    solutions: 'Soluciones',
    segments: 'Sectores',
    institutional: 'Empresa',
    linkAbout: 'Quiénes somos',
    linkBlog: 'Blog',
    linkDevelopers: 'Desarrolladores / API',
    linkTerms: 'Términos de uso',
    linkPrivacy: 'Política de Privacidad',
    copyright: 'Todos los derechos reservados. Hecho para equipos que dominan el campo.',
  },

  pageChrome: {
    ctaTrial: 'Hablar por WhatsApp',
    seePlans: 'Conocer recursos',
    seeAllPlans: 'Ver todos los planes',
    faqHeading: 'Preguntas frecuentes',
    problemLabel: 'El problema',
    withDominex: 'Con Dominex',
    pricing: {
      heading: 'Planes para cada etapa de tu operación',
      subtitle:
        'Conoce cada plan y habla por WhatsApp para recibir una propuesta adaptada a tu operación.',
    },
    segment: {
      painsHeading: 'Los dolores de cabeza del día a día, resueltos',
      painsSubheading: 'Donde la operación se traba con la improvisación, Dominex toma el control',
      featuresHeading: 'Todo lo que tu operación necesita, en un solo lugar',
      featuresSubheading:
        'Desde el aviso de servicio hasta el informe, Dominex cubre cada etapa del trabajo en campo',
      testimonialsHeading: 'Quien usa Dominex nunca vuelve a improvisar',
    },
    nicheSearchPlaceholder: 'Buscar sector...',
    nicheEmpty: 'No se encontró ningún sector.',
    moduleNav: {
      overview: 'Visión general',
      workflow: 'Cómo funciona',
      resources: 'Recursos',
      faq: 'Preguntas',
    },
    motionMock: {
      label: 'Video explicativo',
      status: 'Motion en producción',
      placeholder: 'Espacio reservado · vertical 9:16',
      play: 'Reproducir demostración',
      storyboard: 'Guion visual del módulo',
      previewTitle: '{module} en Dominex',
      sectionEyebrow: 'Demostración de la función',
      sectionTitle: 'Mira {module} funcionando en la práctica',
      sectionReady:
        'Mira el flujo completo en un motion vertical, cómodo de seguir tanto en el móvil como en el escritorio.',
      sectionPending:
        'El motion vertical explicará esta función en menos de un minuto, con lectura cómoda en el móvil y presencia en el escritorio.',
      sectionFormat: 'Formato vertical · 9:16 · con subtítulos',
      frameStatus: 'Video motion en producción',
      framePlaceholder: 'Espacio reservado en 9:16',
      videoAria: 'Demostración en video de {module}',
      unsupported: 'Tu navegador no admite video HTML5.',
    },
    featureCarousel: {
      eyebrow: 'Recursos',
      pageChooser: 'Seleccionar página del carrusel',
      goToPage: 'Ir a la página {page} de {total}',
      previous: 'Ver recursos anteriores',
      next: 'Ver los siguientes recursos',
      status: 'Página {page} de {total}. Mostrando recursos {from} a {to} de {count}.',
      empty: 'Los recursos de esta solución se presentarán aquí próximamente.',
    },
    whatsappFloat: {
      regionAria: 'Atención por WhatsApp',
      responseTime: 'Respondemos en menos de 5 min',
      buttonAria: 'Habla con nosotros por WhatsApp',
      signupMessage: '¡Hola! Vengo del sitio de Dominex y estoy haciendo mi registro (ref {ref}).',
    },
    areaTechnician: {
      heroPrefix: 'Cada servicio y herramienta técnica',
      heroHighlight: 'en la misma app',
      heroSubtitle:
        'Desde la orden de trabajo hasta el cálculo técnico, tu equipo resuelve el trabajo en campo desde el móvil con recursos pensados para cada sector.',
      exploreTools: 'Explorar herramientas',
      videoEyebrow: 'Mira cómo funciona',
      videoTitle: 'Todo el servicio cabe en la mano del técnico',
      videoSubtitle:
        'Mira cómo el equipo abre la orden, consulta información y concluye el servicio en una experiencia creada para el móvil.',
      videoBadges: ['Video vertical 9:16', 'Control de sonido', 'Sin reproducción automática'],
      videoAria: 'Demostración en video del Kit del Técnico',
      videoUnsupported: 'Tu navegador no admite video HTML5.',
      toolsEyebrow: 'Herramientas por sector',
      toolsTitle: 'El mismo Kit del Técnico, adaptado al trabajo de cada equipo',
      toolsSubtitle:
        'Elige un sector para conocer sus herramientas, qué resuelve cada una y cuáles ya están disponibles en el producto.',
      segmentPicker: 'Elige un sector',
      available: 'Disponible ahora',
      planned: 'En planificación',
      toolSingular: 'herramienta',
      toolPlural: 'herramientas',
      toolListTitle: 'Lo que el técnico encuentra aquí',
      plannedNote: 'Vista previa del conjunto planificado para este sector.',
      genericSegmentDescription: 'Herramientas pensadas para el trabajo diario de {segment}.',
      realPreviewAlt: 'Pantalla real de las herramientas para {segment}',
      plannedPreviewAlt: 'Vista previa de la selección de herramientas del Kit del Técnico',
      toolsCta: 'Quiero ver el Kit del Técnico en mi empresa',
      flowEyebrow: 'Desde el aviso hasta la entrega',
      flowTitle: 'El equipo de campo trabaja sin depender de la oficina',
      flowSubtitle:
        'Información lista para ejecutar, evidencias organizadas y una entrega profesional frente al cliente.',
      flowSteps: [
        {
          title: 'Recibe la orden completa',
          description: 'Cliente, dirección, equipo, historial y checklist llegan organizados al móvil.',
          alt: 'Pantalla inicial real del Kit del Técnico con las órdenes de trabajo',
        },
        {
          title: 'Resuelve sin improvisar',
          description: 'Las herramientas y referencias del sector ayudan al técnico a decidir y calcular en el lugar.',
          alt: 'Pantalla real de las herramientas disponibles en el Kit del Técnico',
        },
        {
          title: 'Entrega en el momento',
          description: 'El cliente revisa y firma en el móvil, recibiendo un servicio completo de principio a fin.',
          alt: 'Pantalla real del informe compartido al concluir la orden de trabajo',
        },
      ],
      flowBadges: ['Se instala desde el navegador', 'Fotos dentro de la orden', 'Herramientas en el mismo acceso'],
    },
  },

  home: {
    hero: {
      typedPre: 'Domina cómo funciona ',
      typedHighlight: 'tu negocio.',
      srHeadline:
        'Software de órdenes de trabajo, mantenimiento y gestión para equipos de climatización y servicio en campo. Domina cómo funciona tu negocio.',
      subtitle:
        'Se acabaron las planillas, los chats y el retrabajo. Dominex centraliza tus órdenes de trabajo, rastrea a tu equipo y entrega datos reales para que crezcas.',
      ctaPrimary: 'Hablar por WhatsApp',
      ctaSecondary: 'Conocer recursos',
      videoUnsupported: 'Tu navegador no admite video HTML5.',
      videoLabel: 'Demostración de Dominex',
    },
    problemSolution: {
      problemsTitle: '¿Tu operación sigue atada a la improvisación?',
      solutionsTitle: 'Con Dominex, tienes el control total',
      problems: [
        'Órdenes de trabajo en papel o en una planilla perdida',
        'Técnico sin información en el campo',
        'Clientes llamando "¿dónde está mi técnico?"',
        'Informes escritos a mano, horas después',
        'Sin visibilidad de lo que pasa ahora mismo',
      ],
      solutions: [
        'Orden de trabajo digital creada en segundos',
        'App para el técnico con todo lo que necesita',
        'Rastreo en tiempo real en el mapa',
        'Informes automáticos al finalizar',
        'Panel con indicadores en vivo',
      ],
    },
    features: {
      heading: 'Todo lo que tu operación necesita, en un solo lugar',
      subheading: 'Desde el aviso de servicio hasta la facturación, Dominex cubre cada etapa del trabajo',
      cta: 'Hablar por WhatsApp',
      items: [
        {
          title: 'Órdenes, Agenda y Rastreo',
          description:
            'Crea y sigue órdenes con fotos, checklists y firmas. Organiza la agenda, distribuye los avisos y mira al equipo en el mapa en vivo.',
        },
        {
          title: 'App del técnico en el campo',
          description:
            'App móvil instalable: el técnico recibe la orden de trabajo, hace check-in, toma fotos y recoge la firma del cliente, directo desde el campo.',
        },
        {
          title: 'Planes de mantenimiento automáticos',
          description:
            'Genera planes de mantenimiento preventivo por equipo, con visitas, checklists y el calendario listo. Preventivos recurrentes en piloto automático.',
        },
        {
          title: 'CRM y ventas',
          description:
            'Embudo de clientes, presupuestos y propuestas hasta el cierre. Sigue cada oportunidad sin perder ningún seguimiento.',
        },
        {
          title: 'Finanzas completas',
          description:
            'Cuentas por pagar y por cobrar, flujo de caja, tarjetas y categorías. Sabe qué entra, qué sale y cuánto de verdad te queda.',
        },
        {
          title: 'Empleados (RR. HH.)',
          description:
            'Control de asistencia del equipo, anticipos, bonos y nómina. Recibos listos, sin planilla aparte.',
        },
        {
          title: 'Emisión de facturas',
          description:
            'Emite NFS-e, NF-e y NFC-e desde la plataforma, conectadas con clientes, ventas y finanzas.',
        },
        {
          title: 'Portal del cliente',
          description:
            'Tu cliente sigue órdenes de trabajo, presupuestos e historial por enlace, sin llamar. Más transparencia, menos llamadas.',
        },
        {
          title: 'Control de inventario',
          description:
            'Piezas y materiales descontados automáticamente en cada orden de trabajo. Sabe qué tienes disponible antes de prometer un plazo.',
        },
        {
          title: 'Presupuestos',
          description:
            'Calcula costes y margen, envía la propuesta por enlace y convierte la aprobación en una orden sin volver a escribir.',
        },
        {
          title: 'Contratos',
          description:
            'Organiza vigencia, unidades y documentos. La recurrencia programa las próximas visitas y mantiene el historial actualizado.',
        },
        {
          title: 'Kit del Técnico™',
          description:
            'Calculadoras, tablas de gases y un catálogo de equipos en el bolsillo del técnico, la caja de herramientas que le faltaba en el teléfono.',
        },
        {
          title: 'Informes y métricas',
          description:
            'Panel con órdenes de trabajo por estado, tiempo promedio de atención y valoraciones de clientes. Decisiones basadas en datos, no en suposiciones.',
        },
      ],
    },
    howItWorks: {
      heading: 'Simple para empezar, potente para escalar',
      steps: [
        {
          title: 'Registra tus clientes y técnicos',
          desc: 'Impórtalos o agrégalos en minutos. Configura grupos, regiones y permisos para cada perfil.',
        },
        {
          title: 'Crea y despacha órdenes de trabajo',
          desc: 'Abre una orden de trabajo en segundos, asígnala al técnico correcto y síguela en vivo en el panel.',
        },
        {
          title: 'Analiza y crece',
          desc: 'Informes automáticos, valoraciones de clientes y métricas de rendimiento para decidir más rápido.',
        },
      ],
    },
    productMockup: {
      heading: 'El panel que tu equipo va a amar usar',
      subheading: 'Una interfaz intuitiva y potente, diseñada para gestores de equipos en campo',
      searchPlaceholder: 'Buscar órdenes de trabajo...',
      filters: 'Filtros',
      liveMap: 'Mapa en vivo',
      sidebar: {
        dashboard: 'Panel',
        serviceOrders: 'Órdenes de Trabajo',
        schedule: 'Agenda',
        clients: 'Clientes',
        settings: 'Configuración',
      },
      status: {
        open: 'Abierta',
        inProgress: 'En progreso',
        done: 'Completada',
        blocked: 'Bloqueada',
      },
    },
    testimonials: {
      heading: 'Quien usa Dominex nunca vuelve a improvisar',
      items: [
        {
          quote:
            'Perdíamos 3 horas al día en informes manuales. Ahora cerramos todo en 15 minutos. Resultados reales.',
          role: 'Gerente de Operaciones',
        },
        {
          quote:
            'El equipo de campo ganó autonomía y nuestros clientes empezaron a confiar más en nuestro servicio.',
          role: 'Director',
        },
        {
          quote:
            'En 2 semanas teníamos visibilidad total de nuestras órdenes de trabajo. Nunca más perdimos un aviso de servicio.',
          role: 'Fundador',
        },
      ],
    },
    segments: {
      heading: 'Para cualquier empresa con un equipo en el campo',
      subheading: 'Atendemos a muchos sectores de servicio en campo',
      hoverHint: 'Haz clic para ver más',
      ariaSuffix: 'ver Dominex para este sector',
      imageAltPrefix: 'Dominex para',
    },
    pricing: {
      heading: 'Planes que crecen con tu operación',
      contactForPricing: 'Planes desde R$ 97/mes, con opciones para equipos de 3 a 15 usuarios.',
      perMonth: '/mes',
      mostPopular: '⭐ Más popular',
      featuresLabel: 'Funciones',
      ctaTrial: 'Hablar por WhatsApp',
      enterpriseBadge: 'Enterprise',
      plans: {
        excecao: {
          name: 'EXCEPCIÓN',
          desc: 'Operación esencial y ágil para equipos pequeños',
          features: [
            'Órdenes de Servicio y Rastreo',
            'Agenda y Tareas',
            'Clientes',
            'Equipos',
            '3 usuarios incluidos',
            'Sin Presupuestos, Portal del Cliente ni Finanzas',
          ],
        },
        start: {
          name: 'Esencial',
          desc: 'Gestión básica para equipos pequeños',
          features: [
            'Órdenes de trabajo ilimitadas',
            '5 usuarios incluidos',
            'App para técnicos',
            'Agenda y calendario',
            'Portal del cliente',
            'Precios avanzados (markup)',
            'Preguntas en video en los checklists',
            'Finanzas completas: cuentas, resultados y flujo de efectivo',
            'Soporte por correo',
          ],
        },
        avancado: {
          name: 'Pro',
          desc: 'Para empresas que necesitan RR. HH. y finanzas',
          features: [
            'Todo lo de Esencial +',
            '10 usuarios incluidos',
            'Módulo de empleados / RR. HH.',
            'Gestión de contratos y planes de mantenimiento',
          ],
        },
        master: {
          name: 'Business',
          desc: 'Operación completa con CRM y portal',
          features: [
            'Todo lo de Pro +',
            '15 usuarios incluidos',
            'CRM / Embudo de ventas',
            'Emisión de NFS-e (Factura de Servicio)',
            'Marca blanca (tu marca)',
            'Soporte prioritario',
          ],
        },
        enterprise: {
          name: 'Plan Enterprise',
          desc: 'Diseña un plan hecho a la medida de tu operación.',
          cta: 'Hablar con un Consultor',
        },
      },
    },
    faq: {
      heading: 'Preguntas frecuentes',
      items: [
        {
          q: '¿Para qué tipo de empresa es Dominex?',
          a: 'Para empresas que prestan servicios técnicos en campo: refrigeración y climatización, mantenimiento preventivo, electricidad, control de plagas, telecomunicaciones, seguridad electrónica, instalaciones, soporte técnico y cualquier operación con equipos en campo y órdenes de trabajo.',
        },
        {
          q: '¿Funciona en el móvil? ¿Hay una app para técnicos?',
          a: 'Sí. La plataforma es 100% web y responsiva (funciona en cualquier navegador) y el técnico usa una app PWA instalable en Android e iOS, con check-in/out, fotos, firma digital y checklists.',
        },
        {
          q: '¿Cómo funciona la prueba gratuita?',
          a: 'Son 7 días con acceso completo al plan que elijas, sin necesidad de tarjeta de crédito. Puedes cancelar en cualquier momento y tus datos se conservan si decides suscribirte después.',
        },
        {
          q: '¿Los datos de las órdenes de trabajo se guardan para siempre?',
          a: 'Sí. Mantenemos el historial completo de órdenes de trabajo, equipos, clientes e informes sin límite de retención mientras tu suscripción esté activa, garantizando la trazabilidad para garantías, auditorías y planes de mantenimiento.',
        },
        {
          q: '¿Puedo gestionar planes de mantenimiento y contratos recurrentes?',
          a: 'Sí. Dominex genera automáticamente las órdenes de trabajo de los contratos de mantenimiento (mensual, bimestral, trimestral, etc.) y mantiene el calendario de mantenimiento organizado por equipo y cliente.',
        },
        {
          q: '¿Puedo personalizar formularios, checklists e informes?',
          a: 'Sí. Todos los planes, incluido Esencial, permiten crear plantillas de checklist por tipo de servicio y definir campos obligatorios, fotos, firmas y respuestas en video. El técnico puede grabar clips cortos (hasta 15 segundos) desde su teléfono en el campo, y el cliente ve los videos en el enlace de la orden de trabajo. Los informes de las órdenes de trabajo se generan como PDF con tu marca, colores y logo.',
        },
        {
          q: '¿Hay un CRM y embudo de ventas integrado?',
          a: 'Sí. El plan Business incluye un CRM completo con embudo tipo Kanban, etapas personalizables, webhooks para captación de leads y conversión directa en presupuestos y órdenes de trabajo.',
        },
        {
          q: '¿Puedo gestionar finanzas, cuentas por pagar y estados de resultados?',
          a: 'Sí. A partir del plan Esencial tienes la gestión financiera completa: cuentas por pagar/por cobrar, múltiples cuentas bancarias, flujo de caja, movimientos recurrentes, conciliación por categoría, estado de resultados y estado de flujo de efectivo. Los cobros online por Pix, boleto o tarjeta y las suscripciones recurrentes forman parte del módulo adicional Cobros. Solo el plan Excepción no incluye finanzas.',
        },
        {
          q: '¿Cómo funciona el control de asistencia y la nómina de los empleados?',
          a: 'El módulo de RR. HH. permite que los empleados registren su entrada y salida, además del control de horas, ausencias, anticipos, bonos y la generación de recibos individuales calculados de forma proporcional a la jornada.',
        },
        {
          q: '¿Puedo tener más usuarios de los que permite el plan?',
          a: 'Sí. Puedes agregar usuarios adicionales a cualquier plan por una tarifa mensual extra, o pasar a un plan superior cuando necesites más recursos.',
        },
        {
          q: '¿Cómo es el soporte? ¿Hablo con una persona real?',
          a: 'Sí. Soporte humano por chat y correo en horario comercial. Los planes Business y Enterprise incluyen soporte prioritario y un gestor de cuenta dedicado.',
        },
        {
          q: '¿Mis datos están seguros? ¿Qué hay de la protección de datos?',
          a: 'Usamos infraestructura en la nube con cifrado en tránsito y en reposo, copias de seguridad automáticas y aislamiento entre empresas (multi-tenant). Seguimos un proceso continuo de cumplimiento en protección de datos, y puedes leer nuestra Política de Privacidad para conocer los detalles sobre la recolección, el uso y tus derechos como titular de los datos.',
        },
      ],
    },
    ctaFinal: {
      heading: 'Empieza hoy. Resultados en días.',
      subtitle:
        '7 días gratis, sin tarjeta, sin trámites. Configúralo en minutos y mira a tu equipo ganar productividad.',
      ctaPrimary: 'Hablar por WhatsApp',
      ctaSecondary: 'Resolver dudas por WhatsApp',
    },
  },

  quemSomos: {
    heroBadge: 'Sobre Dominex',
    heroTitlePre: 'Domina el campo,',
    heroTitleHighlight: 'domina la operación',
    heroSubtitle:
      'Dominex existe para sacar el servicio en campo del papeleo. Un solo sistema, en móvil y escritorio, para dirigir la operación desde el presupuesto hasta el cobro.',
    ctaTrial: 'Hablar por WhatsApp',
    ctaPricing: 'Conocer recursos',
    missionTitle: 'Nuestra misión',
    missionP1Strong: 'órdenes de trabajo, mantenimiento y gestión',
    missionP1:
      'Dominex es un sistema de {strong} creado para empresas de servicios y equipos en campo: refrigeración y climatización, electricidad, energía solar, CCTV, proveedores de internet, ascensores, control de plagas, limpieza y facilities, construcción y mucho más.',
    missionP2:
      'Creemos que el técnico no debe perder tiempo con órdenes de trabajo en papel, ni el gestor debe quedarse a oscuras sobre lo que pasa en el campo. Por eso reunimos en un solo lugar lo que antes estaba disperso en cuadernos, grupos de chat y planillas: CRM, presupuestos, contratos, órdenes de trabajo, planes de mantenimiento, rastreo de equipos, control de inventario, finanzas y nómina.',
    missionP3:
      'Nuestro compromiso es simple: mantener la operación organizada, trazable y fácil de dirigir, para que te enfoques en hacer bien el trabajo, no en la burocracia.',
    valuesTitle: 'En qué creemos',
    valuesSubtitle: 'Los principios que guían cada decisión sobre el producto.',
    values: [
      {
        title: 'Todo en el teléfono del técnico',
        body: 'Los equipos en campo necesitan todo a mano. La app se instala en el teléfono y el técnico abre la orden de trabajo, registra fotos, checklists y firma justo en el sitio, sin papel ni viaje de vuelta a la oficina.',
      },
      {
        title: 'Hecho para equipos que dominan el campo',
        body: 'Nacimos cerca de la operación de servicio, no de la planilla. Cada pantalla está pensada para el técnico en la calle y el gestor que necesita verlo todo desde lejos.',
      },
      {
        title: 'Rápido para empezar',
        body: 'Sin implementaciones eternas. Creas la cuenta, registras a tu equipo y empiezas a emitir órdenes de trabajo el mismo día, sin tarjeta para probar.',
      },
      {
        title: 'Tus datos son tuyos',
        body: 'Aislamiento por empresa, control de acceso por permisos y documentos siempre trazables. Cada cliente ve solo lo que es suyo.',
      },
      {
        title: 'Del presupuesto al cobro',
        body: 'CRM, presupuestos, órdenes de trabajo, planes de mantenimiento, finanzas y nómina en el mismo lugar. Un solo sistema para dirigir el trabajo de principio a fin.',
      },
      {
        title: 'Soporte que conoce el oficio',
        body: 'Hablamos el idioma de los prestadores de servicio en campo. Cuando nos contactas, del otro lado hay alguien que conoce tu rutina.',
      },
    ],
    finalCtaTitle: 'Prueba Dominex en tu operación',
    finalCtaSubtitle:
      'Son 7 días gratis, sin tarjeta de crédito. Registra a tu equipo y empieza a emitir órdenes de trabajo hoy.',
  },

  // El texto legal de abajo es una traducción AUTOMÁTICA y GENERALIZADA. Necesita
  // revisión profesional antes de tratarse como oficial (ver informe de entrega).
  privacidade: {
    back: '← Volver',
    title: 'Política de Privacidad',
    version: 'Versión 1.1. Última actualización: diciembre de 2026',
    s1Title: '1. Identificación del Responsable del Tratamiento',
    s1P1Strong: 'Dominex Tecnologia',
    s1P1: '{strong} es el responsable de los datos personales tratados en esta plataforma, conforme a la legislación de protección de datos aplicable.',
    s1DpoStrong: 'Delegado de Protección de Datos (DPO):',
    s1Dpo: 'En proceso de designación conforme a la legislación de protección de datos aplicable.',
    s1Contact: 'Canal de contacto:',
    s2Title: '2. Datos Personales Recopilados',
    s2Intro: 'Recopilamos las siguientes categorías de datos personales:',
    s2Items: [
      { strong: 'Registro:', rest: 'nombre, correo, teléfono, identificación fiscal' },
      { strong: 'Acceso:', rest: 'registros de inicio de sesión, dirección IP, agente de usuario, sesiones activas' },
      { strong: 'Empleado:', rest: 'nombre, identificación fiscal, teléfono, dirección, clave de pago, salario, jornada' },
      { strong: 'Geolocalización:', rest: 'coordenadas GPS de los técnicos durante las visitas de servicio (cada 30s)' },
      { strong: 'Biométrico/imagen:', rest: 'selfies para el registro de asistencia y fotos de equipos' },
      { strong: 'Clientes finales de la empresa cliente:', rest: 'nombre, identificación fiscal, correo, teléfono, dirección, equipos' },
      { strong: 'Registro iniciado en el sitio:', rest: 'nombre, WhatsApp, correo y nombre de la empresa informados en el formulario de registro antes de crear la cuenta (solo campos completos), con la campaña de origen del anuncio' },
      { strong: 'Financiero:', rest: 'registros de transacciones (sin datos de tarjeta de crédito, procesados por pasarelas externas)' },
    ],
    s3Title: '3. Finalidades y Bases Legales',
    s3ColPurpose: 'Finalidad',
    s3ColBasis: 'Base Legal',
    s3Rows: [
      ['Prestación del servicio de gestión de órdenes de trabajo y equipos', 'Ejecución de contrato'],
      ['Control de asistencia y jornada laboral', 'Cumplimiento de una obligación legal'],
      ['Rastreo de técnicos en el campo durante las visitas de servicio', 'Interés legítimo y consentimiento'],
      ['Registro de asistencia con selfie (biometría)', 'Consentimiento específico'],
      ['Comunicación sobre el servicio contratado', 'Ejecución de contrato'],
      ['Mejora y seguridad de la plataforma', 'Interés legítimo'],
      ['Contacto comercial sobre la prueba gratuita cuando el registro se inicia y no se completa', 'Interés legítimo'],
      ['Medición de los resultados de nuestros anuncios en el sitio público', 'Interés legítimo'],
      ['Cumplimiento de obligaciones fiscales y contables', 'Cumplimiento de una obligación legal'],
    ] as [string, string][],
    s4Title: '4. Compartir con Terceros (Subencargados)',
    s4Items: [
      { strong: 'Supabase Inc.', rest: '(EE. UU.), base de datos, autenticación y almacenamiento de archivos. Transferencia internacional basada en cláusulas contractuales estándar.' },
      { strong: 'OpenStreetMap/Nominatim:', rest: 'geocodificación de direcciones (mediada por el servidor, sin enviar directamente la IP del usuario).' },
      { strong: 'Servicio de búsqueda de direcciones:', rest: 'búsqueda de código postal para autocompletar direcciones.' },
      { strong: 'Pasarelas de pago:', rest: 'procesamiento de cobros. No tenemos acceso a los datos de tarjeta.' },
    ],
    s4Note: 'No vendemos ni alquilamos datos personales. En el sitio público, para medir el resultado de nuestros anuncios, el correo y el teléfono de quien inicia o completa el registro pueden enviarse a Meta y a Google en formato cifrado (hash), nunca en texto plano y nunca datos de dentro de la plataforma.',
    s5Title: '5. Conservación de los Datos',
    s5Items: [
      'Datos de la cuenta: mientras el contrato esté activo + 90 días tras la terminación',
      'Registros fiscales y financieros: 5 años (obligación legal)',
      'Registros de acceso: 6 meses',
      'Registro iniciado en el sitio y no completado: eliminado en hasta 90 días',
      'Datos de geolocalización: 12 meses',
      'Datos de registro de asistencia: 5 años (obligación laboral)',
    ],
    s6Title: '6. Derechos del Titular de los Datos',
    s6Intro: 'Tienes los siguientes derechos sobre tus datos personales:',
    s6Items: [
      'Confirmación de la existencia del tratamiento',
      'Acceso a los datos',
      'Corrección de datos incompletos, inexactos o desactualizados',
      'Anonimización, bloqueo o eliminación de datos innecesarios',
      'Portabilidad de los datos (formato estructurado)',
      'Eliminación de los datos tratados con base en el consentimiento',
      'Información sobre el compartir con terceros',
      'Revocación del consentimiento',
    ],
    s6OutroPre: 'Para ejercer tus derechos, entra en el ',
    s6OutroLink: 'Centro de Datos',
    s6OutroMid: ' o envía un correo a ',
    s6OutroPost: '.',
    s7Title: '7. Cookies y Tecnologías de Seguimiento',
    s7P: 'Dentro de la plataforma usamos solo cookies esenciales para su funcionamiento (autenticación y preferencias de sesión), sin seguimiento publicitario. En el sitio público (páginas de marketing, blog y registro) cargamos la etiqueta de Google Ads y el Píxel de Meta, que guardan cookies de publicidad para medir cuántas personas llegaron hasta nosotros por nuestros anuncios y cuántas completaron el registro. Esas etiquetas no se cargan dentro de la plataforma: su navegación como cliente no se comparte con Google ni con Meta. La fuente Montserrat se carga localmente, sin conexión con Google Fonts.',
    s8Title: '8. Seguridad',
    s8P: 'Adoptamos medidas técnicas y organizativas para proteger tus datos: cifrado TLS en tránsito, control de acceso por empresa (multi-tenant con seguridad a nivel de fila en la base de datos), autenticación segura y monitoreo de seguridad.',
    s9Title: '9. Cambios en esta Política',
    s9P: 'Esta política puede actualizarse periódicamente. Cuando ocurran cambios significativos, te notificaremos por correo o aviso en la plataforma. La versión y la fecha de actualización siempre se muestran en la parte superior.',
    s10Title: '10. Contacto y DPO',
    s10P: 'Para dudas, solicitudes o reclamaciones relacionadas con la privacidad y la protección de datos:',
    s10NotePre: 'También puedes presentar una reclamación ante la autoridad de protección de datos de tu jurisdicción. ',
    s10NoteUrl: '',
    s10NoteUrlLabel: '',
    s10NotePost: '',
  },

  termos: {
    back: '← Volver',
    title: 'Términos de Uso',
    version: 'Versión 1.0. Última actualización: abril de 2026',
    s1Title: '1. Aceptación de los Términos',
    s1Pre: 'Al registrarte y usar la plataforma Dominex, tú ("Usuario") aceptas estos Términos de Uso y nuestra ',
    s1Link: 'Política de Privacidad',
    s1Post: '. Si no estás de acuerdo, no uses el servicio.',
    s2Title: '2. Descripción del Servicio',
    s2P: 'Dominex es una plataforma SaaS (Software como Servicio) para la gestión de equipos en campo, órdenes de trabajo, clientes, equipos, finanzas y recursos humanos, destinada a empresas que prestan servicios técnicos.',
    s3Title: '3. Registro y Cuenta',
    s3Items: [
      'El Usuario es responsable de la exactitud de la información proporcionada en el registro.',
      'La cuenta es personal e intransferible. No compartas tus credenciales.',
      'El Usuario es responsable de toda actividad realizada bajo su cuenta.',
      'Reporta de inmediato cualquier acceso no autorizado a tu cuenta.',
    ],
    s4Title: '4. Período de Prueba',
    s4P: 'Ofrecemos un período gratuito de 7 días con acceso al plan seleccionado. Cuando el período termina, la cuenta se suspende automáticamente si no hay una suscripción activa. Los datos se conservan por 90 días adicionales para una posible reactivación.',
    s5Title: '5. Propiedad de los Datos',
    s5Pre: 'Los datos ingresados en la plataforma (clientes, órdenes de trabajo, empleados, finanzas) son propiedad de la empresa cliente. Dominex los trata exclusivamente para prestar el servicio contratado, según los términos de la ',
    s5Link: 'Política de Privacidad',
    s5Post: '.',
    s6Title: '6. Uso Aceptable',
    s6Intro: 'Está prohibido usar la plataforma para:',
    s6Items: [
      'Actividades ilegales o que violen derechos de terceros',
      'Envío de spam o contenido malicioso',
      'Intentos de acceso no autorizado a sistemas o datos',
      'Reventa o sublicencia del servicio sin autorización',
      'Ingeniería inversa o extracción del código fuente',
    ],
    s7Title: '7. Disponibilidad y SLA',
    s7P: 'Nos esforzamos por mantener la plataforma disponible 24/7, pero no garantizamos una disponibilidad ininterrumpida. El mantenimiento programado se comunicará con al menos 24 horas de anticipación.',
    s8Title: '8. Suspensión y Cancelación',
    s8P: 'Nos reservamos el derecho de suspender o terminar cuentas que violen estos Términos, tras notificar al Usuario. La cancelación voluntaria puede hacerse en cualquier momento en la configuración de la cuenta.',
    s9Title: '9. Limitación de Responsabilidad',
    s9P: 'Dominex no se hace responsable por daños indirectos, pérdida de datos por no mantener el Usuario sus propias copias de seguridad, ni interrupciones causadas por fuerza mayor o fallas de terceros (proveedores de internet, infraestructura en la nube).',
    s10Title: '10. Cambios en los Términos',
    s10P: 'Podemos actualizar estos Términos periódicamente. Los cambios significativos se comunicarán con al menos 30 días de anticipación por correo. El uso continuado del servicio tras los cambios implica su aceptación.',
    s11Title: '11. Ley y Jurisdicción Aplicables',
    s11P: 'Estos Términos se rigen por la legislación aplicable. Cualquier controversia se resolverá ante los tribunales competentes del lugar de registro del proveedor.',
    s12Title: '12. Contacto',
    s12Pre: 'Dudas sobre estos Términos: ',
  },

  // ── Blog (chrome/layout) ────────────────────────────────────────────────────
  blog: {
    badge: 'Blog de Dominex',
    heroLine1: 'Contenido para quien',
    heroHighlight: 'domina el campo',
    subtitle: 'Órdenes de trabajo, mantenimiento preventivo, gestión de equipo y cómo sacar tu operación del papel.',
    searchPlaceholder: 'Buscar artículos...',
    metaTitle: 'Blog | Dominex | Gestión para equipos de campo',
    metaDescription:
      'Artículos prácticos sobre órdenes de servicio, gestión de equipos y cómo llevar el control de tu operación de campo. Contenido de Dominex.',
    allCategories: 'Todas',
    categoriesAriaLabel: 'Categorías del blog',

    resultsSingular: (query: string) => `resultado para “${query}”`,
    resultsPlural: (query: string) => `resultados para “${query}”`,

    featured: 'Destacado',
    recent: 'Recientes',

    emptySearch: 'No se encontraron artículos para esta búsqueda.',
    emptyAll: 'Todavía no hay artículos. Vuelve pronto.',
    emptyCategory: 'No hay artículos en esta categoría.',

    ctaMobileTitle: 'Saca tu operación del papel',
    ctaMobileBody: 'Habla por WhatsApp y descubre cómo Dominex se adapta a tu operación.',
    ctaTrialNoCard: 'Hablar por WhatsApp',

    sidebar: {
      eyebrow: 'Para equipos de campo',
      ctaTitle: '¿Quieres sacar tu operación del papel?',
      ctaBody:
        'Dominex pone las órdenes de trabajo, el mantenimiento y el equipo en el bolsillo del técnico, sin cuaderno y sin grupo de WhatsApp.',
      ctaButton: 'Hablar por WhatsApp',
      noCard: 'Atención directa por WhatsApp.',
      mostRead: 'Más leídos',
      reads: 'lecturas',
      empty: 'Todavía no hay artículos.',
    },

    backToSite: 'Volver al sitio',

    defaultAuthor: 'Equipo Dominex',
    minSuffix: 'min',

    // ── Chrome de la página de post ─────────────────────────────────────────
    backToBlog: 'Volver al blog',
    postNotFoundTitle: 'Artículo no encontrado',
    postNotFoundBody: 'Este artículo puede haber sido eliminado o la dirección es incorrecta.',
    shareSuccess: '¡Enlace copiado!',
    shareError: 'No se pudo copiar el enlace.',

    commentCount: (n: number) => `${n} comentario${n === 1 ? '' : 's'}`,

    commentsTitle: (n: number) => `Comentarios (${n})`,
    commentSentBanner:
      '¡Comentario enviado! Aparecerá aquí una vez aprobado por nuestro equipo.',
    commentNamePlaceholder: 'Tu nombre',
    commentContentPlaceholder: 'Deja un comentario...',
    commentDisclaimer: 'Tu comentario pasa por aprobación antes de aparecer.',
    commentSubmit: 'Comentar',
    commentEmpty: 'Aún no hay comentarios. ¡Sé el primero!',

    toastCommentSent: '¡Comentario enviado! En espera de aprobación.',
    toastCommentError: 'No se pudo enviar el comentario. Inténtalo de nuevo.',

    postCtaTitle: '¿Listo para sacar tu operación del papel?',
    postCtaBody:
      'Habla por WhatsApp y descubre cómo Dominex se adapta a tu operación.',
    postCtaButton: 'Hablar por WhatsApp',

    tocLabel: 'En este artículo',

    relatedTitle: 'Lee también',

    readsSingular: 'lectura',
    readsPlural: 'lecturas',
  },

  // ── Pie del sistema ─────────────────────────────────────────────────────────
  systemFooter: {
    rights: 'Todos los Derechos Reservados',
    refreshTitle: 'Actualizar la aplicación',
    refreshing: 'Actualizando la aplicación...',
  },

  // ── App con sesión iniciada (i18n) ──────────────────────────────────────────
  // El namespace `app` NO se sobrescribe aquí: se organiza por dominio en
  // messages/app/* (4 locales por archivo) y se inyecta por locale en
  // messages/index.ts (appByLocale). Ver messages/app/index.ts.
};

export default esOverrides;
