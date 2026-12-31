import type { Opportunity, Profile } from "@/types";
import { normalizarTexto, STOPWORDS } from "@/lib/matching/normalizar-texto";

export type MatchLevel = "alta" | "media" | "baixa";
export type OpportunityMatch = {
  score: number;
  nivel: MatchLevel;
  palavrasEncontradas: string[];
  termosSegmentoEncontrados: string[];
  mesmaUf: boolean;
  motivos: string[];
};

type PerfilMatching = Pick<Profile, "palavrasChave" | "segmento" | "uf"> & { ufsInteresse?: string[] };
type OportunidadeMatching = Pick<
  Opportunity,
  "titulo" | "objeto" | "tags" | "modalidade" | "uf"
>;

export function classificarAderencia(score: number): MatchLevel {
  return score >= 70 ? "alta" : score >= 40 ? "media" : "baixa";
}

// Vocabulário delimitado para evitar cortar siglas ou nomes terminados em S.
const formas = new Map(
  Object.entries({
    cursos: "curso",
    treinamentos: "treinamento",
    capacitacoes: "capacitacao",
    universidades: "universidade",
    corporativas: "corporativa",
    corporativos: "corporativo",
    plataformas: "plataforma",
    sistemas: "sistema",
    colaboradores: "colaborador",
    servidores: "servidor",
    liderancas: "lideranca",
    pessoas: "pessoa",
    servicos: "servico",
    materiais: "material",
    produtos: "produto",
    equipamentos: "equipamento",
    licencas: "licenca",
    softwares: "software",
    computadores: "computador",
    escolas: "escola",
    veiculos: "veiculo",
    medicamentos: "medicamento",
    empilhadeiras: "empilhadeira",
    consultorias: "consultoria",
    ambientes: "ambiente",
    virtuais: "virtual",
    aquisicoes: "aquisicao",
    contratacoes: "contratacao",
  }),
);
const genericas = new Set([
  "curso",
  "treinamento",
  "capacitacao",
  "servico",
  "material",
  "produto",
  "equipamento",
  "fornecimento",
  "aquisicao",
  "contratacao",
  "sistema",
  "plataforma",
  "gestao",
]);

function canonico(texto: string) {
  const termos = normalizarTexto(texto)
    .split(" ")
    .filter((t) => t && !STOPWORDS.has(t))
    .map((t) => formas.get(t) ?? t);
  return termos
    .join(" ")
    .replace(
      /\b(ambiente virtual aprendizagem|sistema gestao aprendizagem|learning management system)\b/g,
      "lms",
    )
    .replace(/\b(educacao|ensino) distancia\b/g, "ead");
}

// Não remove "gestão de pessoas" quando é o serviço solicitado.
// Uma nova oração delimitada continua disponível para pontuar.
const contextoBeneficiario = /(^| )(?:(?:(?:visando(?: a)?|para|a fim de) )?(?:atender|suprir|satisfazer) (?:a |as |o |os )?(?:(?:necessidades|demandas) (?:da|das|do|dos) )?|para (?:a |as |o |os )?|destinad[oa]s? (?:a|as|ao|aos) |solicitad[oa]s? (?:pela|pelas|pelo|pelos) |em atendimento (?:a |as |ao |aos )?(?:(?:necessidades|demandas) (?:da|das|do|dos) )?)(?:secretarias?|departamentos?|diretorias?|superintendencias?|coordenadorias?|gerencias?|prefeituras?|municipios?|autarquias?|ministerios?)(?: |$).*/;

function prepararPerfil(perfil: PerfilMatching) {
  const palavras = new Map<string, string>();
  for (const entrada of perfil.palavrasChave) {
    const original = entrada.trim();
    const frase = canonico(original);
    if (!frase) continue;
    const chave = (original.startsWith("-") ? "-" : "") + frase;
    if (!palavras.has(chave)) palavras.set(chave, original);
  }
  const segmento = [
    ...new Set(canonico(perfil.segmento).split(" ").filter(Boolean)),
  ];
  return { palavras, segmento, uf: perfil.uf.trim().toUpperCase() };
}

