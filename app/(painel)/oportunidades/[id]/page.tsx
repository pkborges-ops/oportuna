import Link from "next/link";
import { BadgeSituacao } from "@/components/oportunidades/situacao";
import { notFound } from "next/navigation";

import {
  alternarFavorito,
  analisarOportunidade,
  desbloquearScore,
} from "@/app/(painel)/oportunidades/actions";
import { UpgradePrompt } from "@/components/planos/upgrade-prompt";
import { Button, buttonClassName } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatarStatus } from "@/lib/formatters";
import { apresentarData, apresentarLocal, apresentarPrazo, apresentarValorEstimado, lerPrazo } from "@/lib/oportunidades/apresentacao";
import { obterApresentacaoOrigem } from "@/lib/oportunidades/apresentacao-origem";
import type { SituacaoOperacional } from "@/lib/oportunidades/ciclo-vida";
import { buscarAnalisePorPerfil } from "@/services/analises-service";
import { buscarOportunidadePorId, calcularMatchOportunidade } from "@/services/oportunidades-service";
import { listarPerfis } from "@/services/perfis-service";
import { obterPlanoAtual } from "@/services/planos-service";
import {
  lerContexto,
  montarDestino,
  selecionarPerfil,
  type QueryOportunidades,
} from "@/lib/matching/contexto";
import {
  BadgeAderencia,
  MotivosAderencia,
} from "@/components/oportunidades/aderencia";
import type { OpportunityParticipation } from "@/types";

const mensagemParticipacaoNaoIdentificada =
  "Local de participação não identificado automaticamente. Consulte o edital e os anexos para confirmar onde enviar a proposta ou realizar o credenciamento.";

function obterStatusPrazo(data?: string) {
  const prazo = lerPrazo(data)?.getTime();
  if (prazo === undefined) return null;
  const restante = prazo - Date.now();
  const dias = Math.ceil(restante / (1000 * 60 * 60 * 24));

  if (restante <= 0) {
    return {
      label: "Prazo encerrado",
      className: "bg-red-100 text-red-800",
    };
  }

  if (dias <= 3) {
    return {
      label: "Prazo próximo",
      className: "bg-amber-100 text-amber-800",
    };
  }

  return {
    label: "Prazo aberto",
    className: "bg-emerald-100 text-emerald-800",
  };
}

function temDadosParticipacao(participacao?: OpportunityParticipation) {
  return Boolean(
    participacao?.portal ||
    participacao?.url ||
    participacao?.forma ||
    lerPrazo(participacao?.prazoLimite) ||
    participacao?.observacoes,
  );
}

