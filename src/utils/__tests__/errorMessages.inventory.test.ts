import { describe, expect, it } from 'vitest';

import { getErrorMessage } from '../errorMessages';

describe('getErrorMessage — estoque', () => {
  it.each([
    [
      'inventory_archive_has_balance',
      'Este material possui saldo em estoque. Reabra a exclusão, confira o aviso e confirme “Excluir mesmo assim” para continuar.',
    ],
    [
      'inventory_archive_has_reservation',
      'Este material possui uma reserva ativa. Conclua ou cancele a reserva antes de excluir o material.',
    ],
    [
      'inventory_archive_has_preorder',
      'Este material está em uma pré-venda ou orçamento ativo. Conclua ou cancele esse processo antes de excluir o material.',
    ],
    [
      'inventory_archive_has_purchase',
      'Este material possui uma compra com recebimento pendente. Conclua ou cancele a compra antes de excluir o material.',
    ],
  ])('traduz %s antes do SQLSTATE genérico', (domainCode, expected) => {
    expect(getErrorMessage({
      code: '23514',
      message: 'new row violates check constraint',
      details: `code=${domainCode}`,
    })).toBe(expected);
  });
});
