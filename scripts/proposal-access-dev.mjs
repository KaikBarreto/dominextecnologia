/** Ponte local das mesmas Functions de produção; segredos ficam no processo Vite. */
import { handleProposalPage, handleProposalAccess } from '../functions/_lib/proposal-access.js';
export function proposalAccessDev() {
  return { name: 'proposal-access-dev', config() { return { server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.dev.vars', '**/.dev.vars.*'] } } }; }, configureServer(server) {
    const env={};
    server.middlewares.use(async (req,res,next)=>{
      const url=new URL(req.url||'/',`http://${req.headers.host||'localhost'}`);
      if(!/^\/proposta\/?$/.test(url.pathname)&&url.pathname!=='/api/proposal-access')return next();
      try{
        const chunks=[];let length=0;if(!['GET','HEAD'].includes(req.method)){for await(const chunk of req){length+=chunk.length;if(length>32768){res.statusCode=413;res.end();return;}chunks.push(chunk);}}
        const request=new Request(url,{method:req.method,headers:req.headers,...(chunks.length?{body:Buffer.concat(chunks)}:{})});
        if(url.pathname!=='/api/proposal-access'){
          let pass=false;const result=await handleProposalPage({request,env,next:()=>{pass=true;return new Response(null);}});
          if(pass){for(const [name,value]of result.headers)res.setHeader(name,value);return next();}await write(result);return;
        }
        await write(await handleProposalAccess({request,env}));
      }catch{res.statusCode=503;res.setHeader('Cache-Control','no-store');res.end('Acesso temporariamente indisponível.');}
      async function write(response){res.statusCode=response.status;for(const [name,value]of response.headers)res.setHeader(name,value);res.end(req.method==='HEAD'?undefined:Buffer.from(await response.arrayBuffer()));}
    });
  }};
}
