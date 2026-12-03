// Chamado apenas com tenant derivado no servidor, nunca do corpo público.
export async function cleanupFormAttachments(client: any, companyId: string) {
 const cutoff=new Date(Date.now()-24*60*60*1000).toISOString();
 const {data:stale}=await client.from("form_attachments").select("id").eq("company_id",companyId).is("submission_id",null).lt("created_at",cutoff).limit(20);
 if(stale?.length)await client.from("form_attachments").delete().in("id",stale.map((x:any)=>x.id)).is("submission_id",null);
 for(let page=0;page<5;page++){
  const {data,error}=await client.from("form_attachment_cleanup").select("id,storage_path").eq("company_id",companyId).order("created_at").limit(20);
  if(error||!data?.length)return;
  const paths=data.map((x:any)=>x.storage_path).filter((p:string)=>p.startsWith(companyId+"/")&&!p.includes(".."));
  if(paths.length!==data.length)return;
  const removed=await client.storage.from("form-attachments").remove(paths);if(removed.error)return;
  await client.from("form_attachment_cleanup").delete().in("id",data.map((x:any)=>x.id));
  if(data.length<20)return;
 }
}
