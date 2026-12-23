-- Após oportunidades_paginadas_v1.sql. Requer janela para recalcular a coluna STORED.
-- Preserva os tokens anteriores até a validação. Nenhum dado de perfil é regravado.
begin;
set local lock_timeout = '5s';

-- Atalho para o conjunto latino frequente nos editais. Qualquer outro
-- caractere não ASCII segue a normalização Unicode completa da V1.
create function public.matching_normalizar_latino_v2(valor text)
returns text language plpgsql immutable strict parallel safe set search_path=pg_catalog as $$
declare
  simples text := translate(valor,'áàãâäéèêëíìîïóòõôöúùûüçñýÿÁÀÃÂÄÉÈÊËÍÌÎÏÓÒÕÔÖÚÙÛÜÇÑÝŸ–—“”‘’…• ·×','aaaaaeeeeiiiiooooouuuucnyyaaaaaeeeeiiiiooooouuuucnyy           ');
begin
  if octet_length(simples) <> char_length(simples) then
    return public.matching_normalizar_v1(valor);
  end if;
  return btrim(regexp_replace(lower(simples collate "C"), '[^0-9a-z]+', ' ', 'g'), ' ');
end;
$$;
revoke all on function public.matching_normalizar_latino_v2(text) from public,anon;
grant execute on function public.matching_normalizar_latino_v2(text) to authenticated,service_role;