function ComoParticipar({
  participacao,
  situacao,
}: {
  participacao?: OpportunityParticipation;
  situacao?: SituacaoOperacional;
}) {
  const temDados = temDadosParticipacao(participacao);
  const prazo = apresentarPrazo(participacao?.prazoLimite);
  const statusPrazo = situacao === "encerrada" ? null : obterStatusPrazo(participacao?.prazoLimite);

  return (
    <Card id="como-participar" className="scroll-mt-6 bg-brand-light/60">
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle>Como participar</CardTitle>
            <CardDescription>
              Confira onde enviar a proposta ou fazer o credenciamento. O edital e seus anexos trazem os requisitos oficiais.
            </CardDescription>
          </div>
          {statusPrazo ? (
            <span
              className={`w-fit rounded-md px-3 py-1 text-sm font-bold ${statusPrazo.className}`}
            >
              {statusPrazo.label}
            </span>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="grid gap-5">
        {temDados ? (
          <>
            <div className="grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <p className="text-slate-500">Portal</p>
                <p className="font-semibold text-slate-950">
                  {participacao?.portal ?? "Não informado"}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Forma de participação</p>
                <p className="font-semibold text-slate-950">
                  {participacao?.forma ?? "Não informado"}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Prazo limite</p>
                <p className="font-semibold text-slate-950">
                  {prazo ? <time dateTime={participacao?.prazoLimite}>{prazo} (Brasília)</time> : "Não informado"}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Link para participação</p>
                <p className="break-all font-semibold text-slate-950">
                  {participacao?.url ?? "Não informado"}
                </p>
              </div>
            </div>
            {participacao?.observacoes ? (
              <div className="rounded-md bg-white/80 p-4 text-sm leading-6 text-slate-700">
                <p className="font-semibold text-slate-950">Observações</p>
                <p className="mt-2">{participacao.observacoes}</p>
              </div>
            ) : null}
            {participacao?.url ? (
              <a
                href={participacao.url}
                target="_blank"
                rel="noreferrer"
                className={buttonClassName({
                  size: "lg",
                  className: "w-full shadow-md shadow-brand-navy/20 sm:w-fit",
                })}
              >
                Abrir portal de participação
              </a>
            ) : null}
          </>
        ) : (
          <div className="rounded-md border border-divider bg-white p-4 text-sm font-medium leading-6 text-slate-700">
            {mensagemParticipacaoNaoIdentificada}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default async function DetalheOportunidadePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<QueryOportunidades>;
}) {
  const [{ id }, rawQuery] = await Promise.all([params, searchParams]);
  const query = lerContexto(rawQuery);
  const oportunidade = await buscarOportunidadePorId(id);

  if (!oportunidade) {
    notFound();
  }

  const origem = obterApresentacaoOrigem(oportunidade);
  const [perfis, plano] = await Promise.all([listarPerfis(), obterPlanoAtual()]);
  const perfilSelecionado = selecionarPerfil(perfis, query.perfilId);
  const contexto = {
    ...query,
    perfilId: perfilSelecionado?.id ?? "",
    aderencia: perfilSelecionado ? query.aderencia : undefined,
  };
  const destino = montarDestino(contexto, `/oportunidades/${oportunidade.id}`);
  const [match, analise] = perfilSelecionado
    ? await Promise.all([
        calcularMatchOportunidade(perfilSelecionado.id, oportunidade.id),
        buscarAnalisePorPerfil(oportunidade.id, perfilSelecionado.id),
      ])
    : [];
  const prazo = apresentarPrazo(oportunidade.participacao?.prazoLimite);

  return (
    <div className="grid gap-6">
      <Link
        href={montarDestino(contexto)}
        className="w-fit rounded-control text-sm font-semibold text-brand-ink underline underline-offset-4"
      >
        Voltar às oportunidades
      </Link>
      <section aria-labelledby="resumo-oportunidade" className="grid gap-4 rounded-panel border border-divider bg-linear-to-br from-surface to-brand-light p-5 sm:p-7">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-wrap gap-2">
            <BadgeSituacao situacao={oportunidade.situacaoOperacional ?? "indeterminada"} />
            <span className="rounded-md bg-slate-200 px-3 py-1 text-sm font-semibold text-slate-700">
              {formatarStatus(oportunidade.status)}
            </span>
            {oportunidade.favorito ? (
              <span className="rounded-md bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-800">
                Favorito
              </span>
            ) : null}
          </div>
          <form action={alternarFavorito}>
            <input
              type="hidden"
              name="oportunidadeId"
              value={oportunidade.id}
            />
            <input
              type="hidden"
              name="favoritoAtual"
              value={String(oportunidade.favorito)}
            />
            <input type="hidden" name="redirectTo" value={destino} />
            <Button
              type="submit"
              variant={oportunidade.favorito ? "ghost" : "primary"}
            >
              {oportunidade.favorito ? "Desfavoritar" : "Favoritar"}
            </Button>
          </form>
        </div>
        {oportunidade.situacaoOperacional === "encerrada" ? (
          <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">
            {oportunidade.status === "encerrada"
              ? "Esta oportunidade consta como encerrada. Os dados e análises permanecem disponíveis no histórico."
              : "O prazo desta oportunidade já foi encerrado."}
          </p>
        ) : oportunidade.situacaoOperacional === "indeterminada" ? (
          <p className="text-sm text-amber-800">Prazo não confirmado. Confira a janela de participação no edital.</p>
        ) : null}
        <h2 id="resumo-oportunidade" className="break-words text-3xl font-bold tracking-tight text-brand-navy sm:text-4xl">
          {oportunidade.titulo || "Oportunidade sem título informado"}
        </h2>
        <p className="max-w-4xl break-words leading-7 text-muted">
          {oportunidade.objeto || "Objeto não informado. Consulte o edital para conferir o que está sendo contratado."}
        </p>
        <a href="#como-participar" className="w-fit rounded-control text-sm font-semibold text-brand-ink underline underline-offset-4">
          Como participar
        </a>
      </section>

      {query.erro ? (
        <p role="alert" className="rounded-control border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800">
          {query.erro}
        </p>
      ) : null}
      {query.mensagem ? (
        <p role="status" className="rounded-control border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
          {query.mensagem}
        </p>
      ) : null}
      {plano.codigo === "FREE" && query.erro?.includes("favoritos") ? (
        <UpgradePrompt titulo="Limite de favoritos" descricao="Seu plano Free permite 5 favoritos."
          recurso="favoritos" />
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Informações essenciais</CardTitle>
          <CardDescription>
            Confira o prazo e consulte a publicação oficial antes de preparar a proposta.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 text-sm">
          <dl className="grid gap-3 rounded-control bg-background p-4 sm:grid-cols-2">
            <div>
              <dt className="text-muted">Órgão</dt>
              <dd className="break-words font-medium text-brand-navy">
                {oportunidade.orgao || "Não informado"}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Local</dt>
              <dd className="break-words font-medium text-brand-navy">
                {apresentarLocal(oportunidade.cidade, oportunidade.uf)}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Modalidade</dt>
              <dd className="break-words font-medium text-brand-navy">
                {oportunidade.modalidade || "Não informada"}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Valor estimado</dt>
              <dd className="break-words font-medium text-brand-navy">
                {apresentarValorEstimado(oportunidade.valorEstimado)}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Publicação</dt>
              <dd className="break-words font-medium text-brand-navy">
                {apresentarData(oportunidade.dataPublicacao)}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Abertura</dt>
              <dd className="break-words font-medium text-brand-navy">
                {apresentarData(oportunidade.dataAbertura)}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Prazo para propostas</dt>
              <dd className="break-words font-medium text-brand-navy">
                {prazo ? <time dateTime={oportunidade.participacao?.prazoLimite}>{prazo} (Brasília)</time> : "Consulte o edital"}
              </dd>
            </div>
            {origem?.campos.map((campo) => (
              <div key={campo.label}>
                <dt className="text-muted">{campo.label}</dt>
                <dd className="break-words font-medium text-brand-navy">
                  {campo.valor}
                </dd>
              </div>
            ))}
          </dl>
          {origem ? (
            <a
              href={origem.link.url}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClassName({ className: "w-full sm:w-fit" })}
            >
              {origem.link.label}
            </a>
          ) : null}
          {oportunidade.tags.length ? (
            <div className="flex flex-wrap gap-2 border-t border-divider pt-4">
            {oportunidade.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
              >
                {tag}
              </span>
            ))}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Aderência ao perfil</CardTitle>
          <CardDescription>
            Compare o objeto da licitação com o que sua empresa oferece. A compatibilidade não confirma que a empresa cumpre as exigências do edital.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {perfis.length > 0 ? (
            <form
              action={`/oportunidades/${oportunidade.id}`}
              className="grid gap-3 sm:grid-cols-[1fr_auto]"
            >
              {(
                ["busca", "status", "uf", "aderencia", "ordenacao", "visao"] as const
              ).map((chave) => (
                <input
                  key={chave}
                  type="hidden"
                  name={chave}
                  value={contexto[chave] ?? ""}
                />
              ))}
              <input type="hidden" name="pagina" value={contexto.pagina ?? 1} />
              <label className="grid gap-2 text-sm font-medium text-slate-700">
                <span>Perfil da empresa</span>
                <select
                  name="perfilId"
                  defaultValue={perfilSelecionado?.id ?? ""}
                  className="form-control"
                >
                  <option value="">Selecione um perfil</option>
                  {perfis.map((perfil) => (
                    <option key={perfil.id} value={perfil.id}>
                      {perfil.nomeEmpresa}
                      {perfil.status === "inativo" ? " (inativo)" : ""}
                    </option>
                  ))}
                </select>
              </label>
              <Button type="submit" variant="secondary" className="self-end">
                Usar perfil
              </Button>
            </form>
          ) : (
            <Link
              href="/perfis/novo"
              className="text-sm font-semibold text-brand-ink underline"
            >
              Criar perfil de empresa
            </Link>
          )}
          {perfilSelecionado && !match ? (
            <div className="grid gap-3">
              <form action={desbloquearScore}>
                <input type="hidden" name="perfilId" value={perfilSelecionado.id} />
                <input type="hidden" name="oportunidadeId" value={oportunidade.id} />
                <input type="hidden" name="redirectTo" value={destino} />
                <Button type="submit" variant="secondary">Desbloquear score</Button>
              </form>
              {plano.codigo === "FREE" ? <UpgradePrompt titulo="Score no plano Free"
                descricao="Você pode desbloquear até 3 novos scores por dia. O mesmo score não consome novamente hoje."
                recurso="matching" /> : null}
            </div>
          ) : null}
          {match ? (
            <>
              <BadgeAderencia match={match} />
              <MotivosAderencia match={match} />
              <p className="text-sm text-slate-600">
                Termos do segmento encontrados:{" "}
                {match.termosSegmentoEncontrados.join(", ") || "Nenhum"}.
              </p>
            </>
          ) : !perfilSelecionado ? (
            <p className="text-sm text-slate-600">
              Selecione um perfil para calcular aderência.
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle>Análise com IA</CardTitle>
              <CardDescription>
                Use a análise como apoio. Confirme prazos, documentos e demais exigências no edital oficial.
              </CardDescription>
            </div>
            {analise ? (
              <span className="w-fit rounded-md bg-emerald-100 px-3 py-1 text-sm font-bold text-emerald-800">
                {analise.score}% · análise por IA
              </span>
            ) : null}
          </div>
        </CardHeader>
        <CardContent className="grid gap-5">
          {plano.codigo === "FREE" && query.erro?.includes("análises") ? (
            <UpgradePrompt titulo="Limite de análises por IA"
              descricao="O Free inclui uma análise de demonstração."
              recurso="ia" />
          ) : null}

          {perfilSelecionado ? (
            <form action={analisarOportunidade}>
              <input
                type="hidden"
                name="oportunidadeId"
                value={oportunidade.id}
              />
              <input
                type="hidden"
                name="perfilId"
                value={perfilSelecionado.id}
              />
              <Button type="submit" disabled={Boolean(analise)}>
                {analise ? "Análise já gerada" : "Analisar oportunidade"}
              </Button>
            </form>
          ) : null}

          {analise ? (
            <>
              <div className="rounded-lg bg-slate-50 p-4 text-sm leading-6 text-slate-700">
                <p className="font-semibold text-slate-950">Resumo</p>
                <p className="mt-2">{analise.resumo}</p>
              </div>
              <div className="rounded-lg border border-divider bg-brand-light p-4 text-sm leading-6 text-brand-navy">
                <span className="font-semibold">Justificativa: </span>
                {analise.justificativa}
              </div>
              <div>
                <h3 className="font-semibold text-slate-950">
                  Pontos de atenção
                </h3>
                {analise.pontosAtencao.length ? (
                  <ul className="mt-3 grid gap-2 text-sm text-slate-600">
                    {analise.pontosAtencao.map((item) => (
                      <li key={item} className="rounded-md bg-amber-50 p-3">
                        {item}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-muted">A análise não registrou pontos de atenção. Confira as exigências no edital.</p>
                )}
              </div>
              <p className="text-sm text-slate-500">
                Perfil usado na análise:{" "}
                <span className="font-semibold text-slate-950">
                  {perfilSelecionado?.nomeEmpresa}
                </span>
              </p>
            </>
          ) : perfilSelecionado ? (
            <div className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
              Nenhuma análise gerada para este perfil ainda.
            </div>
          ) : (
            <p className="text-sm text-muted">Selecione um perfil da empresa na seção de aderência para usar a análise.</p>
          )}
        </CardContent>
      </Card>

      <ComoParticipar participacao={oportunidade.participacao} situacao={oportunidade.situacaoOperacional} />
    </div>
  );
}
