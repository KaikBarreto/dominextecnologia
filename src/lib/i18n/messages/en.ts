// Fase 6: inglês GENERALIZADO (sem lei/imposto/órgão específico do Brasil).
// Override parcial sobre o pt-br (fonte). Marca "Dominex" mantida.
// Na copy, usar vírgula, ponto ou ponto e vírgula em vez de travessão.
//
// Institucionais legais (privacidade/termos) são TRADUÇÃO AUTOMÁTICA de texto
// jurídico, generalizada; precisam de revisão profissional antes de virar
// oficial (ver relatório de entrega).
import type { MessagesOverride } from './index';

export const enOverrides: MessagesOverride = {
  languageSelector: {
    label: 'Language',
    ariaLabel: 'Select language',
  },

  // ── Sign up (/cadastro) ────────────────────────────────────────────────────
  registration: {
    logoTagline: 'Master how your business runs.',
    title: 'Sign up',
    subtitle: '7-day free trial · No commitment · Full access',

    steps: {
      data: 'Details',
      segment: 'Industry',
      origin: 'Source',
      access: 'Access',
      success: 'Done',
    },

    companyName: 'Company Name*',
    companyNamePlaceholder: 'e.g. Acme Inc.',
    country: 'Company country*',
    countryPlaceholder: 'Select country',
    countrySearchPlaceholder: 'Search country or currency',
    countryEmpty: 'No country found.',
    countryHint: 'We use the country to suggest language, currency and timezone. You can adjust them later.',
    contactName: 'Your Full Name*',
    contactNamePlaceholder: 'e.g. John Smith',
    email: 'Email*',
    emailPlaceholder: 'email@example.com',
    phone: 'Phone*',
    phonePlaceholder: '+1 (555) 123-4567',
    emailChecking: 'Checking availability…',
    emailTaken: 'This email is already in use. Log in or use another email.',

    addressTitle: 'Company address',
    addressOptional: '(optional)',
    cep: 'ZIP / Postal code',
    cepPlaceholder: '00000',
    street: 'Street',
    streetPlaceholder: 'Street, avenue...',
    number: 'Number',
    numberPlaceholder: '123',
    complement: 'Complement',
    complementPlaceholder: 'Suite, unit...',
    neighborhood: 'District',
    neighborhoodPlaceholder: 'District',
    city: 'City',
    cityPlaceholder: 'City',
    state: 'State',
    statePlaceholder: 'State',

    segmentTitle: 'What does your business do?',
    segmentSubtitle: 'Select to personalize your experience',

    originTitle: 'How did you hear about us?',
    originSubtitle: 'Select where you came from',

    accessEmailLabel: 'Login email:',
    password: 'Password*',
    passwordPlaceholder: 'Create your password',
    confirmPassword: 'Confirm Password*',
    confirmPasswordPlaceholder: 'Repeat the password',
    trialLine1: '7 days free with full access',
    trialLine2: 'No credit card, no commitment',

    back: 'Back',
    continue: 'Continue',
    createAccount: 'Create Account',
    creating: 'Signing up...',

    haveAccount: 'Already have an account?',
    doLogin: 'Log in',

    customPlanTitle: 'Your custom plan',
    customPlanMonthly: 'Commercial terms are shared directly on WhatsApp.',
    customPlanPromoSuffix: (months: string) => ` for the first ${months} months`,

    toastCepNotFound: 'Postal code not found',
    toastCepNotFoundDesc: 'Check the code and try again.',
    toastCepError: 'Could not look up the postal code',
    toastCepErrorDesc: 'Fill in the address manually.',
    toastSuccess: 'Account created!',
    toastRedirectingPayment: 'Redirecting to payment...',
    toastRedirecting: 'Redirecting...',
    toastEmailTakenTitle: 'Email already registered',
    toastEmailTakenDesc: 'Log in or use another email.',
    toastError: 'Sign-up error',
    toastErrorFallback: 'Could not complete sign-up',
    toastSelectSegment: 'Select your industry',
    toastSelectSegmentDesc: 'Tell us what your business does.',
    toastSelectOrigin: 'Select a source',
    toastSelectOriginDesc: 'How did you hear about us?',
    toastPasswordMismatch: 'Passwords do not match',
    toastPasswordWeak: 'Weak password',
    toastPasswordWeakDesc:
      'Use at least 8 characters with uppercase, lowercase, numbers and/or special characters.',

    errorCompanyNameRequired: 'Company name is required',
    errorContactNameRequired: 'Name is required',
    errorEmailRequired: 'Email is required',
    errorEmailInvalid: 'Invalid email',
    errorPhoneRequired: 'Phone is required',
    errorPhoneInvalid: 'Enter a valid phone number, including the country code when required',
    errorPasswordRequired: 'Password is required',
    errorPasswordMinReqs: 'Password does not meet the minimum requirements',
    errorConfirmPasswordRequired: 'Confirm the password',

    // Terms acceptance notice (Access step, next to the Create Account button).
    termsNoticePrefix: 'By creating your account, you agree to the ',
    termsNoticeTermsLink: 'Terms of Use',
    termsNoticeAnd: ' and the ',
    termsNoticePrivacyLink: 'Privacy Policy',
    termsNoticeSuffix: '.',
  },

  // ── Log in (/login) + Reset password (/reset-password) ─────────────────────
  auth: {
    logoTagline: 'Master how your business runs.',
    orDivider: 'or',

    loginTitle: 'Log in',
    emailLabel: 'Email',
    emailPlaceholder: 'you@email.com',
    passwordLabel: 'Password',
    passwordPlaceholder: '••••••••',
    rememberMe: 'Remember me',
    forgotPassword: 'Forgot my password',
    signIn: 'Sign in',
    signingIn: 'Signing in...',
    continueWithGoogle: 'Continue with Google',
    noAccount: "Don't have an account yet?",
    signUp: 'Sign up',

    errorEmailRequired: 'Email is required',
    errorEmailInvalid: 'Invalid email',
    errorPasswordRequired: 'Password is required',

    toastWelcomeTitle: 'Welcome!',
    toastWelcomeDesc: 'Signed in successfully',
    toastPendingPaymentTitle: 'Payment pending',
    toastPendingPaymentDesc: 'Complete the payment to access the platform.',
    toastOtherSessionsDisconnected: 'Other sessions disconnected',
    toastLoginCanceled: 'Sign-in canceled',

    errorUnexpected: 'An unexpected error occurred. Please try again.',
    errorContinueLogin: 'Error continuing sign-in.',
    errorLoginTimeout: 'Could not connect to the server. The service is temporarily unavailable; please try again shortly.',
    errorSessionRestore: 'Your session could not be restored right now. Update the app and try again.',
    refreshAndRetry: 'Update and try again',
    refreshingConnection: 'Updating connection...',

    gotrueErrors: {
      invalidCredentials: 'Incorrect email or password. Check your credentials and try again.',
      emailNotConfirmed: 'Email not confirmed. Please check your inbox.',
      rateLimited: 'Too many attempts. Please wait a moment and try again.',
      networkError: 'No internet connection. Check your network and try again.',
      generic: 'An unexpected error occurred. Please try again.',
    },

    forgot: {
      emailStepTitle: 'Reset password',
      emailStepSubtitle: 'Enter your email to receive the code',
      emailLabel: 'Email',
      emailPlaceholder: 'you@email.com',
      sendCode: 'SEND CODE',
      sending: 'Sending...',
      backToLogin: 'Back to login',
      errorEmailInvalid: 'Invalid email',

      codeStepTitle: 'Enter the code',
      codeStepSubtitle: (length: string) => `We sent a ${length}-digit code to`,
      verifyContinue: 'CONTINUE',
      verifying: 'Verifying...',
      resendIn: (seconds: string) => `Resend in ${seconds}s`,
      resendCode: 'Resend code',
      changeEmail: 'Change email',

      passwordStepTitle: 'New password',
      passwordStepSubtitle: 'Set your new access password',
      newPasswordLabel: 'New password',
      newPasswordPlaceholder: 'At least 6 characters',
      confirmPasswordLabel: 'Confirm password',
      confirmPasswordPlaceholder: 'Repeat the password',
      submit: 'RESET PASSWORD',
      submitting: 'Resetting...',
      back: 'Back',
      errorPasswordMin: 'Password must be at least 6 characters',
      errorPasswordMismatch: 'Passwords do not match',

      doneTitle: 'Password reset!',
      doneSubtitle: 'You can now sign in with your new password.',

      toastCodeSentTitle: 'Code sent',
      toastCodeSentDesc: 'Check your email, it may take up to 1 minute.',
      toastErrorTitle: 'Error',
      toastSendCodeFallback: 'Could not send the code',
      toastInvalidCodeTitle: 'Invalid code',
      toastInvalidCodeFallback: 'Check it and try again',
      toastResetErrorTitle: 'Error resetting password',
      toastResetFallback: 'Please try again',
    },

    reset: {
      verifying: 'Validating your reset link…',
      invalidTitle: 'Invalid link',
      invalidLinkMessage: 'Invalid link. Request a new reset from the login page.',
      invalidCodeFallback: 'Invalid or expired code',
      invalidValidateFallback: 'Failed to validate code',
      backToLogin: 'Back to login',
      successTitle: 'Password reset!',
      successSubtitle: 'Signing you in…',
      readyTitle: 'New Password',
      readySubtitlePre: 'Reset validated for',
      newPasswordLabel: 'New Password',
      newPasswordPlaceholder: 'Create a strong password',
      confirmPasswordLabel: 'Confirm Password',
      confirmPasswordPlaceholder: 'Repeat the password',
      submit: 'RESET PASSWORD',
      submitting: 'Resetting...',
      errorPasswordMin: 'Password must be at least 8 characters',
      errorPasswordReqs: 'Password does not meet the minimum requirements',
      errorPasswordMismatch: 'Passwords do not match',
      resetErrorFallback: 'Error resetting password',
      toastResetTitle: 'Password reset',
      toastResetDesc: 'Sign in with your new password.',
      toastErrorTitle: 'Error',
    },
  },

  nav: {
    platform: 'Platform',
    solutions: 'Solutions',
    segments: 'Industries',
    pricing: 'Pricing',
    blog: 'Blog',
    login: 'Log in',
    signup: 'Chat on WhatsApp',
    trialSticky: 'Chat on WhatsApp',
    openMenu: 'Menu',
    openMenuAria: 'Open menu',
    closeMenuAria: 'Close menu',
    solutionsMenuAria: 'Our solutions',
    solutionsMenuHeader: 'Everything the platform does',
    segmentsMenuAria: 'Our industries',
    segmentsMenuHeader: 'Our industries',
    solutionTaglines: {
      'os-digital': 'Work orders in the app, organized scheduling and a live team map.',
      'sistema-pmoc': 'Automatic maintenance plans per equipment, on schedule.',
      'sistema-crm': 'Client pipeline and proposals all the way to closing the deal.',
      'controle-financeiro': 'Payables, receivables and cash flow under control.',
      'ponto-e-folha': 'Team time tracking, advances and payroll without side spreadsheets.',
      'emissao-de-nota-fiscal': 'Issue NFS-e, NF-e and NFC-e connected to sales and finance.',
      'portal-do-cliente': 'Your client follows work orders, quotes and history online.',
      'controle-de-estoque': 'Parts and materials deducted automatically on every work order.',
      'sistema-de-orcamentos': 'Pricing, proposals by link and work order conversion.',
      'gestao-de-contratos': 'Recurring visits, documents and renewals in one place.',
      'rastreamento-de-equipes': 'Team on a live map and the day route organized.',
      'area-do-tecnico': 'Calculators, gas tables and an equipment catalog in your pocket.',
    },
    segmentTaglines: {
      'sistema-para-refrigeracao': 'Work orders, maintenance plans and gas tracking per unit.',
      'sistema-para-eletricistas': 'Reports, permits and installations under control.',
      'sistema-para-energia-solar': 'Design, installation and O&M of solar plants.',
      'sistema-para-provedores': 'Fiber install, support and technical visits.',
      'sistema-para-cftv': 'Cameras, alarms and patrols with full history.',
      'sistema-para-construcao-civil': 'Job sites, crews and field measurements.',
      'sistema-para-elevadores': 'Preventive maintenance and service calls on time.',
      'sistema-para-limpeza-conservacao': 'Sites, patrols and crews organized.',
      'sistema-para-dedetizacao': 'Certificates, pest management and recurring contracts.',
      'sistema-para-assistencia-tecnica': 'Device intake, diagnosis and quotes by link.',
    },
  },

  moduleLabels: {
    'os-digital': 'Work Orders, Scheduling & Tracking',
    'sistema-pmoc': 'Maintenance Plans',
    'sistema-crm': 'CRM & Sales',
    'controle-financeiro': 'Finance',
    'ponto-e-folha': 'Employees (HR)',
    'emissao-de-nota-fiscal': 'Tax Invoicing',
    'portal-do-cliente': 'Client Portal',
    'controle-de-estoque': 'Inventory',
    'sistema-de-orcamentos': 'Quotes',
    'gestao-de-contratos': 'Contracts',
    'rastreamento-de-equipes': 'Tracking & Scheduling',
    'area-do-tecnico': 'Technician Toolkit™',
  },

  segmentLabels: {
    'sistema-para-refrigeracao': 'Refrigeration & HVAC',
    'sistema-para-eletricistas': 'Electrical Installations',
    'sistema-para-energia-solar': 'Solar Energy',
    'sistema-para-provedores': 'Telecom / ISPs',
    'sistema-para-cftv': 'CCTV & Electronic Security',
    'sistema-para-construcao-civil': 'Construction',
    'sistema-para-elevadores': 'Elevators',
    'sistema-para-limpeza-conservacao': 'Cleaning & Facilities',
    'sistema-para-dedetizacao': 'Pest Control',
    'sistema-para-assistencia-tecnica': 'IT Repair & Tech Service',
  },

  footer: {
    tagline: 'Master how your business runs.',
    solutions: 'Solutions',
    segments: 'Industries',
    institutional: 'Company',
    linkAbout: 'About us',
    linkBlog: 'Blog',
    linkDevelopers: 'Developers / API',
    linkTerms: 'Terms of use',
    linkPrivacy: 'Privacy Policy',
    copyright: 'All rights reserved. Built for teams that master the field.',
  },

  pageChrome: {
    ctaTrial: 'Chat on WhatsApp',
    seePlans: 'Explore features',
    seeAllPlans: 'See all plans',
    faqHeading: 'Frequently asked questions',
    problemLabel: 'The problem',
    withDominex: 'With Dominex',
    pricing: {
      heading: 'Plans for every stage of your operation',
      subtitle:
        'Explore each plan and chat on WhatsApp for a proposal tailored to your operation.',
    },
    segment: {
      painsHeading: 'The daily headaches, solved',
      painsSubheading: 'Where the operation stalls on improvisation, Dominex takes control',
      featuresHeading: 'Everything your operation needs, in one place',
      featuresSubheading:
        'From the service call to the report, Dominex covers every step of the field job',
      testimonialsHeading: 'Those who use Dominex never go back to improvising',
    },
    nicheSearchPlaceholder: 'Search industry...',
    nicheEmpty: 'No industry found.',
    moduleNav: {
      overview: 'Overview',
      workflow: 'How it works',
      resources: 'Features',
      faq: 'Questions',
    },
    motionMock: {
      label: 'Explainer video',
      status: 'Motion in production',
      placeholder: 'Reserved space · vertical 9:16',
      play: 'Play demo',
      storyboard: 'Module visual storyboard',
      previewTitle: '{module} in Dominex',
      sectionEyebrow: 'Feature demonstration',
      sectionTitle: 'See {module} in action',
      sectionReady:
        'See the full flow in a vertical motion video designed for comfortable viewing on mobile and desktop.',
      sectionPending:
        'The vertical motion video will explain this feature in under a minute, with comfortable viewing on mobile and desktop.',
      sectionFormat: 'Vertical format · 9:16 · with captions',
      frameStatus: 'Motion video in production',
      framePlaceholder: 'Reserved 9:16 space',
      videoAria: '{module} video demonstration',
      unsupported: 'Your browser does not support HTML5 video.',
    },
    featureCarousel: {
      eyebrow: 'Features',
      pageChooser: 'Select carousel page',
      goToPage: 'Go to page {page} of {total}',
      previous: 'View previous features',
      next: 'View next features',
      status: 'Page {page} of {total}. Showing features {from} to {to} of {count}.',
      empty: 'The features for this solution will be available here soon.',
    },
    whatsappFloat: {
      regionAria: 'WhatsApp support',
      responseTime: 'We reply within 5 min',
      buttonAria: 'Chat with us on WhatsApp',
      signupMessage: 'Hi! I came from the Dominex website and I am signing up (ref {ref}).',
    },
    areaTechnician: {
      heroPrefix: 'Every field job and technical tool',
      heroHighlight: 'in one app',
      heroSubtitle:
        'From the work order to the technical calculation, your team handles the entire field job on their phone with tools tailored to each industry.',
      exploreTools: 'Explore tools',
      videoEyebrow: 'See it in action',
      videoTitle: 'The entire service call fits in the technician’s hand',
      videoSubtitle:
        'See how the team opens the work order, checks information and completes the service in an experience built for mobile.',
      videoBadges: ['Vertical 9:16 video', 'Sound controls', 'No autoplay'],
      videoAria: 'Technician Toolkit video demonstration',
      videoUnsupported: 'Your browser does not support HTML5 video.',
      toolsEyebrow: 'Tools by industry',
      toolsTitle: 'The same Technician Toolkit, adapted to every team’s work',
      toolsSubtitle:
        'Choose an industry to see its tools, what each one solves and what is already available in the product.',
      segmentPicker: 'Choose an industry',
      available: 'Available now',
      planned: 'Planned',
      toolSingular: 'tool',
      toolPlural: 'tools',
      toolListTitle: 'What the technician finds here',
      plannedNote: 'Preview of the toolset planned for this industry.',
      genericSegmentDescription: 'Tools designed for the day-to-day work of {segment}.',
      realPreviewAlt: 'Real tool screen for {segment}',
      plannedPreviewAlt: 'Preview of the tool selection in the Technician Toolkit',
      toolsCta: 'Show me the Technician Toolkit for my company',
      flowEyebrow: 'From dispatch to delivery',
      flowTitle: 'The field team works without depending on the office',
      flowSubtitle:
        'Information ready to use, evidence kept in order and a professional handoff in front of the customer.',
      flowSteps: [
        {
          title: 'Receives the complete work order',
          description: 'Customer, address, equipment, history and checklist arrive organized on the phone.',
          alt: 'Real Technician Toolkit home screen with work orders',
        },
        {
          title: 'Solves it without improvising',
          description: 'Industry tools and references help the technician decide and calculate on site.',
          alt: 'Real screen showing the tools available in the Technician Toolkit',
        },
        {
          title: 'Delivers it on the spot',
          description: 'The customer reviews and signs on the phone, receiving a complete service from start to finish.',
          alt: 'Real shared report screen after completing the work order',
        },
      ],
      flowBadges: ['Installs from the browser', 'Photos inside the work order', 'Tools in the same access'],
    },
  },

  home: {
    hero: {
      typedPre: 'Master how your ',
      typedHighlight: 'business runs.',
      srHeadline:
        'Work order, maintenance and management software for HVAC and field service teams. Master how your business runs.',
      subtitle:
        'No more spreadsheets, chat threads and rework. Dominex centralizes your work orders, tracks your team and delivers real data so you can grow.',
      ctaPrimary: 'Chat on WhatsApp',
      ctaSecondary: 'Explore features',
      videoUnsupported: 'Your browser does not support HTML5 video.',
      videoLabel: 'Dominex demo',
    },
    problemSolution: {
      problemsTitle: 'Is your operation stuck on improvisation?',
      solutionsTitle: 'With Dominex, you get full control',
      problems: [
        'Work orders on paper or a lost spreadsheet',
        'Technician with no information in the field',
        'Clients calling "where is my technician?"',
        'Reports written by hand, hours later',
        'No visibility into what is happening right now',
      ],
      solutions: [
        'Digital work order created in seconds',
        'App for the technician with everything they need',
        'Real-time tracking on the map',
        'Automatic reports on completion',
        'Dashboard with live KPIs',
      ],
    },
    features: {
      heading: 'Everything your operation needs, in one place',
      subheading: 'From the service call to invoicing, Dominex covers every step of the job',
      cta: 'Chat on WhatsApp',
      items: [
        {
          title: 'Work Orders, Scheduling & Tracking',
          description:
            'Create and track work orders with photos, checklists and signatures. Organize the schedule, dispatch jobs and see the team on a live map.',
        },
        {
          title: 'Technician app in the field',
          description:
            'Installable mobile app: the technician receives the work order, checks in, takes photos and collects the customer signature, right from the field.',
        },
        {
          title: 'Automatic maintenance plans',
          description:
            'Generate preventive maintenance plans per equipment, with visits, checklists and the schedule ready. Recurring preventive work on autopilot.',
        },
        {
          title: 'CRM and sales',
          description:
            'Client pipeline, quotes and proposals all the way to closing. Track every opportunity without missing a follow-up.',
        },
        {
          title: 'Complete finance',
          description:
            'Payables and receivables, cash flow, cards and categories. Know what comes in, what goes out and what you actually keep.',
        },
        {
          title: 'Employees (HR)',
          description:
            'Team time tracking, advances, bonuses and payroll. Pay slips ready, with no side spreadsheet.',
        },
        {
          title: 'Tax invoicing',
          description:
            'Issue NFS-e, NF-e and NFC-e from the platform, connected to customers, sales and finance.',
        },
        {
          title: 'Client portal',
          description:
            'Your client follows work orders, quotes and history by link, without calling. More transparency, fewer phone calls.',
        },
        {
          title: 'Inventory control',
          description:
            'Parts and materials deducted automatically on every work order. Know what is on hand before you promise a deadline.',
        },
        {
          title: 'Quotes',
          description:
            'Build pricing with costs and margin, send the proposal by link and turn approval into a work order without retyping.',
        },
        {
          title: 'Contracts',
          description:
            'Organize terms, locations and documents. Recurrence schedules upcoming visits and keeps the contract history current.',
        },
        {
          title: 'Technician Toolkit™',
          description:
            'Calculators, gas tables and an equipment catalog in the technician pocket, the toolbox that was missing on their phone.',
        },
        {
          title: 'Reports and metrics',
          description:
            'Dashboard with work orders by status, average handling time and customer ratings. Decisions based on data, not guesswork.',
        },
      ],
    },
    howItWorks: {
      heading: 'Simple to start, powerful to scale',
      steps: [
        {
          title: 'Register your clients and technicians',
          desc: 'Import or add them in minutes. Set up groups, regions and permissions for each profile.',
        },
        {
          title: 'Create and dispatch work orders',
          desc: 'Open a work order in seconds, assign it to the right technician and track it live on the dashboard.',
        },
        {
          title: 'Analyze and grow',
          desc: 'Automatic reports, customer ratings and performance metrics for faster decisions.',
        },
      ],
    },
    productMockup: {
      heading: 'The dashboard your team will love to use',
      subheading: 'An intuitive, powerful interface designed for field team managers',
      searchPlaceholder: 'Search work orders...',
      filters: 'Filters',
      liveMap: 'Live map',
      sidebar: {
        dashboard: 'Dashboard',
        serviceOrders: 'Work Orders',
        schedule: 'Schedule',
        clients: 'Clients',
        settings: 'Settings',
      },
      status: {
        open: 'Open',
        inProgress: 'In progress',
        done: 'Completed',
        blocked: 'Blocked',
      },
    },
    testimonials: {
      heading: 'Those who use Dominex never go back to improvising',
      items: [
        {
          quote:
            'We used to lose 3 hours a day on manual reports. Now we close everything in 15 minutes. Real results.',
          role: 'Operations Manager',
        },
        {
          quote:
            'The field team gained autonomy and our clients started trusting our service more.',
          role: 'Director',
        },
        {
          quote:
            'Within 2 weeks we had full visibility of our work orders. Never lost a service call again.',
          role: 'Founder',
        },
      ],
    },
    segments: {
      heading: 'For any company with a team in the field',
      subheading: 'We serve many field service industries',
      hoverHint: 'Click to see more',
      ariaSuffix: 'see Dominex for this industry',
      imageAltPrefix: 'Dominex for',
    },
    pricing: {
      heading: 'Plans that grow with your operation',
      contactForPricing: 'Plans from R$97/month, with options for teams of 3 to 15 users.',
      perMonth: '/month',
      mostPopular: '⭐ Most popular',
      featuresLabel: 'Features',
      ctaTrial: 'Chat on WhatsApp',
      enterpriseBadge: 'Enterprise',
      plans: {
        excecao: {
          name: 'EXCEPTION',
          desc: 'A lean essential operation for small teams',
          features: [
            'Work Orders and Tracking',
            'Schedule and Tasks',
            'Customers',
            'Equipment',
            '3 users included',
            'No Quotes, Customer Portal or Finance',
          ],
        },
        start: {
          name: 'Essential',
          desc: 'Basic management for small teams',
          features: [
            'Unlimited work orders',
            '5 users included',
            'App for technicians',
            'Schedule and calendar',
            'Client portal',
            'Advanced pricing (markup)',
            'Video questions in checklists',
            'Complete finance: accounts, income statement and cash flow',
            'Email support',
          ],
        },
        avancado: {
          name: 'Pro',
          desc: 'For companies that need HR and finance',
          features: [
            'Everything in Essential +',
            '10 users included',
            'Employees / HR module',
            'Contract and maintenance-plan management',
          ],
        },
        master: {
          name: 'Business',
          desc: 'Complete operation with CRM and portal',
          features: [
            'Everything in Pro +',
            '15 users included',
            'CRM / Sales pipeline',
            'NFS-e issuance (Service Invoice)',
            'White label (your brand)',
            'Priority support',
          ],
        },
        enterprise: {
          name: 'Enterprise Plan',
          desc: 'Tailor a plan built to fit your operation.',
          cta: 'Talk to a Consultant',
        },
      },
    },
    faq: {
      heading: 'Frequently asked questions',
      items: [
        {
          q: 'What type of company is Dominex for?',
          a: 'For companies that provide technical field services: refrigeration and HVAC, preventive maintenance, electrical, pest control, telecom, electronic security, installations, technical support and any operation involving field teams and work orders.',
        },
        {
          q: 'Does it work on mobile? Is there an app for technicians?',
          a: 'Yes. The platform is 100% web and responsive (works in any browser) and the technician uses an installable PWA app on Android and iOS, with check-in/out, photos, digital signature and checklists.',
        },
        {
          q: 'How does the free trial work?',
          a: 'It is 7 days with full access to the plan you choose, with no credit card required. You can cancel at any time and your data is preserved if you decide to subscribe later.',
        },
        {
          q: 'Is work order data stored forever?',
          a: 'Yes. We keep the full history of work orders, equipment, clients and reports with no retention limit while your subscription is active, ensuring traceability for warranties, audits and maintenance plans.',
        },
        {
          q: 'Can I manage maintenance plans and recurring contracts?',
          a: 'Yes. Dominex automatically generates the work orders for maintenance contracts (monthly, bimonthly, quarterly, etc.) and keeps the maintenance schedule organized by equipment and client.',
        },
        {
          q: 'Can I customize forms, checklists and reports?',
          a: 'Yes. Every plan, including Essential, lets you create checklist templates per service type and define required fields, photos, signatures and video responses. The technician can record short clips (up to 15 seconds) from their phone in the field, and the customer sees the videos in the work order link. Work order reports are generated as PDFs with your brand, colors and logo.',
        },
        {
          q: 'Is there an integrated CRM and sales pipeline?',
          a: 'Yes. The Business plan includes a complete CRM with a Kanban pipeline, customizable stages, webhooks for lead capture and direct conversion into quotes and work orders.',
        },
        {
          q: 'Can I manage finance, payables and income statements?',
          a: 'Yes. Starting on the Essential plan you get complete financial management: payables/receivables, multiple bank accounts, cash flow, recurring entries, reconciliation by category, income statements and cash flow statements. Online Pix, bank slip and card charges, plus recurring customer subscriptions, are part of the paid Charges add-on. Only the Exception plan excludes finance.',
        },
        {
          q: 'How does employee time tracking and payroll work?',
          a: 'The HR module allows employees to clock in and out themselves, plus control of hours, absences, advances, bonuses and generation of individual statements calculated proportionally to the work schedule.',
        },
        {
          q: 'Can I have more users than the plan allows?',
          a: 'Yes. You can add extra users to any plan for an additional monthly fee, or move to a higher plan when you need more resources.',
        },
        {
          q: 'What is support like? Do I talk to a real person?',
          a: 'Yes. Human support by chat and email during business hours. The Business and Enterprise plans include priority support and a dedicated account manager.',
        },
        {
          q: 'Is my data safe? What about data protection?',
          a: 'We use cloud infrastructure with encryption in transit and at rest, automatic backups and isolation between companies (multi-tenant). We follow a continuous data-protection compliance process, and you can read our Privacy Policy for details on collection, use and your rights as a data subject.',
        },
      ],
    },
    ctaFinal: {
      heading: 'Start today. Results in days.',
      subtitle:
        '7 days free, no card, no red tape. Set up in minutes and watch your team gain productivity.',
      ctaPrimary: 'Chat on WhatsApp',
      ctaSecondary: 'Ask questions on WhatsApp',
    },
  },

  quemSomos: {
    heroBadge: 'About Dominex',
    heroTitlePre: 'Master the field,',
    heroTitleHighlight: 'master the operation',
    heroSubtitle:
      'Dominex exists to take field service work out of the paperwork. One system, on mobile and desktop, to run the operation from quote to receipt.',
    ctaTrial: 'Chat on WhatsApp',
    ctaPricing: 'Explore features',
    missionTitle: 'Our mission',
    missionP1Strong: 'work order, maintenance and management',
    missionP1:
      'Dominex is a {strong} system built for service companies and field teams: refrigeration and HVAC, electrical, solar energy, CCTV, internet providers, elevators, pest control, cleaning and facilities, construction and much more.',
    missionP2:
      'We believe the technician should not waste time on paper work orders, nor should the manager be left in the dark about what is happening in the field. That is why we bring together in one place what used to be scattered across notebooks, chat groups and spreadsheets: CRM, quotes, contracts, work orders, maintenance plans, team tracking, inventory control, finance and payroll.',
    missionP3:
      'Our commitment is simple: keep the operation organized, traceable and easy to run, so you can focus on doing the job well, not on bureaucracy.',
    valuesTitle: 'What we believe in',
    valuesSubtitle: 'The principles that guide every decision about the product.',
    values: [
      {
        title: 'Everything on the technician phone',
        body: 'Field teams need everything at hand. The app installs on the phone and the technician opens the work order, records photos, checklists and signature right at the job site, no paper and no trip back to the office.',
      },
      {
        title: 'Built for teams that master the field',
        body: 'We were born close to the service operation, not the spreadsheet. Every screen is designed for the technician on the street and the manager who needs to see everything from afar.',
      },
      {
        title: 'Fast to get started',
        body: 'No endless rollout. You create the account, register your team and start issuing work orders the same day, no card to try it.',
      },
      {
        title: 'Your data is yours',
        body: 'Isolation per company, permission-based access control and always-traceable documents. Each client sees only what is theirs.',
      },
      {
        title: 'From quote to receipt',
        body: 'CRM, quotes, work orders, maintenance plans, finance and payroll in the same place. One system to run the job end to end.',
      },
      {
        title: 'Support that knows the trade',
        body: 'We speak the language of field service providers. When you reach out, on the other side there is someone who knows your routine.',
      },
    ],
    finalCtaTitle: 'Try Dominex in your operation',
    finalCtaSubtitle:
      'It is 7 days free, with no credit card. Register your team and start issuing work orders today.',
  },

  // Legal text below is an AUTOMATIC, GENERALIZED translation. Needs professional
  // review before being treated as official (see delivery report).
  privacidade: {
    back: '← Back',
    title: 'Privacy Policy',
    version: 'Version 1.1. Last updated: December 2026',
    s1Title: '1. Data Controller Identification',
    s1P1Strong: 'Dominex Tecnologia',
    s1P1: '{strong} is the controller of the personal data processed on this platform, under applicable data protection law.',
    s1DpoStrong: 'Data Protection Officer (DPO):',
    s1Dpo: 'In the process of being appointed under applicable data protection law.',
    s1Contact: 'Contact channel:',
    s2Title: '2. Personal Data Collected',
    s2Intro: 'We collect the following categories of personal data:',
    s2Items: [
      { strong: 'Registration:', rest: 'name, email, phone, tax ID' },
      { strong: 'Access:', rest: 'login logs, IP address, user agent, active sessions' },
      { strong: 'Employee:', rest: 'name, tax ID, phone, address, payment key, salary, work schedule' },
      { strong: 'Geolocation:', rest: 'GPS coordinates of technicians during service visits (every 30s)' },
      { strong: 'Biometric/image:', rest: 'selfies for time clock records and equipment photos' },
      { strong: 'Client company end-customers:', rest: 'name, tax ID, email, phone, address, equipment' },
      { strong: 'Sign-up started on the website:', rest: 'name, WhatsApp, email and company name entered in the sign-up form before the account is created (complete fields only), with the ad campaign of origin' },
      { strong: 'Financial:', rest: 'transaction records (no credit card data, processed by external gateways)' },
    ],
    s3Title: '3. Purposes and Legal Bases',
    s3ColPurpose: 'Purpose',
    s3ColBasis: 'Legal Basis',
    s3Rows: [
      ['Providing the work order and team management service', 'Contract performance'],
      ['Time tracking and work schedule control', 'Compliance with a legal obligation'],
      ['Tracking technicians in the field during service visits', 'Legitimate interest and consent'],
      ['Time clock records with selfie (biometrics)', 'Specific consent'],
      ['Communication about the contracted service', 'Contract performance'],
      ['Platform improvement and security', 'Legitimate interest'],
      ['Sales contact about the free trial when the sign-up is started but not completed', 'Legitimate interest (Art. 7 IX)'],
      ['Measuring the results of our ads on the public website', 'Legitimate interest (Art. 7 IX)'],
      ['Compliance with tax and accounting obligations', 'Compliance with a legal obligation'],
    ] as [string, string][],
    s4Title: '4. Sharing with Third Parties (Sub-processors)',
    s4Items: [
      { strong: 'Supabase Inc.', rest: '(USA), database, authentication and file storage. International transfer based on standard contractual clauses.' },
      { strong: 'OpenStreetMap/Nominatim:', rest: 'address geocoding (proxied by the server, without directly sending the user IP).' },
      { strong: 'Address lookup service:', rest: 'postal code lookup for address auto-fill.' },
      { strong: 'Payment gateways:', rest: 'charge processing. We have no access to card data.' },
    ],
    s4Note: 'We do not sell or rent personal data. On our public website, to measure the results of our ads, the email and phone of people who start or complete the sign-up may be sent to Meta and Google in encrypted (hashed) form, never in plain text and never data from inside the platform.',
    s5Title: '5. Data Retention',
    s5Items: [
      'Account data: while the contract is active + 90 days after termination',
      'Tax and financial records: 5 years (legal obligation)',
      'Access logs: 6 months',
      'Sign-up started on the website and not completed: deleted within 90 days',
      'Geolocation data: 12 months',
      'Time clock data: 5 years (labor obligation)',
    ],
    s6Title: '6. Data Subject Rights',
    s6Intro: 'You have the following rights regarding your personal data:',
    s6Items: [
      'Confirmation that processing exists',
      'Access to the data',
      'Correction of incomplete, inaccurate or outdated data',
      'Anonymization, blocking or deletion of unnecessary data',
      'Data portability (structured format)',
      'Deletion of data processed based on consent',
      'Information about sharing with third parties',
      'Withdrawal of consent',
    ],
    s6OutroPre: 'To exercise your rights, go to the ',
    s6OutroLink: 'Data Center',
    s6OutroMid: ' or send an email to ',
    s6OutroPost: '.',
    s7Title: '7. Cookies and Tracking Technologies',
    s7P: 'Inside the platform we use only essential cookies for it to work (authentication and session preferences), with no advertising tracking. On our public website (marketing pages, blog and sign-up) we load the Google Ads tag and the Meta Pixel, which set advertising cookies to measure how many people reached us through our ads and how many completed the sign-up. These tags are not loaded inside the platform: your activity as a customer is not shared with Google or Meta. The Montserrat font is loaded locally, with no connection to Google Fonts.',
    s8Title: '8. Security',
    s8P: 'We adopt technical and organizational measures to protect your data: TLS encryption in transit, access control per company (multi-tenant with row-level security in the database), secure authentication and security monitoring.',
    s9Title: '9. Changes to this Policy',
    s9P: 'This policy may be updated periodically. When significant changes occur, we will notify you by email or notice on the platform. The version and update date are always shown at the top.',
    s10Title: '10. Contact and DPO',
    s10P: 'For questions, requests or complaints related to privacy and data protection:',
    s10NotePre: 'You may also file a complaint with the data protection authority in your jurisdiction. ',
    s10NoteUrl: '',
    s10NoteUrlLabel: '',
    s10NotePost: '',
  },

  termos: {
    back: '← Back',
    title: 'Terms of Use',
    version: 'Version 1.0. Last updated: April 2026',
    s1Title: '1. Acceptance of Terms',
    s1Pre: 'By registering and using the Dominex platform, you ("User") agree to these Terms of Use and to our ',
    s1Link: 'Privacy Policy',
    s1Post: '. If you do not agree, do not use the service.',
    s2Title: '2. Description of the Service',
    s2P: 'Dominex is a SaaS (Software as a Service) platform for managing field teams, work orders, clients, equipment, finance and human resources, intended for companies that provide technical services.',
    s3Title: '3. Registration and Account',
    s3Items: [
      'The User is responsible for the accuracy of the information provided at registration.',
      'The account is personal and non-transferable. Do not share your credentials.',
      'The User is responsible for all activity performed under their account.',
      'Report any unauthorized access to your account immediately.',
    ],
    s4Title: '4. Trial Period',
    s4P: 'We offer a free 7-day period with access to the selected plan. When the period ends, the account is automatically suspended if there is no active subscription. Data is kept for an additional 90 days for possible reactivation.',
    s5Title: '5. Data Ownership',
    s5Pre: 'The data entered into the platform (clients, work orders, employees, finance) is owned by the client company. Dominex processes it exclusively to provide the contracted service, under the terms of the ',
    s5Link: 'Privacy Policy',
    s5Post: '.',
    s6Title: '6. Acceptable Use',
    s6Intro: 'It is prohibited to use the platform for:',
    s6Items: [
      'Illegal activities or activities that violate third-party rights',
      'Sending spam or malicious content',
      'Attempts at unauthorized access to systems or data',
      'Reselling or sublicensing the service without authorization',
      'Reverse engineering or source-code extraction',
    ],
    s7Title: '7. Availability and SLA',
    s7P: 'We strive to keep the platform available 24/7, but we do not guarantee uninterrupted availability. Scheduled maintenance will be communicated at least 24 hours in advance.',
    s8Title: '8. Suspension and Cancellation',
    s8P: 'We reserve the right to suspend or terminate accounts that violate these Terms, after notifying the User. Voluntary cancellation can be done at any time in the account settings.',
    s9Title: '9. Limitation of Liability',
    s9P: 'Dominex is not liable for indirect damages, data loss due to the User failing to keep their own backups, or interruptions caused by force majeure or third-party failures (internet providers, cloud infrastructure).',
    s10Title: '10. Changes to the Terms',
    s10P: 'We may update these Terms periodically. Significant changes will be communicated at least 30 days in advance by email. Continued use of the service after the changes implies acceptance.',
    s11Title: '11. Governing Law and Venue',
    s11P: 'These Terms are governed by applicable law. Any disputes will be resolved before the competent courts of the provider registered location.',
    s12Title: '12. Contact',
    s12Pre: 'Questions about these Terms: ',
  },

  // ── Blog (chrome/layout) ────────────────────────────────────────────────────
  blog: {
    badge: 'Dominex Blog',
    heroLine1: 'Content for those who',
    heroHighlight: 'run the field',
    subtitle: 'Work orders, preventive maintenance, team management and how to take your operation off paper.',
    searchPlaceholder: 'Search articles...',
    metaTitle: 'Blog | Dominex | Field Service Management',
    metaDescription:
      'Practical articles on work orders, maintenance plans, team management and how to bring your field operation under control. Content by Dominex.',
    allCategories: 'All',
    categoriesAriaLabel: 'Blog categories',

    resultsSingular: (query: string) => `result for “${query}”`,
    resultsPlural: (query: string) => `results for “${query}”`,

    featured: 'Featured',
    recent: 'Recent',

    emptySearch: 'No articles found for this search.',
    emptyAll: 'No articles yet. Check back soon.',
    emptyCategory: 'No articles in this category.',

    ctaMobileTitle: 'Take your operation off paper',
    ctaMobileBody: 'Chat on WhatsApp and see how Dominex fits your operation.',
    ctaTrialNoCard: 'Chat on WhatsApp',

    sidebar: {
      eyebrow: 'For field teams',
      ctaTitle: 'Want to take your operation off paper?',
      ctaBody:
        'Dominex puts work orders, maintenance and your team in the technician’s pocket, no notebook and no WhatsApp group.',
      ctaButton: 'Chat on WhatsApp',
      noCard: 'Direct support on WhatsApp.',
      mostRead: 'Most read',
      reads: 'reads',
      empty: 'No articles yet.',
    },

    backToSite: 'Back to site',

    defaultAuthor: 'Dominex Team',
    minSuffix: 'min',

    // ── Post page chrome ────────────────────────────────────────────────────
    backToBlog: 'Back to blog',
    postNotFoundTitle: 'Article not found',
    postNotFoundBody: 'This article may have been removed or the address is incorrect.',
    shareSuccess: 'Link copied!',
    shareError: 'Could not copy the link.',

    commentCount: (n: number) => `${n} comment${n === 1 ? '' : 's'}`,

    commentsTitle: (n: number) => `Comments (${n})`,
    commentSentBanner:
      'Comment submitted! It will appear here once approved by our team.',
    commentNamePlaceholder: 'Your name',
    commentContentPlaceholder: 'Leave a comment...',
    commentDisclaimer: 'Your comment goes through approval before it appears.',
    commentSubmit: 'Comment',
    commentEmpty: 'No comments yet. Be the first!',

    toastCommentSent: 'Comment submitted! Awaiting approval.',
    toastCommentError: 'Could not send your comment. Please try again.',

    postCtaTitle: 'Ready to take your operation off paper?',
    postCtaBody:
      'Chat on WhatsApp and see how Dominex fits your operation.',
    postCtaButton: 'Chat on WhatsApp',

    tocLabel: 'In this article',

    relatedTitle: 'Read also',

    readsSingular: 'read',
    readsPlural: 'reads',
  },

  // ── System footer ───────────────────────────────────────────────────────────
  systemFooter: {
    rights: 'All Rights Reserved',
    refreshTitle: 'Refresh app',
    refreshing: 'Refreshing app...',
  },

  // ── Logged-in app (i18n) ─────────────────────────────────────────────────────
  // O namespace `app` NÃO é sobrescrito aqui: ele é organizado por domínio em
  // messages/app/* (4 locales por arquivo) e injetado por locale em
  // messages/index.ts (appByLocale). Ver messages/app/index.ts.
};

export default enOverrides;
