// Prova de DOM real (não só função pura) de que os DOIS campos "Valor (R$)"
// de CompanyFormModal estão livres do bug de mil vezes:
// <input type="number"> aceitava colar "4.550" como float válido do HTML, e
// `parseFloat`/`Number` liam ponto como decimal e devolviam 4.55 — mil vezes
// menor. Os dois campos escrevem no mesmo `formData.subscription_value`
// (valor da assinatura da empresa), um sempre editável (plano com preço
// personalizado ligado) e outro editável só quando o plano é "personalizado"
// e o preço personalizado está desligado (não é um mero espelho estático —
// por isso os dois precisam do mesmo tratamento de paste).
//
// Máscara de centavos + `onPaste` (`src/lib/money-paste-mask.ts`), igual aos
// demais campos de dinheiro da leva — não `NumericInput` (dinheiro tem
// formatação própria, régua da casa).
//
// Driver mínimo com createRoot + act (o repo não usa @testing-library/react).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as React from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
(globalThis as any).ResizeObserver = (globalThis as any).ResizeObserver || ResizeObserverStub;

const { EMPTY_ARRAY, QUERY_RESULT, MUTATION_RESULT } = vi.hoisted(() => {
  const EMPTY_ARRAY: any[] = [];
  return {
    EMPTY_ARRAY,
    QUERY_RESULT: { data: EMPTY_ARRAY },
    MUTATION_RESULT: { mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false },
  };
});

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => QUERY_RESULT,
  useMutation: () => MUTATION_RESULT,
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));
vi.mock('@/hooks/use-mobile', () => ({
  useIsMobile: () => false,
  useIsCompact: () => false,
}));
vi.mock('@/hooks/use-toast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'admin-1' } }),
}));
vi.mock('@/hooks/useAdminPermissions', () => ({
  useAdminPermissions: () => ({ hasFunctionAccess: () => true }),
}));
vi.mock('@/hooks/useAdminCompanyAccess', () => ({
  useAdminCompanyAccessUsers: () => ({ data: [], isLoading: false, isError: false }),
  useGenerateAdminCompanyResetLink: () => MUTATION_RESULT,
  useUpdateAdminCompanyLoginEmail: () => MUTATION_RESULT,
}));
vi.mock('@/hooks/useNfseTiers', () => ({
  useNfseTiers: () => ({ tiers: EMPTY_ARRAY }),
}));
vi.mock('./ModuleGrid', () => ({
  useSubscriptionModules: () => QUERY_RESULT,
  withBaseModules: (s: string[]) => s,
  sumModulesPrice: () => 0,
  BASE_MODULE_CODES: EMPTY_ARRAY,
  ModuleGrid: () => null,
}));
vi.mock('./GenerateLinkModal', () => ({
  GenerateLinkModal: () => null,
}));

import CompanyFormModal from './CompanyFormModal';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

function mount(props: Partial<React.ComponentProps<typeof CompanyFormModal>> = {}) {
  act(() => {
    root.render(
      <CompanyFormModal open onOpenChange={() => {}} onSuccess={() => {}} {...props} />,
    );
  });
}

const q = (sel: string) => document.querySelector(sel) as HTMLElement | null;

function clickTab(text: string) {
  // Radix Tabs troca de aba no `onMouseDown` (não `onClick`) — precisa
  // disparar o evento de verdade, `.click()` sozinho não muda a aba ativa.
  const tab = Array.from(document.querySelectorAll('[role="tab"]')).find((b) =>
    b.textContent?.includes(text),
  ) as HTMLElement;
  act(() => {
    tab.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }));
  });
}

function paste(input: HTMLInputElement, text: string) {
  const pasteEvent = new Event('paste', { bubbles: true, cancelable: true }) as ClipboardEvent & { clipboardData: any };
  pasteEvent.clipboardData = { getData: () => text };
  act(() => {
    input.dispatchEvent(pasteEvent);
  });
}

