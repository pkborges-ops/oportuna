import Link from "next/link";

import { SeletorPerfil } from "@/components/oportunidades/seletor-perfil";
import { BadgeAderencia, MotivosAderencia } from "@/components/oportunidades/aderencia";
import { buttonClassName } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatarMoeda } from "@/lib/formatters";
import { montarDestino, selecionarPerfil } from "@/lib/matching/contexto";
import { contarAlertasAtivos } from "@/services/alertas-consulta-service";
import {
  listarFavoritos,
  listarOportunidadesPaginadas,
  obterResumoOportunidades,
} from "@/services/oportunidades-service";
import { listarPerfis } from "@/services/perfis-service";
import { obterPlanoAtual } from "@/services/planos-service";

const numero = new Intl.NumberFormat("pt-BR");
const prazo = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ perfilId?: string }> }) {
  const [resumo, perfis, favoritos, plano, alertasConfigurados] = await Promise.all([
    obterResumoOportunidades(),
    listarPerfis(),
    listarFavoritos(),
    obterPlanoAtual(),
    contarAlertasAtivos(),
  ]);
  const perfisAtivos = perfis.filter(({ status }) => status === "ativo");
  const perfil = selecionarPerfil(perfis, (await searchParams).perfilId);
  const permiteAlertas = plano.entitlements.alertsEnabled;
  const alertasAtivos = permiteAlertas ? alertasConfigurados : 0;
  const contexto = perfil
    ? { perfilId: perfil.id, ordenacao: "maior_aderencia" as const, visao: "ativas" as const }
    : {};
  const busca = montarDestino(contexto);
  const resultado = perfil ? await listarOportunidadesPaginadas(contexto) : null;
  const recomendadas = (resultado?.itens ?? []).flatMap(({ oportunidade, match }) =>
    match && match.nivel !== "baixa" ? [{ oportunidade, match }] : [],
  ).slice(0, 3);
  const primeira = recomendadas[0];
  const destinoIa = primeira
    ? montarDestino(contexto, `/oportunidades/${primeira.oportunidade.id}`)
    : busca;

  const proximoPasso = perfisAtivos.length === 0
    ? perfis.length === 0
      ? { titulo: "Cadastre sua empresa", descricao: "Informe o que sua empresa oferece e onde atua para encontrar licitações compatíveis.", href: "/perfis/novo", acao: "Criar perfil da empresa" }
      : { titulo: "Reative um perfil da empresa", descricao: "Um perfil ativo permite comparar as oportunidades com o que sua empresa oferece.", href: "/perfis", acao: "Gerenciar perfis" }
    : !perfil && perfisAtivos.length > 1
      ? { titulo: "Escolha um perfil para buscar", descricao: "Selecione a empresa que você quer usar para comparar as oportunidades.", href: busca, acao: "Escolher perfil na busca" }
      : permiteAlertas && alertasAtivos === 0
        ? { titulo: "Configure seus alertas", descricao: "Escolha a frequência e a aderência mínima para acompanhar oportunidades por e-mail.", href: "/configuracoes", acao: "Configurar alertas" }
        : { titulo: "Encontre um edital para conhecer", descricao: "Explore as oportunidades, confira os prazos e salve as que fizerem sentido para sua empresa.", href: destinoIa, acao: primeira ? "Abrir oportunidade recomendada" : "Explorar oportunidades" };

  const indicadores = [
    { label: "Oportunidades", value: resumo.total, detail: `Ativas ou com prazo a confirmar · Base completa: ${numero.format(resumo.totalBase)} oportunidades`, href: busca },
    { label: "Favoritos", value: favoritos.length, detail: "Oportunidades salvas", href: "/favoritos" },
    { label: "Perfis ativos", value: perfisAtivos.length, detail: "Perfis da sua empresa", href: "/perfis" },
    {
      label: "Alertas por e-mail", value: alertasAtivos,
      detail: permiteAlertas ? "Ativos nos seus perfis" : "Indisponíveis no plano atual",
      href: permiteAlertas ? "/configuracoes" : "/planos",
    },
  ];

  return (
    <div className="grid gap-5 sm:gap-6">
      <section aria-labelledby="boas-vindas" className="relative isolate overflow-hidden rounded-panel border border-divider bg-linear-to-br from-surface to-brand-light p-5 sm:p-8">
        <div aria-hidden="true" className="pointer-events-none absolute -right-12 -bottom-24 -z-10 size-64 rounded-full bg-brand-cyan/15 sm:-right-3 sm:-bottom-36 sm:size-96" />
        <div aria-hidden="true" className="pointer-events-none absolute top-8 right-10 -z-10 hidden size-32 rotate-12 rounded-3xl border-2 border-brand-cyan/20 lg:block" />
        <h2 id="boas-vindas" className="text-3xl font-bold tracking-tight text-brand-navy sm:text-4xl">
          Boas-vindas à Licipa
        </h2>
        <p className="mt-3 max-w-xl leading-relaxed text-muted sm:text-lg">
          Encontre licitações compatíveis com sua empresa, entenda o edital e descubra como participar.
        </p>
        <Link href={busca} className={buttonClassName({ size: "lg", className: "mt-6 w-full sm:w-fit" })}>
          Buscar oportunidades
        </Link>
      </section>

      <SeletorPerfil perfis={perfis} atual={perfil?.id} />
      <section aria-label="Indicadores do painel" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {indicadores.map(({ label, value, detail, href }) => (
          <Link key={label} href={href} className="ui-card grid min-w-0 content-start gap-1 p-3 transition-colors hover:bg-brand-light sm:p-5">
            <p className="text-sm font-semibold text-brand-navy">{label}</p>
            <p className="text-2xl font-bold tracking-tight text-brand-navy tabular-nums sm:text-3xl">{numero.format(value)}</p>
            <p className="text-xs leading-relaxed text-muted sm:text-sm">{detail}</p>
          </Link>
        ))}
      </section>

      <div className="grid items-start gap-5 sm:gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle>Oportunidades recomendadas</CardTitle>
              <CardDescription>
                {perfil ? `Compatibilidade com ${perfil.nomeEmpresa}.` : "Use um perfil ativo para encontrar oportunidades compatíveis."}
              </CardDescription>
            </div>
            <Link href={busca} className="rounded-control py-1 text-sm font-semibold text-brand-ink underline underline-offset-4">
              Ver oportunidades
            </Link>
          </CardHeader>
          <CardContent>
            {recomendadas.length > 0 ? (
              <ul className="grid gap-3">
                {recomendadas.map(({ oportunidade, match }) => {
                  const dataLimite = oportunidade.participacao?.prazoLimite;
                  const data = dataLimite ? new Date(dataLimite) : null;
                  const local = [oportunidade.cidade, oportunidade.uf].filter(Boolean).join(" / ");
                  const detalhe = montarDestino(contexto, `/oportunidades/${oportunidade.id}`);
                  return (
                    <li key={oportunidade.id} className="grid gap-3 rounded-control border border-divider bg-background p-4 sm:grid-cols-[minmax(0,1fr)_auto]">
                      <div className="min-w-0">
                        <h3 className="font-semibold break-words text-brand-navy">
                          <Link href={detalhe} className="rounded-control underline decoration-brand-ink/50 underline-offset-4 hover:text-brand-ink">
                            {oportunidade.titulo}
                          </Link>
                        </h3>
                        <p className="mt-1 text-sm leading-relaxed text-muted">
                          {[oportunidade.orgao, local].filter(Boolean).join(" · ")}
                        </p>
                        <p className="mt-1 text-sm text-muted">
                          {data && Number.isFinite(data.getTime()) ? `Propostas até ${prazo.format(data)}` : "Confira o prazo no edital"}
                        </p>
                        <MotivosAderencia match={match} compacto />
                      </div>
                      <div className="grid content-start justify-items-start gap-2 sm:justify-items-end">
                        <BadgeAderencia match={match} />
                        <p className="text-sm font-semibold text-brand-navy">
                          {oportunidade.valorEstimado > 0
                            ? `Valor estimado ${formatarMoeda(oportunidade.valorEstimado)}`
                            : "Valor estimado não informado"}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="rounded-panel bg-brand-light p-4">
                <p className="font-semibold text-brand-navy">
                  {perfil ? "Sem recomendações disponíveis por enquanto" : perfisAtivos.length ? "Escolha um perfil para comparar oportunidades" : "Ative um perfil para receber recomendações"}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-muted">
                  {perfil
                    ? "Explore a busca e consulte a aderência das oportunidades conforme os recursos do seu plano."
                    : "Você já pode buscar por palavra-chave, estado ou modalidade na lista de oportunidades."}
                </p>
                <Link href={busca} className={buttonClassName({ variant: "secondary", className: "mt-4" })}>
                  Abrir busca de oportunidades
                </Link>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="grid gap-5 sm:gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Seu próximo passo</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="rounded-control border border-divider bg-background p-4">
                <h3 className="font-semibold text-brand-navy">{proximoPasso.titulo}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted">{proximoPasso.descricao}</p>
                <Link href={proximoPasso.href} className={buttonClassName({ className: "mt-4 h-auto py-2 text-center" })}>
                  {proximoPasso.acao}
                </Link>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-brand-light">
            <CardHeader>
              <CardTitle>Análise de editais com IA</CardTitle>
              <CardDescription>
                Abra uma oportunidade e selecione um perfil para consultar ou gerar uma análise, conforme a disponibilidade do seu plano. Confirme os requisitos no edital.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link href={destinoIa} className="rounded-control text-sm font-semibold text-brand-ink underline underline-offset-4">
                {primeira ? "Ver detalhes da oportunidade" : "Escolher uma oportunidade"}
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
