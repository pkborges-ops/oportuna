import test from "node:test";
import assert from "node:assert/strict";
import { alertaVencido } from "../lib/email/agenda.ts";

for (const [nome, ativo, ultima, freq, esperado] of [
  ["inativo", false, null, "diaria", false],
  ["primeiro ciclo", true, null, "diaria", true],
  ["dia anterior com atraso", true, "2026-12-23T11:49:00Z", "diaria", true],
  ["teste às 21h de Brasília", true, "2026-12-24T00:02:59Z", "diaria", true],
  ["já executado hoje", true, "2026-12-24T11:01:00Z", "diaria", false],
  ["semanal antes do prazo", true, "2026-12-18T11:59:00Z", "semanal", false],
  ["semanal com atraso", true, "2026-12-17T11:59:00Z", "semanal", true],
]) {
  test(nome, () => assert.equal(alertaVencido(ativo, ultima, freq, new Date("2026-12-24T11:05:00Z")), esperado));
}
