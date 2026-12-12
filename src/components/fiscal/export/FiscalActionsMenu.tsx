import { ChevronDown, MoreHorizontal, Package, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAppLocaleContext } from '@/contexts/AppLocaleContext';
import { MESSAGES } from '@/lib/i18n/messages';
import { cn } from '@/lib/utils';

interface FiscalActionsMenuProps {
  onExport: () => void;
  onOpenSettings: () => void;
  className?: string;
}

/**
 * Botão único "Ações" do cabeçalho de Notas Fiscais, no mesmo padrão do menu
 * de Clientes e Fornecedores da EcoSistema: reúne as ações secundárias da tela
 * (exportação contábil e configurações fiscais) e deixa "Nova nota" sozinha
 * como ação principal. No celular vira só o ícone.
 */
export function FiscalActionsMenu({ onExport, onOpenSettings, className }: FiscalActionsMenuProps) {
  const { locale } = useAppLocaleContext();
  const t = MESSAGES[locale].app.fiscalExport.menu;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className={cn('h-10 w-10 gap-2 p-0 sm:w-auto sm:px-3', className)} aria-label={t.actions}>
          <MoreHorizontal className="h-4 w-4" />
          <span className="hidden sm:inline">{t.actions}</span>
          <ChevronDown className="hidden h-3.5 w-3.5 opacity-60 sm:inline" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuItem onSelect={onExport} className="flex-col items-start gap-0.5">
          <span className="flex items-center gap-2 font-medium">
            <Package className="h-4 w-4" /> {t.export}
          </span>
          <span className="pl-6 text-xs text-muted-foreground">{t.exportHint}</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onOpenSettings}>
          <Settings className="mr-2 h-4 w-4" /> {t.settings}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
