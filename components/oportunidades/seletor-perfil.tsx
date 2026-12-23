import type { Profile } from "@/types";

export function SeletorPerfil({ perfis, atual }: { perfis: Profile[]; atual?: string }) {
  if (!perfis.length) return null;
  return (
    <form method="get" className="flex flex-wrap items-center gap-3 text-sm">
      <label className="flex flex-wrap items-center gap-2 font-medium">
        Aderência ao perfil
        <select name="perfilId" className="max-w-full rounded-lg border border-slate-300 bg-white p-2" defaultValue={atual ?? ""}>
          <option value="">Sem perfil</option>
          {perfis.map(p => <option key={p.id} value={p.id}>{p.nomeEmpresa}{p.status === "inativo" ? " (inativo)" : ""}</option>)}
        </select>
      </label>
      <button className="rounded-lg bg-blue-700 px-4 py-2 text-white" type="submit">Aplicar</button>
    </form>
  );
}
