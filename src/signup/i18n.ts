// Textos da página leve do /cadastro nos 4 idiomas do site.
// Ficam aqui (e não em src/lib/i18n/messages) porque o dicionário do site
// inteiro pesaria mais que a página toda.
import type { LocaleCode } from '@/lib/i18n/locales';

export interface SignupCopy {
  pageTitle: string;
  tagline: string;
  title: string;
  subtitle: string;
  stepData: string;
  stepAccess: string;
  contactName: string;
  contactNamePlaceholder: string;
  whatsapp: string;
  whatsappPlaceholder: string;
  whatsappNotice: string;
  email: string;
  emailPlaceholder: string;
  companyName: string;
  companyNamePlaceholder: string;
  otherCountry: string;
  country: string;
  continue: string;
  back: string;
  password: string;
  passwordHint: string;
  showPassword: string;
  hidePassword: string;
  createAccount: string;
  creating: string;
  trialPerks: string;
  termsPrefix: string;
  terms: string;
  and: string;
  privacy: string;
  haveAccount: string;
  login: string;
  errName: string;
  errWhatsapp: string;
  errEmail: string;
  errEmailTaken: string;
  errCompany: string;
  errPassword: string;
  errGeneric: string;
  errRateLimited: string;
  successRedirect: string;
  whatsappRegionAria: string;
  whatsappResponseTime: string;
  whatsappButtonAria: string;
  whatsappMessage: string;
  whatsappDefaultMessage: string;
}

const PT: SignupCopy = {
  pageTitle: 'Cadastro | Dominex',
  tagline: 'Domine a execução do seu negócio.',
  title: 'Crie sua conta',
  subtitle: 'Teste grátis por 7 dias · sem cartão',
  stepData: 'Seus dados',
  stepAccess: 'Senha',
  contactName: 'Seu nome',
  contactNamePlaceholder: 'Ex.: João Silva',
  whatsapp: 'WhatsApp',
  whatsappPlaceholder: '(21) 98765-4321',
  whatsappNotice: 'Um especialista pode falar com você por WhatsApp sobre seu teste.',
  email: 'E-mail',
  emailPlaceholder: 'voce@empresa.com',
  companyName: 'Nome da empresa',
  companyNamePlaceholder: 'Ex.: Clima Frio Refrigeração',
  otherCountry: 'Sua empresa é de outro país?',
  country: 'País da empresa',
  continue: 'Continuar',
  back: 'Voltar',
  password: 'Crie uma senha',
  passwordHint: 'Mínimo de 8 caracteres, com letras maiúsculas, minúsculas e números ou símbolos.',
  showPassword: 'Mostrar senha',
  hidePassword: 'Ocultar senha',
  createAccount: 'Criar conta',
  creating: 'Criando sua conta…',
  trialPerks: '7 dias grátis com acesso total. Sem cartão de crédito.',
  termsPrefix: 'Ao criar sua conta, você concorda com os',
  terms: 'Termos de Uso',
  and: 'e a',
  privacy: 'Política de Privacidade',
  haveAccount: 'Já tem uma conta?',
  login: 'Entrar',
  errName: 'Informe seu nome.',
  errWhatsapp: 'Informe um WhatsApp válido com DDD.',
  errEmail: 'Informe um e-mail válido.',
  errEmailTaken: 'Este e-mail já tem conta. Entre ou use outro e-mail.',
  errCompany: 'Informe o nome da empresa.',
  errPassword: 'A senha precisa ter 8 caracteres ou mais, com pelo menos 3 destes: minúscula, maiúscula, número, símbolo.',
  errGeneric: 'Não foi possível criar sua conta agora. Tente novamente em instantes.',
  errRateLimited: 'Muitas tentativas. Aguarde alguns minutos e tente de novo.',
  successRedirect: 'Conta criada! Abrindo o sistema…',
  whatsappRegionAria: 'Atendimento pelo WhatsApp',
  whatsappResponseTime: 'Respondemos em até 5 min',
  whatsappButtonAria: 'Fale conosco no WhatsApp',
  whatsappMessage: 'Oi! Vim pelo site da Dominex e estou fazendo meu cadastro (ref {ref}).',
  whatsappDefaultMessage: 'Oi! Vim pelo site da Dominex e estou fazendo meu cadastro.',
};

