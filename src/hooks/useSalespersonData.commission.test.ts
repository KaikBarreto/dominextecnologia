// Regra de comissão de vendedor: a TAXA TOTAL vem da ficha do closer
// (`salespeople.commission_rate_monthly` / `commission_rate_yearly`, em fração),
// configurável só pelo master. Antes de 15/12/2026 a taxa era constante no
// código (100% mensal, depois 50%); hoje um representante com 100% e um
// vendedor com 50% convivem, e trocar a taxa de um não pode mexer no outro.
//
// O split closer/SDR (80/20 do total, SDR leva o resto em centavos) é o mesmo
// das RPCs `register_manual_company_payment` /
// `record_subscription_first_sale_attribution` e da edge `asaas-webhook`.
import { describe, it, expect } from 'vitest';
import {
  calculateCommission,
  DEFAULT_COMMISSION_RATE_MONTHLY,
  DEFAULT_COMMISSION_RATE_YEARLY,
} from './useSalespersonData';

const VENDEDOR = { monthly: 0.5, yearly: 0.2 };
const REPRESENTANTE = { monthly: 1, yearly: 0.2 };

describe('calculateCommission — taxa por vendedor', () => {
  it('usa a taxa mensal da ficha: vendedor 50% x representante 100% sobre a mesma venda', () => {
    expect(calculateCommission(1000, 'monthly', false, VENDEDOR).total).toBe(500);
    expect(calculateCommission(1000, 'monthly', false, REPRESENTANTE).total).toBe(1000);
  });

  it('usa a taxa anual da ficha', () => {
    expect(calculateCommission(1000, 'annual', false, VENDEDOR).total).toBe(200);
    expect(calculateCommission(1000, 'annual', false, REPRESENTANTE).total).toBe(200);
  });

  it('sem taxa informada cai no default do banco (50% mensal / 20% anual)', () => {
    expect(calculateCommission(1000, 'monthly', false).total).toBe(
      1000 * DEFAULT_COMMISSION_RATE_MONTHLY,
    );
    expect(calculateCommission(1000, 'annual', false).total).toBe(
      1000 * DEFAULT_COMMISSION_RATE_YEARLY,
    );
  });

  it('taxa parcial/indefinida não zera a comissão: só o lado ausente usa o default', () => {
    expect(calculateCommission(1000, 'monthly', false, { yearly: 0.2 }).total).toBe(500);
    expect(calculateCommission(1000, 'monthly', false, null).total).toBe(500);
  });

  it('split 80/20 incide sobre o total JÁ com a taxa da ficha', () => {
    const vendedor = calculateCommission(1000, 'monthly', true, VENDEDOR);
    expect(vendedor.total).toBe(500);
    expect(vendedor.closerCommission).toBe(400);
    expect(vendedor.sdrCommission).toBe(100);

    const representante = calculateCommission(1000, 'monthly', true, REPRESENTANTE);
    expect(representante.closerCommission).toBe(800);
    expect(representante.sdrCommission).toBe(200);
  });

  it('centavo não some no split (SDR leva o resto)', () => {
    const r = calculateCommission(197, 'monthly', true, REPRESENTANTE);
    expect(r.closerCommission + r.sdrCommission).toBeCloseTo(r.total, 2);
    expect(r.closerCommission).toBe(157.6);
    expect(r.sdrCommission).toBe(39.4);
  });

  it('venda sem valor não gera comissão, qualquer que seja a taxa', () => {
    expect(calculateCommission(0, 'monthly', true, REPRESENTANTE)).toEqual({
      total: 0,
      closerCommission: 0,
      sdrCommission: 0,
    });
  });
});
