import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Gift,
  Handshake,
  Hourglass,
  Link2,
  ReceiptText,
  RefreshCw,
  Share2,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { MobilePageHeader } from '@/components/mobile/MobilePageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import { cn } from '@/lib/utils';
import referralSeal from '@/assets/proposta-indique-ganhe.svg';
import {
  buildReferralLink,
  fetchMyReferralProgram,
  type MyReferralProgram,
  type ReferralEntryKind,
  type ReferralStatus,
} from '@/lib/referralProgram';

const STATUS_CLASS: Record<ReferralStatus, string> = {
  awaiting_payment: 'bg-slate-600 text-white',
  in_guarantee: 'bg-amber-500 text-white',
  released: 'bg-emerald-600 text-white',
  cancelled: 'bg-red-600 text-white',
  legacy_rewarded: 'bg-zinc-500 text-white',
};
const ENTRY_CLASS: Record<ReferralEntryKind, string> = {
  credit: 'bg-emerald-600 text-white',
  usage: 'bg-blue-600 text-white',
  reversal: 'bg-red-600 text-white',
  adjustment: 'bg-violet-600 text-white',
};

type T = (typeof MESSAGES)['pt-br']['app']['referrals'];

function useFormatters() {
  const { locale, currency } = useAppLocaleContext();
  const intlLocale = locale === 'pt-br' ? 'pt-BR' : locale;
  const money = (value: number) =>
    value.toLocaleString(intlLocale, { style: 'currency', currency: currency || 'BRL' });
  const date = (value: string | null | undefined) =>
    value ? new Date(value).toLocaleDateString(intlLocale) : '—';
  return { money, date };
}

async function copyText(text: string, success: string, failure: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(success);
  } catch {
    toast.error(failure);
  }
}

