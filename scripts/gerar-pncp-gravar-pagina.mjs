// Gerar na raiz com Node 24: node scripts/gerar-pncp-gravar-pagina.mjs
// Publicar a pasta gerada com verify_jwt=true. Requer ticket de uso único em pncp_controle_v2.
import {mkdirSync,writeFileSync} from 'node:fs';
const out='supabase/functions/pncp-gravar-pagina';
mkdirSync(out,{recursive:true});
let modulo='';
import {stripTypeScriptTypes} from 'node:module';
import {readFileSync} from 'node:fs';
const files=['lib/oportunidades/classificar-pncp','lib/oportunidades/filtrar-pncp','lib/oportunidades/normalizar-pncp','services/sincronizacao-pncp-service','services/gravar-pagina-pncp'];
for(const file of files){
 let src=readFileSync(file+'.ts','utf8').replace(/^import .*$/gm,'');
 if(file.endsWith('sincronizacao-pncp-service')) src=src.slice(src.indexOf('export function criarRepositorioPncp'),src.indexOf('export async function sincronizarOportunidadesPncp'));
 modulo+=stripTypeScriptTypes(src).replace(/ +$/gm,'')+'\n';
}
writeFileSync(out+'/pagina.mjs',modulo);
writeFileSync(out+'/index.ts',String.raw`import { createClient } from "npm:@supabase/supabase-js@2.106.1";
import { gravarPaginaPncp } from "./pagina.mjs";

Deno.serve(async req => {
  const ticket = req.headers.get("x-pncp-ticket");
  if (req.method !== "POST" || !ticket || !/^[a-f0-9-]{36}$/i.test(ticket))
    return new Response(null, {status:403});
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    {auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error} = await db.from("pncp_controle_v2").update({ticket:null,expira:null})
    .eq("id",1).eq("ticket",ticket).gt("expira",new Date().toISOString()).select("id");
  if(error) return Response.json({erro:"controle"},{status:500});
  if(data?.length !== 1) return new Response(null,{status:403});
  const p = await req.json().catch(()=>null);
  if(!p || !/^\d{8}$/.test(String(p.dia)) || !Number.isSafeInteger(p.pagina) || p.pagina<1 ||
    ![4,6,8,12].includes(p.modalidade) || (p.uf && !/^[A-Z]{2}$/.test(p.uf)))
    return new Response(null,{status:400});
  const atualizacao = p.fonte === "atualizacao";
  const params = new URLSearchParams({dataInicial:String(p.dia),dataFinal:String(p.dia),
    codigoModalidadeContratacao:String(p.modalidade),pagina:String(p.pagina),tamanhoPagina:"50"});
  if(p.uf) params.set("uf",p.uf);
  try {
    const r = await fetch("https://pncp.gov.br/api/consulta/v1/contratacoes/"+(atualizacao ? "atualizacao" : "publicacao")+"?"+params,
      {headers:{Accept:"application/json"},signal:AbortSignal.timeout(20000)});
    if(r.status===204) return Response.json({gravadas:0,totalPaginas:0});
    if(!r.ok) return Response.json({pncp:r.status,detalhe:r.status===400?(await r.text()).slice(0,250):undefined},{status:502});
    const x=await r.json();
    if(!Array.isArray(x.data) || !x.data.length || !Number.isInteger(x.totalPaginas) || x.totalPaginas<p.pagina)
      return Response.json({erro:"pagina inconsistente"},{status:502});
    const itens=p.codigo ? x.data.filter((c:any)=>c.numeroControlePNCP===p.codigo) : x.data;
    if(!itens.length) return Response.json({gravadas:0,totalPaginas:x.totalPaginas});
    const resumo=await gravarPaginaPncp(db,itens,p.modalidade);
    return Response.json({...resumo,totalPaginas:x.totalPaginas});
  } catch(e) {
    return Response.json({erro:e instanceof Error ? e.name : "falha"},{status:500});
  }
});
`);
