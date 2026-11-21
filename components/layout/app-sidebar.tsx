"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { appConfig } from "@/lib/app-config";
import { cn } from "@/lib/utils";

const navegacao = [
  { href: "/dashboard", label: "Início" },
  { href: "/perfis", label: "Minha empresa" },
  { href: "/oportunidades", label: "Oportunidades" },
  { href: "/favoritos", label: "Favoritos" },
  { href: "/configuracoes", label: "Configurações" },
  { href: "/planos", label: "Meu plano" },
];

export function AppSidebar() {
  const pathname = usePathname();

  return (
    <aside className="brand-dark min-w-0 bg-brand-navy text-surface">
      <div className="flex flex-col gap-3 p-4 lg:sticky lg:top-0 lg:gap-7 lg:p-6">
        <Link href="/dashboard" className="grid w-fit gap-2 rounded-control">
          <span className="brand-wordmark text-3xl text-surface lg:text-4xl">
            {appConfig.name}
          </span>
          <span className="hidden text-sm text-brand-light lg:block">
            Da oportunidade à participação.
          </span>
        </Link>

        <nav aria-label="Menu do painel" className="grid grid-cols-2 gap-1 p-1 sm:grid-cols-3 lg:grid-cols-1 lg:gap-2">
          {navegacao.map((item) => {
            const ativo =
              pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                aria-current={ativo ? "page" : undefined}
                href={item.href}
                className={cn(
                  "flex min-h-11 items-center rounded-control px-3 py-2 text-sm font-medium transition-colors",
                  ativo
                    ? "bg-brand-cyan font-semibold text-brand-navy focus-visible:outline-surface"
                    : "text-surface hover:bg-surface/10",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

      </div>
    </aside>
  );
}
