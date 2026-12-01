import { describe, expect, it, vi } from 'vitest';
import source from './useDirectMaterialPurchase.ts?raw';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: vi.fn(), from: vi.fn() },
}));

import {
  assertDirectPurchaseCashContext,
  getDirectMaterialPurchaseErrorMessage,
  type DirectMaterialPurchaseInput,
} from './useDirectMaterialPurchase';
import { pdvAuthorizedQueryScope } from './pdvReportCache';

describe('cache autorizado do contexto de compra no caixa', () => {
  it('bloqueia pagamento em dinheiro sem um caixa aberto', () => {
    const input = {
      clientRequestId: 'request-1',
      stockId: 'stock-1',
      supplierId: 'supplier-1',
      items: [],
      purchaseDate: '2026-12-01',
      accountId: 'cash-1',
      categoryId: 'category-1',
      isPaid: true,
      paymentMethod: 'dinheiro',
    } satisfies DirectMaterialPurchaseInput;

    expect(() => assertDirectPurchaseCashContext(input)).toThrow(
      'Para registrar pagamento em dinheiro, abra o caixa antes de salvar a pesagem avulsa.',
    );
    expect(() => assertDirectPurchaseCashContext({
      ...input,
      cashContext: { sessionId: 'session-1', terminalId: 'terminal-1', stockId: 'stock-1' },
    })).not.toThrow();
  });

  it('não reaproveita contexto confirmado depois de trocar usuário ou permissão', () => {
    const first = pdvAuthorizedQueryScope({
      companyId: 'company-a', userId: 'operator-a', permissions: ['screen:pdv'], hasPermissionRecord: true,
    });
    const second = pdvAuthorizedQueryScope({
      companyId: 'company-a', userId: 'operator-b', permissions: ['screen:pdv'], hasPermissionRecord: true,
    });
    const revoked = pdvAuthorizedQueryScope({
      companyId: 'company-a', userId: 'operator-a', permissions: [], hasPermissionRecord: true,
    });
    expect(first).not.toEqual(second);
    expect(first).not.toEqual(revoked);
    expect(source).toContain("queryKey: ['pdv-cash-purchase-context', ...scope.key");
    expect(source).toContain('enabled: scope.ready && context != null');
    expect(source).toContain('gcTime: 0');
  });

  it('traduz os erros do contrato sem expor códigos internos', () => {
    const insufficient = getDirectMaterialPurchaseErrorMessage({
      code: '23514',
      message: 'Contexto inválido',
      details: 'PDV_CASH_CUSTODY_INSUFFICIENT',
    });
    expect(insufficient).toBe('O caixa não possui dinheiro suficiente para esta compra.');
    expect(insufficient).not.toContain('PDV_');

    const mismatch = getDirectMaterialPurchaseErrorMessage({
      code: '42501',
      message: 'Forbidden',
      details: 'PDV_CASH_PURCHASE_CONTEXT_MISMATCH',
    });
    expect(mismatch).toBe('Esta compra pertence a outro caixa ou local de estoque.');

    const supplierBalance = getDirectMaterialPurchaseErrorMessage({
      code: '23514',
      message: 'saldo interno',
      details: 'code=pdv_supplier_credit_insufficient',
    });
    expect(supplierBalance).toBe('O saldo do fornecedor não cobre o valor aplicado nesta compra.');
    expect(supplierBalance).not.toContain('pdv_');
  });
});
