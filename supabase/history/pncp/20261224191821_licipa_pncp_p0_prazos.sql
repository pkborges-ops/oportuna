set local lock_timeout='3s';
create table licipa_ops.encerramentos_pncp (
  edital_id uuid not null, prazo timestamptz not null, encerrado_em timestamptz not null default now(),
  primary key(edital_id,prazo)
);
revoke all on licipa_ops.encerramentos_pncp from public, anon, authenticated;
alter table licipa_ops.encerramentos_pncp enable row level security;
create function licipa_ops.encerrar_pncp_vencidos() returns bigint
language sql security invoker set search_path='' as $$
 with vencidos as (
   update public.oportunidades_editais set status='encerrada'
   where origem='PNCP' and status='aberta' and participacao_prazo_limite < now()
   returning id, participacao_prazo_limite
 ), registro as (
   insert into licipa_ops.encerramentos_pncp(edital_id,prazo)
   select id,participacao_prazo_limite from vencidos on conflict do nothing
 )
 select count(*) from vencidos
$$;
revoke all on function licipa_ops.encerrar_pncp_vencidos() from public, anon, authenticated;
select licipa_ops.encerrar_pncp_vencidos();
select cron.schedule('licipa-encerrar-pncp-v1','* * * * *','select licipa_ops.encerrar_pncp_vencidos()');