const EN: SignupCopy = {
  pageTitle: 'Sign up | Dominex',
  tagline: 'Master the execution of your business.',
  title: 'Create your account',
  subtitle: '7-day free trial · no credit card',
  stepData: 'Your details',
  stepAccess: 'Password',
  contactName: 'Your name',
  contactNamePlaceholder: 'E.g. John Smith',
  whatsapp: 'WhatsApp',
  whatsappPlaceholder: '+1 555 123 4567',
  whatsappNotice: 'A specialist may contact you on WhatsApp about your trial.',
  email: 'Email',
  emailPlaceholder: 'you@company.com',
  companyName: 'Company name',
  companyNamePlaceholder: 'E.g. Cool Air Services',
  otherCountry: 'Is your company in another country?',
  country: 'Company country',
  continue: 'Continue',
  back: 'Back',
  password: 'Create a password',
  passwordHint: 'At least 8 characters, with upper and lower case letters and numbers or symbols.',
  showPassword: 'Show password',
  hidePassword: 'Hide password',
  createAccount: 'Create account',
  creating: 'Creating your account…',
  trialPerks: '7 days free with full access. No credit card.',
  termsPrefix: 'By creating your account, you agree to the',
  terms: 'Terms of Use',
  and: 'and the',
  privacy: 'Privacy Policy',
  haveAccount: 'Already have an account?',
  login: 'Log in',
  errName: 'Enter your name.',
  errWhatsapp: 'Enter a valid WhatsApp number.',
  errEmail: 'Enter a valid email.',
  errEmailTaken: 'This email already has an account. Log in or use another email.',
  errCompany: 'Enter the company name.',
  errPassword: 'The password needs 8+ characters with at least 3 of: lowercase, uppercase, number, symbol.',
  errGeneric: 'We could not create your account right now. Please try again shortly.',
  errRateLimited: 'Too many attempts. Wait a few minutes and try again.',
  successRedirect: 'Account created! Opening the system…',
  whatsappRegionAria: 'WhatsApp support',
  whatsappResponseTime: 'We reply within 5 min',
  whatsappButtonAria: 'Chat with us on WhatsApp',
  whatsappMessage: 'Hi! I came from the Dominex website and I am signing up (ref {ref}).',
  whatsappDefaultMessage: 'Hi! I came from the Dominex website and I am signing up.',
};

const ES: SignupCopy = {
  pageTitle: 'Registro | Dominex',
  tagline: 'Domina la ejecución de tu negocio.',
  title: 'Crea tu cuenta',
  subtitle: 'Prueba gratis por 7 días · sin tarjeta',
  stepData: 'Tus datos',
  stepAccess: 'Contraseña',
  contactName: 'Tu nombre',
  contactNamePlaceholder: 'Ej.: Juan Pérez',
  whatsapp: 'WhatsApp',
  whatsappPlaceholder: '+34 612 345 678',
  whatsappNotice: 'Un especialista puede hablar contigo por WhatsApp sobre tu prueba.',
  email: 'Correo electrónico',
  emailPlaceholder: 'tu@empresa.com',
  companyName: 'Nombre de la empresa',
  companyNamePlaceholder: 'Ej.: Clima Frío Servicios',
  otherCountry: '¿Tu empresa es de otro país?',
  country: 'País de la empresa',
  continue: 'Continuar',
  back: 'Volver',
  password: 'Crea una contraseña',
  passwordHint: 'Mínimo 8 caracteres, con mayúsculas, minúsculas y números o símbolos.',
  showPassword: 'Mostrar contraseña',
  hidePassword: 'Ocultar contraseña',
  createAccount: 'Crear cuenta',
  creating: 'Creando tu cuenta…',
  trialPerks: '7 días gratis con acceso total. Sin tarjeta de crédito.',
  termsPrefix: 'Al crear tu cuenta, aceptas los',
  terms: 'Términos de Uso',
  and: 'y la',
  privacy: 'Política de Privacidad',
  haveAccount: '¿Ya tienes una cuenta?',
  login: 'Iniciar sesión',
  errName: 'Escribe tu nombre.',
  errWhatsapp: 'Escribe un WhatsApp válido.',
  errEmail: 'Escribe un correo válido.',
  errEmailTaken: 'Este correo ya tiene cuenta. Inicia sesión o usa otro correo.',
  errCompany: 'Escribe el nombre de la empresa.',
  errPassword: 'La contraseña necesita 8+ caracteres y al menos 3 de: minúscula, mayúscula, número, símbolo.',
  errGeneric: 'No pudimos crear tu cuenta ahora. Inténtalo de nuevo en unos instantes.',
  errRateLimited: 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.',
  successRedirect: '¡Cuenta creada! Abriendo el sistema…',
  whatsappRegionAria: 'Atención por WhatsApp',
  whatsappResponseTime: 'Respondemos en menos de 5 min',
  whatsappButtonAria: 'Habla con nosotros por WhatsApp',
  whatsappMessage: '¡Hola! Vengo del sitio de Dominex y estoy haciendo mi registro (ref {ref}).',
  whatsappDefaultMessage: '¡Hola! Vengo del sitio de Dominex y estoy haciendo mi registro.',
};

