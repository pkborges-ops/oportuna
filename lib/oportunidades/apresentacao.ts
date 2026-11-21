import { formatarData, formatarMoeda } from "@/lib/formatters";

const formatoPrazo = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

export function lerPrazo(valor?: string) {
  if (!valor) return null;
  const data = new Date(valor);
  return Number.isFinite(data.getTime()) ? data : null;
}

export function apresentarPrazo(valor?: string) {
  const data = lerPrazo(valor);
  return data ? formatoPrazo.format(data) : null;
}

export function apresentarData(valor?: string) {
  if (!valor || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return "Não informada";
  const data = new Date(`${valor}T00:00:00Z`);
  if (!Number.isFinite(data.getTime()) || data.toISOString().slice(0, 10) !== valor) return "Não informada";
  return formatarData(valor);
}

export function apresentarValorEstimado(valor: number) {
  return Number.isFinite(valor) && valor > 0 ? formatarMoeda(valor) : "Não informado";
}

export function apresentarLocal(cidade: string, uf: string) {
  return [cidade?.trim(), uf?.trim()].filter(Boolean).join(" / ") || "Não informado";
}
