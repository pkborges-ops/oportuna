-- Depois de abrangencia_v2.sql (versão com planos), antes da aplicação.
begin;

-- Uma chamada por página de favoritos. A RPC de detalhe exige dono,
-- visibilidade do histórico e desbloqueio, sem consumir cota.
create or replace function public.aderencia_favoritos_v2(p_perfil_id uuid)
returns table(oportunidade_id uuid, resultado jsonb)
language sql stable security invoker set search_path=pg_catalog as $$
  select f.oportunidade_id, public.calcular_match_oportunidade_v1(p_perfil_id,f.oportunidade_id)
  from public.oportunidades_favoritos f where f.usuario_id=auth.uid()
$$;
revoke all on function public.aderencia_favoritos_v2(uuid) from public,anon;
grant execute on function public.aderencia_favoritos_v2(uuid) to authenticated;

-- O servidor valida o plano e a frequência antes da chamada.
create or replace function public.aderencia_alerta_v2(p_usuario_id uuid,p_alerta_id uuid,p_perfil_id uuid)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare
  perfil jsonb; abrangencia text[]; minimo integer; preparado record; resposta jsonb;
begin
  select public.matching_preparar_v1(p.palavras_chave,p.segmento,p.uf),p.ufs_interesse,a.score_minimo
    into strict perfil,abrangencia,minimo
    from public.alertas_perfis a join public.perfis_empresa p on p.id=a.perfil_id and p.usuario_id=a.usuario_id
    where a.id=p_alerta_id and a.usuario_id=p_usuario_id and p.id=p_perfil_id;
  select * into strict preparado from public.matching_preparar_score_v1(perfil);

  with avaliadas as materialized (
    select o.id,o.data_publicacao,public.matching_score_v1(preparado.palavras,preparado.segmento,
      preparado.uf,preparado.uf_valida,o.matching_tokens,o.uf) as nota
    from public.oportunidades_editais o
    where o.status='aberta' and (cardinality(abrangencia)=0 or o.uf=any(abrangencia))
      and (o.participacao_prazo_limite is null or o.participacao_prazo_limite>statement_timestamp())
  ), elegiveis as materialized (
    select a.*,exists(select 1 from public.alertas_envios e where e.usuario_id=p_usuario_id
      and e.perfil_id=p_perfil_id and e.oportunidade_id=a.id) as enviada
    from avaliadas a where a.nota>=minimo and a.nota>0
  ), lote as (
    select * from elegiveis where not enviada
    order by nota desc,data_publicacao desc nulls last,id limit 20
  )
  select jsonb_build_object(
    'consideradas',(select count(*) from elegiveis),
    'duplicadas',(select count(*) from elegiveis where enviada),
    'pendentes',coalesce(jsonb_agg(jsonb_build_object(
      'id',o.id,'titulo',o.titulo,'orgao',o.orgao,
      'resultado',public.matching_calcular_v1(perfil,o.matching_tokens,o.uf),
      'participacao_portal',o.participacao_portal,'participacao_url',o.participacao_url,
      'participacao_forma',o.participacao_forma,'participacao_prazo_limite',o.participacao_prazo_limite,
      'participacao_observacoes',o.participacao_observacoes)
      order by l.nota desc,l.data_publicacao desc nulls last,l.id),'[]'::jsonb))
  into resposta from lote l join public.oportunidades_editais o on o.id=l.id;
  return resposta;
end;
$$;
revoke all on function public.aderencia_alerta_v2(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.aderencia_alerta_v2(uuid,uuid,uuid) to service_role;
commit;
