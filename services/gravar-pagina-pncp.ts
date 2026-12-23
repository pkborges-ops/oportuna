import { transformarContratacao } from "@/lib/oportunidades/normalizar-pncp";
import { aceitarContratacaoPncp } from "@/lib/oportunidades/filtrar-pncp";
import type { ContratacaoPncp } from "@/services/pncp-service";
import { criarRepositorioPncp } from "@/services/sincronizacao-pncp-service";

// Uma página da consulta direta. O chamador só deve avançar a fila após sucesso.
export async function gravarPaginaPncp(
  supabase: Parameters<typeof criarRepositorioPncp>[0],
  contratacoes: readonly ContratacaoPncp[],
  modalidadeId: number,
) {
  const porCodigo = new Map<string, NonNullable<ReturnType<typeof transformarContratacao>>>();
  let filtradas = 0;
  for (const item of contratacoes) {
    if (item.modalidadeId !== modalidadeId) {
      throw new Error("Modalidade inesperada na página PNCP.");
    }
    if (!aceitarContratacaoPncp(item)) {
      filtradas++;
      continue;
    }
    const edital = transformarContratacao(item);
    if (!edital) throw new Error("Edital PNCP inválido. Revisar página antes de avançar.");
    porCodigo.set(edital.codigo, edital);
  }
  if (porCodigo.size) await criarRepositorioPncp(supabase).gravar([...porCodigo.values()]);
  return {
    consultadas: contratacoes.length,
    gravadas: porCodigo.size,
    filtradas,
    repetidas: contratacoes.length - filtradas - porCodigo.size,
  };
}
