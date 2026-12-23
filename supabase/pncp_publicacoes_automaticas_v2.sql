-- Produção Licipa. Pré-requisitos: tabelas v2, função pncp-gravar-pagina,
-- chave pública anon JWT no Vault como licipa_pncp_anon. Aplicar uma vez.
-- Pausa: update public.pncp_controle_v2 set pausado=true where id=1;
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
alter table public.pncp_fila_v2
 add column requisicao_id bigint,
 add column proxima timestamptz not null default now(),
 add column inicio_ciclo timestamptz,
 add column falhas integer not null default 0;
revoke all on net.http_request_queue, net._http_response from public,anon,authenticated;
revoke execute on all functions in schema net from public,anon,authenticated;
create or replace function public.pncp_publicacoes_tick_v2() returns void
language plpgsql security invoker set search_path='' as $$
declare
 hoje date := (now() at time zone 'America/Sao_Paulo')::date;
 ctrl public.pncp_controle_v2%rowtype;
 f public.pncp_fila_v2%rowtype;
 resp net._http_response%rowtype;
 j jsonb; fim boolean; token uuid; rid bigint; chave text;
begin
 select * into ctrl from public.pncp_controle_v2 where id=1 for update skip locked;
 if not found or ctrl.pausado then return; end if;
 if ctrl.ultimo_http is not null then
   select * into f from public.pncp_fila_v2 where requisicao_id=ctrl.ultimo_http for update;
   if not found then raise exception 'Lote PNCP sem vínculo'; end if;
   select * into resp from net._http_response where id=ctrl.ultimo_http;
   if not found and ctrl.ocupado_ate>now() then return; end if;
   if resp.status_code=200 then
     begin j:=resp.content::jsonb; exception when invalid_text_representation then j:=null; end;
   end if;
   if (j->>'totalPaginas') ~ '^[0-9]+$' and (j->>'gravadas') ~ '^[0-9]+$' then
     fim:=f.pagina >= (j->>'totalPaginas')::int;
     update public.pncp_fila_v2 set
       paginas=(j->>'totalPaginas')::int,
       pagina=case when fim then pagina else pagina+1 end,
       lidos=lidos+coalesce((j->>'consultadas')::int,0),
       aceitos=aceitos+(j->>'gravadas')::int,
       processado=now(), concluido=case when fim then now() end,
       proxima=case when fim then now()+interval '8 minutes' else now() end,
       requisicao_id=null,erro=null,falhas=0
     where requisicao_id=ctrl.ultimo_http;
   else
     update public.pncp_fila_v2 set requisicao_id=null,processado=now(),
       erro=concat('HTTP ',coalesce(resp.status_code::text,'timeout'),' ',left(resp.content,120)),
       falhas=falhas+1,proxima=now()+interval '1 minute'*least(15,2^least(falhas,4))
     where requisicao_id=ctrl.ultimo_http;
   end if;
   update public.pncp_controle_v2 set ultimo_http=null,ticket=null,expira=null,ocupado_ate=null where id=1;
 elsif ctrl.expira>now() or ctrl.ocupado_ate>now() then return;
 end if;

 insert into public.pncp_fila_v2(fonte,dia,modalidade,uf,prioridade)
 select 'publicacao',hoje,m,'',1 from unnest(array[6,4,8,12]) m
 on conflict do nothing;
 select * into f from public.pncp_fila_v2
 where fonte='publicacao' and uf='' and prioridade=1 and requisicao_id is null
 and dia between hoje-1 and hoje and proxima<=now()
 and (dia=hoje or concluido is null or concluido < ((dia+1)::timestamp at time zone 'America/Sao_Paulo')+interval '15 minutes')
 order by proxima, modalidade=6 desc, modalidade for update skip locked limit 1;
 if not found then return; end if;
 -- Reconsulta a última página e refaz a varredura periodicamente.
 if f.concluido is not null and (f.inicio_ciclo<now()-interval '2 hours' or
   (f.dia<hoje and f.inicio_ciclo<(hoje::timestamp at time zone 'America/Sao_Paulo'))) then
   f.pagina:=1; f.inicio_ciclo:=null;
 end if;
 select decrypted_secret into strict chave from vault.decrypted_secrets where name='licipa_pncp_anon';
 token:=gen_random_uuid();
 rid:=net.http_post(url:='https://ymqhreyzxfilbvkekvoo.supabase.co/functions/v1/pncp-gravar-pagina',
 headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||chave,'x-pncp-ticket',token),
 body:=jsonb_build_object('dia',to_char(f.dia,'YYYYMMDD'),'modalidade',f.modalidade,'pagina',f.pagina),
 timeout_milliseconds:=35000);
 update public.pncp_fila_v2 set requisicao_id=rid,pagina=f.pagina,inicio_ciclo=coalesce(f.inicio_ciclo,now()),concluido=null
 where fonte=f.fonte and dia=f.dia and modalidade=f.modalidade and uf=f.uf;
 update public.pncp_controle_v2 set ticket=token,expira=now()+interval '45 seconds',
 ocupado_ate=now()+interval '60 seconds',ultimo_http=rid where id=1;
end $$;
revoke all on function public.pncp_publicacoes_tick_v2() from public,anon,authenticated,service_role;
select cron.schedule('licipa-publicacoes-v2','30 seconds','select public.pncp_publicacoes_tick_v2()');
update public.pncp_controle_v2 set pausado=false where id=1;
