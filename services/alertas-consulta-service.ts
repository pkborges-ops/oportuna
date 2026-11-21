import { redirect } from "next/navigation";

import { criarClienteSupabaseServer } from "@/lib/supabase/server";

export async function contarAlertasAtivos() {
  const supabase = await criarClienteSupabaseServer();
  const { data: { user }, error: erroUsuario } = await supabase.auth.getUser();
  if (erroUsuario || !user) redirect("/login");

  const { count, error } = await supabase
    .from("alertas_perfis")
    .select("id", { count: "exact", head: true })
    .eq("usuario_id", user.id)
    .eq("ativo", true);

  if (error || count === null) {
    throw new Error("Não foi possível carregar o total de alertas ativos.");
  }

  return count;
}
