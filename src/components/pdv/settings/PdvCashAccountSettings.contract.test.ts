import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = readFileSync(
  `${process.cwd()}/src/components/pdv/settings/PdvCashAccountSettings.tsx`,
  'utf8',
);

describe('configuração da conta de dinheiro do PDV', () => {
  it('apresenta a conta sistêmica única e explica abertura e fechamento', () => {
    expect(source).toContain('Dinheiro físico da empresa');
    expect(source).toContain('Uma conta única reúne todo o dinheiro em espécie');
    expect(source).toContain('Conta sistêmica');
    expect(source).toContain('Fixa para toda a empresa e protegida contra alteração ou exclusão.');
    expect(source).toContain('O saldo total fica nesta conta.');
    expect(source).toContain('Ao abrir, uma parte fica separada no caixa.');
    expect(source).toContain('Ao fechar, volta a ficar livre.');
  });

  it('não oferece seletor nem ação para trocar a conta do PDV', () => {
    expect(source).not.toContain('<Select');
    expect(source).not.toContain('saveAccount');
    expect(source).not.toContain('trocar esta conta');
  });

  it('usa superfície neutra e ícone saturado, sem card pastel', () => {
    expect(source).toContain('bg-emerald-600 p-2 text-white');
    expect(source).not.toContain('bg-emerald-50');
    expect(source).not.toContain('bg-green-50');
  });
});
