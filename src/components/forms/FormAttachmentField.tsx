import { useEffect, useRef, useState } from "react";
import { Camera, FileUp, Loader2, Paperclip, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { uploadFormAttachment } from "@/hooks/useFormInbox";
import { formExperienceText } from "@/lib/formExperienceText";
export function FormAttachmentField({ token, language, questionId, type, value, onChange, disabled, onBusyChange, id }: {
  token?: string; language?: string; questionId: string; type: string; value: unknown; onChange: (v: string) => void; disabled?: boolean; onBusyChange?: (busy: boolean) => void; id?: string;
}) {
  const t = formExperienceText(language); const input = useRef<HTMLInputElement>(null); const inFlight = useRef(false);
  const [busy,setBusy] = useState(false); const [name,setName] = useState(""); const [size,setSize] = useState(0); const [preview,setPreview] = useState(""); const [error,setError] = useState("");
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  useEffect(() => { if (!value) { setName(""); setSize(0); setPreview(""); } }, [value]);
  const upload = async (file?: File) => {
    if (!file || inFlight.current) return;
    setError("");
    const types = type === "photo" ? ["image/jpeg","image/png","image/webp"] : ["image/jpeg","image/png","image/webp","application/pdf"];
    if (!types.includes(file.type) || file.size > 5*1024*1024 || file.size === 0) { setError(t.invalidFile); if(input.current) input.current.value=""; return; }
    inFlight.current=true;setBusy(true);onBusyChange?.(true);
    try {
      const result = token ? await uploadFormAttachment(token,questionId,file) : { name:file.name,reference:`preview:${file.name}` };
      setName(result.name);setSize(file.size);setPreview(file.type.startsWith("image/") ? URL.createObjectURL(file) : "");onChange(result.reference);
    } catch(e) { setError(e instanceof Error ? e.message : t.invalidFile); }
    finally { inFlight.current=false;setBusy(false);onBusyChange?.(false);if(input.current) input.current.value=""; }
  };
  return <div className="space-y-2">
    <input ref={input} id={id} type="file" accept={type === "photo" ? "image/jpeg,image/png,image/webp" : "image/jpeg,image/png,image/webp,application/pdf"} disabled={disabled||busy} className="sr-only" onChange={e=>upload(e.target.files?.[0])}/>
    {value && <div className="flex items-center gap-3 rounded-md bg-muted/30 px-3 py-3">{preview ? <img src={preview} alt={name} className="h-16 w-16 rounded object-cover"/> : <Paperclip className="h-5 w-5 shrink-0"/>}<div className="min-w-0 flex-1"><p className="break-all text-sm font-medium">{name||t.attachment}</p>{size>0&&<p className="mt-1 text-xs text-muted-foreground">{size<1024*1024 ? `${Math.ceil(size/1024)} KB` : `${(size/1024/1024).toFixed(1)} MB`}</p>}</div><Button type="button" variant="ghost" size="icon" disabled={disabled||busy} aria-label={t.remove} onClick={()=>{onChange("");setError("");}}><X className="h-4 w-4"/></Button></div>}
    <Button type="button" variant="outline" className="min-h-12 w-full gap-2" disabled={disabled||busy} onClick={()=>input.current?.click()}>{busy?<Loader2 className="h-4 w-4 animate-spin"/>:value?<RefreshCw size={16}/>:type==="photo"?<Camera size={18}/>:<FileUp size={18}/>}<span>{value?t.replace:type==="photo"?t.photo:t.upload}</span></Button>
    <p className="text-xs text-muted-foreground">{type==="photo"?t.photoHelp:t.uploadHelp}</p>{error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
  </div>;
}
