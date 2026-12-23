import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { calcularMatch } from "../lib/matching/calcular-match.ts";
import { explicarAderencia } from "../lib/matching/explicar.ts";
import { BadgeAderencia, MotivosAderencia } from "../components/oportunidades/aderencia.tsx";
import { montarConteudoHtml, montarConteudoTexto } from "../lib/email/alertas-email.ts";

const perfil = { palavrasChave: ["software", "-papel"], segmento: "sistemas", uf: "SP" };
const calcular = titulo => calcularMatch({
  perfil, oportunidade: { titulo, objeto: "", tags: [], modalidade: "", uf: "SC" },
});

test("cartão e detalhe exibem a nota do perfil e explicam os termos", () => {
  const match = calcular("Software de sistemas");
  assert.match(renderToStaticMarkup(createElement(BadgeAderencia, { match })), /75% de aderência/);
  const compacto = renderToStaticMarkup(createElement(MotivosAderencia, { match, compacto: true }));
  assert.match(compacto, /Palavras-chave identificadas: software/);
  assert.match(compacto, /Termos do segmento: sistema\./);
  const detalhe = renderToStaticMarkup(createElement(MotivosAderencia, { match }));
  assert.match(detalhe, /Por que essa oportunidade combina/);
  assert.match(detalhe, /Melhor correspondência/);
});

test("nota zero distingue exclusão de ausência de correspondência", () => {
  assert.match(explicarAderencia(calcular("software papel"))[0], /termo negativo.*papel/);
  assert.match(explicarAderencia(calcular("uniformes"))[0], /Nenhuma palavra-chave/);
});

test("e-mail em texto e HTML mantém a explicação do cartão e escapa conteúdo", () => {
  const match = calcular("Software de sistemas");
  const resumo = explicarAderencia(match, true).join(" ");
  const dados = { nomePerfil: "A&B", oportunidades: [
    { titulo: "<teste>", orgao: "Órgão", score: match.score, resumo },
  ] };
  for (const corpo of [montarConteudoTexto(dados), montarConteudoHtml(dados)]) {
    assert.match(corpo, /75% de aderência/);
    assert.ok(corpo.includes(resumo));
    assert.match(corpo, /Licipa/);
  }
  assert.match(montarConteudoHtml(dados), /&lt;teste&gt;/);
  assert.doesNotMatch(montarConteudoHtml(dados), /<teste>/);
});
