create schema licipa_ops;
revoke all on schema licipa_ops from public,anon,authenticated;
create table licipa_ops.incidentes(id bigint generated always as identity primary key, motivo text not null, nivel text not null, quantidade bigint not null, inicio timestamptz not null default now(), ultima_leitura timestamptz not null default now(), resolvido timestamptz);
create unique index pncp_incidente_aberto on licipa_ops.incidentes(motivo) where resolvido is null;
alter table licipa_ops.incidentes enable row level security;
create view licipa_ops.sinais with (security_invoker=true) as
with tempo as (select now() at time zone 'America/Sao_Paulo' local_br), sinais(motivo,nivel,n) as (
select 'Agendador sem sucesso por 2 min','critico',1::bigint where not exists(select 1 from cron.job j join cron.job_run_details r using(jobid) where j.jobname='licipa-publicacoes-v2' and j.active and r.status='succeeded' and r.start_time>=now()-interval '2 minutes')
union all select 'Controle pausado ou ausente','critico',1 where not exists(select 1 from public.pncp_controle_v2 where id=1 and pausado=false)
union all select 'Reserva vencida ha mais de 2 min','critico',count(*) from public.pncp_controle_v2 where ultimo_http is not null and ocupado_ate<now()-interval '2 minutes'
union all select 'Lotes com 3 ou mais falhas consecutivas','alerta',count(*) from public.pncp_fila_v2 where prioridade>0 and erro is not null and falhas>=3
union all select 'Lotes com erro aguardando nova tentativa ha mais de 30 min','alerta',count(*) from public.pncp_fila_v2 where prioridade>0 and erro is not null and requisicao_id is null and proxima<now()-interval '30 minutes'
union all select 'Modalidades sem processamento de publicacoes ha 15 min','critico',count(*) from tempo cross join unnest(array[4,6,8,12]) m where local_br::time>=time '00:15' and not exists(select 1 from public.pncp_fila_v2 f where f.fonte='publicacao' and f.prioridade=1 and f.dia=local_br::date and f.modalidade=m and f.processado>=now()-interval '15 minutes')
union all select 'Sem publicacoes recentes observadas em horario comercial','aviso',1 from tempo where extract(isodow from local_br)<=5 and local_br::time between time '10:00' and time '18:00' and not exists(select 1 from public.pncp_tempos_v1 where publicado between now()-interval '2 hours' and now())
union all select 'Editais recentes acima de 30 min','alerta',count(*) from public.pncp_latencia_v1 where publicado>=greatest(timestamptz '2026-12-23 16:34:56+00', now()-interval '90 minutes') and faixa in ('atrasado','ausente_atrasado')
union all select 'Correcoes com pendencias apos 3 tentativas','alerta',count(*) from (select h.dia,h.uf,h.modalidade,h.pagina,x.codigo from public.pncp_correcoes_v2 h cross join lateral unnest(h.pendentes) x(codigo) where h.erro is null and not exists(select 1 from public.oportunidades_editais e where e.codigo=x.codigo) group by 1,2,3,4,5 having count(*)>=3) pend
) select * from sinais where n>0;
create function licipa_ops.monitorar() returns void language plpgsql security invoker set search_path='' as $fn$
begin
 if not pg_try_advisory_xact_lock(72850291) then return; end if;
 with atuais as materialized (select * from licipa_ops.sinais), fechados as (
 update licipa_ops.incidentes i set resolvido=now() where i.resolvido is null and not exists(select 1 from atuais a where a.motivo=i.motivo))
 insert into licipa_ops.incidentes(motivo,nivel,quantidade) select motivo,nivel,n from atuais
 on conflict(motivo) where resolvido is null do update set ultima_leitura=now(),quantidade=excluded.quantidade,nivel=excluded.nivel;
end $fn$;
revoke all on all tables in schema licipa_ops from public,anon,authenticated;
revoke all on function licipa_ops.monitorar() from public,anon,authenticated;
select licipa_ops.monitorar(); select cron.schedule('licipa-monitor-pncp-v1','*/5 * * * *','select licipa_ops.monitorar()');