export const regioes = {
  Norte: ["AC", "AP", "AM", "PA", "RO", "RR", "TO"],
  Nordeste: ["AL", "BA", "CE", "MA", "PB", "PE", "PI", "RN", "SE"],
  "Centro-Oeste": ["DF", "GO", "MT", "MS"],
  Sudeste: ["ES", "MG", "RJ", "SP"],
  Sul: ["PR", "RS", "SC"],
};
const permitidas = new Set(Object.values(regioes).flat());

export function lerAbrangencia(form: FormData) {
  const modo = form.get("abrangencia");
  if (modo === "brasil") return [];
  const ufs = form.getAll("ufsInteresse").map(String);
  if (modo !== "selecionar" || !ufs.length || ufs.some(uf => !permitidas.has(uf))) {
    throw new Error("Selecione pelo menos uma UF válida ou Brasil inteiro.");
  }
  return [...new Set(ufs)].sort();
}
