import { useAppLocaleContext } from "@/contexts/AppLocaleContext";
import { goodsReformaMessages } from "@/lib/i18n/messages/app/goodsReforma";
import { useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Loader2,
  PackageCheck,
  PackageX,
} from "lucide-react";
import { toast } from "sonner";
import { ResponsiveModal } from "@/components/ui/ResponsiveModal";
import { Button } from "@/components/ui/button";
import {
  type GoodsFiscalDraft,
  useCreateGoodsAdjustment,
} from "@/hooks/useGoodsFiscal";
import { GoodsFiscalWizard } from "./GoodsFiscalWizard";

export function GoodsAdjustmentDialog(
  { sourceId, origin = "issued", onClose }: {
    sourceId: string | null;
    origin?: "issued" | "received";
    onClose: () => void;
  },
) {
  const { locale } = useAppLocaleContext();
  const t = goodsReformaMessages[locale] || goodsReformaMessages["pt-br"];
  const create = useCreateGoodsAdjustment();
  const [draft, setDraft] = useState<GoodsFiscalDraft | null>(null);
  const [choice, setChoice] = useState(origin === "received" ? "6:09" : "5:04");
  const prepare = async () => {
    try {
      const [purpose, type] = choice.split(":");
      setDraft(
        await create.mutateAsync({
          purpose: Number(purpose) as 5 | 6,
          type,
          sourceId: sourceId!,
          origin,
          onlyIbsCbs: true,
        }),
      );
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Não foi possível preparar o ajuste.",
      );
    }
  };
  const choices = origin === "received"
    ? [{
      value: "6:09",
      label: t.buyerReturn,
      description: t.buyerHelp,
      Icon: PackageX,
      color: "bg-orange-600",
    }]
    : [
      {
        value: "5:04",
        label: t.reduction,
        description: t.reductionHelp,
        Icon: ArrowDownLeft,
        color: "bg-blue-600",
      },
      {
        value: "5:03",
        label: t.fullReturn,
        description: t.fullHelp,
        Icon: PackageX,
        color: "bg-red-600",
      },
      {
        value: "5:06",
        label: t.partialReturn,
        description: t.partialHelp,
        Icon: PackageCheck,
        color: "bg-orange-600",
      },
      {
        value: "6:04",
        label: t.interest,
        description: t.interestHelp,
        Icon: ArrowUpRight,
        color: "bg-violet-600",
      },
    ];
  if (draft) {
    return (
      <GoodsFiscalWizard
        model={55}
        direction={draft.direction}
        open={!!sourceId}
        onOpenChange={(open) => {
          if (!open) {
            setDraft(null);
            onClose();
          }
        }}
        initialDraft={draft}
        onSaved={() => {
          setDraft(null);
          onClose();
        }}
      />
    );
  }
  return (
    <ResponsiveModal
      open={!!sourceId}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={t.adjustment}
      description={t.help}
      footer={
        <Button onClick={prepare} disabled={create.isPending}>
          {create.isPending &&
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {t.prepare}
        </Button>
      }
    >
      <div className="space-y-3">
        {choices.map(({ value, label, description, Icon, color }) => (
          <button
            key={value}
            aria-pressed={choice === value}
            onClick={() => setChoice(value)}
            type="button"
            className={`flex w-full items-start gap-3 rounded-lg border p-4 text-left ${
              choice === value
                ? "border-foreground bg-muted"
                : "hover:bg-muted/50"
            }`}
          >
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded text-white ${color}`}
            >
              <Icon className="h-5 w-5" />
            </span>
            <span>
              <strong className="block">{label}</strong>
              <span className="text-sm text-muted-foreground">
                {description}
              </span>
            </span>
          </button>
        ))}
        <p className="text-xs text-muted-foreground">{t.caution}</p>
      </div>
    </ResponsiveModal>
  );
}