function calcularComPerfil(
  perfil: ReturnType<typeof prepararPerfil>,
  oportunidade: OportunidadeMatching,
): OpportunityMatch {
  // Somente o objeto fornece evidência comercial. Título, tags e modalidade
  // são metadados de busca, não bens ou serviços contratados.
  // Beneficiários podem aparecer até dentro do próprio objeto do PNCP.
  const texto = " " + oportunidade.objeto
    .split(/[;\r\n]+|\.[ \t]+/)
    .map((trecho) => canonico(normalizarTexto(trecho).replace(contextoBeneficiario, "")))
    .filter(Boolean)
    .join(" | ") + " ";
  const tokens = new Set(texto.split(" "));
  const palavrasEncontradas: string[] = [];
  const negativas: string[] = [];
  let melhor = 0;
  let especificas = 0;
  for (const [chave, original] of perfil.palavras) {
    if (chave.startsWith("-")) {
      if (texto.includes(" " + chave.slice(1) + " ")) negativas.push(original);
      continue;
    }
    const termos = chave.split(" ");
    if (!termos.every((t) => tokens.has(t))) continue;
    palavrasEncontradas.push(original);
    if (genericas.has(chave)) {
      melhor = Math.max(melhor, 15);
      continue;
    }
    const direta = texto.includes(" " + chave + " ");
    const pontos = !direta
      ? 40
      : termos.length > 1 || chave === "lms" || chave === "ead"
        ? 65
        : 55;
    melhor = Math.max(melhor, pontos);
    if (direta) especificas++;
  }
  const termosSegmentoEncontrados = perfil.segmento.filter((t) =>
    tokens.has(t),
  );
  const bonus = especificas > 1 ? 15 : 0;
  const segmento = perfil.segmento.length
    ? Math.round(
        (20 * termosSegmentoEncontrados.length) / perfil.segmento.length,
      )
    : 0;
  const score = negativas.length ? 0 : melhor + bonus + segmento;
  const mesmaUf =
    /^[A-Z]{2}$/.test(perfil.uf) &&
    perfil.uf === oportunidade.uf.trim().toUpperCase();
  const motivos = negativas.length
    ? [`Aderência zerada por termo negativo (${negativas.join(", ")}).`]
    : [
        `Melhor correspondência +${melhor}, complementares +${bonus}, segmento +${segmento}.`,
      ];
  if (palavrasEncontradas.length)
    motivos.push(`Palavras encontradas: ${palavrasEncontradas.join(", ")}.`);
  return {
    score,
    nivel: classificarAderencia(score),
    palavrasEncontradas,
    termosSegmentoEncontrados,
    mesmaUf,
    motivos,
  };
}

export function calcularMatch({
  perfil,
  oportunidade,
}: {
  perfil: PerfilMatching;
  oportunidade: OportunidadeMatching;
}): OpportunityMatch {
  return calcularComPerfil(prepararPerfil(perfil), oportunidade);
}

function dataOrdenacao(data: string): number {
  const timestamp = Date.parse(data);
  return Number.isFinite(timestamp) ? timestamp : Infinity;
}

export function aplicarMatching(
  oportunidades: readonly Opportunity[],
  perfil: PerfilMatching,
) {
  const preparado = prepararPerfil(perfil);
  return oportunidades
    .filter(o => !perfil.ufsInteresse?.length || perfil.ufsInteresse.includes(o.uf))
    .map((oportunidade) => ({
      oportunidade,
      match: calcularComPerfil(preparado, oportunidade),
    }))
    .sort(
      (a, b) =>
        b.match.score - a.match.score ||
        dataOrdenacao(a.oportunidade.dataAbertura) -
          dataOrdenacao(b.oportunidade.dataAbertura),
    );
}
