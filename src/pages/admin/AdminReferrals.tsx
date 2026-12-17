import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { toast } from "sonner";
import {
  AlertTriangle,
  Ban,
  Gift,
  Hourglass,
  Link2,
  Loader2,
  ReceiptText,
  RefreshCw,
  Scale,
  Search,
  Users,
  Wallet,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { typography } from "@/lib/typography";
import { cn } from "@/lib/utils";
import {
  REFERRAL_ENTRY_META,
  REFERRAL_STATUS_META,
  adminReferralActions,
  fetchAdminReferralOverview,
  formatBRL,
  referralUsageForCharge,
  type AdminReferralBalance,
  type AdminReferralItem,
} from "@/lib/referralProgram";

const QUERY_KEY = ["admin-referral-overview"];
const fmtDate = (v: string | null | undefined) => (v ? format(parseISO(v), "dd/MM/yyyy") : "—");
const parseMoney = (v: string) => Number(v.replace(/\./g, "").replace(",", ".")) || 0;
const cycleLabel = (c: string | null | undefined) => (c === "yearly" ? "Anual" : c === "monthly" ? "Mensal" : "—");

type CompanyOption = { id: string; name: string };

function CompanyPicker({ label, value, onChange }: { label: string; value: CompanyOption | null; onChange: (c: CompanyOption | null) => void }) {
  const [term, setTerm] = useState("");
  const search = useQuery({
    queryKey: ["admin-referral-company-search", term],
    enabled: term.trim().length >= 2 && !value,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("companies")
        .select("id, name")
        .ilike("name", `%${term.trim()}%`)
        .order("name")
        .limit(8);
      if (error) throw error;
      return (data ?? []) as CompanyOption[];
    },
  });

  return (
    <div className="space-y-1.5">
      <Label className={"text-[13px] font-semibold uppercase tracking-widest text-foreground/85"}>{label}</Label>
      {value ? (
        <div className="flex items-center justify-between gap-2 rounded-md border px-3 py-2">
          <span className="truncate font-medium">{value.name}</span>
          <Button size="sm" variant="ghost" onClick={() => onChange(null)}>Trocar</Button>
        </div>
      ) : (
        <>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder="Buscar empresa pelo nome" value={term} onChange={(e) => setTerm(e.target.value)} />
          </div>
          {search.data && search.data.length > 0 && (
            <div className="max-h-48 overflow-auto rounded-md border divide-y">
              {search.data.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className="block w-full px-3 py-2 text-left text-sm hover:bg-accent"
                  onClick={() => { onChange(c); setTerm(""); }}
                >
                  {c.name}
                </button>
              ))}
            </div>
          )}
          {search.data && search.data.length === 0 && term.trim().length >= 2 && (
            <p className="text-sm text-muted-foreground">Nenhuma empresa encontrada.</p>
          )}
        </>
      )}
    </div>
  );
}

type DialogState =
  | { kind: "link" }
  | { kind: "usage"; balance: AdminReferralBalance }
  | { kind: "adjust"; balance: AdminReferralBalance }
  | { kind: "cancel"; referral: AdminReferralItem }
  | null;

