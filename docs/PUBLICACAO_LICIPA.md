# Publicação da Licipa

O último deploy de produção verificado saiu de `main` em `3c6a9bb`. O candidato em `release/licipa` integra a versão visual local `3eaa5ef` com a versão remota `28a48a7`. A Vercel tem `licipa.com.br` como domínio principal e encaminha `www.licipa.com.br` para ele com HTTP 308. A configuração Production recebeu a URL oficial e os bloqueios de checkout, IA paga e worker financeiro.

## Supabase

Confirme a identidade do projeto produtivo e compare o catálogo com o SQL do candidato. Confira um ponto de restauração ou gere backup verificável antes de escrever no banco. Os arquivos abaixo são SQL manual e a presença no Git não demonstra instalação.

| SQL na branch remota | Relação com o lançamento |
| --- | --- |
| `asaas_assinaturas_v1.sql` | Instala a RPC de estado do billing e altera o modelo de assinaturas existente. O catálogo de planos tem fallback quando a RPC não está disponível. Validar o plano efetivo com a configuração produtiva. |
| `billing_concessoes_v1.sql` | Depende da base Asaas e instala a infraestrutura de concessões e entregas financeiras. Adiável com billing e worker bloqueados. |
| `oportunidades_rls_visibilidade_v1.sql` | Otimiza a política de leitura existente. Conferir paridade de visibilidade antes de substituir a política produtiva. |
| `resumo_oportunidades_ativas_otimizacao_v1.sql` | Otimiza uma RPC já chamada pelo dashboard. Conferir a versão instalada e o tempo de resposta antes de substituir a função. |

Verifique no catálogo as versões das RPCs `plano_atual_v1`, `listar_oportunidades_paginadas_v2` e `resumo_oportunidades_ativas_v1`, além da política de leitura de `oportunidades_editais`. No Auth, configure `https://licipa.com.br` como Site URL, autorize `https://licipa.com.br/auth/callback` e confirme que o template de confirmação aponta para `https://licipa.com.br/auth/confirm`. Mantenha os retornos necessários à transição pelo domínio anterior até validar o fluxo oficial.

## DNS no Registro.br

| Nome | Tipo | Destino |
| --- | --- | --- |
| Raiz (`@`) | A | `216.198.79.1` |
| Raiz (`@`) | A | `64.29.17.1` |
| `www` | CNAME | `2b605392bda8f273.vercel-dns-017.com.` |

A mudança do destino da rotina PNCP depende do DNS e de HTTPS operacional. Confirme a atualização do domínio na Vercel, publique o candidato e valide home, cadastro/login, dashboard, consulta PNCP e leitura dos planos. Preserve o deploy anterior como referência para rollback.
