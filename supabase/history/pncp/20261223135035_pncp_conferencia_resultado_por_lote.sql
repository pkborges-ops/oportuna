create view public.pncp_conferencia_resultado_v2 with (security_invoker=true) as
select f.dia,f.modalidade,f.uf,f.concluido,f.paginas,
 p.n paginas_recebidas,p.ids total_pncp,p.repetidos repetidos_pncp,
 l.ids total_licipa,l.repetidos repetidos_licipa,
 array(select unnest(p.lista) intersect select unnest(l.lista)) comuns,
 array(select unnest(p.lista) except select unnest(l.lista)) somente_pncp,
 array(select unnest(l.lista) except select unnest(p.lista)) somente_licipa
from public.pncp_fila_v2 f
cross join lateral (
 select count(distinct a.pagina) n,count(distinct z.id) ids,count(z.id)-count(distinct z.id) repetidos,
 array_agg(distinct z.id) filter(where z.id is not null) lista, min(a.total_paginas) mi,max(a.total_paginas) ma,min(a.pagina) primeira,max(a.pagina) ultima
 from public.pncp_conferencia_paginas a left join lateral jsonb_array_elements_text(a.codigos) z(id) on true
 where (a.dia,a.modalidade,a.uf)=(f.dia,f.modalidade,f.uf)
) p
cross join lateral (
 select count(distinct e.codigo) ids,count(*)-count(distinct e.codigo) repetidos,array_agg(distinct e.codigo) lista
 from public.oportunidades_editais e where e.origem='PNCP' and e.data_publicacao=f.dia
 and (f.uf='' or f.uf=e.uf) and case e.modalidade when 'Pregão - Eletrônico' then 6 when 'Concorrência - Eletrônica' then 4 when 'Credenciamento' then 12 when 'Dispensa' then 8 when 'Dispensa de Licitação' then 8 end=f.modalidade
) l
where f.fonte='conferencia' and f.concluido is not null and p.mi=f.paginas and p.ma=f.paginas and p.primeira=1 and p.ultima=greatest(1,f.paginas) and p.n=p.ultima;
revoke all on public.pncp_conferencia_resultado_v2 from public,anon,authenticated;