import { explicarAderencia } from "@/lib/matching/explicar";
import type { OpportunityMatch } from "@/lib/matching/calcular-match";

const niveis = { alta: "Alta", media: "Média", baixa: "Baixa" };
const cores = {
  alta: "bg-emerald-100 text-emerald-900",
  media: "bg-amber-100 text-amber-900",
  baixa: "bg-slate-100 text-slate-700",
};

export function BadgeAderencia({ match }: { match: OpportunityMatch }) {
  return (
    <span
      className={`w-fit rounded-md px-3 py-1 text-sm font-bold ${cores[match.nivel]}`}
    >
      {match.score}% de aderência · {niveis[match.nivel]}
    </span>
  );
}

export function MotivosAderencia({
  match,
  compacto = false,
}: {
  match: OpportunityMatch;
  compacto?: boolean;
}) {
  return (
    <div className="grid gap-1 text-sm text-slate-600">
      {!compacto && (
        <h3 className="font-semibold text-slate-900">
          {match.score > 0 ? "Por que essa oportunidade combina com sua empresa?" : "Por que a aderência é zero?"}
        </h3>
      )}
      <ul aria-label="Motivos da aderência" className="grid gap-1">
        {explicarAderencia(match, compacto).map(motivo => <li key={motivo}>{motivo}</li>)}
      </ul>
      {!compacto && <p>A nota mede a correspondência com o perfil. Confira os requisitos no edital.</p>}
    </div>
  );
}
