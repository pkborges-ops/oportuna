import { sair } from "@/app/auth/actions";
import { RefreshButton } from "@/components/layout/refresh-button";
import { Button } from "@/components/ui/button";

type AppHeaderProps = {
  nomeUsuario: string;
  emailUsuario: string;
};

function obterIniciais(nome: string) {
  return nome
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0])
    .join("")
    .toUpperCase();
}

export function AppHeader({ nomeUsuario, emailUsuario }: AppHeaderProps) {
  const iniciais = obterIniciais(nomeUsuario || emailUsuario) || "US";

  return (
    <header className="flex flex-col gap-4 border-b border-divider bg-surface px-4 py-3 sm:px-5 sm:flex-row sm:items-center sm:justify-between">
      <h1 className="text-lg font-bold tracking-tight text-brand-navy">Área da empresa</h1>
      <div className="flex flex-wrap items-center gap-3">
        <RefreshButton />
        <div className="hidden min-w-0 break-all text-right text-sm sm:block">
          <p className="font-medium text-brand-navy">{nomeUsuario}</p>
          <p className="text-muted">{emailUsuario}</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-md bg-brand-light text-sm font-bold text-brand-navy">
          {iniciais}
        </div>
        <form action={sair}>
          <Button type="submit" variant="secondary">
            Sair
          </Button>
        </form>
      </div>
    </header>
  );
}
