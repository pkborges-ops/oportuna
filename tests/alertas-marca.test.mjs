import assert from "node:assert/strict";
import { test } from "node:test";

import { enviarEmailAlerta } from "@/lib/email/alertas-email";

test("alerta usa a marca Licipa no assunto e nos dois formatos", async (t) => {
  const variaveis = {
    EMAIL_ALERTS_PROVIDER: "resend",
    EMAIL_ALERTS_API_KEY: "chave-fixture",
    EMAIL_ALERTS_FROM: "Alertas <remetente@example.test>",
  };

  for (const [nome, valor] of Object.entries(variaveis)) {
    const anterior = process.env[nome];
    process.env[nome] = valor;
    t.after(() => {
      if (anterior === undefined) delete process.env[nome];
      else process.env[nome] = anterior;
    });
  }

  const envio = t.mock.method(globalThis, "fetch", async () => Response.json({ id: "fixture" }));

  const resultado = await enviarEmailAlerta({
    destinatario: "destinatario@example.test",
    nomePerfil: "Empresa & Cia",
    oportunidades: [],
  });

  assert.equal(resultado.status, "enviado");
  assert.equal(envio.mock.callCount(), 1);
  const [url, options] = envio.mock.calls[0].arguments;
  const mensagem = JSON.parse(options.body);
  assert.equal(url, "https://api.resend.com/emails");
  assert.equal(mensagem.from, variaveis.EMAIL_ALERTS_FROM);
  assert.deepEqual(mensagem.to, ["destinatario@example.test"]);
  assert.equal(mensagem.subject, "Licipa: 0 oportunidade(s) para Empresa & Cia");
  assert.match(mensagem.text, /^Alertas Licipa para Empresa & Cia/);
  assert.match(mensagem.html, />Alertas Licipa para Empresa &amp; Cia<\/h1>/);
});
