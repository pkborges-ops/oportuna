import Image from "next/image";
import type { ReactNode } from "react";

import oportunidades from "@/public/images/auth-opportunities.webp";

export function AuthPageShell({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen bg-background px-4 py-6 sm:px-6 lg:grid lg:place-items-center lg:p-8">
      <div className="mx-auto grid w-full max-w-6xl overflow-hidden rounded-panel border border-divider bg-surface shadow-sm lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <div className="grid min-w-0 place-items-center p-5 sm:p-8 lg:col-start-2 lg:row-start-1">
          {children}
        </div>
        <div className="grid place-items-center bg-brand-light lg:col-start-1 lg:row-start-1">
          <Image
            src={oportunidades}
            alt="Empreendedora usando um notebook para consultar oportunidades de licitação."
            sizes="(min-width: 1216px) 562px, (min-width: 1024px) 48vw, (min-width: 576px) 512px, calc(100vw - 32px)"
            className="h-auto w-full max-w-lg lg:max-w-none"
          />
        </div>
      </div>
    </main>
  );
}
