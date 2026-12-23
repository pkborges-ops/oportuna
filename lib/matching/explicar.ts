import type { OpportunityMatch } from "@/lib/matching/calcular-match";

export function explicarAderencia(match: OpportunityMatch, compacto = false) {
  const { palavrasEncontradas, termosSegmentoEncontrados, score, motivos } = match;
  if (!score) {
    const bloqueio = motivos.find(m => m.includes("termo negativo"));
    return [bloqueio ?? "Nenhuma palavra-chave ou termo do segmento correspondeu ao edital."];
  }
  const linhas: string[] = [];
  if (palavrasEncontradas.length) {
    linhas.push(`Palavras-chave identificadas: ${palavrasEncontradas.join(", ")}.`);
  }
  if (termosSegmentoEncontrados.length) {
    linhas.push(`Termos do segmento: ${termosSegmentoEncontrados.join(", ")}.`);
  }
  if (motivos[0] && (!compacto || !linhas.length)) linhas.push(motivos[0]);
  return linhas;
}