create function public.matching_canonico_v2(valor text) returns text
language sql immutable parallel safe set search_path=pg_catalog as $$
  with partes as (
    select coalesce(string_agg(coalesce('{
  "cursos": "curso",
  "treinamentos": "treinamento",
  "capacitacoes": "capacitacao",
  "universidades": "universidade",
  "corporativas": "corporativa",
  "corporativos": "corporativo",
  "plataformas": "plataforma",
  "sistemas": "sistema",
  "colaboradores": "colaborador",
  "servidores": "servidor",
  "liderancas": "lideranca",
  "pessoas": "pessoa",
  "servicos": "servico",
  "materiais": "material",
  "produtos": "produto",
  "equipamentos": "equipamento",
  "licencas": "licenca",
  "softwares": "software",
  "computadores": "computador",
  "escolas": "escola",
  "veiculos": "veiculo",
  "medicamentos": "medicamento",
  "empilhadeiras": "empilhadeira",
  "consultorias": "consultoria",
  "ambientes": "ambiente",
  "virtuais": "virtual",
  "aquisicoes": "aquisicao",
  "contratacoes": "contratacao"
}'::jsonb ->> termo, termo), ' ' order by ord),'') frase
    from unnest(string_to_array(public.matching_normalizar_latino_v2(coalesce(valor,'')), ' ')) with ordinality t(termo,ord)
    where termo <> '' and termo <> all(array['de','da','do','das','dos','para','com','em','e','a','o','as','os','um','uma','uns','umas','no','na','nos','nas','por','ao','aos','ou'])
  )
  select regexp_replace(regexp_replace(frase,
    '\m(ambiente virtual aprendizagem|sistema gestao aprendizagem|learning management system)\M','lms','g'),
    '\m(educacao|ensino) distancia\M','ead','g') from partes
$$;

create function public.matching_tokens_v2(titulo text, objeto text, tags text[], modalidade text)
returns text[] language sql immutable parallel safe set search_path=pg_catalog as $$
  select string_to_array(string_agg(public.matching_canonico_v2(campo),' | ' order by ord),' ')
  from unnest(array[titulo,objeto] || coalesce(tags,'{}') || array[modalidade]) with ordinality t(campo,ord)
$$;

-- Mesmo contrato de coluna para todas as consultas existentes, inclusive detalhe.
alter table public.oportunidades_editais rename column matching_tokens to matching_tokens_legacy_v1;
alter table public.oportunidades_editais add column matching_tokens text[] generated always as
  (public.matching_tokens_v2(titulo,objeto,tags,modalidade)) stored;

create or replace function public.matching_preparar_v1(palavras text[], segmento text, uf text)
returns jsonb language sql immutable parallel safe set search_path=pg_catalog as $$
  with entradas as materialized (
    select ord, public.matching_trim_v1(palavra) original, public.matching_canonico_v2(palavra) frase
    from unnest(palavras) with ordinality t(palavra,ord)
  ), chaves as (
    select *,case when left(original,1)='-' then '-' else '' end || frase chave from entradas where frase <> ''
  ), unicas as (
    select distinct on (chave collate "C") * from chaves order by chave collate "C",ord
  )
  select jsonb_build_object(
    'palavras',coalesce((select jsonb_agg(jsonb_build_object('original',original,'chave',chave) order by ord) from unicas),'[]'::jsonb),
    'segmento',array(select termo from unnest(string_to_array(public.matching_canonico_v2(segmento),' ')) with ordinality t(termo,ord)
      group by termo order by min(ord)),
    'uf',public.matching_upper_v1(public.matching_trim_v1(coalesce(uf,''))))
$$;

create or replace function public.matching_preparar_score_v1(perfil jsonb)
returns table (palavras text[], segmento text[], uf text, uf_valida boolean)
language sql immutable parallel safe set search_path=pg_catalog as $$
  select array(select p->>'chave' from jsonb_array_elements(perfil->'palavras') p),
    array(select jsonb_array_elements_text(perfil->'segmento')),perfil->>'uf',(perfil->>'uf') ~ '^[A-Z]{2}$'
$$;

-- Um só cálculo para ranking e detalhe. Somente o detalhe coleta evidências.
create function public.matching_pontos_v2(chaves text[], seg text[], tokens text[], detalhar boolean,
  out score integer, out melhor integer, out bonus integer, out parcial integer,
  out positivas integer[], out negativas integer[], out encontrados text[])
returns record language plpgsql immutable parallel safe set search_path=pg_catalog as $$
declare
  texto text := ' ' || array_to_string(tokens,' ') || ' ';
  chave text; termos text[]; direta boolean; bloqueado boolean := false;
  qtd integer := 0; n integer := 0; i integer := 0;
begin
  melhor := 0; positivas := '{}'; negativas := '{}'; encontrados := '{}';
  foreach chave in array chaves loop
    i := i+1;
    if left(chave,1)='-' then
      if strpos(texto,' ' || substr(chave,2) || ' ')>0 then
        bloqueado := true;
        if detalhar then negativas := array_append(negativas,i); end if;
      end if;
      continue;
    end if;
    termos := string_to_array(chave,' ');
    if not (termos <@ tokens) then continue; end if;
    if detalhar then positivas := array_append(positivas,i); end if;
    if chave in ('curso','treinamento','capacitacao','servico','material','produto','equipamento',
      'fornecimento','aquisicao','contratacao','sistema','plataforma','gestao') then
      melhor := greatest(melhor,15);
      continue;
    end if;
    direta := strpos(texto,' ' || chave || ' ')>0;
    melhor := greatest(melhor,case when not direta then 40 when cardinality(termos)>1 or chave in ('lms','ead') then 65 else 55 end);
    if direta then qtd := qtd+1; end if;
  end loop;
  foreach chave in array seg loop
    if chave = any(tokens) then
      n := n+1;
      if detalhar then encontrados := array_append(encontrados,chave); end if;
    end if;
  end loop;
  bonus := case when qtd>1 then 15 else 0 end;
  parcial := coalesce(round(20.0*n/nullif(cardinality(seg),0)),0);
  score := case when bloqueado then 0 else melhor+bonus+parcial end;
end;
$$;

create or replace function public.matching_score_v1(palavras text[], segmento text[], uf_perfil text, uf_valida boolean, tokens text[], uf text)
returns integer language sql immutable parallel safe set search_path=pg_catalog as $$
  select (public.matching_pontos_v2(palavras,segmento,tokens,false)).score
$$;

create or replace function public.matching_calcular_v1(perfil jsonb, tokens text[], uf text)
returns jsonb language plpgsql immutable parallel safe set search_path=pg_catalog as $$
declare
  r record; p record; positivas text[]; negativas text[]; motivos text[];
begin
  select * into p from public.matching_preparar_score_v1(perfil);
  select * into r from public.matching_pontos_v2(p.palavras,p.segmento,tokens,true);
  positivas := array(select perfil->'palavras'->(i-1)->>'original' from unnest(r.positivas) i);
  negativas := array(select perfil->'palavras'->(i-1)->>'original' from unnest(r.negativas) i);
  motivos := array[case when cardinality(negativas)>0 then
      format('Aderência zerada por termo negativo (%s).',array_to_string(negativas,', '))
    else format('Melhor correspondência +%s, complementares +%s, segmento +%s.',r.melhor,r.bonus,r.parcial) end];
  if cardinality(positivas)>0 then
    motivos := array_append(motivos,'Palavras encontradas: ' || array_to_string(positivas,', ') || '.');
  end if;
  return jsonb_build_object('score',r.score,'nivel',case when r.score>=70 then 'alta' when r.score>=40 then 'media' else 'baixa' end,
    'palavrasEncontradas',positivas,'termosSegmentoEncontrados',r.encontrados,
    'mesmaUf',p.uf_valida and p.uf=public.matching_upper_v1(public.matching_trim_v1(coalesce(uf,''))),'motivos',motivos);
end;
$$;
revoke all on function public.matching_canonico_v2(text), public.matching_tokens_v2(text,text,text[],text),
  public.matching_pontos_v2(text[],text[],text[],boolean) from public,anon;
grant execute on function public.matching_canonico_v2(text), public.matching_tokens_v2(text,text,text[],text)
  to authenticated,service_role;
-- Não expor nova RPC de pontuação em instalações com planos.
revoke all on function public.matching_pontos_v2(text[],text[],text[],boolean) from authenticated;
do $$
begin
  if has_function_privilege('authenticated','public.matching_score_v1(text[],text[],text,boolean,text[],text)','EXECUTE') then
    grant execute on function public.matching_pontos_v2(text[],text[],text[],boolean) to authenticated;
  end if;
end $$;
commit;