function typeInto(input: HTMLInputElement, value: string) {
  act(() => {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')!.set!;
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

function clickButton(text: string) {
  const button = Array.from(document.querySelectorAll('button')).find((element) =>
    element.textContent?.includes(text),
  ) as HTMLButtonElement;
  expect(button).toBeTruthy();
  act(() => button.click());
}

beforeEach(() => {
  MUTATION_RESULT.mutate.mockClear();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  document.body.innerHTML = '';
});

describe('CompanyFormModal — campo "Valor (R$)" com preço personalizado ligado (prova real de DOM)', () => {
  it('carrega o preço negociado da empresa, não o preço-base do catálogo', () => {
    mount({
      company: {
        subscription_plan: 'personalizado',
        subscription_value: 197,
        custom_price: 397,
        custom_price_permanent: true,
      },
    });
    clickTab('Plano e cobrança');
    const input = q('#company-subscription-value-custom') as HTMLInputElement;
    expect(input.value).toBe('397,00');
  });

  it('não usa mais <input type="number"> (o bug do sócio nasceu daí)', () => {
    mount();
    clickTab('Plano e cobrança');
    const toggle = q('#use-custom-price') as HTMLButtonElement;
    act(() => { toggle.click(); });
    const input = q('#company-subscription-value-custom') as HTMLInputElement;
    expect(input).toBeTruthy();
    expect(input.type).toBe('text');
  });

  it('colar "R$ 4.550" dá 4.550,00, não 4,55 e não 45,50', () => {
    mount();
    clickTab('Plano e cobrança');
    const toggle = q('#use-custom-price') as HTMLButtonElement;
    act(() => { toggle.click(); });
    const input = q('#company-subscription-value-custom') as HTMLInputElement;
    paste(input, 'R$ 4.550');
    expect(input.value).toBe('4.550,00');
  });
});

describe('CompanyFormModal — campo "Valor (R$)" do plano personalizado sem preço próprio (prova real de DOM)', () => {
  // Empresa já cadastrada no plano "personalizado" SEM preço personalizado
  // ligado: este campo fica editável (não é um mero espelho estático do
  // outro — ver comentário no handleSubmit) porque reflete a soma dos
  // módulos, mas o operador pode digitar/colar um valor diferente por cima.
  const company = { subscription_plan: 'personalizado', subscription_value: 500, custom_price: 0 };

  it('digitar "455000" dá 4.550,00 (centavos, mesmo padrão dos outros campos de dinheiro)', () => {
    mount({ company });
    clickTab('Plano e cobrança');
    const input = q('#company-subscription-value-default') as HTMLInputElement;
    expect(input.disabled).toBe(false);
    typeInto(input, '455000');
    expect(input.value).toBe('4.550,00');
  });

  it('colar "R$ 4.550" dá 4.550,00, não 4,55 e não 45,50', () => {
    mount({ company });
    clickTab('Plano e cobrança');
    const input = q('#company-subscription-value-default') as HTMLInputElement;
    paste(input, 'R$ 4.550');
    expect(input.value).toBe('4.550,00');
  });
});

describe('CompanyFormModal — piso de usuários do plano', () => {
  // Régua comercial: os usuários do plano são a BASE INCLUSA. O campo "Máx.
  // Usuários" só sobe daí (usuário extra, cobrado), nunca desce — no plano
  // Personalizado a base é 5. Em 15/10/2026 uma empresa foi cadastrada com 3
  // porque o campo era livre; o piso virou regra (clamp no blur + no submit +
  // trigger no banco).
  const company = { subscription_plan: 'personalizado', subscription_value: 500, custom_price: 0 };

  function blur(input: HTMLInputElement) {
    // React 18 escuta `onBlur` via `focusout` (o `blur` nativo não borbulha).
    act(() => {
      input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    });
  }

  it('digitar 3 usuários no Personalizado volta pro piso de 5 ao sair do campo', () => {
    mount({ company });
    clickTab('Plano e cobrança');
    const input = q('#company-max-users-default') as HTMLInputElement;
    expect(input).toBeTruthy();
    typeInto(input, '3');
    expect(input.value).toBe('3'); // durante a digitação não sequestra o campo
    blur(input);
    expect(input.value).toBe('5');
  });

  it('não mexe em valor acima do piso (usuário extra continua possível)', () => {
    mount({ company });
    clickTab('Plano e cobrança');
    const input = q('#company-max-users-default') as HTMLInputElement;
    typeInto(input, '12');
    blur(input);
    expect(input.value).toBe('12');
  });

  it('campo vazio cai no piso em vez de gravar 0', () => {
    mount({ company });
    clickTab('Plano e cobrança');
    const input = q('#company-max-users-default') as HTMLInputElement;
    typeInto(input, '');
    blur(input);
    expect(input.value).toBe('5');
  });
});

describe('CompanyFormModal — campo "Vencimento"', () => {
  it('usa o DatePicker do sistema, sem input date nativo do navegador', () => {
    mount();
    clickTab('Plano e cobrança');
    expect(document.querySelector('input[type="date"]')).toBeNull();
  });
});

describe('CompanyFormModal — atalho de plano e módulos', () => {
  it('abre diretamente na etapa Comercial quando solicitado pela ficha da empresa', () => {
    mount({
      company: { subscription_plan: 'personalizado', subscription_value: 500, custom_price: 0 },
      initialTab: 'commercial',
    });

    expect(q('#company-max-users-default')).toBeTruthy();
    expect(document.body.textContent).toContain('Gerenciar plano e módulos');
  });
});

describe('CompanyFormModal — acesso durante a edição', () => {
  it('mantém a aba Acesso disponível e abre o gerador de link de redefinição', () => {
    mount({
      company: {
        id: '00000000-0000-4000-8000-000000000001',
        subscription_plan: 'personalizado',
        subscription_value: 500,
        custom_price: 0,
      },
      initialTab: 'access',
    });

    expect(document.body.textContent).toContain('Acesso');
    expect(document.body.textContent).toContain('Gerar link de redefinição');
    expect(document.body.textContent).toContain('O link expira em 60 minutos');
  });
});

describe('CompanyFormModal — workspace e etapas de criação', () => {
  it('mantém as três áreas nomeadas, resumo e ação de continuidade', () => {
    mount();

    const tabs = Array.from(document.querySelectorAll('[role="tab"]')).map((tab) => tab.textContent);
    expect(tabs).toEqual(['Empresa', 'Plano e cobrança', 'Acesso']);
    expect(document.body.textContent).toContain('Resumo da empresa');
    expect(document.body.textContent).toContain('Etapa 1 de 3');
    expect(document.body.textContent).toContain('Continuar');
    expect(document.body.textContent).not.toContain('Criar empresa');
    expect(Array.from(document.querySelectorAll('button')).find((button) => button.textContent?.includes('Continuar')))
      .toHaveClass('bg-foreground', 'text-background');
  });

  it('avança pelas áreas e só apresenta a criação na etapa de acesso', () => {
    mount();

    const textInputs = Array.from(document.querySelectorAll('input')) as HTMLInputElement[];
    const companyName = textInputs.find((input) => input.placeholder === 'Nome da empresa')!;
    const companyEmail = textInputs.find((input) => input.placeholder === 'email@empresa.com')!;
    typeInto(companyName, 'Empresa Exemplo');
    typeInto(companyEmail, 'contato@exemplo.com');

    clickButton('Continuar');
    expect(q('#company-subscription-value-default')).toBeTruthy();
    expect(document.body.textContent).toContain('Etapa 2 de 3');

    clickButton('Continuar');
    expect(document.body.textContent).toContain('Defina as credenciais de acesso');
    expect(document.body.textContent).toContain('Criar empresa');
  });

  it('aceita somente um submit enquanto a criação está em andamento', () => {
    mount();

    const textInputs = Array.from(document.querySelectorAll('input')) as HTMLInputElement[];
    typeInto(textInputs.find((input) => input.placeholder === 'Nome da empresa')!, 'Empresa Exemplo');
    typeInto(textInputs.find((input) => input.placeholder === 'email@empresa.com')!, 'contato@exemplo.com');
    clickButton('Continuar');
    clickButton('Continuar');

    const password = document.querySelector('input[type="password"]') as HTMLInputElement;
    typeInto(password, 'SenhaForte123!');

    const submit = Array.from(document.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Criar empresa'),
    ) as HTMLButtonElement;
    act(() => {
      submit.click();
      submit.click();
    });

    expect(MUTATION_RESULT.mutate).toHaveBeenCalledTimes(1);
  });

  it('mantém edição não linear com uma única ação de salvar', () => {
    mount({
      company: {
        id: '00000000-0000-4000-8000-000000000001',
        name: 'Empresa Exemplo',
        email: 'contato@exemplo.com',
        subscription_plan: 'personalizado',
        subscription_value: 500,
        subscription_expires_at: '2026-12-31',
        custom_price: 0,
      },
    });

    expect(document.body.textContent).toContain('Salvar alterações');
    expect(document.body.textContent).not.toContain('Etapa 1 de 3');
    expect(Array.from(document.querySelectorAll('button')).find((button) => button.textContent?.includes('Salvar alterações')))
      .toHaveClass('bg-foreground', 'text-background');
  });
});
