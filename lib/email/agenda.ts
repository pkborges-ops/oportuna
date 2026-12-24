// A rotina da Vercel inicia às 11 UTC. A hora real pode variar dentro da janela.
export function proximoCiclo(ultima: string | null | undefined, frequencia: string, agora = new Date()) {
  const data = ultima ? new Date(ultima) : agora;
  const dia = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(data);
  const inicio = new Date(dia + "T11:00:00Z");
  if (ultima) inicio.setUTCDate(inicio.getUTCDate() + (frequencia === "semanal" ? 7 : 1));
  return inicio;
}

export function alertaVencido(ativo: boolean, ultima: string | null, frequencia: string, agora: Date) {
  return ativo && (!ultima || agora >= proximoCiclo(ultima, frequencia, agora));
}
