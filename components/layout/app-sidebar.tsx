"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { appConfig } from "@/lib/app-config";
import { cn } from "@/lib/utils";

const navegacao = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/perfis", label: "Perfis" },
  { href: "/oportunidades", label: "Oportunidades" },
  { href: "/favoritos", label: "Favoritos" },
  { href: "/configuracoes", label: "Configurações" },
  { href: "/planos", label: "Planos" },
];

export function AppSidebar() {
  const pathname = usePathname();

  return (
    <aside className="border-b border-divider bg-surface lg:min-h-screen lg:border-b-0 lg:border-r">
      <div className="flex h-full flex-col gap-6 p-4 lg:p-5">
        <Link href="/dashboard" className="grid gap-1">
          <span className="brand-wordmark text-2xl text-brand-navy">
            {appConfig.name}
          </span>
          <span className="text-xs font-medium text-slate-500">
            {appConfig.description}
          </span>
        </Link>

        <nav className="flex gap-2 overflow-x-auto p-1 lg:grid lg:overflow-visible">
          {navegacao.map((item) => {
            const ativo =
              pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                aria-current={ativo ? "page" : undefined}
                href={item.href}
                className={cn(
                  "whitespace-nowrap rounded-control px-3 py-2.5 text-sm font-medium transition",
                  ativo
                    ? "bg-brand-light font-semibold text-brand-navy"
                    : "text-muted hover:bg-background hover:text-brand-navy",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto hidden rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600 lg:block">
          <p className="font-semibold text-slate-950">Alertas ativos</p>
          <p className="mt-2 leading-6">
            12 buscas monitoradas com notificações por e-mail para novas
            oportunidades aderentes.
          </p>
        </div>
      </div>
    </aside>
  );
}
