import { createClient } from "@/lib/supabase/server";
import { getSesion } from "@/lib/session";
import { getCatalogos } from "@/lib/catalogos";
import { hoyEn, tokensRpc, leerEstado, rangoPeriodo } from "@/lib/jornadas";
import { Vacio } from "@/components/ui/misc";
import type { JornadaDiaConteos, JornadaDiaFila, JornadaResumen } from "@/lib/types";
import { ListaDia } from "./dia-lista";
import { BotonExcel } from "./exportar";
import { FiltrosPanel } from "./filtros";
import { TablaPanel } from "./tabla";

export const metadata = { title: "Jornadas" };
const POR_PAGINA = 50;

export default async function PanelJornadas({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const s = (await getSesion())!;
  const hoy = hoyEn(s.zona);
  const e = leerEstado(await searchParams, hoy);
  const { desde, hasta } = e.vista === "dia" ? { desde: e.dia, hasta: e.dia } : rangoPeriodo(e.modo, e.fecha);
  const sb = await createClient();
  const comunes = { p_area_id: e.area, p_sector_id: e.sector, p_proceso_id: e.proceso, p_texto: e.q || null, p_tipo_pago: e.tipo };
  const cat = await getCatalogos();
  const nombres = { area: cat.areas.find((x) => x.id === e.area)?.nombre, sector: cat.sectores.find((x) => x.id === e.sector)?.nombre, proceso: cat.procesos.find((x) => x.id === e.proceso)?.nombre };
  const tolerancia = (s.config as { fichadas_tolerancia_minutos?: number | null } | null)?.fichadas_tolerancia_minutos ?? null;
  const filtros = <FiltrosPanel estado={e} hoy={hoy} areas={cat.areas} sectores={cat.sectores} procesos={cat.procesos} />;
  const excel = s.flags.puedeExportar ? <div className="flex justify-end"><BotonExcel estado={e} desde={desde} hasta={hasta} zona={s.zona} nombres={nombres} tolerancia={tolerancia} /></div> : null;

  if (e.vista === "dia") {
    const [r, c] = await Promise.all([
      sb.rpc("rpc_jornadas_dia", { p_fecha: e.dia, p_filtros: tokensRpc(e.filtros), p_modo: e.todos ? "TODOS" : "CUALQUIERA", ...comunes, p_limite: POR_PAGINA, p_offset: (e.pag - 1) * POR_PAGINA }),
      sb.rpc("rpc_jornadas_dia_conteos", { p_fecha: e.dia, ...comunes }),
    ]);
    const filas = (r.data ?? []) as JornadaDiaFila[];
    const conteos = ((c.data ?? [])[0] ?? null) as JornadaDiaConteos | null;
    return (
      <div className="space-y-4">
        {filtros}{excel}
        {r.error ? <Vacio titulo="No se pudo cargar el día" detalle={r.error.message} />
          : <ListaDia filas={filas} total={filas[0] ? Number(filas[0].total_filas) : 0} conteos={conteos ? { con_actividad: Number(conteos.con_actividad), ausentes: Number(conteos.ausentes), sobrepasan: Number(conteos.sobrepasan), no_cumplen: Number(conteos.no_cumplen), tarde: Number(conteos.tarde), sin_salida: Number(conteos.sin_salida), sin_entrada: Number(conteos.sin_entrada), incompletas: Number(conteos.incompletas), fuera_jornada: Number(conteos.fuera_jornada), extra: Number(conteos.extra), adelanto: Number(conteos.adelanto), manual: Number(conteos.manual), cambio_turno: Number(conteos.cambio_turno), decidido: Number(conteos.decidido), pendiente_decision: Number(conteos.pendiente_decision) } : null}
              porPagina={POR_PAGINA} estado={e} hoy={hoy} zona={s.zona} puedeMarcar={s.flags.puedeMarcarJornadas} tolerancia={tolerancia} />}
      </div>
    );
  }

  const r = await sb.rpc("rpc_jornadas_resumen", { p_desde: desde, p_hasta: hasta, ...comunes, p_limite: POR_PAGINA, p_offset: (e.pag - 1) * POR_PAGINA });
  const filas = (r.data ?? []) as JornadaResumen[];
  const total = filas[0] ? Number(filas[0].total_filas) : 0;
  return (
    <div className="space-y-4">
      {filtros}{excel}
      {r.error ? <Vacio titulo="No se pudo cargar el panel" detalle={r.error.message} />
        : filas.length === 0 ? <Vacio titulo="No hay empleados para mostrar" detalle="Probá con otro período o quitá filtros. Solo ves empleados de tu alcance de visibilidad." />
        : <TablaPanel filas={filas} total={total} porPagina={POR_PAGINA} estado={e} hoy={hoy} desde={desde} hasta={hasta} zona={s.zona} puedeMarcar={s.flags.puedeMarcarJornadas} />}
    </div>
  );
}
