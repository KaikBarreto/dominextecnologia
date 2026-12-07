import type { LucideIcon } from 'lucide-react';
import {
  BadgeCheck,
  CalendarRange,
  ClipboardCheck,
  Clock3,
  Download,
  FileCheck2,
  FilePlus2,
  GitCompareArrows,
  Link2,
  ListChecks,
  RefreshCw,
  ScanSearch,
  Send,
  Settings2,
  ShoppingCart,
} from 'lucide-react';

import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';

export type FiscalGuideContext = 'nfe' | 'nfce' | 'nfse' | 'received' | 'inventory';

const CONTEXT_ICONS: Record<FiscalGuideContext, LucideIcon[]> = {
  nfe: [FilePlus2, ClipboardCheck, Send, Download],
  nfce: [Settings2, ShoppingCart, Send, FileCheck2],
  nfse: [FilePlus2, ListChecks, Clock3, Download],
  received: [RefreshCw, ScanSearch, BadgeCheck, Link2],
  inventory: [CalendarRange, ScanSearch, GitCompareArrows, ClipboardCheck],
};

interface FiscalOperationGuideProps {
  context: FiscalGuideContext;
}

export function FiscalOperationGuide({ context }: FiscalOperationGuideProps) {
  const { locale } = useAppLocaleContext();
  const copy = MESSAGES[locale].app.nfse.experience.guide;
  const contextCopy = copy.contexts[context];
  const icons = CONTEXT_ICONS[context];

  return (
    <Accordion type="single" collapsible className="rounded-xl border bg-card px-4">
      <AccordionItem value="fiscal-operation-guide" className="border-0">
        <AccordionTrigger className="gap-3 py-3.5 text-left hover:no-underline">
          <span className="min-w-0">
            <span className="block text-sm font-semibold">{copy.title}</span>
            <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
              {contextCopy.summary}
            </span>
          </span>
        </AccordionTrigger>
        <AccordionContent className="border-t pt-4">
          <div className="hidden items-start gap-2 md:flex">
            {contextCopy.steps.map((step, index) => {
              const Icon = icons[index];
              return (
                <div key={step.title} className="relative flex min-w-0 flex-1 flex-col items-center text-center">
                  {index < contextCopy.steps.length - 1 && (
                    <div className="absolute left-[calc(50%+20px)] right-[calc(-50%+20px)] top-5 h-px bg-border" />
                  )}
                  <span className="relative z-10 mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="mb-1 text-xs font-semibold text-primary">
                    {copy.stepLabel.replace('{number}', String(index + 1))}
                  </span>
                  <span className="text-sm font-medium text-foreground">{step.title}</span>
                  <span className="mt-1 max-w-48 text-xs leading-relaxed text-muted-foreground">
                    {step.description}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="flex flex-col md:hidden">
            {contextCopy.steps.map((step, index) => {
              const Icon = icons[index];
              return (
                <div key={step.title} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
                      <Icon className="h-4 w-4" />
                    </span>
                    {index < contextCopy.steps.length - 1 && (
                      <span className="min-h-5 w-px flex-1 bg-border" />
                    )}
                  </div>
                  <div className="pb-4 pt-0.5">
                    <span className="text-xs font-semibold text-primary">
                      {copy.stepLabel.replace('{number}', String(index + 1))}
                    </span>
                    <span className="block text-sm font-medium text-foreground">{step.title}</span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                      {step.description}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
