import { useEffect, useState } from 'react';
import { BadgePercent, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LabeledSwitch } from '@/components/ui/labeled-switch';
import { CurrencyField } from '@/components/ui/CurrencyField';
import { NoticeBanner } from '@/components/ui/NoticeBanner';
import { osDiscountError, resolveOsDiscount, type OsDiscountMode } from '@/lib/osCommercial';

/**
 * Linha de desconto do "Faturar OS", entre os itens e o total. O desconto é
 * gravado no servidor como ajuste comercial da OS antes do faturamento, então
 * o total exibido, a conta a receber, o relatório e o recibo usam o mesmo valor.
 */
export function OsBillingDiscount({ total, adjustment, currency, disabled, onApply, onBusyChange }: {
  /** Avisa enquanto o desconto está aberto/salvando, para travar o faturamento com total antigo. */
  onBusyChange?: (busy: boolean) => void;
  total: number;
  adjustment: number;
  currency: string;
  disabled?: boolean;
  onApply: (discount: number) => Promise<unknown>;
}) {
  const [editing, setEditing] = useState(false);
  const [mode, setMode] = useState<OsDiscountMode>('amount');
  const [raw, setRaw] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const money = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency });
  const symbol = currency === 'BRL' ? 'R$' : currency;
  const base = Math.round((total - adjustment) * 100) / 100;
  const discount = adjustment < 0 ? -adjustment : 0;
  const amount = resolveOsDiscount(base, raw, mode);
  const busy = editing || saving;
  useEffect(() => { onBusyChange?.(busy); }, [busy, onBusyChange]);
  useEffect(() => () => onBusyChange?.(false), [onBusyChange]);

  // Acréscimo herdado do orçamento: o servidor não deixa substituir por desconto.
  if (adjustment > 0) {
    return <div className="flex flex-wrap justify-between gap-3 text-sm"><span>Ajustes do orçamento</span><span className="tabular-nums">{money(adjustment)}</span></div>;
  }

  const apply = async (value: number) => {
    setSaving(true); setError(null);
    try {
      await onApply(value);
      setEditing(false); setRaw('');
    } catch (err) {
      setError(osDiscountError(err));
    } finally { setSaving(false); }
  };
  const startEditing = () => {
    setMode('amount'); setRaw(discount > 0 ? discount.toFixed(2) : ''); setError(null); setEditing(true);
  };

  return <div className="space-y-3 text-sm">
    {(discount > 0 || editing) && <div className="flex flex-wrap justify-between gap-3"><span>Subtotal</span><span className="tabular-nums">{money(base)}</span></div>}
    {discount > 0 && !editing && <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="flex flex-wrap items-center gap-1">
        Desconto
        <Button type="button" size="sm" variant="edit-ghost" className="h-8 gap-1 px-2" disabled={disabled || saving} onClick={startEditing}><Pencil className="h-3.5 w-3.5" />Alterar</Button>
        <Button type="button" size="sm" variant="destructive-ghost" className="h-8 gap-1 px-2" disabled={disabled || saving} onClick={() => void apply(0)}><Trash2 className="h-3.5 w-3.5" />{saving ? 'Removendo…' : 'Remover'}</Button>
      </span>
      <span className="font-semibold tabular-nums text-success">− {money(discount)}</span>
    </div>}
    {discount === 0 && !editing && <Button type="button" variant="link" className="-ml-1 h-auto gap-1.5 px-1 py-0.5 text-sm" disabled={disabled} onClick={startEditing}><BadgePercent className="h-4 w-4" />Adicionar desconto</Button>}
    {editing && <div className="space-y-3 rounded-lg border bg-muted/30 p-3">
      <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
        <div className="flex flex-col items-start gap-2">
          <Label htmlFor="os-billing-discount">Desconto</Label>
          <CurrencyField symbol={mode === 'amount' ? symbol : '%'} className="w-40">
            <Input id="os-billing-discount" type="number" inputMode="decimal" min="0" step="0.01" autoFocus value={raw} disabled={saving}
              onChange={e => setRaw(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && amount != null) void apply(amount); }} className="h-11 text-base" />
          </CurrencyField>
        </div>
        <LabeledSwitch<OsDiscountMode> value={mode} onChange={setMode} disabled={saving} aria-label="Desconto em reais ou porcentagem"
          off={{ value: 'amount', label: symbol }} on={{ value: 'percent', label: '%' }} className="h-11" />
      </div>
      {raw.trim() !== '' && (amount != null
        ? <p className="text-muted-foreground">Novo total: <strong className="text-foreground tabular-nums">{money(Math.round((base - amount) * 100) / 100)}</strong>{mode === 'percent' && ` · desconto de ${money(amount)}`}</p>
        : <p className="text-destructive">O desconto precisa ser menor que {money(base)}.</p>)}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="cancel" disabled={saving} onClick={() => { setEditing(false); setRaw(''); setError(null); }}>Cancelar</Button>
        <Button type="button" disabled={amount == null || saving} onClick={() => amount != null && void apply(amount)}>{saving ? 'Aplicando…' : 'Aplicar desconto'}</Button>
      </div>
    </div>}
    {error && <NoticeBanner variant="warning">{error}</NoticeBanner>}
  </div>;
}