function SummaryCards({ data, t }: { data?: MyReferralProgram; t: T }) {
  const { money } = useFormatters();
  const balance = data?.balance;
  const hired = data?.referrals.filter((r) => r.status === 'in_guarantee' || r.status === 'released').length ?? 0;
  const cards = [
    { label: t.available, value: balance ? money(balance.available) : '—', icon: Wallet, card: 'bg-emerald-500', icon2: 'bg-emerald-600', dark: 'dark:text-emerald-400' },
    { label: t.pending, value: balance ? money(balance.pending) : '—', icon: Hourglass, card: 'bg-amber-500', icon2: 'bg-amber-600', dark: 'dark:text-amber-400' },
    { label: t.used, value: balance ? money(balance.used) : '—', icon: ReceiptText, card: 'bg-blue-600', icon2: 'bg-blue-700', dark: 'dark:text-blue-400' },
    { label: t.hired, value: data ? String(hired) : '—', icon: Users, card: 'bg-violet-600', icon2: 'bg-violet-700', dark: 'dark:text-violet-400' },
  ];
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
      {cards.map((c) => (
        <Card key={c.label} className={cn('border-0 shadow-lg text-white dark:bg-card dark:text-card-foreground dark:border', c.card)}>
          <CardContent className="flex items-start justify-between gap-2 p-4 lg:p-6">
            <div className="min-w-0 space-y-1">
              <p className="text-xs lg:text-sm font-medium text-white/85 dark:text-muted-foreground">{c.label}</p>
              <p className={cn('text-lg lg:text-2xl font-bold tracking-tight tabular-nums', c.dark)}>{c.value}</p>
            </div>
            <div className={cn('hidden sm:block rounded-xl p-2 lg:p-3 shrink-0 dark:bg-muted', c.icon2)}>
              <c.icon className="h-5 w-5 lg:h-6 lg:w-6 text-white" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function ShareCard({ data, t }: { data: MyReferralProgram; t: T }) {
  const code = data.referral_code ?? '';
  const link = code ? buildReferralLink(code) : '';
  const { rules } = data;
  const shareText = code ? t.shareText(link, rules.monthly_percent, rules.yearly_percent) : '';

  return (
    <Card className="overflow-hidden border-0 shadow-lg">
      <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr]">
        <div className="min-w-0 bg-gradient-to-br from-emerald-600 to-emerald-700 p-5 sm:p-6 lg:p-8 text-white">
          <div className="flex items-start gap-4">
            <img src={referralSeal} alt="" className="h-14 w-14 sm:h-20 sm:w-20 shrink-0 drop-shadow-lg" />
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-widest text-white/80">{t.linkLabel}</p>
              <p className="mt-1 text-lg sm:text-2xl font-bold tracking-tight">{t.heroTitle}</p>
              <p className="mt-1 text-sm text-white/85">{t.heroText}</p>
            </div>
          </div>
          {code ? (
            <div className="mt-5 space-y-3">
              <div className="flex items-center gap-2 rounded-lg bg-white/15 px-3 py-2.5 ring-1 ring-white/25">
                <Link2 className="h-4 w-4 shrink-0 text-white/80" />
                <span className="min-w-0 flex-1 truncate text-sm font-medium" data-testid="referral-link">{link}</span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
                <Button variant="secondary" className="bg-white text-emerald-700 hover:bg-white/90 font-semibold" onClick={() => copyText(link, t.linkCopied, t.copyFailed)}>
                  <Copy className="mr-2 h-4 w-4" /> {t.copyLink}
                </Button>
                <Button
                  className="bg-[#25D366] text-white hover:bg-[#1ebe5b] font-semibold"
                  onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener,noreferrer')}
                >
                  <Share2 className="mr-2 h-4 w-4" /> {t.sendWhatsapp}
                </Button>
                <Button variant="ghost" className="text-white hover:bg-white/15 hover:text-white font-semibold" onClick={() => copyText(code, t.codeCopied, t.copyFailed)}>
                  {t.code} {code}
                </Button>
              </div>
            </div>
          ) : (
            <p className="mt-5 rounded-lg bg-white/15 px-3 py-2.5 text-sm">{t.noCode}</p>
          )}
        </div>
        <div className="grid min-w-0 grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 bg-card">
          <div className="flex items-start gap-3 p-5 sm:p-6 border-b sm:border-b-0 sm:border-r lg:border-r-0 lg:border-b">
            <div className="rounded-xl bg-blue-600 p-2.5 shrink-0"><Gift className="h-5 w-5 text-white" /></div>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{t.referredSaves}</p>
              <p className="mt-1 text-lg font-bold">{t.referredMonthly(rules.monthly_percent)}</p>
              <p className="text-sm text-muted-foreground">{t.referredYearly(rules.yearly_percent)}</p>
            </div>
          </div>
          <div className="flex items-start gap-3 p-5 sm:p-6">
            <div className="rounded-xl bg-emerald-600 p-2.5 shrink-0"><Handshake className="h-5 w-5 text-white" /></div>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{t.youSave}</p>
              <p className="mt-1 text-lg font-bold">{t.sameValue}</p>
              <p className="text-sm text-muted-foreground">{t.renewalLimit(rules.renewal_limit_percent)}</p>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}

function RulesStrip({ data, t }: { data: MyReferralProgram; t: T }) {
  const { rules } = data;
  const items = [
    { icon: ShieldCheck, text: t.ruleGuarantee(rules.guarantee_days) },
    { icon: Wallet, text: t.ruleLimit(rules.renewal_limit_percent) },
    { icon: CheckCircle2, text: t.ruleOnce },
  ];
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      {items.map(({ icon: Icon, text }) => (
        <div key={text} className="flex items-start gap-2.5 rounded-lg border bg-background px-3 py-2.5">
          <Icon className="h-4 w-4 mt-0.5 shrink-0 text-emerald-600" />
          <p className="text-[13px] leading-snug">{text}</p>
        </div>
      ))}
    </div>
  );
}

function Empty({ icon: Icon, title, text }: { icon: typeof Users; title: string; text: string }) {
  return (
    <div className="rounded-lg border bg-background p-8 text-center">
      <Icon className="mx-auto h-8 w-8 text-muted-foreground" />
      <p className="mt-3 font-semibold">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{text}</p>
    </div>
  );
}

function ReferralsList({ data, t }: { data: MyReferralProgram; t: T }) {
  const { money, date } = useFormatters();
  if (data.referrals.length === 0) return <Empty icon={Users} title={t.emptyReferralsTitle} text={t.emptyReferralsText} />;
  return (
    <div className="rounded-lg border bg-background divide-y">
      {data.referrals.map((item) => {
        const cycle = item.referred_cycle === 'yearly' ? t.yearly : item.referred_cycle === 'monthly' ? t.monthly : null;
        let detail = t.signedUpOn(date(item.created_at));
        if (item.status === 'in_guarantee') detail = t.releasesOn(date(item.releases_at));
        if (item.status === 'released') detail = t.releasedOn(date(item.releases_at));
        if (item.status === 'cancelled') detail = t.noCredit;
        return (
          <div key={item.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-semibold truncate">{item.company_name}</p>
                <Badge className={cn('border-0', STATUS_CLASS[item.status])}>{t.status[item.status]}</Badge>
                {cycle && <Badge variant="outline">{cycle}</Badge>}
              </div>
              <p className="mt-0.5 text-sm text-muted-foreground">{detail}</p>
            </div>
            <p className={cn('text-lg font-bold tabular-nums', item.credit_amount > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground')}>
              {item.credit_amount > 0 ? `+ ${money(item.credit_amount)}` : '—'}
            </p>
          </div>
        );
      })}
    </div>
  );
}

function EntriesList({ data, t }: { data: MyReferralProgram; t: T }) {
  const { money, date } = useFormatters();
  if (data.entries.length === 0) return <Empty icon={ReceiptText} title={t.emptyStatementTitle} text={t.emptyStatementText} />;
  const now = Date.now();
  return (
    <div className="rounded-lg border bg-background divide-y">
      {data.entries.map((entry) => {
        const locked = entry.kind === 'credit' && new Date(entry.available_at).getTime() > now;
        return (
          <div key={entry.id} className="flex items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className={cn('border-0', ENTRY_CLASS[entry.kind])}>{t.entry[entry.kind]}</Badge>
                {locked && <Badge className="border-0 bg-amber-500 text-white">{t.releasesOn(date(entry.available_at))}</Badge>}
              </div>
              <p className="mt-1 text-sm text-muted-foreground truncate">
                {date(entry.created_at)}
                {entry.company_name && (entry.kind === 'credit' || entry.kind === 'reversal') ? ` · ${entry.company_name}` : ''}
              </p>
            </div>
            <p className={cn('shrink-0 font-bold tabular-nums', entry.amount >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400')}>
              {entry.amount >= 0 ? '+ ' : '− '}{money(Math.abs(entry.amount))}
            </p>
          </div>
        );
      })}
    </div>
  );
}

export default function IndiqueGanhe() {
  const { locale } = useAppLocaleContext();
  const t = MESSAGES[locale].app.referrals as T;
  const [tab, setTab] = useState('indicacoes');
  const query = useQuery({ queryKey: ['referral-my-program'], queryFn: fetchMyReferralProgram, staleTime: 60_000 });
  const data = query.data;

  return (
    <div className="space-y-6 max-w-5xl mx-auto p-4 sm:p-6">
      <MobilePageHeader title={t.pageTitle} subtitle={t.pageSubtitle} icon={Gift} />

      {query.isError ? (
        <Card className="border-red-500/40">
          <CardContent className="flex flex-col items-start gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-red-600 p-2.5"><AlertTriangle className="h-5 w-5 text-white" /></div>
              <div>
                <p className="font-semibold">{t.errorTitle}</p>
                <p className="text-sm text-muted-foreground">{t.errorText}</p>
              </div>
            </div>
            <Button variant="outline" onClick={() => query.refetch()}>
              <RefreshCw className="mr-2 h-4 w-4" /> {t.retry}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          {data ? <ShareCard data={data} t={t} /> : <Skeleton className="h-64 w-full rounded-xl" />}
          <SummaryCards data={data} t={t} />
          {data && <RulesStrip data={data} t={t} />}
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList variant="underline">
              <TabsTrigger value="indicacoes" className="gap-2">
                <Users className="h-4 w-4" /> {t.tabReferrals}{data ? ` (${data.referrals.length})` : ''}
              </TabsTrigger>
              <TabsTrigger value="extrato" className="gap-2">
                <ReceiptText className="h-4 w-4" /> {t.tabStatement}
              </TabsTrigger>
            </TabsList>
            <TabsContent value="indicacoes" className="pt-4">
              {data ? <ReferralsList data={data} t={t} /> : <Skeleton className="h-40 w-full rounded-lg" />}
            </TabsContent>
            <TabsContent value="extrato" className="pt-4">
              {data ? <EntriesList data={data} t={t} /> : <Skeleton className="h-40 w-full rounded-lg" />}
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
}
