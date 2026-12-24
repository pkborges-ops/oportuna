

// Domínio oficial: https://pncp.gov.br/api/pncp/v1/modalidades
// Manter os aliases históricos em sincronia com a migration origem/tipo.
const modalidades = [
  [1, "leilão-eletrônico", "LICITACAO"],
  [2, "diálogo competitivo", "LICITACAO"],
  [3, "concurso", "LICITACAO"],
  [4, "concorrência-eletrônica", "LICITACAO"],
  [5, "concorrência-presencial", "LICITACAO"],
  [6, "pregão-eletrônico", "LICITACAO"],
  [7, "pregão-presencial", "LICITACAO"],
  [8, "dispensa", "CONTRATACAO_DIRETA"],
  [9, "inexigibilidade", "CONTRATACAO_DIRETA"],
  [10, "manifestação de interesse", "OUTRO"],
  [11, "pré-qualificação", "OUTRO"],
  [12, "credenciamento", "CREDENCIAMENTO"],
  [13, "leilão-presencial", "LICITACAO"],
  [14, "inaplicabilidade da licitação", "OUTRO"],
  [15, "chamada pública", "OUTRO"],
  [16, "concorrência-eletrônica internacional", "LICITACAO"],
  [17, "concorrência-presencial internacional", "LICITACAO"],
  [18, "pregão-eletrônico internacional", "LICITACAO"],
  [19, "pregão-presencial internacional", "LICITACAO"],
]                                                                             ;

const porId = new Map                         (
  modalidades.map(([id, , tipo]) => [id, tipo]),
);
const porNome = new Map                         (
  modalidades.map(([, nome, tipo]) => [nome, tipo]),
);
porNome.set("dispensa de licitação", "CONTRATACAO_DIRETA");

function normalizarNome(nome        ) {
  return nome.toLowerCase().trim().replace(/\s+/g, " ")
    .replace(/\s*[-–—]\s*/g, "-");
}

export function classificarPncp({
  modalidadeId,
  modalidadeNome,
}


 )                  {
  const peloNome = porNome.get(normalizarNome(modalidadeNome ?? ""));

  if (modalidadeId != null) {
    const peloId = porId.get(modalidadeId);
    // ID desconhecido ou categorias conflitantes não permitem classificação segura.
    if (!peloId || (peloNome !== undefined && peloNome !== peloId)) {
      return "OUTRO";
    }
    return peloId;
  }

  return peloNome ?? "OUTRO";
}




function nomeConfere(nome                           , esperado        ) {
  return !nome?.trim() || nome.trim().toLocaleLowerCase("pt-BR") === esperado.toLocaleLowerCase("pt-BR");
}

// Domínios ativos e conformidade consultados na API oficial em 2026-09-18.
export function ehDispensaEletronicaComDisputa(c                 ) {
  return c.modalidadeId === 8 && (c.tipoInstrumentoConvocatorioCodigo ?? c.tipoInstrumentoConvocatorioId) === 2 &&
    (c.tipoInstrumentoConvocatorioId == null || c.tipoInstrumentoConvocatorioId === 2) &&
    c.modoDisputaId === 4 &&
    nomeConfere(c.tipoInstrumentoConvocatorioNome, "Aviso de Contratação Direta") &&
    nomeConfere(c.modoDisputaNome, "Dispensa Com Disputa");
}

export function aceitarContratacaoPncp(c                 ) {
  return c.modalidadeId === 6 || c.modalidadeId === 4 ||
    c.modalidadeId === 12 || ehDispensaEletronicaComDisputa(c);
}












function extrairData(valor         ) {
  if (!valor) {
    return undefined;
  }

  return valor.slice(0, 10);
}

function obterValor(valor         ) {
  const numero = Number(valor ?? 0);

  return Number.isFinite(numero) ? numero : 0;
}

function obterStatus(
  contratacao                 ,
)                     {
  const situacao =
    contratacao.situacaoCompraNome?.toLowerCase() ?? "";

  const situacoesEncerradas = [
    "encerr",
    "homolog",
    "adjudic",
    "revog",
    "anul",
    "desert",
    "fracass",
    "cancel",
  ];

  if (
    situacoesEncerradas.some((termo) =>
      situacao.includes(termo),
    )
  ) {
    return "encerrada";
  }

  const encerramento = contratacao.dataEncerramentoProposta;

  if (encerramento) {
    const dataEncerramento = new Date(encerramento);

    if (
      !Number.isNaN(dataEncerramento.getTime()) &&
      dataEncerramento.getTime() < Date.now()
    ) {
      return "encerrada";
    }
  }

  return "aberta";
}

