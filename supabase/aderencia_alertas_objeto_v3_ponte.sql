-- Ponte operacional aplicada em homologação e produção. Requer matching_tokens_objeto_v3(text).
-- Evita reescrever toda a tabela durante a operação do PNCP. Após a migração
-- definitiva de matching_tokens, reaplicar aderencia_alertas_v2.sql para
-- usar a coluna calculada e eliminar a pré-seleção temporária.
CREATE OR REPLACE FUNCTION public.aderencia_alerta_v2(p_usuario_id uuid, p_alerta_id uuid, p_perfil_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare
  perfil jsonb; abrangencia text[]; minimo integer; preparado record; resposta jsonb;
begin
  select public.matching_preparar_v1(p.palavras_chave,p.segmento,p.uf),p.ufs_interesse,a.score_minimo
    into strict perfil,abrangencia,minimo
    from public.alertas_perfis a join public.perfis_empresa p on p.id=a.perfil_id and p.usuario_id=a.usuario_id
    where a.id=p_alerta_id and a.usuario_id=p_usuario_id and p.id=p_perfil_id;
  select * into strict preparado from public.matching_preparar_score_v1(perfil);

  -- Ponte temporária: limita o custo de reavaliar o objeto antes do backfill.
  -- A pré-seleção não aplica negativas, e inclui aliases que podem mudar
  -- quando o objeto é separado em orações. A elegibilidade final é V3.
  with preselecionadas as materialized (
    select o.id,o.data_publicacao,o.uf,public.matching_tokens_objeto_v3(o.objeto) as tokens
    from public.oportunidades_editais o
    where o.status='aberta' and (cardinality(abrangencia)=0 or o.uf=any(abrangencia))
      and (o.participacao_prazo_limite is null or o.participacao_prazo_limite>statement_timestamp())
      and (public.matching_score_v1(array(select palavra from unnest(preparado.palavras) palavra where left(palavra,1)<>'-'),
        preparado.segmento,preparado.uf,preparado.uf_valida,o.matching_tokens,o.uf)>=greatest(minimo,1)
        or o.matching_tokens && array['lms','ead']::text[])
  ), avaliadas as materialized (
    select o.id,o.data_publicacao,o.tokens,public.matching_score_v1(preparado.palavras,preparado.segmento,
      preparado.uf,preparado.uf_valida,o.tokens,o.uf) as nota
    from preselecionadas o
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
      'resultado',public.matching_calcular_v1(perfil,l.tokens,o.uf),
      'participacao_portal',o.participacao_portal,'participacao_url',o.participacao_url,
      'participacao_forma',o.participacao_forma,'participacao_prazo_limite',o.participacao_prazo_limite,
      'participacao_observacoes',o.participacao_observacoes)
      order by l.nota desc,l.data_publicacao desc nulls last,l.id),'[]'::jsonb))
  into resposta from lote l join public.oportunidades_editais o on o.id=l.id;
  return resposta;
end;
$function$;
revoke all on function public.aderencia_alerta_v2(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.aderencia_alerta_v2(uuid,uuid,uuid) to service_role;
