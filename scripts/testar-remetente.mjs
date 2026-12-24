// Executar manualmente com endereço próprio. Sem alterações no histórico de oportunidades.
const [destino, limite] = process.argv.slice(2);
if (!destino || !limite || !Number.isFinite(Date.parse(limite))) throw Error("Informe destino e validade ISO.");
if (Date.now() < Date.parse(limite)) {
  const e = process.env;
  if (e.VERCEL_ENV !== "production" || e.EMAIL_ALERTS_FROM !== "Licipa <alertas@contas.licipa.com.br>" ||
      e.EMAIL_ALERTS_PROVIDER?.toLowerCase() !== "resend" || !e.CRON_SECRET || !e.EMAIL_ALERTS_API_KEY)
    throw Error("Configuração dos alertas incompleta");
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + e.EMAIL_ALERTS_API_KEY, "Content-Type": "application/json",
      "Idempotency-Key": "licipa-remetente-" + new Date(limite).getTime() },
    body: JSON.stringify({ from: e.EMAIL_ALERTS_FROM, to: [destino],
      subject: "Licipa | Teste do remetente de alertas",
      text: "Este é um teste de entrega dos alertas da Licipa em produção. Nenhuma oportunidade foi marcada como enviada." }),
  });
  const d = await r.json();
  if (!r.ok || !d.id) throw Error("Resend " + r.status + " " + d.name + " " + String(d.message).slice(0,150));
  console.log("Remetente Licipa aceito pelo Resend");
}
