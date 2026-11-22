import Link from "next/link";

import { buttonClassName } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { BrandWordmark } from "@/components/layout/brand-wordmark";

const navigation = [
  { href: "#como-funciona", label: "Como funciona" },
  { href: "#planos", label: "Planos" },
  { href: "#perguntas-frequentes", label: "Perguntas frequentes" },
];

const steps = [
  {
    icon: "▥",
    title: "Conte sobre sua empresa",
    description: "Informe o que você vende ou quais serviços oferece e onde deseja atuar.",
  },
  {
    icon: "◎",
    title: "Encontre licitações",
    description: "Veja oportunidades compatíveis com o perfil e a região da sua empresa.",
  },
  {
    icon: "✓",
    title: "Saiba como participar",
    description: "Confira as orientações disponíveis e consulte o edital para confirmar os requisitos e prazos.",
  },
];

const questions = [
  {
    question: "Preciso já ter participado de uma licitação?",
    answer: "Você pode começar criando um perfil da sua empresa. Use as informações das oportunidades e o edital para conhecer os requisitos de cada processo.",
  },
  {
    question: "Onde envio minha proposta?",
    answer: "A proposta é enviada pelo canal indicado no edital. Quando houver informações de participação disponíveis, a Licipa apresenta o portal ou o link para consulta.",
  },
  {
    question: "Posso começar gratuitamente?",
    answer: "Sim. Crie sua conta para começar no plano gratuito. Depois de entrar, você pode consultar os planos e os recursos disponíveis no painel.",
  },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-surface text-brand-navy">
      <header className="mx-auto grid max-w-7xl grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-4 px-5 py-5 sm:px-8 lg:grid-cols-[auto_1fr_auto]">
        <Link href="/" className="justify-self-start rounded-control text-brand-navy">
          <BrandWordmark className="block w-20 sm:w-28" />
        </Link>

        <nav aria-label="Navegação principal" className="col-span-2 row-start-2 flex flex-wrap gap-x-4 gap-y-1 border-t border-divider pt-3 text-sm font-semibold lg:col-span-1 lg:row-start-1 lg:justify-center lg:gap-7 lg:border-0 lg:pt-0">
          {navigation.map(({ href, label }) => (
            <a key={href} href={href} className="inline-flex min-h-9 items-center rounded-control hover:text-brand-ink hover:underline">
              {label}
            </a>
          ))}
        </nav>

        <div className="col-start-2 row-start-1 flex flex-wrap justify-end gap-2 lg:col-start-3">
          <Link href="/login" className={buttonClassName({ variant: "secondary", className: "whitespace-nowrap max-sm:px-2.5" })}>
            Entrar
          </Link>
          <Link href="/cadastro" className={buttonClassName({ className: "whitespace-nowrap max-sm:px-2.5" })}>
            Criar conta grátis
          </Link>
        </div>
      </header>

      <main>
        <section aria-labelledby="home-title" className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-10 sm:px-8 sm:py-16 lg:grid-cols-[1.24fr_1fr] lg:gap-14 lg:py-20">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-2 rounded-full bg-brand-light px-4 py-2 text-sm font-semibold sm:text-base">
              <span aria-hidden="true" className="text-brand-ink">✦</span>
              Da oportunidade à participação.
            </p>
            <h1 id="home-title" className="mt-5 text-[clamp(2.1rem,5.2vw,4.25rem)] leading-[1.05] font-bold tracking-tight text-balance">
              Encontre oportunidades para sua empresa vender <span className="decoration-brand-cyan decoration-[0.12em] underline underline-offset-[0.12em]">ao governo.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted sm:text-xl">
              A Licipa encontra licitações compatíveis com seu negócio e ajuda você a entender como participar.
            </p>
            <Link href="/cadastro" className={buttonClassName({ size: "lg", className: "mt-8 w-full sm:w-fit" })}>
              Criar conta grátis
            </Link>
          </div>

          <div className="relative isolate mx-auto w-full max-w-xl px-2 py-6 sm:px-6 sm:py-9">
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-2 inset-y-5 -z-10 rounded-[2rem] bg-brand-light sm:inset-x-0 sm:-rotate-6" />
            <div aria-hidden="true" className="pointer-events-none absolute right-0 bottom-0 -z-10 h-3/4 w-2/3 rounded-[2rem] bg-brand-cyan/20 sm:rotate-6" />
            <Card className="relative p-5 shadow-xl shadow-brand-navy/10 sm:p-7">
              <p className="inline-flex items-center gap-2 rounded-full bg-brand-light px-3 py-1.5 text-sm font-semibold">
                <span aria-hidden="true" className="text-brand-ink">✦</span>
                Oportunidade demonstrativa
              </p>
              <h2 className="mt-4 text-2xl leading-tight font-bold tracking-tight sm:text-3xl">
                Fornecimento de materiais de construção
              </h2>
              <dl className="mt-4 grid gap-2 text-sm sm:text-base">
                <div className="flex flex-wrap gap-x-2">
                  <dt className="text-muted">Órgão</dt>
                  <dd className="font-medium">Prefeitura Municipal (exemplo)</dd>
                </div>
                <div className="flex flex-wrap gap-x-2">
                  <dt className="text-muted">Localização</dt>
                  <dd className="font-medium">Santa Catarina</dd>
                </div>
              </dl>
              <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-divider pt-4 sm:gap-5">
                <div>
                  <dt className="text-sm leading-snug text-muted">Valor estimado</dt>
                  <dd className="mt-1 text-lg font-bold tracking-tight sm:text-xl">R$ 85.000</dd>
                </div>
                <div className="border-l border-divider pl-3 sm:pl-5">
                  <dt className="text-sm leading-snug text-muted">Prazo para propostas</dt>
                  <dd className="mt-1 text-lg font-bold tracking-tight sm:text-xl">15 de dezembro</dd>
                </div>
              </dl>
            </Card>
          </div>
        </section>

        <section id="como-funciona" aria-label="Como funciona" className="mx-auto max-w-7xl scroll-mt-6 px-5 pt-6 pb-12 sm:px-8 sm:pb-16">
          <ol className="grid list-none gap-6 lg:grid-cols-3 lg:gap-8" role="list">
            {steps.map(({ icon, title, description }) => (
              <li key={title} className="flex items-start gap-4">
                <span aria-hidden="true" className="grid size-13 shrink-0 place-items-center rounded-panel bg-brand-light text-3xl font-semibold text-brand-ink sm:size-16">{icon}</span>
                <div>
                  <h2 className="text-lg font-bold tracking-tight sm:text-xl">{title}</h2>
                  <p className="mt-1 leading-relaxed text-muted">{description}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section id="planos" aria-labelledby="planos-title" className="scroll-mt-6 border-y border-divider bg-brand-light">
          <div className="mx-auto flex max-w-7xl flex-col items-start gap-5 px-5 py-10 sm:px-8 sm:py-12 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 id="planos-title" className="text-2xl font-bold tracking-tight sm:text-3xl">Planos</h2>
              <p className="mt-2 max-w-xl text-base leading-relaxed text-muted">
                Comece no plano gratuito. No painel, você pode consultar os recursos e as opções de assinatura disponíveis.
              </p>
            </div>
            <Link href="/planos" className={buttonClassName({ variant: "secondary", size: "lg", className: "w-full bg-surface sm:w-fit" })}>
              Ver planos no painel
            </Link>
          </div>
        </section>

        <section id="perguntas-frequentes" aria-labelledby="faq-title" className="mx-auto max-w-3xl scroll-mt-6 px-5 py-12 sm:px-8 sm:py-16">
          <h2 id="faq-title" className="text-2xl font-bold tracking-tight sm:text-3xl">Perguntas frequentes</h2>
          <div className="mt-5 divide-y divide-divider border-y border-divider">
            {questions.map(({ question, answer }) => (
              <details key={question} className="py-2">
                <summary className="cursor-pointer rounded-control px-2 py-3 font-semibold hover:bg-brand-light">
                  {question}
                </summary>
                <p className="px-2 pt-1 pb-4 leading-relaxed text-muted">{answer}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
