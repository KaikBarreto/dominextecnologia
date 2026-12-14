import { useId, useState } from 'react';
import { ArrowLeft, ChevronDown, Handshake } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import type { ProposalTotals } from '@/lib/publicProposal';
import { proposalPeriodLabels, type ProposalBillingPeriod } from '@/lib/proposal/period';
import {
  PROPOSAL_REFERRAL_PERCENT,
  PROPOSAL_REFERRAL_RENEWAL_LIMIT_PERCENT,
  simulateProposalReferral,
  type ProposalReferralCycle,
} from '@/lib/proposal/referral';
import { formatBRL } from '@/utils/currency';
import referralSeal from '@/assets/proposta-indique-ganhe.svg';
import { ProposalPriceComparison } from './ProposalPriceComparison';

const cycles: Record<ProposalReferralCycle, { name: string; first: string; next: string }> = {
  monthly: { name: 'Mensal', first: 'Primeira mensalidade', next: 'Próxima mensalidade' },
  annual: { name: 'Anual', first: 'Primeira anuidade', next: 'Próxima anuidade' },
  biennial: { name: 'Bianual · 24 meses', first: 'Primeiro contrato de 24 meses', next: 'Próxima renovação de 24 meses' },
};

interface ProposalReferralProps {
  totals: ProposalTotals;
  billingPeriod: ProposalBillingPeriod;
  units: { id: string; nome: string; planLabel: string; users: number }[];
  pricesHidden: boolean;
  isLoading: boolean;
  onBack: () => void;
}

function CycleSelect({ id, label, value, onChange }: {
  id: string; label: string; value: ProposalReferralCycle; onChange: (cycle: ProposalReferralCycle) => void;
}) {
  return <div className="space-y-2">
    <Label htmlFor={id}>{label}</Label>
    <div className="relative">
      <select id={id} value={value} onChange={event => onChange(event.target.value as ProposalReferralCycle)}
        className="dp-referral-select w-full appearance-none pl-3 pr-10 text-base focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
        {Object.entries(cycles).map(([cycle, copy]) => <option key={cycle} value={cycle}>{copy.name}</option>)}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-3.5 h-4 w-4" aria-hidden />
    </div>
  </div>;
}

