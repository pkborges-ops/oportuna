-- Executar somente em homologação. Casos sintéticos, todas as alterações revertidas.
begin;
set local statement_timeout='45s';
do $teste$
declare u uuid; p uuid; a uuid; bom uuid; ruim uuid; r jsonb;
begin
select usuario_id,id into strict u,p from public.perfis_empresa order by id limit 1;
update public.perfis_empresa set palavras_chave=array['gestão de pessoas zliciparegressao'],segmento='gestão de pessoas',ufs_interesse=array['PE'] where id=p and usuario_id=u;
insert into public.alertas_perfis(usuario_id,perfil_id,email_destino,score_minimo,ativo) values(u,p,'teste@example.invalid',80,false) returning id into a;
insert into public.oportunidades_editais(codigo,titulo,orgao,modalidade,uf,cidade,objeto,data_publicacao,data_abertura,status,origem,tipo)
values('TESTE-OBJETO-V3-'||gen_random_uuid(),'Teste positivo','Secretaria de Administração','Pregão','PE','Olinda','Consultoria em gestão de pessoas zliciparegressao para a Secretaria de Administração',current_date,current_date+2,'aberta','OUTRA','LICITACAO') returning id into bom;
insert into public.oportunidades_editais(codigo,titulo,orgao,modalidade,uf,cidade,objeto,data_publicacao,data_abertura,status,origem,tipo)
values('TESTE-OBJETO-V3-'||gen_random_uuid(),'Teste negativo','Secretaria de Gestão de Pessoas','Pregão','PE','Olinda','Aquisição de material de expediente visando atender as necessidades da Secretaria de Gestão de Pessoas zliciparegressao',current_date,current_date+2,'aberta','OUTRA','LICITACAO') returning id into ruim;
r:=public.aderencia_alerta_v2(u,a,p);
if not exists(select 1 from jsonb_array_elements(r->'pendentes') e where e->>'id'=bom::text and (e->'resultado'->>'score')::integer=85) then raise exception 'Caso positivo ausente: %',r; end if;
if exists(select 1 from jsonb_array_elements(r->'pendentes') e where e->>'id'=ruim::text) then raise exception 'Falso positivo presente'; end if;
end;
$teste$;
rollback;
select 'PASSOU: inclusão 85%, exclusão falso positivo; rollback' as teste;
