import { assertEquals, assert } from 'https://deno.land/std@0.224.0/assert/mod.ts';
let handler!: (req: Request) => Promise<Response>;
const originalServe=Deno.serve;
(Deno as unknown as {serve:unknown}).serve=(fn:typeof handler)=>{handler=fn;return {};};
await import('./index.ts');(Deno as unknown as {serve:unknown}).serve=originalServe;
const originalFetch=globalThis.fetch;
Deno.env.set('SUPABASE_URL','https://backend.example.invalid');Deno.env.set('SUPABASE_SERVICE_ROLE_KEY','fictitious-local-key');
let manager=true;let subscription=true;const saved:Record<string,unknown>[]=[];
const companyId='b6020000-0000-4000-8000-000000000001';
const principalId='b6020000-0000-4000-8000-0000000000c1';
const adicionalId='b6020000-0000-4000-8000-0000000000c2';
const foreignConfigId='b6020000-0000-4000-8000-0000000000f9';
// Configs fiscais desta empresa (a de outra empresa nunca volta no filtro por company_id).
const configs:Record<string,Record<string,unknown>>={
 [principalId]:{id:principalId,company_id:companyId,is_default:true,ativo:true},
 [adicionalId]:{id:adicionalId,company_id:companyId,is_default:false,ativo:true,cnpj:'11222333000181'},
};
let existingIssuerSettings=false;const writeUrls:string[]=[];
const json=(v:unknown)=>new Response(JSON.stringify(v),{status:200,headers:{'content-type':'application/json'}});
function setup(){manager=true;subscription=true;saved.length=0;existingIssuerSettings=false;writeUrls.length=0;globalThis.fetch=((input:RequestInfo|URL,init?:RequestInit)=>{const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url);assertEquals(url.hostname,'backend.example.invalid');const name=url.pathname.split('/').at(-1);const method=init?.method??'GET';
 if(url.pathname==='/auth/v1/user')return Promise.resolve(json({id:'b6020000-0000-4000-8000-000000000011',aud:'authenticated'}));
 if(name==='profiles')return Promise.resolve(json({company_id:'b6020000-0000-4000-8000-000000000001',is_active:true}));
 if(name==='company_has_module')return Promise.resolve(json(true));
 if(name==='can_manage_system')return Promise.resolve(json(manager));
 if(name==='tenant_subscription_allows_access')return Promise.resolve(json(subscription));
 if(name==='company_fiscal_settings'){
  assertEquals(url.searchParams.get('company_id'),`eq.${companyId}`);
  const id=(url.searchParams.get('id')??'').replace(/^eq\./,'');
  return Promise.resolve(json(id?(configs[id]??null):configs[principalId]));
 }
 if(name==='company_nfe_settings'||name==='company_nfce_settings'){
  if(method==='GET')return Promise.resolve(json(existingIssuerSettings?[{company_id:companyId}]:[]));
  writeUrls.push(`${method}:${name}?${url.searchParams.toString()}`);saved.push(JSON.parse(String(init?.body)));return Promise.resolve(json({}));}
 if(name==='nfe_series'){writeUrls.push(`${method}:${name}?${url.searchParams.toString()}`);saved.push(JSON.parse(String(init?.body)));return Promise.resolve(json({id:'b6020000-0000-4000-8000-000000000031'}));}
 if(name==='fiscal_goods_carriers'){saved.push(JSON.parse(String(init?.body)));return Promise.resolve(json({id:'b6020000-0000-4000-8000-000000000021'}));}
 throw new Error('Unexpected test route');}) as typeof fetch;}
