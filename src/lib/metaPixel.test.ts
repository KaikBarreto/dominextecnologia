// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  META_PIXEL_ID,
  isMetaPixelRoute,
  loadMetaPixel,
  trackMetaCompleteRegistration,
  trackMetaContact,
} from './metaPixel';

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

describe('pixel em SPA', () => {
  beforeEach(() => {
    delete window.fbq;
    delete window._fbq;
    document.head.innerHTML = '';
  });

  it('desliga PageView automático por pushState e coleta automática, sem PageView no load', () => {
    loadMetaPixel();
    loadMetaPixel();
    expect(window.fbq?.disablePushState).toBe(true);
    expect(document.querySelectorAll('#meta-pixel-fbevents')).toHaveLength(1);
    expect(window.fbq?.queue).toEqual([
      ['set', 'autoConfig', false, META_PIXEL_ID],
      ['init', META_PIXEL_ID],
    ]);
  });

  it('CompleteRegistration sai uma vez por empresa, com eventID e só e-mail/telefone normalizados', () => {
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

    const queue = window.fbq?.queue?.slice(2);
    expect(queue).toEqual([
      ['init', META_PIXEL_ID, { em: 'pessoa@example.com', ph: '5521999990000' }],
      ['track', 'CompleteRegistration', {}, { eventID: 'cadastro_empresa-ficticia-1' }],
      ['track', 'Contact'],
    ]);
  });

  it('fora do Brasil não envia telefone', () => {
    loadMetaPixel();
    trackMetaCompleteRegistration({ companyId: 'empresa-ficticia-2', email: 'a@example.com', phone: '612345678', countryCode: 'PT' });
    expect(window.fbq?.queue?.slice(2)[0]).toEqual(['init', META_PIXEL_ID, { em: 'a@example.com' }]);
  });
});
