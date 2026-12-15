import { useRef, useState } from "react";
import type { GoodsFiscalDraft, GoodsFiscalItem } from "@/hooks/useGoodsFiscal";
import { useAppLocaleContext } from "@/contexts/AppLocaleContext";
import { goodsReformaMessages } from "@/lib/i18n/messages/app/goodsReforma";
import { Input } from "@/components/ui/input";
import { NumericInput } from "@/components/ui/numeric-input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { adjustmentMovesInventory } from "../../../../supabase/functions/_shared/goods-adjustments";

/** Edita somente linhas já referenciadas. A origem é revalidada no servidor. */
export function GoodsAdjustmentItems(
  { draft, onChange, inventory }: {
    draft: GoodsFiscalDraft;
    onChange: (items: GoodsFiscalItem[]) => void;
    inventory: Array<{ id: string; name: string }>;
  },
) {
  const { locale } = useAppLocaleContext();
  const t = goodsReformaMessages[locale] || goodsReformaMessages["pt-br"];
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const originals = useRef(draft.items.map((i) => ({ ...i })));
  const full = draft.adjustment?.purpose === 5 &&
    draft.adjustment?.type === "03";
  const interest = draft.adjustment?.purpose === 6 &&
    draft.adjustment?.type === "04";
  const moves = draft.adjustment && adjustmentMovesInventory(draft.adjustment);
  const update = (
    original: GoodsFiscalItem,
    patch: Partial<GoodsFiscalItem>,
  ) => {
    onChange(draft.items.map((item) => {
      if (item.referenceItem !== original.referenceItem) return item;
      const next = { ...item, ...patch };
      return {
        ...next,
        total:
          Math.round((next.quantity * next.unitPrice - next.discount) * 100) /
          100,
      };
    }));
  };
  return (
    <div className="divide-y rounded-lg border">
      <p className="p-4 text-sm text-muted-foreground">{t.itemsHelp}</p>
      {originals.current.map((original) => {
        const item = draft.items.find((i) =>
          i.referenceItem === original.referenceItem
        );
        const current = item || original;
        const prefix = `adjustment-${original.referenceItem}`;
        return (
          <section key={original.referenceItem} className="space-y-4 p-4">
            <div className="flex items-start gap-3">
              <Checkbox
                id={`${prefix}-include`}
                checked={!!item}
                disabled={full || interest}
                onCheckedChange={(checked) =>
                  onChange(
                    checked
                      ? [...draft.items, { ...original }].sort((a, b) =>
                        (a.referenceItem || 0) - (b.referenceItem || 0)
                      )
                      : draft.items.filter((i) =>
                        i.referenceItem !== original.referenceItem
                      ),
                  )}
              />
              <Label htmlFor={`${prefix}-include`} className="leading-relaxed">
                {t.item} {original.referenceItem}: {original.description}
                <span className="sr-only">· {t.include}</span>
              </Label>
            </div>
            {item && (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor={`${prefix}-qty`}>{t.quantity}</Label>
                  <NumericInput
                    id={`${prefix}-qty`}
                    decimal
                    maxDecimals={4}
                    disabled={full || interest}
                    value={inputs[`${prefix}-qty`] ??
                      String(current.quantity || "").replace(".", ",")}
                    onValueChange={(value) => {
                      setInputs((v) => ({ ...v, [`${prefix}-qty`]: value }));
                      update(original, {
                        quantity: Number(value.replace(",", ".")),
                      });
                    }}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`${prefix}-price`}>{t.unitPrice}</Label>
                  <Input
                    id={`${prefix}-price`}
                    inputMode="decimal"
                    disabled={full}
                    value={inputs[`${prefix}-price`] ??
                      (current.unitPrice || "")}
                    onChange={(e) => {
                      const raw = e.target.value.replace(/[^0-9.,]/g, "");
                      setInputs((v) => ({ ...v, [`${prefix}-price`]: raw }));
                      update(original, {
                        unitPrice: Number(raw.replace(",", ".")) || 0,
                        discount: 0,
                      });
                    }}
                  />
                </div>
                <div className="space-y-2">
                  <Label>{t.ncm}</Label>
                  <Input
                    aria-label={t.ncm}
                    value={current.ncm || ""}
                    disabled
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`${prefix}-cfop`}>{t.internal}</Label>
                  <Input
                    id={`${prefix}-cfop`}
                    inputMode="numeric"
                    maxLength={4}
                    value={(draft.direction === "entrada"
                      ? current.cfopEntryInternal
                      : current.cfopExitInternal) || ""}
                    onChange={(e) =>
                      update(original, {
                        [
                          draft.direction === "entrada"
                            ? "cfopEntryInternal"
                            : "cfopExitInternal"
                        ]: e.target.value.replace(/\D/g, ""),
                      })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`${prefix}-cfop-inter`}>{t.interstate}</Label>
                  <Input
                    id={`${prefix}-cfop-inter`}
                    inputMode="numeric"
                    maxLength={4}
                    value={(draft.direction === "entrada"
                      ? current.cfopEntryInterstate
                      : current.cfopExitInterstate) || ""}
                    onChange={(e) =>
                      update(original, {
                        [
                          draft.direction === "entrada"
                            ? "cfopEntryInterstate"
                            : "cfopExitInterstate"
                        ]: e.target.value.replace(/\D/g, ""),
                      })}
                  />
                </div>
                {moves && draft.adjustment?.origin === "received" && (
                  <div className="space-y-2">
                    <Label htmlFor={`${prefix}-stock`}>{t.material}</Label>
                    <select
                      id={`${prefix}-stock`}
                      className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                      value={current.inventoryId || ""}
                      onChange={(e) =>
                        update(original, {
                          inventoryId: e.target.value || null,
                        })}
                    >
                      <option value="">{t.unlinked}</option>
                      {inventory.map((m) => (
                        <option key={m.id} value={m.id}>{m.name}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}
          </section>
        );
      })}
      {moves && (
        <p className="p-4 text-sm text-muted-foreground">{t.stockHelp}</p>
      )}
    </div>
  );
}
