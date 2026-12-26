create or replace function public.pncp_publicacoes_tick_v2() returns void language plpgsql security invoker set search_path='' as $$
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
   if not found then
 if ctrl.ocupado_ate>now() then return; end if;
 update public.pncp_controle_v2 set ultimo_http=null,ticket=null,expira=null,ocupado_ate=null where id=1;
 return;
 end if;
   select * into resp from net._http_response where id=ctrl.ultimo_http;
   if not found and ctrl.ocupado_ate>now() then return; end if;
   if resp.status_code in (200,429,502) then
     begin j:=resp.content::jsonb; exception when invalid_text_representation then j:=null; end;
   end if;
   if resp.status_code=200 and (j->>'totalPaginas') ~ '^[0-9]{1,8}$' and (j->>'gravadas') ~ '^[0-9]{1,3}$' and coalesce(j->>'consultadas','0') ~ '^[0-9]{1,3}$' then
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
     if resp.status_code=429 or j->>'pncp'='429' then
       update public.pncp_controle_v2 set ultimo_http=null,ticket=null,expira=null,ocupado_ate=now()+interval '1 minute'*least(15,2^least(f.falhas,4)) where id=1;
       return;
     end if;
   end if;
   update public.pncp_controle_v2 set ultimo_http=null,ticket=null,expira=null,ocupado_ate=null where id=1;
 elsif ctrl.expira>now() or ctrl.ocupado_ate>now() then return;
 end if;

 update public.pncp_fila_v2 set requisicao_id=null,erro='Reserva órfã',falhas=falhas+1,proxima=now()
 where requisicao_id is not null and fonte in ('publicacao','atualizacao') and uf='' and prioridade in (1,2);
 insert into public.pncp_fila_v2(fonte,dia,modalidade,uf,prioridade)
 select origem,hoje-i,m,'',1 from generate_series(0,least(7,hoje-date '2026-12-23')) i cross join unnest(array[6,4,8,12]) m cross join unnest(array['publicacao','atualizacao']) origem
 on conflict do nothing;
 select * into f from public.pncp_fila_v2
 where fonte in ('publicacao','atualizacao') and uf='' and requisicao_id is null and proxima<=now()
 and ((prioridade=2 and dia<hoje and concluido is null)
 or (prioridade=1 and dia<=hoje
 and (dia=hoje or concluido is null or concluido < ((dia+1)::timestamp at time zone 'America/Sao_Paulo')+interval '15 minutes')))
 order by case when prioridade=2 and mod(floor(extract(epoch from now())/30)::bigint,4)=0 then 0 else prioridade end, (dia=date '2026-12-15') desc, proxima, modalidade=6 desc, modalidade for update skip locked limit 1;
 if not found then return; end if;
 -- Reconsulta a última página e refaz a varredura periodicamente.
 if f.concluido is not null and ((f.fonte='atualizacao' or f.inicio_ciclo<now()-interval '2 hours') or
   (f.dia<hoje and f.inicio_ciclo<(hoje::timestamp at time zone 'America/Sao_Paulo'))) then
   f.pagina:=1; f.inicio_ciclo:=null;
 end if;
 begin
 select decrypted_secret into strict chave from vault.decrypted_secrets where name='licipa_pncp_anon';
 token:=gen_random_uuid();
 rid:=net.http_post(url:='https://ymqhreyzxfilbvkekvoo.supabase.co/functions/v1/pncp-gravar-pagina',
 headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||chave,'x-pncp-ticket',token),
 body:=jsonb_build_object('fonte',f.fonte,'dia',to_char(f.dia,'YYYYMMDD'),'modalidade',f.modalidade,'pagina',f.pagina),
 timeout_milliseconds:=35000);
 update public.pncp_fila_v2 set requisicao_id=rid,pagina=f.pagina,inicio_ciclo=coalesce(f.inicio_ciclo,now()),concluido=null
 where fonte=f.fonte and dia=f.dia and modalidade=f.modalidade and uf=f.uf;
 update public.pncp_controle_v2 set ticket=token,expira=now()+interval '45 seconds',
 ocupado_ate=now()+interval '60 seconds',ultimo_http=rid where id=1;
 exception when others then
   update public.pncp_fila_v2 set erro='Envio SQL '||sqlstate, falhas=falhas+1,
    proxima=now()+interval '1 minute'*least(15,2^least(falhas,4))
   where fonte=f.fonte and dia=f.dia and modalidade=f.modalidade and uf=f.uf;
 end;
end $$;