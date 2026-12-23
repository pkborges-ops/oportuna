-- Homologação. A versão rápida deve manter a normalização de referência.
do $teste$
begin
  if exists (
    select 1 from (
      select chr(n)||'X' v from generate_series(1,255) n
      union all select unnest(array['“’×–—”…• ·','ÁÀãâäéèêëíìîïóòõôöúùûüçñýÿ','ΣΣÇ'])
      union all (select titulo from public.oportunidades_editais order by id limit 300)
    ) amostra
    where public.matching_normalizar_latino_v2(v) is distinct from public.matching_normalizar_v1(v)
  ) then raise exception 'Normalização V2 divergente'; end if;
end;
$teste$;
