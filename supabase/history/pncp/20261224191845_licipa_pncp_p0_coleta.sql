set local lock_timeout='3s';
-- Manter as reservas e o limite global de requisições. Revisitar a página final
-- de hoje em 2 min e iniciar nova varredura depois de 10 min.
do $patch$
declare
 src text := pg_get_functiondef('public.pncp_publicacoes_tick_v2()'::regprocedure);
 a text := $s$then now()+interval '4 minutes' when fim$s$;
 b text := $s$f.inicio_ciclo<now()-interval '15 minutes'$s$;
begin
 if position(a in src)=0 or position(b in src)=0 then raise exception 'revisar versão do tick'; end if;
 execute replace(replace(src,a,$s$then now()+interval '2 minutes' when fim$s$),b,
 $s$f.inicio_ciclo<now()-case when f.fonte='publicacao' and f.dia=hoje then interval '10 minutes' else interval '15 minutes' end$s$);
end $patch$;
-- Reprocessar apenas lotes nacionais sem requisição ativa. O reparo normal
-- insere ausentes após a conferência completa, sem apagar oportunidades.
update public.pncp_fila_v2 set pagina=1,inicio_ciclo=null,concluido=null,proxima=now()
where modalidade=8 and uf='' and requisicao_id is null and concluido is not null
and ((fonte='conferencia' and prioridade=3 and dia between '2026-12-14' and '2026-12-23')
or (fonte='publicacao' and prioridade=1 and dia='2026-12-24'));