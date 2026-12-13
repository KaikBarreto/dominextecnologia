import { describe, expect, it } from 'vitest';
import {
  classifyContractNfseAutoReadiness,
  contractsWithoutCurrentOrFutureNfseInstallment,
  isCurrentOrFutureNfseInstallment,
  nfseAutoFixedDayDate,
  nfseAutoNoteDate,
  nfseReadinessMonthStart,
  type NfseAutoReadinessTransaction,
} from './nfse-auto-readiness';

const baseTransaction: NfseAutoReadinessTransaction = {
  contract_id: 'contract-a',
  transaction_type: 'entrada',
  amount: 250,
  due_date: '2026-11-10',
  transaction_date: '2026-11-10',
  cancelled_at: null,
  parent_transaction_id: null,
  category: 'Mensalidade',
};

describe('prontidão da NFS-e automática', () => {
  const contract = { id: 'contract-a', name: 'Contrato A' };
  it('usa o primeiro dia do mês civil informado', () => {
    expect(nfseReadinessMonthStart('2026-11-06')).toBe('2026-11-01');
  });

  it('aceita parcelas do mês atual e futuras', () => {
    expect(isCurrentOrFutureNfseInstallment(baseTransaction, '2026-11-30')).toBe(true);
    expect(isCurrentOrFutureNfseInstallment({ ...baseTransaction, due_date: '2027-01-10' }, '2026-11-06')).toBe(true);
  });

  it('usa a data da transação quando não há vencimento', () => {
    expect(isCurrentOrFutureNfseInstallment({ ...baseTransaction, due_date: null }, '2026-11-06')).toBe(true);
  });

  it('ignora parcelas antigas, canceladas, parciais, filhas, saídas e sem valor', () => {
    const invalid = [
      { ...baseTransaction, due_date: '2026-10-31' },
      { ...baseTransaction, cancelled_at: '2026-11-02T10:00:00Z' },
      { ...baseTransaction, category: 'Recebimento parcial' },
      { ...baseTransaction, parent_transaction_id: 'parent' },
      { ...baseTransaction, transaction_type: 'saida' },
      { ...baseTransaction, amount: 0 },
    ];

    expect(invalid.every((transaction) => !isCurrentOrFutureNfseInstallment(transaction, '2026-11-06'))).toBe(true);
  });

  it('lista apenas contratos ligados que ainda não têm parcela atual ou futura', () => {
    expect(
      contractsWithoutCurrentOrFutureNfseInstallment(
        [
          { id: 'contract-a', name: 'Contrato A' },
          { id: 'contract-b', name: 'Contrato B' },
        ],
        [baseTransaction],
        '2026-11-06',
      ),
    ).toEqual([{ id: 'contract-b', name: 'Contrato B' }]);
  });

  it('usa a parcela como fonte pronta quando não há assinatura Asaas', () => {
    expect(classifyContractNfseAutoReadiness(contract, [baseTransaction], [], '2026-11-06')).toMatchObject({
      state: 'ready_installment',
      source: 'contract',
      nextDate: '2026-11-10',
      amount: 250,
    });
  });

  it('reconhece a parcela vinculada como ciclo do Asaas sem pedir outra recorrência', () => {
    expect(classifyContractNfseAutoReadiness(
      contract,
      [{ ...baseTransaction, tenant_charge_id: 'charge-1' }],
      [{ id: 'sub-1', source_id: 'contract-a', status: 'active', next_due_date: '2026-12-10', value: 250 }],
      '2026-11-06',
    )).toMatchObject({ state: 'ready_installment', source: 'asaas' });
  });

  it('aguarda um ciclo futuro do Asaas sem sugerir criar parcelas', () => {
    expect(classifyContractNfseAutoReadiness(
      contract,
      [],
      [{ id: 'sub-1', source_id: 'contract-a', status: 'active', next_due_date: '2026-12-10', value: 250 }],
      '2026-11-06',
    )).toMatchObject({
      state: 'waiting_asaas_cycle',
      source: 'asaas',
      nextDate: '2026-12-10',
      amount: 250,
    });
  });

  it('mostra conflito persistido mesmo quando a próxima data do Asaas é futura', () => {
    expect(classifyContractNfseAutoReadiness(
      contract,
      [],
      [{
        id: 'sub-1',
        source_id: 'contract-a',
        status: 'active',
        next_due_date: '2026-12-10',
        value: 250,
        hasFinanceSyncError: true,
      }],
      '2026-11-06',
    )).toMatchObject({ state: 'sync_error', source: 'asaas' });
  });

  it('falha fechado quando há mais de uma assinatura viva para o mesmo contrato', () => {
    expect(classifyContractNfseAutoReadiness(
      contract,
      [],
      [
        { id: 'sub-1', source_id: 'contract-a', status: 'active', next_due_date: '2026-12-10', value: 250 },
        { id: 'sub-2', source_id: 'contract-a', status: 'paused', next_due_date: '2026-12-10', value: 250 },
      ],
      '2026-11-06',
    )).toMatchObject({ state: 'sync_error', source: 'asaas' });
  });

  it.each(['active', 'overdue', 'paused', 'pending'])(
    'marca sincronização pendente quando a assinatura %s já deveria ter parcela',
    (status) => {
      expect(classifyContractNfseAutoReadiness(
        contract,
        [],
        [{ id: 'sub-1', source_id: 'contract-a', status, next_due_date: '2026-11-06', value: 250 }],
        '2026-11-06',
      )).toMatchObject({ state: 'sync_error', source: 'asaas', subscriptionStatus: status });
    },
  );

  it('trata assinatura cancelada como fonte ausente', () => {
    expect(classifyContractNfseAutoReadiness(
      contract,
      [],
      [{ id: 'sub-1', source_id: 'contract-a', status: 'cancelled', next_due_date: '2026-12-10', value: 250 }],
      '2026-11-06',
    )).toMatchObject({ state: 'missing_source', source: null });
  });

  // Caso real (contrato reajustado em dezembro): duas parcelas de dezembro no
  // valor antigo, já vencidas, e a de janeiro no valor novo. A tela dizia que a
  // próxima nota sairia pelo valor antigo.
  describe('próxima nota segue a regra que o servidor aplica', () => {
    const today = '2026-12-13';
    const december = { ...baseTransaction, id: 'dez-03', amount: 966.13, due_date: '2026-12-03', transaction_date: '2026-12-03', is_paid: true };
    const december2 = { ...baseTransaction, id: 'dez-04', amount: 966.13, due_date: '2026-12-04', transaction_date: '2026-12-04', is_paid: true };
    const january = { ...baseTransaction, id: 'jan-03', amount: 1012.7, due_date: '2027-01-03', transaction_date: '2027-01-03', is_paid: false };
    const installments = [december, december2, january];
    const subscription = [{ id: 'sub-1', source_id: 'contract-a', status: 'active', next_due_date: '2027-02-03', value: 1012.7 }];
    const next = (rule: Parameters<typeof nfseAutoNoteDate>[1], invoiced?: Set<string>) =>
      classifyContractNfseAutoReadiness(contract, installments, subscription, today, { rule, invoicedTransactionIds: invoiced });

    it('no vencimento: parcela vencida antes de ligar não entra, vale a de janeiro no valor novo', () => {
      expect(next({ trigger: 'vencimento', day: null, activationDate: today })).toMatchObject({
        state: 'ready_installment', amount: 1012.7, nextDate: '2027-01-03', noteDate: '2027-01-03',
      });
    });

    it('dia fixo que já passou no mês: dezembro fica de fora', () => {
      expect(next({ trigger: 'dia_fixo', day: 5, activationDate: today })).toMatchObject({
        amount: 1012.7, nextDate: '2027-01-03', noteDate: '2027-01-05',
      });
    });

    it('dia fixo que ainda vai chegar no mês: a automação fatura dezembro, e a tela avisa isso', () => {
      expect(next({ trigger: 'dia_fixo', day: 20, activationDate: today })).toMatchObject({
        amount: 966.13, nextDate: '2026-12-03', noteDate: '2026-12-20',
      });
    });

    it('quando o cliente pagar: parcela já paga não dispara, vale a próxima em aberto', () => {
      expect(next({ trigger: 'pagamento', day: null, activationDate: today })).toMatchObject({
        amount: 1012.7, nextDate: '2027-01-03',
      });
    });

    it('parcela que já tem nota nunca é a próxima', () => {
      expect(next({ trigger: 'dia_fixo', day: 20, activationDate: '2026-11-01' }, new Set(['dez-03', 'dez-04']))).toMatchObject({
        amount: 1012.7, nextDate: '2027-01-03', noteDate: '2027-01-20',
      });
    });

    it('sem parcela que a automação vá faturar, espera o próximo ciclo do Asaas', () => {
      expect(classifyContractNfseAutoReadiness(contract, [december, december2], subscription, today, {
        rule: { trigger: 'vencimento', day: null, activationDate: today },
      })).toMatchObject({ state: 'waiting_asaas_cycle', nextDate: '2027-02-03', amount: 1012.7 });
    });

    it('dia 31 em mês curto vira o último dia do mês, como no servidor', () => {
      expect(nfseAutoFixedDayDate('2027-02-10', 31)).toBe('2027-02-28');
      expect(nfseAutoFixedDayDate('2028-02-10', 31)).toBe('2028-02-29');
    });

    it('dia fixo sem dia definido não promete nota nenhuma', () => {
      expect(nfseAutoNoteDate(january, { trigger: 'dia_fixo', day: null, activationDate: today }, today)).toBeNull();
    });

    it('janela de 35 dias: automação ligada há muito tempo não volta em parcela antiga', () => {
      const old = { ...baseTransaction, id: 'old', due_date: '2026-12-01', transaction_date: '2026-12-01' };
      expect(nfseAutoNoteDate(old, { trigger: 'vencimento', day: null, activationDate: '2026-01-01' }, '2027-01-20')).toBeNull();
    });
  });
});
