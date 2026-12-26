import test from "node:test";
import assert from "node:assert/strict";
import { gravarPaginaPncp } from "../supabase/functions/pncp-gravar-pagina/pagina.mjs";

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


import { prepararCorrecao } from "../supabase/functions/pncp-corrigir-pagina/pagina.mjs";

test("corrige apenas ausentes, sem sobrescrever dados", async () => {
  const ids = new Set(["original"]);
  const banco = { from: () => ({ upsert(linhas, opcoes) {
    assert.deepEqual(opcoes, { onConflict: "codigo", ignoreDuplicates: true });
    const data = linhas.filter(x => !ids.has(x.codigo));
    data.forEach(x => ids.add(x.codigo));
    return { select: () => ({ abortSignal: async () => ({ data }) }) };
  } }) };
  const lote = [{...item, numeroControlePNCP:"original"},item,item];
  assert.deepEqual(await prepararCorrecao(banco,lote,6),["teste-1"]);
  assert.deepEqual(await prepararCorrecao(banco,lote,6),[]);
  assert.deepEqual(await prepararCorrecao(banco,[{...item, modalidadeId:8}],8),[]);
});

test("pncp-gravar-pagina valida dispensa com disputa e rejeita campos conflitantes", async () => {
  const { aceitarContratacaoPncp: aceita } = await import("../supabase/functions/pncp-gravar-pagina/pagina.mjs");
  const aviso = {modalidadeId:8, modoDisputaId:4, tipoInstrumentoConvocatorioCodigo:2,
    tipoInstrumentoConvocatorioNome:"Aviso de Contratação Direta", modoDisputaNome:"Dispensa Com Disputa"};
  assert.equal(aceita(aviso), true);
  assert.equal(aceita({...aviso,tipoInstrumentoConvocatorioCodigo:undefined,tipoInstrumentoConvocatorioId:2}), true);
  for(const patch of [{modoDisputaId:5},{tipoInstrumentoConvocatorioCodigo:3},{tipoInstrumentoConvocatorioId:3},
    {tipoInstrumentoConvocatorioCodigo:null},{modoDisputaNome:"Não se aplica"},{modalidadeId:9}])
    assert.equal(aceita({...aviso,...patch}),false);
});

test("pncp-corrigir-pagina valida dispensa com disputa e rejeita campos conflitantes", async () => {
  const { aceitarContratacaoPncp: aceita } = await import("../supabase/functions/pncp-corrigir-pagina/pagina.mjs");
  const aviso = {modalidadeId:8, modoDisputaId:4, tipoInstrumentoConvocatorioCodigo:2,
    tipoInstrumentoConvocatorioNome:"Aviso de Contratação Direta", modoDisputaNome:"Dispensa Com Disputa"};
  assert.equal(aceita(aviso), true);
  assert.equal(aceita({...aviso,tipoInstrumentoConvocatorioCodigo:undefined,tipoInstrumentoConvocatorioId:2}), true);
  for(const patch of [{modoDisputaId:5},{tipoInstrumentoConvocatorioCodigo:3},{tipoInstrumentoConvocatorioId:3},
    {tipoInstrumentoConvocatorioCodigo:null},{modoDisputaNome:"Não se aplica"},{modalidadeId:9}])
    assert.equal(aceita({...aviso,...patch}),false);
});
