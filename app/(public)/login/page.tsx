import Link from "next/link";

import { entrar, entrarComGoogle } from "@/app/auth/actions";
import { AuthPageShell } from "@/components/auth/auth-page-shell";
import { GoogleAuthButton } from "@/components/auth/google-auth-button";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { BrandWordmark } from "@/components/layout/brand-wordmark";
import { appConfig } from "@/lib/app-config";

type LoginPageProps = {
  searchParams: Promise<{
    erro?: string;
    mensagem?: string;
    redirectedFrom?: string;
  }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const redirectTo = params.redirectedFrom ?? "/dashboard";

  return (
    <AuthPageShell>
      <Card className="w-full max-w-md border-0 shadow-none">
        <CardHeader className="px-0 sm:px-0">
          <BrandWordmark className="mb-3 block w-16 text-brand-navy" />
          <h1 className="text-2xl font-semibold tracking-tight text-brand-navy">
            Entrar na {appConfig.name}
          </h1>
          <CardDescription>
            Acesse seu painel de oportunidades, favoritos e alertas.
          </CardDescription>
        </CardHeader>
        <CardContent className="px-0 pb-0 sm:px-0 sm:pb-0">
          {params.erro ? (
            <div className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800">
              {params.erro}
            </div>
          ) : null}
          {params.mensagem ? (
            <div className="mb-4 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
              {params.mensagem}
            </div>
          ) : null}

          <form action={entrarComGoogle}>
            <input type="hidden" name="redirectTo" value={redirectTo} />
            <input type="hidden" name="rotaErro" value="/login" />
            <GoogleAuthButton>Continuar com Google</GoogleAuthButton>
          </form>

          <div className="my-5 flex items-center gap-3">
            <span className="h-px flex-1 bg-slate-200" />
            <span className="text-xs font-medium uppercase tracking-normal text-muted">
              ou entre com e-mail
            </span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>

          <form action={entrar} className="grid gap-4">
            <input type="hidden" name="redirectTo" value={redirectTo} />
            <Input
              label="E-mail"
              name="email"
              type="email"
              placeholder="voce@empresa.com.br"
              required
            />
            <Input
              label="Senha"
              name="senha"
              type="password"
              placeholder="Sua senha"
              required
            />
            <Button type="submit" className="mt-2">
              Entrar
            </Button>
          </form>
          <p className="mt-5 text-center text-sm text-slate-600">
            Ainda não tem conta?{" "}
            <Link href="/cadastro" className="font-semibold text-slate-950">
              Criar cadastro
            </Link>
          </p>
        </CardContent>
      </Card>
    </AuthPageShell>
  );
}
