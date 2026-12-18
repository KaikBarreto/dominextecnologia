// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_META_PIXEL_IDS,
  META_PIXEL_IDS,
  isMetaPixelRoute,
  loadMetaPixel,
  parseMetaPixelIds,
  trackMetaCompleteRegistration,
  trackMetaContact,
  trackMetaLead,
  trackMetaSignupStep,
} from './metaPixel';

const [OLD_ID, NEW_ID] = DEFAULT_META_PIXEL_IDS;

describe('isMetaPixelRoute', () => {
  it('aceita site público e cadastro em todos os idiomas', () => {
    for (const path of ['/', '/cadastro', '/en/cadastro', '/blog/pmoc', '/fr', '/sistema-pmoc']) {
      expect(isMetaPixelRoute(path)).toBe(true);
    }
  });

  it('exclui login e redefinição de senha, com ou sem prefixo de idioma', () => {
    for (const path of ['/login', '/en/login', '/reset-password', '/es/reset-password']) {
      expect(isMetaPixelRoute(path)).toBe(false);
    }
  });
});

describe('parseMetaPixelIds', () => {
  it('padrão carrega os dois pixels (conta pessoal + portfólio [DOM])', () => {
    expect(DEFAULT_META_PIXEL_IDS).toEqual(['1496559592676165', '2557747091377905']);
    expect(META_PIXEL_IDS).toEqual(DEFAULT_META_PIXEL_IDS);
    expect(parseMetaPixelIds(undefined)).toEqual(DEFAULT_META_PIXEL_IDS);
  });

  it('lista da configuração substitui o padrão, sem duplicar nem aceitar lixo', () => {
    expect(parseMetaPixelIds(' 2557747091377905 , abc,2557747091377905')).toEqual(['2557747091377905']);
    expect(parseMetaPixelIds('nada-valido')).toEqual(DEFAULT_META_PIXEL_IDS);
  });
});

describe('pixels em SPA', () => {
  beforeEach(() => {
    delete window.fbq;
    delete window._fbq;
    document.head.innerHTML = '';
  });

  it('autoConfig desligado em CADA pixel antes do init, sem PageView no load e um script só', () => {
    loadMetaPixel();
    loadMetaPixel();
    expect(window.fbq?.disablePushState).toBe(true);
    expect(document.querySelectorAll('#meta-pixel-fbevents')).toHaveLength(1);
    expect(window.fbq?.queue).toEqual([
      ['set', 'autoConfig', false, OLD_ID],
      ['init', OLD_ID],
      ['set', 'autoConfig', false, NEW_ID],
      ['init', NEW_ID],
    ]);
  });

  it('CompleteRegistration: dados de match nos dois pixels e UM track com eventID, uma vez por empresa', () => {
    loadMetaPixel();
    const params = {
      companyId: 'empresa-ficticia-1',
      email: '  Pessoa@Example.COM ',
      phone: '(21) 99999-0000',
      countryCode: 'BR',
    };
    trackMetaCompleteRegistration(params);
    trackMetaCompleteRegistration(params);
    trackMetaContact();

    const userData = { em: 'pessoa@example.com', ph: '5521999990000' };
    expect(window.fbq?.queue?.slice(4)).toEqual([
      ['init', OLD_ID, userData],
      ['init', NEW_ID, userData],
      ['track', 'CompleteRegistration', {}, { eventID: 'cadastro_empresa-ficticia-1' }],
      ['track', 'Contact'],
    ]);
  });

  it('fora do Brasil não envia telefone', () => {
    loadMetaPixel();
    trackMetaCompleteRegistration({ companyId: 'empresa-ficticia-2', email: 'a@example.com', phone: '612345678', countryCode: 'PT' });
    expect(window.fbq?.queue?.slice(4, 6)).toEqual([
      ['init', OLD_ID, { em: 'a@example.com' }],
      ['init', NEW_ID, { em: 'a@example.com' }],
    ]);
  });

  it('Lead (WhatsApp salvo) e CadastroEtapa saem uma vez cada, com eventID lead_<registro>', () => {
    loadMetaPixel();
    trackMetaLead({ leadId: 'lead-ficticio-1', phone: '21987654321', countryCode: 'BR' });
    trackMetaLead({ leadId: 'lead-ficticio-1', phone: '21987654321', countryCode: 'BR' });
    trackMetaSignupStep('senha');
    trackMetaSignupStep('senha');
    expect(window.fbq?.queue?.slice(4)).toEqual([
      ['init', OLD_ID, { ph: '5521987654321' }],
      ['init', NEW_ID, { ph: '5521987654321' }],
      ['track', 'Lead', {}, { eventID: 'lead_lead-ficticio-1' }],
      ['trackCustom', 'CadastroEtapa', { etapa: 'senha' }],
    ]);
  });
});
