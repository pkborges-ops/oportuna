import { transformarContratacao } from "@/lib/oportunidades/normalizar-pncp";
import { aceitarContratacaoPncp } from "@/lib/oportunidades/filtrar-pncp";
import type { ContratacaoPncp } from "@/services/pncp-service";
import { criarRepositorioPncp } from "@/services/sincronizacao-pncp-service";

type Registro = ContratacaoPncp & {
  situacaoCompraId?: number | string;
  dataAtualizacaoGlobal?: string;
  dataAtualizacao?: string;
};

function brasilia(data?: string) {
  if (!data || !/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(data) || /(?:Z|[+-]\d\d:?\d\d)$/i.test(data)) return data;
  return data + "-03:00";
}

// Uma página da consulta direta. O chamador só deve avançar a fila após sucesso.
export async function gravarPaginaPncp(
  supabase: Parameters<typeof criarRepositorioPncp>[0],
  contratacoes: readonly Registro[],
  modalidadeId: number,
) {
  const porCodigo = new Map<string, NonNullable<ReturnType<typeof transformarContratacao>> & {pncp_situacao: string | null; pncp_versao: string | null}>();
  let filtradas = 0;
  for (const item of contratacoes) {
    if (item.modalidadeId !== modalidadeId) {
      throw new Error("Modalidade inesperada na página PNCP.");
    }
    if (!aceitarContratacaoPncp(item)) {
      filtradas++;
      continue;
    }
    const edital = transformarContratacao({...item, dataEncerramentoProposta: brasilia(item.dataEncerramentoProposta)});
    if (!edital) throw new Error("Edital PNCP inválido. Revisar página antes de avançar.");
    const situacao = Number(item.situacaoCompraId);
    if ([2,3].includes(situacao)) edital.status = "encerrada";
    else if (situacao === 4 || /suspens/i.test(item.situacaoCompraNome ?? "")) edital.status = "em_analise";
    const versao = brasilia(item.dataAtualizacaoGlobal || item.dataAtualizacao) || null;
    const anterior = porCodigo.get(edital.codigo)?.pncp_versao;
    if (anterior && (!versao || Date.parse(anterior) > Date.parse(versao))) continue;
    porCodigo.set(edital.codigo, {...edital, pncp_situacao: item.situacaoCompraNome || null, pncp_versao: versao});
  }
  if (porCodigo.size) await criarRepositorioPncp(supabase).gravar([...porCodigo.values()]);
  return {
    consultadas: contratacoes.length,
    gravadas: porCodigo.size,
    filtradas,
    repetidas: contratacoes.length - filtradas - porCodigo.size,
  };
}
