# Sincronização do PNCP — 23/12/2026

Este diretório preserva as 19 migrações já aplicadas no Supabase em ordem de versão. Para evitar reaplicação automática, o histórico fica fora de `supabase/migrations`. Os comandos contêm referências ao ambiente de origem, cargas históricas e agendamentos. Não execute o conjunto em produção nem em outro projeto. O histórico pressupõe o esquema anterior de editais, a fila e o controle. O arquivo de referência descreve as duas tabelas anteriores ao primeiro registro.

## Manutenção

- Edite a partir dos arquivos versionados em `supabase/functions/pncp-gravar-pagina` (versão 6) e `supabase/functions/pncp-corrigir-pagina` (versão 2). Mantenha a verificação JWT e o ticket de uso único. Antes de publicar, compare com as versões ativas e confira o projeto de destino. Um gerador antigo pode sobrescrever alterações manuais.
- Teste com `node --test tests/pncp-edge-v2.test.mjs`. Os testes usam um banco simulado. Cada mudança futura no banco deve ter uma nova migração revisada. Mantenha credenciais no Vault e nas variáveis de ambiente.
- O agendador do Supabase executa a fila a cada 15 segundos e o monitor a cada cinco minutos. Verifique também o workflow legado `.github/workflows/pncp-sync.yml` antes de alterar a frequência. O monitor externo do ChatGPT é configurado separadamente.
- Para medir a latência, use o horário de publicação e a primeira gravação. Diferencie carga histórica de publicação recente. A medição só cobre os códigos observados. Confira a cobertura com os lotes completos.
- Em caso de erro de publicação, preserve os checkpoints e as reservas válidas. Restaure a versão anterior da função afetada com uma migração corretiva ou com a publicação do código anterior da Edge Function, conforme o caso.

## Consultas operacionais de leitura

```sql
select jobname, active, schedule from cron.job where jobname like 'licipa-%';
select motivo, nivel, quantidade, inicio from licipa_ops.incidentes where resolvido is null;
select fonte, prioridade, count(*) lotes, count(concluido) concluidos, count(erro) erros
from public.pncp_fila_v2 group by 1, 2;
select * from public.pncp_latencia_diaria_v1 order by dia desc limit 20;
select dia, modalidade, uf, cardinality(somente_pncp) ausentes, cardinality(somente_licipa) revisar
from public.pncp_conferencia_resultado_v2 order by dia desc limit 20;
```
