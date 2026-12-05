import { createClient } from "@/lib/supabase/server";
import { getSesion } from "@/lib/session";
import { getCatalogos } from "@/lib/catalogos";
import { hoyEn, leerEstado, rangoPeriodo } from "@/lib/jornadas";
import { Vacio } from "@/components/ui/misc";
import type { JornadaResumen } from "@/lib/types";
import { FiltrosPanel } from "./filtros";
import { TablaPanel } from "./tabla";

export const metadata = { title: "Jornadas" };
const POR_PAGINA = 50;

export default async function PanelJornadas({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const s = (await getSesion())!;
  const hoy = hoyEn(s.zona);
  const e = leerEstado(await searchParams, hoy);
  const { desde, hasta } = rangoPeriodo(e.modo, e.fecha);
  const sb = await createClient();
  const [cat, r] = await Promise.all([
    getCatalogos(),
    sb.rpc("rpc_jornadas_resumen", { p_desde: desde, p_hasta: hasta, p_area_id: e.area, p_sector_id: e.sector, p_proceso_id: e.proceso, p_texto: e.q || null, p_limite: POR_PAGINA, p_offset: (e.pag - 1) * POR_PAGINA }),
  ]);
  const filas = (r.data ?? []) as JornadaResumen[];
  const total = filas[0] ? Number(filas[0].total_filas) : 0;
  return (
    <div className="space-y-4">
      <FiltrosPanel estado={e} hoy={hoy} areas={cat.areas} sectores={cat.sectores} procesos={cat.procesos} />
      {r.error ? <Vacio titulo="No se pudo cargar el panel" detalle={r.error.message} />
        : filas.length === 0 ? <Vacio titulo="No hay empleados para mostrar" detalle="Probá con otro período o quitá filtros. Solo ves empleados de tu alcance de visibilidad." />
        : <TablaPanel filas={filas} total={total} porPagina={POR_PAGINA} estado={e} hoy={hoy} desde={desde} hasta={hasta} zona={s.zona} puedeMarcar={s.flags.puedeMarcarJornadas} />}
    </div>
  );
}
