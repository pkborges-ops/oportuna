import { prepararListagem } from "./helpers/preparar-listagem.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, readdirSync } from "node:fs";
import { normalizarTexto } from "../lib/matching/normalizar-texto.ts";
import {
  calcularMatch,
  aplicarMatching,
  classificarAderencia,
} from "../lib/matching/calcular-match.ts";
import {
  selecionarPerfil,
  montarDestino,
  lerContexto,
} from "../lib/matching/contexto.ts";

const perfil = {
  id: "p1",
  palavrasChave: ["software"],
  segmento: "Tecnologia da Informação",
  uf: "SC",
  status: "ativo",
};
const oportunidade = {
  id: "o1",
  titulo: "",
  objeto: "Software de tecnologia da informação",
  tags: [],
  modalidade: "",
  uf: "SC",
  dataAbertura: "2026-10-01",
  status: "aberta",
};
const match = (p = {}, o = {}) =>
  calcularMatch({
    perfil: { ...perfil, ...p },
    oportunidade: { ...oportunidade, ...o },
  });

test("normalização remove acentos, caixa, pontuação e espaços", () => {
  assert.equal(
    normalizarTexto("  GESTÃO Pública / Software—Licença!  "),
    "gestao publica software licenca",
  );
});
test("palavra simples, composta direta e termos separados", () => {
  assert.deepEqual(match().palavrasEncontradas, ["software"]);
  for (const objeto of [
    "Gestão Pública",
    "Gestão / Pública",
    "gestão de compras da administração pública",
  ]) {
    assert.deepEqual(
      match({ palavrasChave: ["gestão pública"] }, { objeto })
        .palavrasEncontradas,
      ["gestão pública"],
    );
  }
});
test("palavras inteiras evitam substrings e frases incompletas", () => {
  assert.equal(
    match(
      { palavrasChave: ["obra", "gestão pública"] },
      { objeto: "manobra gestão privada" },
    ).palavrasEncontradas.length,
    0,
  );
});
test("deduplica palavras normalizadas e ignora entradas vazias/stopwords", () => {
  assert.equal(
    match({ palavrasChave: ["Software", "software!", "  ", "de para", "///"] })
      .score,
    75,
  );
});
test("ausência não penaliza e complementares somam no máximo 15", () => {
  assert.equal(match({ palavrasChave: ["ausente"] }).score, 20);
  assert.equal(
    match(
      { palavrasChave: ["software", "licença", "gestão", "ausente"] },
      { objeto: "software licença gestão tecnologia informação" },
    ).score,
    90,
  );
});
test("segmento parcial, repetição e stopwords não inflam cobertura", () => {
  assert.equal(
    match(
      { segmento: "Tecnologia da Informação Informação" },
      { objeto: "software tecnologia" },
    ).score,
    65,
  );
  assert.equal(match({ segmento: "de da para" }).score, 55);
});
test("UF é somente informativa", () => {
  assert.equal(match().score - match({}, { uf: "SP" }).score, 0);
  assert.equal(match({}, { uf: "SP" }).score, 75);
  assert.equal(match({ uf: " sc " }).mesmaUf, true);
  assert.equal(match({ uf: "" }, { uf: "" }).mesmaUf, false);
});
test("sem palavras úteis mantém o segmento; segmento vazio não inventa pontos", () => {
  assert.equal(match({ palavrasChave: [] }).score, 20);
  assert.equal(
    match({ palavrasChave: ["de", "  "] }, { objeto: "tecnologia" }).score,
    10,
  );
  assert.equal(match({ palavrasChave: [], segmento: "" }).score, 0);
});
test("status, porte e tipo não alteram resultado", () => {
  assert.deepEqual(
    match(),
    match({ porte: "Grande" }, { status: "encerrada", tipo: "CREDENCIAMENTO" }),
  );
});
test("metadados não constituem evidência de contratação", () => {
  for (const campo of ["titulo", "tags", "modalidade", "orgao", "cidade"]) {
    const resultado = match({}, {
      objeto: "", titulo: "", tags: [], modalidade: "",
      [campo]: campo === "tags" ? ["software"] : "software",
    });
    assert.equal(resultado.score, 0);
    assert.deepEqual(resultado.palavrasEncontradas, []);
  }
  assert.equal(match({}, { objeto: "software" }).score, 55);
});
test("score limitado a 0–100 em coberturas variadas", () => {
  for (let i = 0; i <= 100; i++) {
    const palavrasChave = Array.from({ length: i }, (_, j) => `termo${j}`);
    const r = match(
      { palavrasChave, segmento: "" },
      { uf: "", objeto: palavrasChave.slice(0, 50).join(" ") },
    );
    assert.ok(r.score >= 0 && r.score <= 100 && Number.isInteger(r.score));
  }
  assert.equal(
    match({ segmento: "", palavrasChave: [] }, { uf: "SP" }).score,
    0,
  );
  assert.equal(match().score, 75);
});
for (const [score, nivel] of [
  [0, "baixa"],
  [39, "baixa"],
  [40, "media"],
  [69, "media"],
  [70, "alta"],
  [100, "alta"],
]) {
  test(`nível ${score}: ${nivel}`, () =>
    assert.equal(classificarAderencia(score), nivel));
}
test("ranking: score desc, data crescente, ausente por último; não muta nem exclui UF", () => {
  const entrada = [
    { ...oportunidade, id: "baixa", objeto: "", dataAbertura: "2026-01-01" },
    { ...oportunidade, id: "tardia", uf: "SP", dataAbertura: "2026-12-01" },
    { ...oportunidade, id: "sem-data", uf: "SP", dataAbertura: "" },
    { ...oportunidade, id: "cedo", uf: "SP", dataAbertura: "2026-09-01" },
  ];
  const antes = structuredClone(entrada);
  assert.deepEqual(
    aplicarMatching(entrada, perfil).map((x) => x.oportunidade.id),
    ["cedo", "tardia", "sem-data", "baixa"],
  );
  assert.deepEqual(entrada, antes);
});
test("determinístico, sem I/O e sem dependências OpenAI/fetch", (t) => {
  t.mock.method(globalThis, "fetch", () =>
    assert.fail("matcher não pode acessar rede"),
  );
  assert.deepEqual(match(), match());
  aplicarMatching([oportunidade], perfil);
  for (const arquivo of readdirSync("lib/matching")) {
    assert.doesNotMatch(
      readFileSync(`lib/matching/${arquivo}`, "utf8"),
      /\bfetch\s*\(|from\s+["'][^"']*(openai|supabase)|\bprocess\.env/,
    );
  }
});
test("seleção explícita ou único ativo; nunca primeiro arbitrário/outro usuário", () => {
  const inativo = { ...perfil, id: "p2", status: "inativo" };
  assert.equal(selecionarPerfil([perfil, inativo]), perfil);
  assert.equal(selecionarPerfil([perfil, { ...perfil, id: "p3" }]), undefined);
  assert.equal(selecionarPerfil([perfil], "outro-usuario"), undefined);
  assert.equal(selecionarPerfil([perfil], ""), undefined);
  assert.equal(selecionarPerfil([inativo]), undefined);
  assert.equal(selecionarPerfil([perfil, inativo], "p2"), inativo);
  assert.equal(selecionarPerfil([]), undefined);
});
test("URL preserva todos os filtros, seleção e detalhes com encoding", () => {
  const contexto = lerContexto({
    busca: "gestão & software",
    status: "aberta",
    uf: "SC",
    perfilId: "p1",
    aderencia: "alta",
  });
  for (const caminho of ["/oportunidades", "/oportunidades/o1"]) {
    const url = new URL(montarDestino(contexto, caminho), "https://local.test");
    assert.equal(url.pathname, caminho);
    for (const chave of ["busca", "status", "uf", "perfilId", "aderencia"])
      assert.equal(url.searchParams.get(chave), contexto[chave]);
  }
});
test("query repetida/inválida segura; sem perfil ignora filtro e não produz score falso", () => {
  const contexto = lerContexto({
    perfilId: ["p1", "p2"],
    aderencia: "invalida",
    status: ["aberta"],
    busca: ["x"],
  });
  assert.equal(contexto.perfilId, "");
  assert.equal(contexto.aderencia, undefined);
  assert.equal(selecionarPerfil([perfil], contexto.perfilId), undefined);
  assert.deepEqual(prepararListagem([oportunidade], undefined, "alta"), [
    { oportunidade },
  ]);
});
test("filtro de aderência usa faixas e mantém nacional sem filtro de UF implícito", () => {
  const lista = [
    { ...oportunidade, uf: "SP" },
    { ...oportunidade, id: "baixa", objeto: "" },
  ];
  assert.equal(
    prepararListagem(lista, perfil, "alta")[0].oportunidade.uf,
    "SP",
  );
  assert.equal(
    prepararListagem(lista, perfil, "baixa")[0].oportunidade.id,
    "baixa",
  );
  assert.equal(prepararListagem(lista, perfil, "media").length, 0);
});

test("expandir o perfil preserva a nota e deduplica sinônimos e plurais", () => {
  const objeto =
    "Universidades corporativas com ambiente virtual de aprendizagem";
  const perfil = { segmento: "universidade corporativa", palavrasChave: [] };
  const pontos = () => match(perfil, { objeto }).score;
  assert.equal(pontos(), 20);
  perfil.palavrasChave.push("universidade corporativa");
  assert.equal(pontos(), 85);
  perfil.palavrasChave.push("universidades corporativas", "licença");
  assert.equal(pontos(), 85);
  perfil.palavrasChave.push("LMS", "sistema de gestão de aprendizagem");
  assert.equal(pontos(), 100);
  assert.deepEqual(match(perfil, { objeto }).palavrasEncontradas, [
    "universidade corporativa",
    "LMS",
  ]);
});
test("negativas respeitam palavras inteiras e expressões na ordem", () => {
  const p = {
    segmento: "",
    palavrasChave: ["cursos", "-empilhadeira", "-gestão pública"],
  };
  assert.equal(match(p, { objeto: "Curso de empilhadeiras" }).score, 0);
  assert.equal(match(p, { objeto: "Curso de gestão pública" }).score, 0);
  assert.equal(
    match(p, { objeto: "Curso de administração pública e gestão" }).score,
    15,
  );
  assert.equal(match(p, { objeto: "Curso de microempilhadeira" }).score, 15);
});
test("expressão direta supera termos dispersos e ignora metadados", () => {
  const p = { segmento: "", palavrasChave: ["gestão de pessoas"] };
  assert.equal(match(p, { objeto: "Gestão de pessoas" }).score, 65);
  assert.equal(match(p, { objeto: "Gestão estratégica de pessoas" }).score, 40);
  assert.equal(match(p, { titulo: "Gestão", objeto: "Pessoas" }).score, 0);
});


test("Olinda 008/2026: material de expediente não é gestão de pessoas", () => {
  const p = { palavrasChave: ["Gestão de pessoas"], segmento: "Consultoria e mentoria de gestão de pessoas", uf: "SC" };
  const objeto = "Formação de Registro de Preços para eventual aquisição de material de expediente visando atender as necessidades da Secretaria de Gestão de Pessoas e Administração e demais secretarias relacionadas no item 3.3 do Edital, conforme condições, quantidades e exigências estabelecidas no Edital e seus anexos.";
  const o = { titulo: "Pregão - Eletrônico 008/2026", orgao: "MUNICIPIO DE OLINDA", objeto, uf: "PE" };
  const resultado = match(p, o);
  assert.equal(resultado.score, 0);
  assert.deepEqual(resultado.palavrasEncontradas, []);
  assert.deepEqual(resultado.termosSegmentoEncontrados, []);
  assert.ok(resultado.score < 50);
  assert.equal(match({ palavrasChave: ["material de expediente"], segmento: "" }, o).score, 65);
});

test("beneficiário não pontua nem bloqueia, mas serviço real continua relevante", () => {
  const p = { palavrasChave: ["gestão de pessoas"], segmento: "gestão de pessoas" };
  for (const objeto of [
    "Aquisição de papel para a Secretaria de Gestão de Pessoas",
    "Aquisição de papel destinado à Secretaria de Gestão de Pessoas",
    "Aquisição de papel em atendimento às demandas da Diretoria de Gestão de Pessoas",
    "Aquisição de papel para atender às necessidades do Departamento de Gestão de Pessoas",
  ]) assert.equal(match(p, { objeto }).score, 0, objeto);
  for (const objeto of [
    "Contratação de consultoria em gestão de pessoas para a Secretaria de Administração",
    "Capacitação em gestão de pessoas para servidores",
    "Aquisição de papel para a Secretaria de Administração; contratação de consultoria em gestão de pessoas",
  ]) assert.equal(match(p, { objeto }).score, 85, objeto);
  assert.equal(match({ palavrasChave: ["papel", "-gestão de pessoas"], segmento: "" },
    { objeto: "Aquisição de papel para a Secretaria de Gestão de Pessoas" }).score, 55);
});
