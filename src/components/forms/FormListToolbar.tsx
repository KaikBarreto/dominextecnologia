import { ArrowUpDown, ListFilter } from "lucide-react";
import { SearchField, SearchFieldAction } from "@/components/ui/search-field-actions";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuCheckboxItem } from "@/components/ui/dropdown-menu";

type Choice = { value: string; label: string };
export function FormListToolbar({ search, onSearch, placeholder, ariaLabel, status, onStatus, statuses, sort, onSort, sorts, unread, onUnread, edited, onEdited, text = value => value }: {
 ariaLabel?: string; search: string; onSearch: (value: string) => void; placeholder: string;
 status: string; onStatus: (value: string) => void; statuses: Choice[];
 sort: string; onSort: (value: string) => void; sorts: Choice[];
 unread?: boolean; onUnread?: (value: boolean) => void;
 edited?: boolean; onEdited?: (value: boolean) => void; text?: (value: string) => string;
}) {
 const count = Number(!!status) + Number(!!unread) + Number(!!edited);
 return <SearchField aria-label={text(ariaLabel ?? placeholder)} placeholder={text(placeholder)} value={search} onChange={event => onSearch(event.target.value)} className="h-11" actions={<>
  <DropdownMenu><DropdownMenuTrigger asChild><SearchFieldAction icon={ListFilter} label={text("Filtros")} activeCount={count} /></DropdownMenuTrigger><DropdownMenuContent align="end" className="partner-forms-surface min-w-56">
   <DropdownMenuLabel>{text("Status")}</DropdownMenuLabel><DropdownMenuRadioGroup value={status} onValueChange={onStatus}><DropdownMenuRadioItem value="">{text("Todos os status")}</DropdownMenuRadioItem>{statuses.map(item => <DropdownMenuRadioItem key={item.value} value={item.value}>{text(item.label)}</DropdownMenuRadioItem>)}</DropdownMenuRadioGroup>
   {(onUnread || onEdited) && <DropdownMenuSeparator />}
   {onUnread && <DropdownMenuCheckboxItem checked={unread} onCheckedChange={value => onUnread(value === true)}>{text("Não vistas")}</DropdownMenuCheckboxItem>}
   {onEdited && <DropdownMenuCheckboxItem checked={edited} onCheckedChange={value => onEdited(value === true)}>{text("Somente editadas")}</DropdownMenuCheckboxItem>}
  </DropdownMenuContent></DropdownMenu>
  <DropdownMenu><DropdownMenuTrigger asChild><SearchFieldAction icon={ArrowUpDown} label={text("Ordenar")} activeCount={sort !== "newest" ? 1 : 0} /></DropdownMenuTrigger><DropdownMenuContent align="end" className="partner-forms-surface min-w-56"><DropdownMenuLabel>{text("Ordenar por")}</DropdownMenuLabel><DropdownMenuRadioGroup value={sort} onValueChange={onSort}>{sorts.map(item => <DropdownMenuRadioItem key={item.value} value={item.value}>{text(item.label)}</DropdownMenuRadioItem>)}</DropdownMenuRadioGroup></DropdownMenuContent></DropdownMenu>
 </>} />;
}
export const formSorts = [{ value: "newest", label: "Mais recentes" }, { value: "oldest", label: "Mais antigos" }, { value: "name", label: "Nome (A–Z)" }];
export const formStatuses = [{ value: "active", label: "Ativados" }, { value: "paused", label: "Pausados" }];
export const responseSorts = [{ value: "newest", label: "Mais recentes" }, { value: "oldest", label: "Mais antigos" }, { value: "edited", label: "Últimas alterações" }];
