-- Estrutura anterior reconstruída a partir do catálogo. Referência isolada, sem dados nem segredos.
begin;
create table public.pncp_fila_v2 (
 fonte text not null, dia date not null, modalidade integer not null, uf text not null default '',
 pagina integer not null default 1, paginas integer, total integer, lidos integer default 0,
 aceitos integer default 0, processado timestamptz, concluido timestamptz, erro text,
 prioridade integer not null, primary key(fonte,dia,modalidade,uf)
);
create table public.pncp_controle_v2 (
 id integer primary key check(id=1), ticket uuid, expira timestamptz,
 ocupado_ate timestamptz, ultimo_http bigint, pausado boolean not null default true
);
alter table public.pncp_fila_v2 enable row level security;
alter table public.pncp_controle_v2 enable row level security;
revoke all on public.pncp_fila_v2,public.pncp_controle_v2 from public,anon,authenticated;
grant all on public.pncp_fila_v2,public.pncp_controle_v2 to service_role;
insert into public.pncp_controle_v2(id) values(1);
rollback;
