-- Após aderencia_v2.sql e aderencia_alertas_v2.sql.
-- A mudança afeta ranking, detalhe, favoritos e alertas (mesma coluna gerada).
-- PostgreSQL 17: SET EXPRESSION regrava os tokens existentes sob lock exclusivo.
-- Executar primeiro em homologação, depois em janela de produção.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '120s';

create or replace function public.matching_tokens_objeto_v3(objeto text)
returns text[] language sql immutable parallel safe set search_path=pg_catalog as $$
  with partes as (
    select ord, public.matching_canonico_v2(regexp_replace(
      public.matching_normalizar_latino_v2(trecho),
      '(^| )(?:(?:(?:visando(?: a)?|para|a fim de) )?(?:atender|suprir|satisfazer) (?:a |as |o |os )?(?:(?:necessidades|demandas) (?:da|das|do|dos) )?|para (?:a |as |o |os )?|destinad[oa]s? (?:a|as|ao|aos) |solicitad[oa]s? (?:pela|pelas|pelo|pelos) |em atendimento (?:a |as |ao |aos )?(?:(?:necessidades|demandas) (?:da|das|do|dos) )?)(?:secretarias?|departamentos?|diretorias?|superintendencias?|coordenadorias?|gerencias?|prefeituras?|municipios?|autarquias?|ministerios?)(?: |$).*', '')) as canonico
    from regexp_split_to_table(coalesce(objeto,''), '[;\r\n]+|\.[ \t]+')
      with ordinality t(trecho,ord)
  )
  select coalesce(string_to_array(string_agg(canonico,' | ' order by ord)
    filter (where canonico <> ''),' '),'{}'::text[]) from partes
$$;
revoke all on function public.matching_tokens_objeto_v3(text) from public,anon;
grant execute on function public.matching_tokens_objeto_v3(text) to authenticated,service_role;

alter table public.oportunidades_editais alter column matching_tokens
  set expression as (public.matching_tokens_objeto_v3(objeto));
commit;

-- Rollback (também regrava os tokens):
-- alter table public.oportunidades_editais alter column matching_tokens
--   set expression as (public.matching_tokens_v2(titulo,objeto,tags,modalidade));