function criarTitulo(contratacao                 ) {
  const modalidade =
    contratacao.modalidadeNome ?? "Contratação";

  const numero = contratacao.numeroCompra
    ? String(contratacao.numeroCompra)
    : undefined;

  const ano = contratacao.anoCompra;

  if (numero && ano) {
    return `${modalidade} ${numero}/${ano}`;
  }

  if (numero) {
    return `${modalidade} ${numero}`;
  }

  return modalidade;
}

export function transformarContratacao(
  contratacao                 ,
) {
  if (!aceitarContratacaoPncp(contratacao)) return null;
  const tipo = classificarPncp(contratacao);
  if (tipo === "OUTRO") return null;
  const codigo = contratacao.numeroControlePNCP?.trim();

  const dataPublicacao = extrairData(
    contratacao.dataPublicacaoPncp,
  );

  if (!codigo || !dataPublicacao) {
    return null;
  }

  const dataAbertura =
    extrairData(contratacao.dataAberturaProposta) ??
    dataPublicacao;

  const uf =
    contratacao.unidadeOrgao?.ufSigla
      ?.trim()
      .toUpperCase() || "NI";

  const modalidade =
    contratacao.modalidadeNome ??
    "Modalidade não informada";

  return {
    codigo,
    origem: "PNCP"         ,
    tipo,

    titulo: criarTitulo(contratacao),

    orgao:
      contratacao.orgaoEntidade?.razaoSocial ??
      contratacao.unidadeOrgao?.nomeUnidade ??
      "Órgão não informado",

    modalidade,

    uf: uf.slice(0, 2),

    cidade:
      contratacao.unidadeOrgao?.municipioNome ??
      "Não informada",

    objeto:
      contratacao.objetoCompra ??
      "Objeto não informado",

    valor_estimado: obterValor(
      contratacao.valorTotalEstimado,
    ),

    data_publicacao: dataPublicacao,

    data_abertura: dataAbertura,

    status: obterStatus(contratacao),

    tags: [modalidade],

    participacao_portal: "PNCP",
    participacao_url: contratacao.linkSistemaOrigem?.trim() || null,

    participacao_prazo_limite:
      contratacao.dataEncerramentoProposta ?? null,

    participacao_observacoes:
      contratacao.processo
        ? `Processo ${contratacao.processo}`
        : null,
  };
}


export function criarRepositorioPncp(
  supabase                                              ,
)                  {
  const timeout = () => AbortSignal.timeout(5_000);
  return {
    async reservar(data) {
      const { data: linhas, error } = await supabase.rpc("reservar_lote_pncp", {
        nova_data_final: data,
      }).abortSignal(timeout());
      if (error) throw new Error("Falha ao reservar checkpoint PNCP.");
      return (linhas?.[0]                              ) ?? null;
    },
    async gravar(dados) {
      const { error } = await supabase.from("oportunidades_editais")
        .upsert(dados, { onConflict: "codigo" }).abortSignal(timeout());
      if (error) throw new Error("Falha ao salvar oportunidades PNCP.");
    },
    async concluir(checkpoint, pagina, concluido) {
      const { data, error } = await supabase.from("sincronizacao_pncp_checkpoints")
        .update({ pagina_proxima: pagina, ciclo_concluido: concluido,
          atualizado_em: new Date().toISOString(), reserva_token: null, reservado_ate: null })
        .eq("modalidade_id", checkpoint.modalidade_id)
        .eq("reserva_token", checkpoint.reserva_token)
        .select("modalidade_id").abortSignal(timeout());
      if (error || data?.length !== 1) throw new Error("Falha ao salvar checkpoint PNCP.");
    },
  };
}













function brasilia(data         ) {
  if (!data || !/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(data) || /(?:Z|[+-]\d\d:?\d\d)$/i.test(data)) return data;
  return data + "-03:00";
}

// Uma página da consulta direta. O chamador só deve avançar a fila após sucesso.
export async function gravarPaginaPncp(
  supabase                                            ,
  contratacoes                     ,
  modalidadeId        ,
) {
  const porCodigo = new Map                                                                                                                             ();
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


