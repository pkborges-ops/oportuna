"use client";

import { useState } from "react";
import { regioes } from "@/lib/matching/abrangencia";

export function Abrangencia({ inicial = [] }: { inicial?: string[] }) {
  const [brasil, definirBrasil] = useState(!inicial.length);
  const [selecionadas, definir] = useState(inicial);
  function alternar(ufs: string[], incluir: boolean) {
    definir(atuais => incluir ? [...new Set([...atuais, ...ufs])] : atuais.filter(uf => !ufs.includes(uf)));
  }
  return (
    <fieldset className="sm:col-span-2 space-y-3 rounded-xl border border-slate-200 p-4 text-sm">
      <legend className="px-1 font-semibold">Abrangência de interesse</legend>
      <p>Escolha onde buscar oportunidades e receber alertas. A UF cadastral não altera a pontuação.</p>
      <div className="flex flex-wrap gap-4">
        <label><input type="radio" name="abrangencia" value="brasil" checked={brasil} onChange={() => definirBrasil(true)} /> Brasil inteiro</label>
        <label><input type="radio" name="abrangencia" value="selecionar" checked={!brasil} onChange={() => definirBrasil(false)} /> Escolher estados ou regiões</label>
      </div>
      {!brasil && Object.entries(regioes).map(([nome, ufs]) => (
        <fieldset key={nome} className="flex flex-wrap gap-3">
          <legend className="mb-1 font-medium">
            <label><input type="checkbox" checked={ufs.every(uf => selecionadas.includes(uf))}
              onChange={e => alternar(ufs, e.target.checked)} /> {nome}</label>
          </legend>
          {ufs.map(uf => (
            <label key={uf}><input type="checkbox" name="ufsInteresse" value={uf}
              checked={selecionadas.includes(uf)} onChange={e => alternar([uf], e.target.checked)} /> {uf}</label>
          ))}
        </fieldset>
      ))}
      {!brasil && !selecionadas.length && <p role="status">Selecione ao menos uma UF.</p>}
    </fieldset>
  );
}
