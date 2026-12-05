import { createClient } from "@/lib/supabase/server";
import { getSesion } from "@/lib/session";
import type { Turno, TurnoDia } from "@/lib/types";
import { ListaTurnos } from "./turnos";

export const metadata = { title: "Turnos" };

export default async function Turnos() {
  const s = (await getSesion())!;
  const sb = await createClient();
  const [t, d] = await Promise.all([sb.from("turnos").select("*").order("numero"), sb.from("turno_dias").select("*").order("dia")]);
  return <ListaTurnos turnos={(t.data ?? []) as Turno[]} dias={(d.data ?? []) as TurnoDia[]} esAdmin={s.flags.esAdmin} />;
}