const request=(body:unknown)=>new Request('https://edge.example.invalid',{method:'POST',headers:{authorization:'Bearer fictitious-session','content-type':'application/json'},body:JSON.stringify(body)});
Deno.test('goods settings nega caixa sem administração',async()=>{setup();manager=false;try{const r=await handler(request({nfce:{}}));assertEquals(r.status,403);assertEquals(saved.length,0);}finally{globalThis.fetch=originalFetch;}});
Deno.test('goods settings falha fechado com assinatura indisponível',async()=>{setup();subscription=false;try{const r=await handler(request({nfce:{}}));assertEquals(r.status,403);assertEquals(saved.length,0);}finally{globalThis.fetch=originalFetch;}});
Deno.test('goods settings nunca libera automático por payload',async()=>{setup();try{const r=await handler(request({nfce:{afterPaymentMode:'automatic',automaticCanaryApproved:true}}));assertEquals(r.status,422);assertEquals(saved.length,0);}finally{globalThis.fetch=originalFetch;}});
Deno.test('goods settings mantém NF-e aberta e ignora próximo número e aprovações do cliente',async()=>{setup();try{const r=await handler(request({nfe:{enabled:false,series:1,nextNumber:999,productionApproved:false,homologationApproved:false},nfce:{enabled:true,uf:'RJ',series:1,afterPaymentMode:'ask',nextNumber:999,productionApproved:true,homologationApproved:true,automaticCanaryApproved:true}}));assertEquals(r.status,200);assertEquals(saved.length,2);const payload=JSON.stringify(saved);assert(!/next_number|production_approved|homologation_approved|automatic_canary_approved/.test(payload));const records=saved.flatMap(v=>Array.isArray(v)?v:[v]);const nfe=records.find(v=>'default_exit_series_id' in v);const nfce=records.find(v=>'after_payment_mode' in v);assertEquals(nfe?.enabled,true);assertEquals(nfce?.after_payment_mode,'ask');}finally{globalThis.fetch=originalFetch;}});
Deno.test('goods settings cria série com o próximo número após o último utilizado',async()=>{setup();try{const r=await handler(request({action:'upsert_series',record:{label:'NF-e principal',series:1,direction:'saida',lastNumberUsed:248,active:true}}));assertEquals(r.status,200);assertEquals(saved.length,1);assertEquals(saved[0].next_number,249);assertEquals(saved[0].series,1);assertEquals(saved[0].company_id,'b6020000-0000-4000-8000-000000000001');}finally{globalThis.fetch=originalFetch;}});
Deno.test('goods settings rejeita última numeração fora do limite da NF-e',async()=>{setup();try{const r=await handler(request({action:'upsert_series',record:{label:'NF-e inválida',series:1,direction:'saida',lastNumberUsed:999999999}}));assertEquals(r.status,422);assertEquals(saved.length,0);}finally{globalThis.fetch=originalFetch;}});
Deno.test('goods settings não altera contador ao editar uma série',async()=>{setup();try{const r=await handler(request({action:'upsert_series',record:{id:'b6020000-0000-4000-8000-000000000031',label:'NF-e principal',series:1,direction:'saida',lastNumberUsed:0,active:true}}));assertEquals(r.status,200);assertEquals(saved.length,1);assert(!('next_number' in saved[0]));}finally{globalThis.fetch=originalFetch;}});
function seriesCounterFetch(currentNext:number){const baseFetch=globalThis.fetch;globalThis.fetch=((input:RequestInfo|URL,init?:RequestInit)=>{const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url);
 if(url.pathname.endsWith('/nfe_series')&&(init?.method??'GET')==='GET')return Promise.resolve(json({next_number:currentNext}));return baseFetch(input,init);})as typeof fetch;}