const FR: SignupCopy = {
  pageTitle: 'Inscription | Dominex',
  tagline: 'Maîtrisez l’exécution de votre entreprise.',
  title: 'Créez votre compte',
  subtitle: 'Essai gratuit de 7 jours · sans carte',
  stepData: 'Vos informations',
  stepAccess: 'Mot de passe',
  contactName: 'Votre nom',
  contactNamePlaceholder: 'Ex. : Jean Dupont',
  whatsapp: 'WhatsApp',
  whatsappPlaceholder: '+33 6 12 34 56 78',
  whatsappNotice: 'Un spécialiste peut vous contacter sur WhatsApp au sujet de votre essai.',
  email: 'E-mail',
  emailPlaceholder: 'vous@entreprise.com',
  companyName: 'Nom de l’entreprise',
  companyNamePlaceholder: 'Ex. : Clim Services',
  otherCountry: 'Votre entreprise est dans un autre pays ?',
  country: 'Pays de l’entreprise',
  continue: 'Continuer',
  back: 'Retour',
  password: 'Créez un mot de passe',
  passwordHint: 'Au moins 8 caractères, avec majuscules, minuscules et chiffres ou symboles.',
  showPassword: 'Afficher le mot de passe',
  hidePassword: 'Masquer le mot de passe',
  createAccount: 'Créer le compte',
  creating: 'Création de votre compte…',
  trialPerks: '7 jours gratuits avec accès complet. Sans carte bancaire.',
  termsPrefix: 'En créant votre compte, vous acceptez les',
  terms: 'Conditions d’utilisation',
  and: 'et la',
  privacy: 'Politique de confidentialité',
  haveAccount: 'Vous avez déjà un compte ?',
  login: 'Se connecter',
  errName: 'Indiquez votre nom.',
  errWhatsapp: 'Indiquez un numéro WhatsApp valide.',
  errEmail: 'Indiquez un e-mail valide.',
  errEmailTaken: 'Cet e-mail a déjà un compte. Connectez-vous ou utilisez un autre e-mail.',
  errCompany: 'Indiquez le nom de l’entreprise.',
  errPassword: 'Le mot de passe doit avoir 8+ caractères et au moins 3 de : minuscule, majuscule, chiffre, symbole.',
  errGeneric: 'Impossible de créer votre compte pour le moment. Réessayez dans un instant.',
  errRateLimited: 'Trop de tentatives. Patientez quelques minutes puis réessayez.',
  successRedirect: 'Compte créé ! Ouverture du système…',
  whatsappRegionAria: 'Assistance via WhatsApp',
  whatsappResponseTime: 'Réponse sous 5 min',
  whatsappButtonAria: 'Discutez avec nous sur WhatsApp',
  whatsappMessage: 'Bonjour ! Je viens du site de Dominex et je suis en train de m’inscrire (réf. {ref}).',
  whatsappDefaultMessage: 'Bonjour ! Je viens du site de Dominex et je suis en train de m’inscrire.',
};

export const SIGNUP_COPY: Record<LocaleCode, SignupCopy> = { 'pt-br': PT, en: EN, es: ES, fr: FR };
