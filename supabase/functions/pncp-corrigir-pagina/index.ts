import { createClient } from "npm:@supabase/supabase-js@2.106.1";
import { prepararCorrecao, aceitarContratacaoPncp } from "./pagina.mjs";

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
  if(p.fonte!=="correcao" || !Array.isArray(p.alvos) || !p.alvos.length || p.alvos.length>50)
    return new Response(null,{status:400});
  const ids=new Set<string>(p.alvos);
  const atualizacao=false;
  const params = new URLSearchParams({dataInicial:String(p.dia),dataFinal:String(p.dia),
    codigoModalidadeContratacao:String(p.modalidade),pagina:String(p.pagina),tamanhoPagina:"50"});
  if(p.uf) params.set("uf",p.uf);
  try {
    const r = await fetch("https://pncp.gov.br/api/consulta/v1/contratacoes/"+(atualizacao ? "atualizacao" : "publicacao")+"?"+params,
      {headers:{Accept:"application/json"},signal:AbortSignal.timeout(50000)});
    if(r.status===204) return Response.json({erro:"sem dados"},{status:502});
    if(!r.ok) return Response.json({pncp:r.status,detalhe:r.status===400?(await r.text()).slice(0,250):undefined},{status:502});
    const x=await r.json();
    if(!Array.isArray(x.data) || !x.data.length || !Number.isInteger(x.totalPaginas) || x.totalPaginas<p.pagina)
      return Response.json({erro:"pagina inconsistente"},{status:502});
    const itens=x.data.filter((c:any)=>ids.has(c.numeroControlePNCP?.trim()) && aceitarContratacaoPncp(c));
    if(itens.some((c:any)=>c.modalidadeId!==p.modalidade || c.dataPublicacaoPncp?.slice(0,10).replaceAll("-","")!==p.dia || (p.uf && c.unidadeOrgao?.ufSigla!==p.uf))) throw new Error("escopo");
    EdgeRuntime.waitUntil(medir(db,itens,p));
    const inseridos=await prepararCorrecao(db,itens,p.modalidade);
    return Response.json({inseridos,consultadas:x.data.length,gravadas:inseridos.length,totalPaginas:x.totalPaginas});
  }catch(e){return Response.json({erro:e instanceof Error ? e.name:"falha"},{status:500});}
});
function horario(valor: unknown) {
  if(typeof valor!=="string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?$/i.test(valor)) return null;
  const ms=Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(valor)?valor:valor+"-03:00");
  return Number.isFinite(ms)?new Date(ms).toISOString():null;
}
async function medir(db:any,itens:any[],p:any){
  try{
    const registros=new Map();
    for(const c of itens){
      const publicado=horario(c.dataPublicacaoPncp);
      const codigo=c.numeroControlePNCP?.trim();
      if(publicado && codigo && c.modalidadeId===p.modalidade && aceitarContratacaoPncp(c))
        registros.set(codigo,{codigo,publicado,modalidade:p.modalidade,fonte:p.fonte});
    }
    if(!registros.size) return;
    const {error}=await db.from("pncp_tempos_v1").upsert([...registros.values()],{onConflict:"codigo",ignoreDuplicates:true}).abortSignal(AbortSignal.timeout(4000));
    if(error) console.error("pncp_tempos_v1",error.code);
  }catch{console.error("pncp_tempos_v1 falhou");}
}