const seriesEdit={id:'b6020000-0000-4000-8000-000000000031',label:'NF-e principal',series:1,direction:'saida',active:true};
Deno.test('goods settings avança o contador de uma série existente quando pedido explicitamente',async()=>{setup();seriesCounterFetch(264);try{const r=await handler(request({action:'upsert_series',record:{...seriesEdit,advanceLastNumberUsed:310}}));assertEquals(r.status,200);assertEquals(saved.length,1);assertEquals(saved[0].next_number,311);}finally{globalThis.fetch=originalFetch;}});
Deno.test('goods settings nunca recua o contador de uma série',async()=>{setup();seriesCounterFetch(264);try{const r=await handler(request({action:'upsert_series',record:{...seriesEdit,advanceLastNumberUsed:200}}));assertEquals(r.status,409);assertEquals((await r.json()).error,'series_number_backwards');assertEquals(saved.length,0);}finally{globalThis.fetch=originalFetch;}});
Deno.test('goods settings mantém o contador quando o número informado já é o atual',async()=>{setup();seriesCounterFetch(264);try{const r=await handler(request({action:'upsert_series',record:{...seriesEdit,advanceLastNumberUsed:263}}));assertEquals(r.status,200);assertEquals(saved.length,1);assert(!('next_number' in saved[0]));}finally{globalThis.fetch=originalFetch;}});
Deno.test('goods settings rejeita CPF ou CNPJ de transportadora com dígito inválido',async()=>{setup();try{const r=await handler(request({action:'upsert_carrier',record:{name:'Transportadora inválida',document:'11.111.111/1111-11'}}));assertEquals(r.status,422);assertEquals(saved.length,0);}finally{globalThis.fetch=originalFetch;}});
Deno.test('goods settings preserva inscrição estadual alfanumérica da transportadora',async()=>{setup();try{const r=await handler(request({action:'upsert_carrier',record:{name:'Transportadora teste',document:'529.982.247-25',stateRegistration:'p-01100424.3/002',complement:'Galpão 2',neighborhood:'Centro'}}));assertEquals(r.status,200);assertEquals(saved.length,1);assertEquals(saved[0].state_registration,'P-01100424.3/002');assertEquals(saved[0].complement,'Galpão 2');assertEquals(saved[0].neighborhood,'Centro');}finally{globalThis.fetch=originalFetch;}});
Deno.test('goods settings grava a aparência do DANFE e trata valor desconhecido como padrão',async()=>{
 for(const [sent,expected] of [['clara','clara'],['padrao','padrao'],['neon','padrao'],[undefined,'padrao']] as const){
  setup();
  try{const r=await handler(request({nfe:{enabled:true,series:1,danfeAppearance:sent},nfce:{enabled:false,series:1}}));assertEquals(r.status,200);
   const records=saved.flatMap(v=>Array.isArray(v)?v:[v]);const nfe=records.find(v=>'default_exit_series_id' in v);assertEquals(nfe?.danfe_appearance,expected);
  }finally{globalThis.fetch=originalFetch;}
 }
});

// ---- Múltiplas configurações fiscais (emitente) --------------------------------
Deno.test('goods settings sem fiscal_config_id grava a linha da principal sem upsert por empresa',async()=>{setup();try{const r=await handler(request({nfe:{series:1},nfce:{enabled:false,series:1}}));assertEquals(r.status,200);
 assertEquals(writeUrls.length,2);assert(writeUrls.every(u=>u.startsWith('POST:')&&!u.includes('on_conflict')));
 for(const row of saved){assertEquals(row.company_id,companyId);assertEquals(row.fiscal_config_id,principalId);}
}finally{globalThis.fetch=originalFetch;}});
Deno.test('goods settings atualiza só a linha do emitente adicional quando ela existe',async()=>{setup();existingIssuerSettings=true;try{const r=await handler(request({fiscal_config_id:adicionalId,nfe:{series:2},nfce:{enabled:false,series:2}}));assertEquals(r.status,200);
 assertEquals(writeUrls.length,2);assert(writeUrls.every(u=>u.startsWith('PATCH:')&&u.includes(`company_id=eq.${companyId}`)&&u.includes(`fiscal_config_id=eq.${adicionalId}`)));
}finally{globalThis.fetch=originalFetch;}});
Deno.test('goods settings recusa fiscal_config_id de outra empresa sem gravar nada',async()=>{setup();try{const r=await handler(request({fiscal_config_id:foreignConfigId,nfe:{series:1},nfce:{enabled:false,series:1}}));assertEquals(r.status,404);assertEquals((await r.json()).error,'fiscal_config_not_found');assertEquals(saved.length,0);}finally{globalThis.fetch=originalFetch;}});
Deno.test('goods settings cria série no emitente adicional e edita só série dele',async()=>{setup();try{
 const created=await handler(request({action:'upsert_series',fiscal_config_id:adicionalId,record:{label:'Filial',series:1,direction:'saida',lastNumberUsed:0}}));assertEquals(created.status,200);assertEquals(saved[0].fiscal_config_id,adicionalId);assertEquals(saved[0].next_number,1);
 const edited=await handler(request({action:'upsert_series',fiscal_config_id:adicionalId,record:{id:'b6020000-0000-4000-8000-000000000031',label:'Filial',series:1,direction:'saida'}}));assertEquals(edited.status,200);
 assert(writeUrls.at(-1)!.startsWith('PATCH:')&&writeUrls.at(-1)!.includes(`fiscal_config_id=eq.${adicionalId}`));assert(!('fiscal_config_id' in saved.at(-1)!));
}finally{globalThis.fetch=originalFetch;}});
