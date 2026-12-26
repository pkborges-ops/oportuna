import test from "node:test";
import assert from "node:assert/strict";
import { gravarPaginaPncp } from "@/services/gravar-pagina-pncp";

const item = { modalidadeId: 6, numeroControlePNCP: "teste-1", dataPublicacaoPncp: "2026-12-14" };

test("grava uma vez por código e reimporta com upsert", async () => {
  const chamadas = [];
  const banco = { from(tabela) {
    assert.equal(tabela, "oportunidades_editais");
    return { upsert(dados, opcoes) {
      assert.equal(opcoes.onConflict, "codigo");
      chamadas.push(dados);
      return { abortSignal: async () => ({ error: null }) };
    }};
  }};
  const resumo = await gravarPaginaPncp(banco, [item, item], 6);
  assert.equal(resumo.repetidas, 1);
  await gravarPaginaPncp(banco, [{ ...item, objetoCompra: "Revisão" }], 6);
  assert.deepEqual(chamadas.map(lote => lote.map(e => e.codigo)), [["teste-1"], ["teste-1"]]);
  assert.equal(chamadas[1][0].objeto, "Revisão");
});

test("propaga erro de gravação para impedir avanço da fila", async () => {
  const banco = { from: () => ({ upsert: () => ({ abortSignal: async () => ({ error: {} }) }) }) };
  await assert.rejects(gravarPaginaPncp(banco, [item], 6), /Falha ao salvar/);
});
