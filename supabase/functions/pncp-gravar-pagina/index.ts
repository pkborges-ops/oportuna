import { createClient } from "npm:@supabase/supabase-js@2.106.1";
import { gravarPaginaPncp, aceitarContratacaoPncp, transformarContratacao } from "./pagina.mjs";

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
      {headers:{Accept:"application/json"},signal:AbortSignal.timeout(p.fonte==="conferencia"?50000:20000)});
    if(r.status===204) return Response.json({gravadas:0,totalPaginas:0});
    if(!r.ok) return Response.json({pncp:r.status,detalhe:r.status===400?(await r.text()).slice(0,250):undefined},{status:502});
    const x=await r.json();
    if(!Array.isArray(x.data) || !x.data.length || !Number.isInteger(x.totalPaginas) || x.totalPaginas<p.pagina)
      return Response.json({erro:"pagina inconsistente"},{status:502});
    const itens=p.codigo ? x.data.filter((c:any)=>c.numeroControlePNCP===p.codigo) : x.data;
    if(!itens.length) return Response.json({gravadas:0,totalPaginas:x.totalPaginas});
    EdgeRuntime.waitUntil(medir(db,itens,p));
    if(p.fonte==="conferencia"){
      if(itens.some((c:any)=> c.modalidadeId!==p.modalidade || c.dataPublicacaoPncp?.slice(0,10).replaceAll("-","")!==p.dia || (p.uf && c.unidadeOrgao?.ufSigla!==p.uf))) throw new Error("escopo");
      const codigos=itens.filter(aceitarContratacaoPncp).map((c:any)=>{
        if(c.modalidadeId!==p.modalidade) throw new Error("modalidade");
        const e=transformarContratacao(c); if(!e) throw new Error("edital invalido"); return e.codigo;
      });
      const {data,error}=codigos.length?await db.from("oportunidades_editais").select("codigo").eq("origem","PNCP").in("codigo",codigos).abortSignal(AbortSignal.timeout(5000)):{data:[],error:null};
      if(error) throw new Error("consulta");
      const presentes=new Set(data.map((c:any)=>c.codigo));
      return Response.json({consultadas:itens.length,gravadas:0,totalPaginas:x.totalPaginas,codigos,ausentes:codigos.filter(c=>!presentes.has(c))});
    }
    const resumo=await gravarPaginaPncp(db,itens,p.modalidade);
    return Response.json({...resumo,totalPaginas:x.totalPaginas});
  } catch(e) {
    return Response.json({erro:e instanceof Error ? e.name : "falha"},{status:500});
  }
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
