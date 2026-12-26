create table public.pncp_tempos_v1(codigo text primary key, publicado timestamptz not null, modalidade integer not null check(modalidade in (4,6,8,12)), observado timestamptz not null default now(), fonte text not null);
alter table public.pncp_tempos_v1 enable row level security;
revoke all on public.pncp_tempos_v1 from public,anon,authenticated;
grant select,insert on public.pncp_tempos_v1 to service_role;
create index pncp_tempos_publicado_v1 on public.pncp_tempos_v1(publicado);
create view public.pncp_latencia_v1 with (security_invoker=true) as
select t.codigo,t.modalidade,t.publicado,t.observado,t.fonte,e.criado_em as chegada,
(t.publicado at time zone 'America/Sao_Paulo')::date as dia,
extract(epoch from (e.criado_em-t.publicado))/60 as minutos,
case when t.publicado>now() or e.criado_em<t.publicado then 'inconsistente'
when e.criado_em is null then case when now()-t.publicado>interval '30 minutes' then 'ausente_atrasado' else 'aguardando' end
when e.criado_em<=t.publicado+interval '15 minutes' then 'ate15'
when e.criado_em<=t.publicado+interval '30 minutes' then 'ate30'
else 'atrasado' end faixa
from public.pncp_tempos_v1 t left join public.oportunidades_editais e on e.codigo=t.codigo and e.origem='PNCP';
revoke all on public.pncp_latencia_v1 from public,anon,authenticated;