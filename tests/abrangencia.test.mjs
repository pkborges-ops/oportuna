import test from "node:test";
import assert from "node:assert/strict";
import { lerAbrangencia, regioes } from "../lib/matching/abrangencia.ts";
import { aplicarMatching } from "../lib/matching/calcular-match.ts";

function ler(modo, ufs) {
  const dados = new FormData();
  dados.set("abrangencia", modo);
  for (const uf of ufs) dados.append("ufsInteresse", uf);
  return lerAbrangencia(dados);
}
const perfil = { uf: "SC", segmento: "", palavrasChave: ["software"] };
const itens = ["SC","SP","RS","BA",""].map(uf => ({
  uf, titulo: "Pregão", objeto: "Software", tags: [], modalidade: "", dataAbertura: "2026-12-23",
}));

test("cinco regiões cobrem as 27 UFs uma vez", () => {
  const todas = Object.values(regioes).flat();
  assert.equal(todas.length, 27);
  assert.equal(ler("selecionar", todas).length, 27);
});
test("regiões e UFs avulsas podem ser combinadas", () => {
  assert.deepEqual(ler("selecionar", [...regioes.Sul,"SC","BA"]), ["BA","PR","RS","SC"]);
});
test("seleção inválida não vira Brasil inteiro", () => {
  for (const ufs of [[],["XX"],["SC","x"]]) assert.throws(() => ler("selecionar", ufs));
  assert.throws(() => ler("errado", ["SP"]));
});
test("perfis antigos e Brasil inteiro incluem oportunidades sem UF", () => {
  assert.equal(aplicarMatching(itens, perfil).length, 5);
  assert.equal(aplicarMatching(itens, {...perfil, ufsInteresse: ler("brasil", ["SC"])}).length, 5);
});
test("abrangência restringe resultados sem alterar nota ou privilegiar a sede", () => {
  const resultado = aplicarMatching(itens, {...perfil, ufsInteresse: ["BA","SP"]});
  assert.deepEqual(resultado.map(x => x.oportunidade.uf), ["SP","BA"]);
  assert.equal(resultado[0].match.score, aplicarMatching(itens, perfil)[0].match.score);
});
