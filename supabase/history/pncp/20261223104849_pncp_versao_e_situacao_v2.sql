alter table public.oportunidades_editais add column pncp_situacao text, add column pncp_versao timestamptz;
create function public.pncp_evitar_regressao_v2() returns trigger language plpgsql set search_path='' as $$
begin
 if old.origem='PNCP' and old.pncp_versao is not null and (new.pncp_versao is null or new.pncp_versao<old.pncp_versao) then return null; end if;
 return new;
end $$;
revoke all on function public.pncp_evitar_regressao_v2() from public,anon,authenticated;
create trigger pncp_evitar_regressao_v2 before update of pncp_versao on public.oportunidades_editais for each row execute function public.pncp_evitar_regressao_v2();
