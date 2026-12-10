import { createClient } from "@/lib/supabase/server";
import { getSesion } from "@/lib/session";
import { getCatalogos } from "@/lib/catalogos";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { hoyEn, sumarDias } from "@/lib/jornadas";
import { Vacio } from "@/components/ui/misc";
import type { EmpleadoResumen, Turno } from "@/lib/types";
import { Asignacion, type EmpAsig, type Excepcion } from "./asignacion";

export const metadata = { title: "Asignación de turnos" };

export default async function Pagina() {
  const s = (await getSesion())!;
  if (!s.flags.puedeMarcarJornadas) return <Vacio titulo="No tenés permiso para asignar turnos" detalle="Pedile a un administrador el permiso «Gestionar Jornadas»." />;
  const sb = await createClient();
  const hoy = hoyEn(s.zona);
  const [cat, turnos, emps, horas, asig, exc] = await Promise.all([
    getCatalogos(),
    sb.from("turnos").select("*").order("numero"),
    fetchAll<Pick<EmpleadoResumen, "id" | "legajo" | "nombre_completo" | "area_id" | "sector_id" | "proceso_id" | "sector_nombre" | "proceso_nombre" | "estado">>((d, h) => sb.from("vista_empleados_resumen").select("id,legajo,nombre_completo,area_id,sector_id,proceso_id,sector_nombre,proceso_nombre,estado").eq("estado", "ACTIVO").order("legajo").range(d, h)),
    fetchAll<{ id: string; horas_jornada: number | null }>((d, h) => sb.from("empleados").select("id,horas_jornada").eq("estado", "ACTIVO").order("id").range(d, h)),
    fetchAll<{ empleado_id: string; turno_id: string }>((d, h) => sb.from("empleado_turnos").select("empleado_id,turno_id").lte("desde", hoy).or(`hasta.is.null,hasta.gte.${hoy}`).order("id").range(d, h)),
    sb.from("turno_excepciones").select("*").gte("hasta", sumarDias(hoy, -30)).order("desde", { ascending: false }).limit(200),
  ]);
  const ts = (turnos.data ?? []) as Turno[];
  const tCod = new Map(ts.map((t) => [t.id, t.codigo]));
  const hj = new Map(horas.map((x) => [x.id, x.horas_jornada]));
  const aT = new Map(asig.map((x) => [x.empleado_id, tCod.get(x.turno_id) ?? "?"]));
  const empleados: EmpAsig[] = emps.map((e) => ({ id: e.id, legajo: e.legajo, nombre: e.nombre_completo, area_id: e.area_id, sector_id: e.sector_id, proceso_id: e.proceso_id, sector: e.sector_nombre, proceso: e.proceso_nombre, turno: aT.get(e.id) ?? null, horas: hj.get(e.id) ?? null }));
  return <Asignacion hoy={hoy} turnos={ts} empleados={empleados} sectores={cat.sectores} procesos={cat.procesos} excepciones={(exc.data ?? []) as Excepcion[]} />;
}
