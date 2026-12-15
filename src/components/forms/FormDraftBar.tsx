import { Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formExperienceText } from "@/lib/formExperienceText";
export function FormDraftBar({ draft, language }: { draft: { pending: unknown; status: string; canUndo: boolean; resume: () => void; dismiss: () => void; undo: () => void }; language?: string }) {
  const t = formExperienceText(language);
  return <div className="space-y-2 py-2">{draft.pending && <div role="status" className="flex flex-wrap items-center gap-2 rounded-md bg-muted/40 p-3 text-sm"><span className="flex-1">{t.draftFound}</span><Button type="button" size="sm" onClick={draft.resume}>{t.restore}</Button><Button type="button" variant="ghost" size="sm" onClick={draft.dismiss}>{t.discard}</Button></div>}<div className="flex items-center justify-between gap-3 text-xs text-muted-foreground"><span role="status">{draft.status === "failed" ? t.draftFailed : draft.status === "saved" ? t.draftSaved : ""}</span><Button type="button" variant="ghost" size="sm" disabled={!draft.canUndo} onClick={draft.undo} className="gap-2"><Undo2 size={14}/>{t.undo}</Button></div></div>;
}
