"use client";

import Link from "next/link";

import { Button, buttonClassName } from "@/components/ui/button";

export default function OportunidadesError({
  unstable_retry,
}: {
  unstable_retry: () => void;
}) {
  return (
    <section aria-labelledby="erro-oportunidades" className="ui-card grid gap-3 p-5 sm:p-7">
      <h2 id="erro-oportunidades" className="text-xl font-bold">Não foi possível carregar as oportunidades</h2>
      <p role="alert" className="text-muted">Tente carregar esta página novamente ou volte para a busca.</p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={unstable_retry}>Tentar novamente</Button>
        <Link href="/oportunidades" className={buttonClassName({ variant: "secondary" })}>
          Voltar à busca
        </Link>
      </div>
    </section>
  );
}