export default function AdminReferrals() {
  const qc = useQueryClient();
  const [tab, setTab] = useState("indicacoes");
  const [dialog, setDialog] = useState<DialogState>(null);
  const [referrer, setReferrer] = useState<CompanyOption | null>(null);
  const [referred, setReferred] = useState<CompanyOption | null>(null);
  const [amount, setAmount] = useState("");
  const [chargeAmount, setChargeAmount] = useState("");
  const [chargeRef, setChargeRef] = useState("");
  const [notes, setNotes] = useState("");

  const overview = useQuery({ queryKey: QUERY_KEY, queryFn: fetchAdminReferralOverview });
  const data = overview.data;

  const closeDialog = () => {
    setDialog(null);
    setReferrer(null);
    setReferred(null);
    setAmount("");
    setChargeAmount("");
    setChargeRef("");
    setNotes("");
  };

  const mutation = useMutation({
    mutationFn: async (run: () => Promise<unknown>) => run(),
    onSuccess: async (_r, _v) => {
      await qc.invalidateQueries({ queryKey: QUERY_KEY });
      closeDialog();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const totals = useMemo(() => {
    const referrals = data?.referrals ?? [];
    return {
      awaiting: referrals.filter((r) => r.status === "awaiting_payment").length,
      guarantee: referrals.filter((r) => r.status === "in_guarantee").length,
      released: referrals.filter((r) => r.status === "released").length,
      available: (data?.balances ?? []).reduce((s, b) => s + Math.max(b.available, 0), 0),
      pending: (data?.balances ?? []).reduce((s, b) => s + Math.max(b.pending, 0), 0),
    };
  }, [data]);

  const suggestedUsage =
    dialog?.kind === "usage" && data
      ? referralUsageForCharge(dialog.balance.available, parseMoney(chargeAmount), data.rules.renewal_limit_percent)
      : 0;

  if (overview.isError) {
    return (
      <div className="p-6">
        <Card className="border-red-500/40">
          <CardContent className="flex items-start gap-3 p-6">
            <div className="rounded-xl bg-red-600 p-2.5"><AlertTriangle className="h-5 w-5 text-white" /></div>
            <div className="space-y-2">
              <p className="font-semibold">Não foi possível carregar as indicações</p>
              <p className="text-sm text-muted-foreground">{(overview.error as Error)?.message}</p>
              <Button variant="outline" size="sm" onClick={() => overview.refetch()}>
                <RefreshCw className="mr-2 h-4 w-4" /> Tentar de novo
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const kpis = [
    { label: "Aguardando contratação", value: String(totals.awaiting), icon: Users, cls: "bg-slate-600", ic: "bg-slate-700" },
    { label: "Em garantia", value: `${totals.guarantee} · ${formatBRL(totals.pending)}`, icon: Hourglass, cls: "bg-amber-500", ic: "bg-amber-600" },
    { label: "Crédito liberado", value: String(totals.released), icon: Gift, cls: "bg-emerald-500", ic: "bg-emerald-600" },
    { label: "Saldo a abater", value: formatBRL(totals.available), icon: Wallet, cls: "bg-blue-600", ic: "bg-blue-700" },
  ];

  return (
    <div className="space-y-6 p-4 lg:p-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className={cn(typography.pageTitle, "flex items-center gap-2")}>
            <Gift className="h-6 w-6 lg:h-7 lg:w-7" /> Indicações
          </h1>
          <p className="mt-1 text-muted-foreground">
            Quem indicou quem, quando o crédito libera e onde foi usado.
          </p>
        </div>
        <Button onClick={() => setDialog({ kind: "link" })}>
          <Link2 className="mr-2 h-4 w-4" /> Vincular indicação
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
        {kpis.map((k) => (
          <Card key={k.label} className={cn("border-0 shadow-lg text-white dark:bg-card dark:text-card-foreground dark:border", k.cls)}>
            <CardContent className="flex items-start justify-between gap-3 p-4 lg:p-6">
              <div className="space-y-1 min-w-0">
                <p className={"text-xs lg:text-sm font-medium text-white/85 dark:text-muted-foreground"}>{k.label}</p>
                <p className={"text-lg lg:text-2xl font-bold tracking-tight tabular-nums"}>{overview.isLoading ? "—" : k.value}</p>
              </div>
              <div className={cn("rounded-xl p-2 lg:p-3 shrink-0 dark:bg-muted", k.ic)}><k.icon className="h-5 w-5 text-white" /></div>
            </CardContent>
          </Card>
        ))}
      </div>

      {data && (
        <p className="text-sm text-muted-foreground">
          Regra: indicado ganha {data.rules.monthly_percent}% na 1ª mensalidade ou {data.rules.yearly_percent}% na 1ª anuidade;
          quem indicou recebe o mesmo valor, liberado {data.rules.guarantee_days} dias após o pagamento e usado em até{" "}
          {data.rules.renewal_limit_percent}% de cada renovação. O desconto na cobrança é lançado manualmente e registrado aqui.
        </p>
      )}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList variant="underline">
          <TabsTrigger value="indicacoes" className="gap-2"><Users className="h-4 w-4" /> Indicações</TabsTrigger>
          <TabsTrigger value="saldos" className="gap-2"><Wallet className="h-4 w-4" /> Saldos</TabsTrigger>
          <TabsTrigger value="extrato" className="gap-2"><ReceiptText className="h-4 w-4" /> Extrato</TabsTrigger>
        </TabsList>

        <TabsContent value="indicacoes" className="pt-4">
          {!data ? <Skeleton className="h-48 w-full" /> : data.referrals.length === 0 ? (
            <p className="rounded-lg border bg-background p-8 text-center text-muted-foreground">Nenhuma indicação registrada.</p>
          ) : (
            <div className="overflow-x-auto rounded-lg border bg-background">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left">
                  <tr className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    <th className="p-3">Quem indicou</th>
                    <th className="p-3">Indicada</th>
                    <th className="p-3">Situação</th>
                    <th className="p-3">Plano do indicado</th>
                    <th className="p-3">Datas</th>
                    <th className="p-3 text-right">Crédito</th>
                    <th className="p-3" />
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.referrals.map((r) => {
                    const meta = REFERRAL_STATUS_META[r.status];
                    const pct = r.status === "awaiting_payment"
                      ? (r.referred_billing_cycle === "yearly" ? data.rules.yearly_percent : data.rules.monthly_percent)
                      : r.referred_discount_percent;
                    return (
                      <tr key={r.id} className="align-top">
                        <td className="p-3 font-medium">{r.referrer_name ?? "—"}</td>
                        <td className="p-3">{r.referred_name ?? "—"}</td>
                        <td className="p-3">
                          <Badge className={cn("border-0", meta.className)}>{meta.label}</Badge>
                          {r.cancel_reason && <p className="mt-1 text-xs text-muted-foreground">{r.cancel_reason}</p>}
                        </td>
                        <td className="p-3">
                          {cycleLabel(r.referred_cycle ?? r.referred_billing_cycle)}
                          {pct ? ` · ${pct}% de desconto` : ""}
                          {r.status === "awaiting_payment" && r.referred_subscription_value ? (
                            <p className="text-xs text-muted-foreground">Mensal cadastrado {formatBRL(Number(r.referred_subscription_value))}</p>
                          ) : null}
                        </td>
                        <td className="p-3 text-xs text-muted-foreground whitespace-nowrap">
                          Cadastro {fmtDate(r.created_at)}
                          {r.paid_at && <><br />Pago {fmtDate(r.paid_at)}</>}
                          {r.releases_at && <><br />Libera {fmtDate(r.releases_at)}</>}
                        </td>
                        <td className="p-3 text-right font-semibold tabular-nums">{r.credit_amount ? formatBRL(r.credit_amount) : "—"}</td>
                        <td className="p-3">
                          {r.program_version === 2 && r.status !== "cancelled" && (
                            <div className="flex justify-end gap-1">
                              <Button
                                size="sm"
                                variant="ghost"
                                title="Reprocessar pagamentos"
                                disabled={mutation.isPending}
                                onClick={() => mutation.mutate(async () => {
                                  const res = await adminReferralActions.reprocess(r.id);
                                  toast.success(res.length ? `Reprocessado: ${res.map((x) => x.result).join(", ")}` : "Nenhum pagamento da indicada");
                                })}
                              >
                                <RefreshCw className="h-4 w-4" />
                              </Button>
                              <Button size="sm" variant="ghost" className="text-red-600" title="Cancelar indicação" onClick={() => setDialog({ kind: "cancel", referral: r })}>
                                <Ban className="h-4 w-4" />
                              </Button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="saldos" className="pt-4">
          {!data ? <Skeleton className="h-48 w-full" /> : data.balances.length === 0 ? (
            <p className="rounded-lg border bg-background p-8 text-center text-muted-foreground">Nenhuma empresa com crédito.</p>
          ) : (
            <div className="overflow-x-auto rounded-lg border bg-background">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left">
                  <tr className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    <th className="p-3">Empresa</th>
                    <th className="p-3">Plano</th>
                    <th className="p-3 text-right">Disponível</th>
                    <th className="p-3 text-right">Em garantia</th>
                    <th className="p-3 text-right">Usado</th>
                    <th className="p-3" />
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.balances.map((b) => (
                    <tr key={b.company_id}>
                      <td className="p-3 font-medium">{b.company_name}</td>
                      <td className="p-3 text-muted-foreground">
                        {cycleLabel(b.billing_cycle)}
                        {b.subscription_expires_at ? ` · renova ${fmtDate(b.subscription_expires_at)}` : ""}
                      </td>
                      <td className={cn("p-3 text-right font-semibold tabular-nums", b.available < 0 && "text-red-600")}>{formatBRL(b.available)}</td>
                      <td className="p-3 text-right tabular-nums">{formatBRL(b.pending)}</td>
                      <td className="p-3 text-right tabular-nums">{formatBRL(b.used)}</td>
                      <td className="p-3">
                        <div className="flex justify-end gap-2">
                          <Button size="sm" disabled={b.available <= 0} onClick={() => setDialog({ kind: "usage", balance: b })}>Registrar uso</Button>
                          <Button size="sm" variant="outline" onClick={() => setDialog({ kind: "adjust", balance: b })}>
                            <Scale className="mr-1 h-4 w-4" /> Ajustar
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="extrato" className="pt-4">
          {!data ? <Skeleton className="h-48 w-full" /> : data.entries.length === 0 ? (
            <p className="rounded-lg border bg-background p-8 text-center text-muted-foreground">Extrato vazio.</p>
          ) : (
            <div className="rounded-lg border bg-background divide-y">
              {data.entries.map((e) => {
                const meta = REFERRAL_ENTRY_META[e.kind];
                const locked = parseISO(e.available_at).getTime() > Date.now();
                return (
                  <div key={e.id} className="flex items-center justify-between gap-3 p-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className={cn("border-0", meta.className)}>{meta.label}</Badge>
                        <span className="font-medium truncate">{e.company_name}</span>
                        {locked && <Badge className="border-0 bg-amber-500 text-white">Libera {fmtDate(e.available_at)}</Badge>}
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground truncate">
                        {fmtDate(e.created_at)}
                        {e.charge_reference ? ` · cobrança ${e.charge_reference}` : ""}
                        {e.notes ? ` · ${e.notes}` : ""}
                      </p>
                    </div>
                    <p className={cn("shrink-0 font-bold tabular-nums", e.amount >= 0 ? "text-emerald-600" : "text-red-600")}>
                      {e.amount >= 0 ? "+ " : "− "}{formatBRL(Math.abs(e.amount))}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={dialog !== null} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent className="sm:max-w-lg">
          {dialog?.kind === "link" && (
            <>
              <DialogHeader>
                <DialogTitle>Vincular indicação</DialogTitle>
                <DialogDescription>Use quando a empresa foi cadastrada sem o link. Precisa ser antes do primeiro pagamento.</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <CompanyPicker label="Quem indicou" value={referrer} onChange={setReferrer} />
                <CompanyPicker label="Empresa indicada" value={referred} onChange={setReferred} />
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={closeDialog}>Cancelar</Button>
                <Button
                  disabled={!referrer || !referred || mutation.isPending}
                  onClick={() => mutation.mutate(async () => {
                    await adminReferralActions.link(referrer!.id, referred!.id);
                    toast.success("Indicação vinculada");
                  })}
                >
                  {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Vincular
                </Button>
              </DialogFooter>
            </>
          )}

          {dialog?.kind === "usage" && data && (
            <>
              <DialogHeader>
                <DialogTitle>Registrar uso do crédito</DialogTitle>
                <DialogDescription>
                  {dialog.balance.company_name} · disponível {formatBRL(dialog.balance.available)}. Abate até{" "}
                  {data.rules.renewal_limit_percent}% da cobrança.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label className={"text-[13px] font-semibold uppercase tracking-widest text-foreground/85"}>Valor da cobrança</Label>
                    <Input inputMode="decimal" placeholder="0,00" value={chargeAmount} onChange={(e) => setChargeAmount(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className={"text-[13px] font-semibold uppercase tracking-widest text-foreground/85"}>Crédito usado</Label>
                    <Input inputMode="decimal" placeholder={suggestedUsage ? suggestedUsage.toFixed(2).replace(".", ",") : "0,00"} value={amount} onChange={(e) => setAmount(e.target.value)} />
                  </div>
                </div>
                {suggestedUsage > 0 && (
                  <p className="text-sm">
                    Máximo nesta cobrança: <strong>{formatBRL(suggestedUsage)}</strong> · cliente paga{" "}
                    <strong>{formatBRL(parseMoney(chargeAmount) - (parseMoney(amount) || suggestedUsage))}</strong>
                  </p>
                )}
                <div className="space-y-1.5">
                  <Label className={"text-[13px] font-semibold uppercase tracking-widest text-foreground/85"}>Cobrança (ID Asaas ou referência)</Label>
                  <Input placeholder="pay_..." value={chargeRef} onChange={(e) => setChargeRef(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label className={"text-[13px] font-semibold uppercase tracking-widest text-foreground/85"}>Observação</Label>
                  <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={closeDialog}>Cancelar</Button>
                <Button
                  disabled={!chargeRef.trim() || parseMoney(chargeAmount) <= 0 || mutation.isPending}
                  onClick={() => mutation.mutate(async () => {
                    await adminReferralActions.registerUsage({
                      companyId: dialog.balance.company_id,
                      amount: parseMoney(amount) || suggestedUsage,
                      chargeAmount: parseMoney(chargeAmount),
                      chargeReference: chargeRef,
                      notes,
                    });
                    toast.success("Uso registrado");
                  })}
                >
                  {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Registrar
                </Button>
              </DialogFooter>
            </>
          )}

          {dialog?.kind === "adjust" && (
            <>
              <DialogHeader>
                <DialogTitle>Ajustar crédito</DialogTitle>
                <DialogDescription>{dialog.balance.company_name}. Valor negativo retira crédito. Fica no extrato com o motivo.</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label className={"text-[13px] font-semibold uppercase tracking-widest text-foreground/85"}>Valor</Label>
                  <Input inputMode="decimal" placeholder="Ex.: 50,00 ou -50,00" value={amount} onChange={(e) => setAmount(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label className={"text-[13px] font-semibold uppercase tracking-widest text-foreground/85"}>Motivo</Label>
                  <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={closeDialog}>Cancelar</Button>
                <Button
                  disabled={parseMoney(amount) === 0 || notes.trim().length < 5 || mutation.isPending}
                  onClick={() => mutation.mutate(async () => {
                    await adminReferralActions.adjust(dialog.balance.company_id, parseMoney(amount), notes);
                    toast.success("Ajuste registrado");
                  })}
                >
                  Salvar ajuste
                </Button>
              </DialogFooter>
            </>
          )}

          {dialog?.kind === "cancel" && (
            <>
              <DialogHeader>
                <DialogTitle>Cancelar indicação</DialogTitle>
                <DialogDescription>
                  {dialog.referral.referrer_name} → {dialog.referral.referred_name}. O crédito gerado é estornado no extrato.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-1.5">
                <Label className={"text-[13px] font-semibold uppercase tracking-widest text-foreground/85"}>Motivo</Label>
                <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={closeDialog}>Voltar</Button>
                <Button
                  variant="destructive"
                  disabled={notes.trim().length < 5 || mutation.isPending}
                  onClick={() => mutation.mutate(async () => {
                    await adminReferralActions.cancel(dialog.referral.id, notes);
                    toast.success("Indicação cancelada");
                  })}
                >
                  Cancelar indicação
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