export function ProposalReferral({ totals, billingPeriod, units, pricesHidden, isLoading, onBack }: ProposalReferralProps) {
  const id = useId();
  const [referredCycle, setReferredCycle] = useState<ProposalReferralCycle>(billingPeriod);
  const [referrerCycle, setReferrerCycle] = useState<ProposalReferralCycle>(billingPeriod);
  const { referred, referrer } = simulateProposalReferral(totals, referredCycle, referrerCycle);
  const money = (value: number) => pricesHidden ? '••••' : `R$ ${formatBRL(value)}`;
  const priceReference = (cycle: ProposalReferralCycle) => cycle === 'monthly'
    ? { full: totals.monthlyFull, suffix: '/mês' }
    : { full: Math.round(totals.monthlyFull * proposalPeriodLabels(cycle).months * 100) / 100, suffix: proposalPeriodLabels(cycle).suffix };
  const referredReference = priceReference(referredCycle);
  const referrerReference = priceReference(referrerCycle);
  const savings = (full: number, total: number) => Math.round((full - total) * 100) / 100;

  return <section className="dp-sheet dp-referral" aria-labelledby={`${id}-title`}>
    <header data-proposal-stagger className="dp-referral-header">
      <div data-proposal-stagger>
        <p className="dp-eyebrow text-muted-foreground">Indique e ganhe · Dominex</p>
        <h2 id={`${id}-title`} className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">Uma indicação.<br />Desconto para os dois.</h2>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">Seu indicado ganha desconto extra. Você recebe o mesmo valor em crédito.</p>
      </div>
      <img src={referralSeal} width={512} height={512} className="dp-referral-seal" alt="Selo Indique e ganhe: os dois economizam" />
    </header>

    <div data-proposal-stagger className="my-6 flex flex-wrap items-center justify-between gap-3 border-y border-border/60 py-4">
      <div className="min-w-0 text-sm">
        <p className="font-medium">Simulação com um plano igual ao seu</p>
        {!isLoading && units.length > 0 && <p className="mt-1 break-words text-xs text-muted-foreground">
          {units.map(unit => `${units.length > 1 ? `${unit.nome}: ` : ''}${unit.planLabel} · ${unit.users} usuários`).join(' / ')}
        </p>}
      </div>
      <Button type="button" variant="ghost" className="min-h-11 shrink-0 gap-2" onClick={onBack}><ArrowLeft className="h-4 w-4" aria-hidden />Ajustar meu plano</Button>
    </div>

    {isLoading ? <div role="status" aria-label="Calculando benefícios da indicação" className="grid gap-6 lg:grid-cols-2">
      {[0, 1].map(column => <div key={column} className="space-y-4"><Skeleton className="h-6 w-40" /><Skeleton className="h-11 w-full" /><Skeleton className="h-16 w-48" /><Skeleton className="h-24 w-full" /></div>)}
      <span className="sr-only">Carregando os preços do seu plano…</span>
    </div> : referred.total <= 0 || referrer.total <= 0 ? <p role="status" className="py-6 text-sm text-muted-foreground">Monte um plano com valor de assinatura para simular os benefícios.</p> : <>
      {pricesHidden && <p className="mb-5 text-sm text-muted-foreground">Valores ocultos. Use o botão de exibir preços no topo da proposta para vê-los.</p>}
      <div className="dp-referral-pair">
        <section aria-labelledby={`${id}-referred-title`} data-proposal-stagger className="dp-referral-participant min-w-0">
          <h3 id={`${id}-referred-title`} className="mb-4 text-lg font-semibold">Seu indicado</h3>
          <CycleSelect id={`${id}-referred-cycle`} label="Assinatura do indicado" value={referredCycle} onChange={setReferredCycle} />
          <div aria-live="polite" aria-atomic="true">
            <div data-proposal-stagger className="dp-referral-price py-5">
              <p className="mb-3 text-sm font-medium">{cycles[referredCycle].first}</p>
              <ProposalPriceComparison
                full={referredReference.full} total={referred.firstPayment}
                savings={savings(referredReference.full, referred.firstPayment)}
                suffix={referredReference.suffix} savingsPeriod="no total"
                savingsLabel="Seu indicado economiza"
                pricesHidden={pricesHidden} offerLabel="Com indicação"
              />
            </div>
            <dl data-proposal-stagger className="space-y-3 border-t border-border/60 pt-4 text-sm">
              <div className="flex flex-wrap justify-between gap-x-4 gap-y-1"><dt className="text-muted-foreground">Sem indicação</dt><dd className="tabular-nums">{money(referred.total)}</dd></div>
              <div className="dp-referral-savings flex flex-wrap justify-between gap-x-4 gap-y-1"><dt className="font-medium">Extra da indicação · {PROPOSAL_REFERRAL_PERCENT[referredCycle]}%</dt><dd className="font-semibold tabular-nums">{money(referred.extraDiscount)}</dd></div>
            </dl>
          </div>
        </section>

        <div className="dp-referral-handshake" aria-hidden="true">
          <span><Handshake className="h-6 w-6" strokeWidth={1.6} /></span>
        </div>

        <section aria-labelledby={`${id}-referrer-title`} data-proposal-stagger className="dp-referral-participant min-w-0">
          <h3 id={`${id}-referrer-title`} className="mb-4 text-lg font-semibold">Você</h3>
          <CycleSelect id={`${id}-referrer-cycle`} label="Sua assinatura" value={referrerCycle} onChange={setReferrerCycle} />
          <div aria-live="polite" aria-atomic="true">
            <div data-proposal-stagger className="dp-referral-price py-5">
              <p className="mb-3 text-sm font-medium">{cycles[referrerCycle].next}</p>
              <ProposalPriceComparison
                full={referrerReference.full} total={referrer.nextPayment}
                savings={savings(referrerReference.full, referrer.nextPayment)}
                suffix={referrerReference.suffix} savingsPeriod="no total"
                pricesHidden={pricesHidden} offerLabel="Com indicação"
              />
            </div>
            <dl data-proposal-stagger className="space-y-3 border-t border-border/60 pt-4 text-sm">
              <div className="flex flex-wrap justify-between gap-x-4 gap-y-1"><dt className="text-muted-foreground">Sem indicação</dt><dd className="tabular-nums">{money(referrer.total)}</dd></div>
              <div className="dp-referral-savings flex flex-wrap justify-between gap-x-4 gap-y-1"><dt className="font-medium">Crédito nesta renovação</dt><dd className="font-semibold tabular-nums">{money(referrer.appliedCredit)}</dd></div>
            </dl>
            {referrer.remainingCredit > 0 && <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Saldo para próximas renovações: <strong className="font-semibold text-foreground">{money(referrer.remainingCredit)}</strong></p>}
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">Até {PROPOSAL_REFERRAL_RENEWAL_LIMIT_PERCENT}% por renovação. O restante fica de saldo.</p>
        </section>
      </div>
    </>}

    <div data-proposal-stagger className="mt-7 border-t border-border/60 pt-5">
      <p className="text-xs leading-relaxed text-muted-foreground">A economia total inclui o desconto do plano e o benefício da indicação.</p>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Crédito liberado após o pagamento e a garantia de 14 dias.</p>
      <details className="dp-referral-rules mt-2 border-t-0">
        <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">Regras do programa</summary>
        <ul data-proposal-stagger className="list-disc space-y-2 pb-2 pl-5 text-sm leading-relaxed text-muted-foreground">
          <li>A simulação usa um plano igual ao seu, com os mesmos módulos, usuários, unidades e condições comerciais. Considera pagamento integral e preços atuais; a renovação depende do plano e do preço vigentes naquela data.</li>
          <li>Quem você indica ganha {PROPOSAL_REFERRAL_PERCENT.monthly}% de desconto extra na primeira mensalidade, {PROPOSAL_REFERRAL_PERCENT.annual}% na primeira anuidade ou {PROPOSAL_REFERRAL_PERCENT.biennial}% no primeiro contrato de 24 meses. O desconto é aplicado sobre o preço já negociado; os percentuais não se somam.</li>
          <li>No anual e bianual, os valores são do contrato inteiro, mesmo se parcelado.</li>
          <li>Seu crédito é liberado após o pagamento do indicado e o fim da garantia de 14 dias. Em contratos pagos em cobranças separadas, a liberação é proporcional a cada pagamento.</li>
          <li>Você e o indicado podem escolher ciclos diferentes. Seu crédito mantém o valor em reais e cobre até {PROPOSAL_REFERRAL_RENEWAL_LIMIT_PERCENT}% de cada renovação. O que sobrar fica para as seguintes, inclusive se você mudar de plano ou ciclo.</li>
          <li>Cada nova empresa indicada gera uma recompensa, mesmo que contrate várias unidades. Não é permitido indicar a própria empresa. Em caso de reembolso, o benefício correspondente é estornado.</li>
          <li>O crédito é usado exclusivamente para pagar a assinatura e não pode ser sacado.</li>
        </ul>
      </details>
    </div>
  </section>;
}
