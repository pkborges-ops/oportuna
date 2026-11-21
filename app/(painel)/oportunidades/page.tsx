import {
  ORDENACOES,
  resolverOrdenacao,
} from "@/lib/matching/ordenar-oportunidades";
import Link from "next/link";

import { alternarFavorito, desbloquearScore } from "@/app/(painel)/oportunidades/actions";
import { UpgradePrompt } from "@/components/planos/upgrade-prompt";
import { Button, buttonClassName } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { VISOES } from "@/lib/oportunidades/ciclo-vida";
import { BadgeSituacao } from "@/components/oportunidades/situacao";
import { apresentarLocal, apresentarPrazo, apresentarValorEstimado } from "@/lib/oportunidades/apresentacao";
import { listarOportunidadesPaginadas } from "@/services/oportunidades-service";
import { listarPerfis } from "@/services/perfis-service";
import { obterPlanoAtual } from "@/services/planos-service";
import { BadgeAderencia } from "@/components/oportunidades/aderencia";
import {
  destinoLimparFiltros,
  lerContexto,
  montarDestino,
  selecionarPerfil,
  type QueryOportunidades,
} from "@/lib/matching/contexto";

type OportunidadesPageProps = {
  searchParams: Promise<QueryOportunidades>;
};

const campoSelect =
  "form-control";

