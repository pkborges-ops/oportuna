create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
alter table public.pncp_fila_v2
 add column requisicao_id bigint,
 add column proxima timestamptz not null default now(),
 add column inicio_ciclo timestamptz,
 add column falhas integer not null default 0;
