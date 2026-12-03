import {cleanupFormAttachments} from "../_shared/formAttachmentCleanup.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCorsHeaders } from "../_shared/cors.ts";

const reply = (req: Request, body: Record<string, unknown>, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...getCorsHeaders(req), "Content-Type": "application/json", "Cache-Control": "no-store" } });
const LIMIT = 5 * 1024 * 1024;
function detect(bytes: Uint8Array): string | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if ([137,80,78,71,13,10,26,10].every((b,i) => bytes[i] === b)) return "image/png";
  const text = new TextDecoder("ascii");
  if (text.decode(bytes.slice(0,4)) === "RIFF" && text.decode(bytes.slice(8,12)) === "WEBP") return "image/webp";
  if (text.decode(bytes.slice(0,5)) === "%PDF-" && text.decode(bytes.slice(-1024)).includes("%%EOF")) return "application/pdf";
  return null;
}
Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response(null, { headers: { ...getCorsHeaders(req), "Access-Control-Allow-Methods": "POST, OPTIONS" } });
  if (req.method !== "POST") return reply(req,{ error: "Método não permitido" }, 405);
  try {
    // Limite também no streaming: Content-Length e MIME do navegador não são confiáveis.
    const reader = req.body?.getReader();
    if (!reader || !req.headers.get("content-type")?.startsWith("multipart/form-data")) return reply(req,{ error: "Selecione um arquivo" }, 400);
    let size = 0; const chunks: Uint8Array[] = [];
    for (;;) { const part = await reader.read(); if (part.done) break; size += part.value.length; if (size > LIMIT + 16384) { await reader.cancel(); return reply(req,{ error: "Use um arquivo de até 5 MB" }, 413); } chunks.push(part.value); }
    const body = new Uint8Array(size); let offset=0; for (const c of chunks) { body.set(c,offset);offset+=c.length; }
    const form = await new Request(req.url,{method:"POST",headers:{"content-type":req.headers.get("content-type")!},body}).formData();
    const file=form.get("file"),token=form.get("token"),question=form.get("question");
    if (!(file instanceof File) || !file.size || file.size>LIMIT || typeof token!=="string" || token.length>150 || typeof question!=="string" || !/^[0-9a-f-]{36}$/i.test(question)) return reply(req,{error:"Revise o arquivo selecionado"},400);
    const bytes=new Uint8Array(await file.arrayBuffer()); const mime=detect(bytes);
    if (!mime) return reply(req,{error:"Use uma foto JPG, PNG ou WebP, ou um documento PDF válido"},400);
    const serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const client=createClient(Deno.env.get("SUPABASE_URL")!,serviceKey,{auth:{persistSession:false}});
    const ip=req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()||req.headers.get("cf-connecting-ip")||"unknown";
    const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(serviceKey+ip));
    const ipHash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
    const name=file.name.replace(/[\x00-\x1f\x7f/\\]/g,"_").slice(0,150)||"Anexo";
    const {data,error}=await client.rpc("forms_reserve_attachment",{p_token:token,p_question:question,p_name:name,p_mime:mime,p_size:file.size,p_ip_hash:ipHash});
    if(error) return reply(req,{error:error.code==="P0001"?error.message:"Não foi possível anexar. Atualize o formulário e tente novamente."},400);
    await cleanupFormAttachments(client,data.path.split("/")[0]).catch(()=>{});
    const {error:uploadError}=await client.storage.from("form-attachments").upload(data.path,bytes,{contentType:mime,upsert:false});
    if(uploadError) {
      await client.from("form_attachments").delete().eq("id",data.id);
      return reply(req,{error:"Falha ao anexar. Tente novamente."},500);
    }
    return reply(req,{reference:`form-file:${data.id}`,name,size:file.size,mime});
  } catch { return reply(req,{error:"Não foi possível anexar. Confira sua conexão e tente novamente."},400); }
});
