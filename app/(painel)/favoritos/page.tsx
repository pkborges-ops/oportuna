import { BadgeAderencia, MotivosAderencia } from "@/components/oportunidades/aderencia";
import { selecionarPerfil } from "@/lib/matching/contexto";
import { SeletorPerfil } from "@/components/oportunidades/seletor-perfil";
import { listarPerfis } from "@/services/perfis-service";
import Link from "next/link";

import { alternarFavorito } from "@/app/(painel)/oportunidades/actions";
import { Button, buttonClassName } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatarData, formatarMoeda } from "@/lib/formatters";
import { aderenciaFavoritos, listarFavoritos } from "@/services/oportunidades-service";
import { BadgeSituacao } from "@/components/oportunidades/situacao";

type FavoritosPageProps = {
  searchParams: Promise<{
    erro?: string;
    perfilId?: string;
  }>;
};

export default async function FavoritosPage({ searchParams }: FavoritosPageProps) {
  const params = await searchParams;
  const [favoritos, perfis] = await Promise.all([listarFavoritos(), listarPerfis()]);
  const perfil = selecionarPerfil(perfis, params.perfilId);
  const notas = perfil && favoritos.length ? await aderenciaFavoritos(perfil.id) : undefined;

  return (
    <div className="grid gap-6">
      <section>
        <h2 className="text-2xl font-semibold text-slate-950">Favoritos</h2>
        <p className="mt-1 text-slate-600">
          Oportunidades salvas para acompanhamento e decisão comercial.
        </p>
      </section>
      <SeletorPerfil perfis={perfis} atual={perfil?.id} />

      <section className="grid gap-4 md:grid-cols-2">
        {params.erro ? (
          <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800 md:col-span-2">
            {params.erro}
          </div>
        ) : null}

        {favoritos.length === 0 ? (
          <Card className="md:col-span-2">
            <CardContent className="pt-5">
              <p className="text-sm text-slate-600">
                Nenhuma oportunidade favorita ainda.
              </p>
            </CardContent>
          </Card>
        ) : null}

        {favoritos.map((oportunidade) => {
          const match = notas?.get(oportunidade.id);
          return (
          <Card key={oportunidade.id}>
            <CardHeader>
              <div><BadgeSituacao situacao={oportunidade.situacaoOperacional ?? "indeterminada"} /></div>
              {match ? <BadgeAderencia match={match} /> : null}
              <CardTitle>{oportunidade.titulo}</CardTitle>
              <CardDescription>
                {oportunidade.orgao} - {oportunidade.cidade}/{oportunidade.uf}
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
              {match ? <MotivosAderencia match={match} compacto /> : null}
              <p className="text-sm leading-6 text-slate-600">
                {oportunidade.objeto}
              </p>
              <div className="grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-slate-500">Valor</p>
                  <p className="font-medium text-slate-950">
                    {formatarMoeda(oportunidade.valorEstimado)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Abertura</p>
                  <p className="font-medium text-slate-950">
                    {formatarData(oportunidade.dataAbertura)}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <form action={alternarFavorito}>
                  <input
                    type="hidden"
                    name="oportunidadeId"
                    value={oportunidade.id}
                  />
                  <input type="hidden" name="favoritoAtual" value="true" />
                  <input type="hidden" name="redirectTo" value="/favoritos" />
                  <Button type="submit" variant="ghost">
                    Desfavoritar
                  </Button>
                </form>
                <Link
                  href={`/oportunidades/${oportunidade.id}?perfilId=${perfil?.id ?? ""}`}
                  className={buttonClassName({ variant: "secondary" })}
                >
                  Ver detalhes
                </Link>
              </div>
            </CardContent>
          </Card>
          );
        })}
      </section>
    </div>
  );
}
