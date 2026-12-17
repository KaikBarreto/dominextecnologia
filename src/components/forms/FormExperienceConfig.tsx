import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { normalizePresentation, type FormPresentation, type JourneyQuestion } from "@/lib/formPresentation";
import { formExperienceText } from "@/lib/formExperienceText";
export function FormExperienceConfig({ value, onChange, questions, language }: { value?: FormPresentation; onChange: (value: FormPresentation) => void; questions: JourneyQuestion[]; language?: string }) {
  const t = formExperienceText(language); const config = normalizePresentation(value);
  const change = (patch: Partial<FormPresentation>) => onChange({ ...config, ...patch });
  return <section className="space-y-5" aria-label={t.organize}>
    <div className="space-y-2"><Label htmlFor="form-presentation">{t.filling}</Label><Select value={config.mode} onValueChange={mode => change({ mode: mode as FormPresentation["mode"] })}><SelectTrigger id="form-presentation"><SelectValue /></SelectTrigger><SelectContent className="partner-forms-surface"><SelectItem value="single">{t.single}</SelectItem><SelectItem value="steps">{t.steps}</SelectItem></SelectContent></Select><p className="text-sm text-muted-foreground">{t.modeHelp}</p></div>
    <div className="flex items-start justify-between gap-4 rounded-lg border p-3"><div className="space-y-1"><Label htmlFor="form-repeat">{t.repeat}</Label><p className="text-sm text-muted-foreground">{t.repeatHelp}</p></div><Switch id="form-repeat" checked={config.repeat === true} onCheckedChange={repeat => { const { repeat: _old, ...rest } = config; onChange(repeat ? { ...rest, repeat: true } : rest); }} /></div>
    <div className="flex items-center justify-between gap-3"><h3 className="font-semibold">{t.sections}</h3><Button type="button" variant="outline" size="sm" disabled={config.sections.length >= 20} onClick={() => change({ sections: [...config.sections, { id: crypto.randomUUID(), title: `${t.section} ${config.sections.length + 1}`, questionIds: [] }] })}><Plus size={16} className="mr-2" />{t.addSection}</Button></div>
    {config.sections.map((s,i) => <div key={s.id} className="flex items-center gap-2"><span className="text-xs tabular-nums text-muted-foreground">{i+1}</span><Input aria-label={`${t.section} ${i+1}`} value={s.title} maxLength={100} onChange={e => change({ sections: config.sections.map(v => v.id === s.id ? {...v,title:e.target.value} : v) })} /><Button type="button" size="icon" variant="ghost" aria-label={t.removeSection} className="hover:bg-red-600 hover:text-white" onClick={() => change({ sections: config.sections.filter(v => v.id !== s.id) })}><Trash2 size={16}/></Button></div>)}
    {!!config.sections.length && <div className="divide-y">{questions.map(q => <div key={q.id} className="grid items-center gap-2 py-2 sm:grid-cols-[1fr_200px]"><span className="text-sm break-words">{q.label || t.untitled}</span><Select value={config.sections.find(s => s.questionIds.includes(q.id))?.id ?? "general"} onValueChange={id => change({sections:config.sections.map(s => ({...s,questionIds:[...s.questionIds.filter(v => v !== q.id),...(s.id === id ? [q.id] : [])]}))})}><SelectTrigger aria-label={`${t.section}: ${q.label}`}><SelectValue /></SelectTrigger><SelectContent className="partner-forms-surface"><SelectItem value="general">{t.general}</SelectItem>{config.sections.map(s => <SelectItem key={s.id} value={s.id}>{s.title || t.untitled}</SelectItem>)}</SelectContent></Select></div>)}</div>}
  </section>;
}
