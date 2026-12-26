create view public.pncp_latencia_diaria_v1 with (security_invoker=true) as
with amostra as (
select *,publicado<=now()-interval '30 minutes' and faixa not in ('inconsistente','aguardando') as madura
from public.pncp_latencia_v1)
select dia,modalidade,count(*) observados,count(*) filter(where madura) avaliados,
count(*) filter(where madura and faixa='ate15') ate_15,
count(*) filter(where madura and faixa in ('ate15','ate30')) ate_30,
count(*) filter(where madura and faixa='atrasado') acima_30,
count(*) filter(where faixa='ausente_atrasado') ausentes_atrasados,
count(*) filter(where faixa='inconsistente') inconsistentes,
round(100.0*count(*) filter(where madura and faixa in ('ate15','ate30'))/nullif(count(*) filter(where madura),0),2) pct_ate_30,
round((percentile_cont(0.5) within group(order by minutos) filter(where madura))::numeric,1) mediana_min,
round(max(minutos) filter(where madura),1) max_min
from amostra group by grouping sets ((dia,modalidade),(dia));
revoke all on public.pncp_latencia_diaria_v1 from public,anon,authenticated;