export default async function OportunidadesPage({
  searchParams,
}: OportunidadesPageProps) {
  const params = lerContexto(await searchParams);
  const [perfis, plano] = await Promise.all([listarPerfis(), obterPlanoAtual()]);
  const perfil = selecionarPerfil(perfis, params.perfilId);
  const contexto = {
    ...params,
    perfilId: perfil?.id ?? "",
    aderencia: perfil ? params.aderencia : undefined,
    ordenacao: resolverOrdenacao(params.ordenacao ?? (params.visao === "historico" ? "mais_novas" : undefined), Boolean(perfil)),
  };
  const paginacao = await listarOportunidadesPaginadas(contexto);
  const resultados = paginacao.itens;
  const destino = montarDestino(contexto);

  return (
    <div className="grid gap-6">
      <section className="grid gap-6">
        <div className="rounded-panel border border-divider bg-linear-to-br from-surface to-brand-light p-5 sm:p-7">
          <h2 className="text-3xl font-bold tracking-tight text-brand-navy">
            {params.visao === "historico" ? "Histórico de oportunidades" : "Oportunidades"}
          </h2>
          <p className="mt-1 text-slate-600">
            {params.visao === "historico"
              ? "Processos com prazo de participação vencido ou status encerrado."
              : params.visao === "todas"
                ? "Base completa, incluindo oportunidades ativas e histórico."
                : "Busque pelo que sua empresa oferece e confira no edital como participar."}
          </p>
        </div>
        <nav aria-label="Visão das oportunidades" className="flex flex-wrap gap-2">
          {Object.entries(VISOES).map(([visao, titulo]) => (
            <Link key={visao} aria-current={params.visao === visao ? "page" : undefined}
              href={montarDestino({ ...contexto, visao: visao as keyof typeof VISOES, pagina: 1,
                ordenacao: params.ordenacao })}
              className={buttonClassName({ variant: params.visao === visao ? "primary" : "secondary" })}>
              {titulo}
            </Link>
          ))}
        </nav>
        {plano.codigo === "FREE" && params.visao !== "ativas" ? (
          <UpgradePrompt titulo="Histórico limitado no Free"
            descricao="Você pode consultar oportunidades históricas dos últimos 30 dias."
            recurso="historico" />
        ) : null}
        <form action="/oportunidades" className="ui-card grid gap-4 p-4 sm:p-5" aria-label="Filtros da busca">
          <input type="hidden" name="visao" value={params.visao} />
          <label className="grid w-full gap-2 text-sm font-medium text-slate-700 lg:max-w-2xl">
            <span>Perfil da empresa</span>
            <select
              name="perfilId"
              className={campoSelect}
              defaultValue={perfil?.id ?? ""}
            >
              <option value="">Selecione um perfil</option>
              {perfis.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.nomeEmpresa}
                  {item.status === "inativo" ? " (inativo)" : ""}
                </option>
              ))}
            </select>
          </label>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-12 xl:items-end">
            <div className="sm:col-span-2 xl:col-span-4">
              <Input
                label="O que sua empresa oferece?"
                name="busca"
                defaultValue={params.busca ?? ""}
                placeholder="Software, engenharia, licenças..."
              />
            </div>
            <label className="grid gap-2 text-sm font-medium text-slate-700 xl:col-span-2">
              <span>Status</span>
              <select
                name="status"
                className={campoSelect}
                defaultValue={params.status ?? ""}
              >
                <option value="">Todos</option>
                <option value="aberta">Aberta</option>
                <option value="em_analise">Em análise</option>
                <option value="encerrada">Encerrada</option>
              </select>
            </label>
            {perfil ? (
              <label className="grid gap-2 text-sm font-medium text-slate-700 xl:col-span-2">
                <span>Compatibilidade</span>
                <select
                  name="aderencia"
                  className={campoSelect}
                  defaultValue={contexto.aderencia ?? ""}
                >
                  <option value="">Todas</option>
                  <option value="alta">Alta (70–100)</option>
                  <option value="media">Média (40–69)</option>
                  <option value="baixa">Baixa (0–39)</option>
                </select>
              </label>
            ) : null}
            <div className="xl:col-span-1">
              <Input
                label="UF"
                name="uf"
                defaultValue={params.uf ?? ""}
                placeholder="SP"
                maxLength={2}
              />
            </div>
            <label className="grid gap-2 text-sm font-medium text-slate-700 xl:col-span-3">
              <span>Ordenar por</span>
              <select
                name="ordenacao"
                className={campoSelect}
                defaultValue={contexto.ordenacao}
              >
                {Object.entries(ORDENACOES)
                  .filter(([valor]) => perfil || valor !== "maior_aderencia")
                  .map(([valor, label]) => (
                    <option key={valor} value={valor}>
                      {label}
                    </option>
                  ))}
              </select>
            </label>
            <div className="flex flex-wrap gap-2 sm:col-span-2 xl:col-span-12">
              <Button type="submit">Buscar oportunidades</Button>
              <Link
                href={destinoLimparFiltros(contexto)}
                className={buttonClassName({ variant: "secondary" })}
              >
                Limpar filtros
              </Link>
            </div>
          </div>
        </form>
      </section>

      <section aria-labelledby="resultados" className="grid gap-4">
        <h2 id="resultados" className="text-xl font-bold tracking-tight">Resultados da busca</h2>
        {perfil ? (
          <p className="text-sm text-slate-600">
            Perfil: <strong>{perfil.nomeEmpresa}</strong> · Ordenação:{" "}
            {ORDENACOES[contexto.ordenacao]}.
          </p>
        ) : (
          <p className="text-sm text-slate-600">
            {perfis.length ? (
              "Selecione um perfil para ver a compatibilidade das oportunidades."
            ) : (
              <Link
                href="/perfis/novo"
                className="font-semibold text-brand-ink underline"
              >
                Criar perfil de empresa para calcular aderência
              </Link>
            )}
          </p>
        )}
        {params.erro ? (
          <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800">
            {params.erro}
          </div>
        ) : null}
        {plano.codigo === "FREE" && params.erro?.includes("favoritos") ? (
          <UpgradePrompt titulo="Limite de favoritos" descricao="Seu plano Free permite 5 favoritos."
            recurso="favoritos" />
        ) : null}
        {plano.codigo === "FREE" && params.erro?.includes("scores") ? (
          <UpgradePrompt titulo="Limite diário de scores" descricao="Você pode desbloquear 3 novos scores por dia."
            recurso="matching" />
        ) : null}

        {resultados.length === 0 ? (
          <Card>
            <CardContent className="pt-5">
              <p className="font-semibold">Nenhuma oportunidade encontrada</p>
              <p className="mt-1 text-sm text-muted">Tente um termo mais amplo ou remova filtros para ampliar a busca.</p>
              <Link href={destinoLimparFiltros(contexto)} className={buttonClassName({ variant: "secondary", className: "mt-4" })}>
                Limpar filtros
              </Link>
            </CardContent>
          </Card>
        ) : null}

        {resultados.map(({ oportunidade, match }) => {
          const detalhe = montarDestino(contexto, `/oportunidades/${oportunidade.id}`);
          const prazo = apresentarPrazo(oportunidade.participacao?.prazoLimite);
          return (
            <Card key={oportunidade.id}>
              <CardHeader className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                <div className="min-w-0">
                  <CardTitle className="break-words">
                    <Link href={detalhe} className="rounded-control hover:text-brand-ink hover:underline">
                      {oportunidade.titulo || "Oportunidade sem título informado"}
                    </Link>
                  </CardTitle>
                  <CardDescription className="break-words">
                    {oportunidade.orgao || "Órgão não informado"} · {apresentarLocal(oportunidade.cidade, oportunidade.uf)}
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-start gap-2 sm:max-w-48 sm:justify-end">
                  <BadgeSituacao situacao={oportunidade.situacaoOperacional ?? "indeterminada"} />
                  {match ? <BadgeAderencia match={match} /> : null}
                </div>
              </CardHeader>
              <CardContent className="grid gap-4">
                <p className="line-clamp-3 break-words leading-relaxed text-muted">
                  {oportunidade.objeto || "Objeto não informado. Consulte o edital para conferir o que está sendo contratado."}
                </p>
                <dl className="grid gap-3 rounded-control bg-background p-3 text-sm sm:grid-cols-2 sm:px-4">
                  <div>
                    <dt className="text-muted">Valor estimado</dt>
                    <dd className="mt-1 font-semibold">{apresentarValorEstimado(oportunidade.valorEstimado)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Prazo para propostas</dt>
                    <dd className="mt-1 font-semibold">
                      {prazo ? <time dateTime={oportunidade.participacao?.prazoLimite}>{prazo} (Brasília)</time> : "Consulte o edital"}
                    </dd>
                  </div>
                </dl>
                <div className="flex flex-wrap items-center gap-2 border-t border-divider pt-4">
                  <Link href={detalhe} className={buttonClassName()}>
                    Ver detalhes
                  </Link>
                  <form action={alternarFavorito}>
                    <input type="hidden" name="oportunidadeId" value={oportunidade.id} />
                    <input type="hidden" name="favoritoAtual" value={String(oportunidade.favorito)} />
                    <input type="hidden" name="redirectTo" value={destino} />
                    <Button type="submit" variant="secondary">
                      {oportunidade.favorito ? "Desfavoritar" : "Favoritar"}
                    </Button>
                  </form>
                  {perfil && !match ? (
                    <form action={desbloquearScore}>
                      <input type="hidden" name="perfilId" value={perfil.id} />
                      <input type="hidden" name="oportunidadeId" value={oportunidade.id} />
                      <input type="hidden" name="redirectTo" value={destino} />
                      <Button type="submit" variant="ghost">Desbloquear score</Button>
                    </form>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          );
        })}
        <nav aria-label="Paginação de oportunidades" className="flex items-center justify-between gap-3">
          {paginacao.temAnterior ? (
            <Link href={montarDestino({ ...contexto, pagina: paginacao.pagina - 1 })}
              className={buttonClassName({ variant: "secondary" })}>Anterior</Link>
          ) : (
            <Button variant="secondary" disabled>Anterior</Button>
          )}
          <span className="text-sm text-slate-600">Página {paginacao.pagina}</span>
          {paginacao.temProxima ? (
            <Link href={montarDestino({ ...contexto, pagina: paginacao.pagina + 1 })}
              className={buttonClassName({ variant: "secondary" })}>Próxima</Link>
          ) : (
            <Button variant="secondary" disabled>Próxima</Button>
          )}
        </nav>
      </section>
    </div>
  );
}
