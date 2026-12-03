import {createClient} from "https://esm.sh/@supabase/supabase-js@2";
import {getCorsHeaders} from "../_shared/cors.ts";
import {cleanupFormAttachments} from "../_shared/formAttachmentCleanup.ts";
Deno.serve(async req=>{
 const headers=getCorsHeaders(req);const reply=(status:number)=>new Response(JSON.stringify({success:status===200}),{status,headers:{...headers,"Content-Type":"application/json"}});
 if(req.method==="OPTIONS")return new Response(null,{headers});
 if(req.method!=="POST")return reply(405);
 const token=req.headers.get("authorization")?.replace(/^Bearer /i,"");if(!token)return reply(401);
 const client=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false}});
 const {data:auth,error}=await client.auth.getUser(token);if(error||!auth.user)return reply(401);
 const {data:profile}=await client.from("profiles").select("company_id").eq("user_id",auth.user.id).maybeSingle();if(!profile?.company_id)return reply(403);
 await cleanupFormAttachments(client,profile.company_id);return reply(200);
});
