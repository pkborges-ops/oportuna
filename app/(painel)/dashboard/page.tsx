import { BadgeAderencia, MotivosAderencia } from "@/components/oportunidades/aderencia";
import { selecionarPerfil } from "@/lib/matching/contexto";
import { SeletorPerfil } from "@/components/oportunidades/seletor-perfil";
import Link from "next/link";

import { buttonClassName } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatarData, formatarMoeda } from "@/lib/formatters";
import {
  listarFavoritos,
  listarOportunidadesPaginadas,
  obterResumoOportunidades,
} from "@/services/oportunidades-service";
import { listarConfiguracoesAlertas } from "@/services/alertas-service";
import { obterPlanoAtual } from "@/services/planos-service";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ perfilId?: string }> }) {
  const [resumo, configuracoes, favoritos, plano] = await Promise.all([
    obterResumoOportunidades(),
    listarConfiguracoesAlertas(),
    listarFavoritos(),
    obterPlanoAtual(),
  ]);
  const perfis = configuracoes.perfis.map(item => item.perfil);
  const ativos = plano.entitlements.alertsEnabled
    ? configuracoes.perfis.filter(item => item.alerta.ativo).length : 0;
  const perfil = selecionarPerfil(perfis, (await searchParams).perfilId);
  const destaque = perfil ? (await listarOportunidadesPaginadas({
    perfilId: perfil.id, ordenacao: "maior_aderencia", visao: "ativas",
  })).itens[0] : undefined;
  const proximaOportunidade = perfil ? destaque?.oportunidade : resumo.proxima;

  return (
    <div className="grid gap-6">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold text-slate-950">Dashboard</h2>
          <p className="mt-1 text-slate-600">
            Visão consolidada dos perfis, oportunidades e alertas.
          </p>
        </div>
        <Link href={perfil ? `/oportunidades?perfilId=${perfil.id}&ordenacao=maior_aderencia` : "/oportunidades?perfilId="} className={buttonClassName()}>
          Buscar oportunidades
        </Link>
      </section>

      <section className="grid gap-4 md:grid-cols-4">
        {[
          { label: "Oportunidades ativas / a confirmar", value: resumo.total },
          { label: "Favoritos", value: favoritos.length },
          { label: "Perfis ativos", value: perfis.filter(p => p.status === "ativo").length },
          { label: "Alertas ativos", value: ativos },
        ].map((item) => (
          <Card key={item.label}>
            <CardHeader>
              <CardDescription>{item.label}</CardDescription>
              <CardTitle className="text-3xl">{item.value}</CardTitle>
            </CardHeader>
          </Card>
        ))}
      </section>

      <SeletorPerfil perfis={perfis} atual={perfil?.id} />
      <section className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <Card>
          <CardHeader>
            <CardTitle>{perfil ? "Maior aderência ao perfil" : "Oportunidade com prazo vigente ou a confirmar"}</CardTitle>
            <CardDescription>
              {perfil ? perfil.nomeEmpresa : "Selecione um perfil para ordenar por aderência."}
              {" "}Base completa: {resumo.totalBase} oportunidades, incluindo histórico.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            {proximaOportunidade ? (
              <>
                {destaque?.match ? (
                  <>
                    <BadgeAderencia match={destaque.match} />
                    <MotivosAderencia match={destaque.match} compacto />
                  </>
                ) : null}
                <Link className="font-semibold text-blue-700 hover:underline"
                  href={`/oportunidades/${proximaOportunidade.id}?perfilId=${perfil?.id ?? ""}`}>
                  Ver detalhes
                </Link>
                <div className="flex flex-col gap-3 rounded-lg bg-slate-50 p-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h3 className="font-semibold text-slate-950">
                      {proximaOportunidade.titulo}
                    </h3>
                    <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
                      {proximaOportunidade.objeto}
                    </p>
                  </div>

                </div>
                <div className="grid gap-3 text-sm sm:grid-cols-3">
                  <div>
                    <p className="text-slate-500">Orgao</p>
                    <p className="mt-1 font-medium text-slate-950">
                      {proximaOportunidade.orgao}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Valor estimado</p>
                    <p className="mt-1 font-medium text-slate-950">
                      {formatarMoeda(proximaOportunidade.valorEstimado)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Abertura</p>
                    <p className="mt-1 font-medium text-slate-950">
                      {proximaOportunidade.dataAbertura ? formatarData(proximaOportunidade.dataAbertura) : "Não informada"}
                    </p>
                  </div>
                </div>
              </>
            ) : (
              <div className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
                Nenhuma oportunidade ativa ou com prazo a confirmar no momento.
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Alertas por e-mail</CardTitle>
            <CardDescription>
              {plano.entitlements.alertsEnabled
                ? "Acompanhe os perfis e a aderência mínima de cada alerta."
                : "O plano Pro inclui alertas diários ou semanais por perfil."}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm">
            {plano.entitlements.alertsEnabled && configuracoes.perfis.map(({ perfil: empresa, alerta }) => (
              <div key={empresa.id} className="rounded-lg border border-slate-200 p-3">
                <p className="font-semibold">{empresa.nomeEmpresa}</p>
                <p className="text-slate-600">
                  {alerta.ativo
                    ? `${alerta.frequencia === "diaria" ? "Diário" : "Semanal"} · mínimo de ${alerta.scoreMinimo}% de aderência`
                    : "Alerta inativo"}
                </p>
              </div>
            ))}
            <Link href="/configuracoes" className="font-semibold text-blue-700 hover:underline">
              Configurar alertas
            </Link>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
