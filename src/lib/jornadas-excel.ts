import { aHoras, estadosDia, horaLocal, ROTULO_DEC, rotuloFiltros, ROTULO_TIPO, type EstadoJornadas } from "@/lib/jornadas";
import type { DecisionTramo, JornadaDiaFila, JornadaResumen } from "@/lib/types";

type Celda = string | number | null;
const f = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;

export const ENCABEZADO_DIA = ["Legajo", "Empleado", "Área", "Sector", "Proceso", "Tipo", "Turno", "Horario previsto", "Primera entrada", "Última salida", "Trabajado (h)", "Referencia (h)", "Diferencia (h)", "Fuera de turno (h)", "Llegada tarde (min)", "Estado", "Fichada manual", "Llegó tarde", "Estado de la decisión", "Jornada cumplida (h)", "Horas extra (h)", "Sobrepasa la jornada (h)", "Cambio de turno (h)", "No se computa (h)", "Turno destino del cambio", "Detalle de la decisión", "Decidido por"];
export const ENCABEZADO_PERIODO = ["Legajo", "Empleado", "Área", "Sector", "Proceso", "Tipo", "Turno actual", "Horas de jornada", "Días planificados", "Días sin fichadas", "Días con fichadas", "Planificado (h)", "En turno (h)", "Fuera de turno (h)", "Sin jornada (h)", "Extra marcado (h)", "Días llegó tarde", "Llegada tarde (min)", "Días fuera de jornada", "Fichadas incompletas", "Jornada decidida (h)", "Extra decidida (h)", "Sobrepasa decidida (h)", "Cambio de turno decidido (h)", "No computa decidido (h)", "Días con decisión", "Días pendientes de decisión"];

/** Filas del Excel de un día. Las horas van como número decimal (7,5 = 7 h 30 min) para poder sumar y filtrar. */
export function filasExcelDia(filas: JornadaDiaFila[], zona: string): Celda[][] {
  return filas.map((r) => [
    r.legajo, r.nombre_completo, r.area_nombre, r.sector_nombre, r.proceso_nombre, r.tipo_pago ? ROTULO_TIPO[r.tipo_pago] : "Sin definir",
    r.turno_codigo, r.inicio && r.fin ? `${horaLocal(r.inicio, zona)}–${horaLocal(r.fin, zona)}` : null,
    r.primera_entrada ? horaLocal(r.primera_entrada, zona) : null, r.ultima_salida ? horaLocal(r.ultima_salida, zona) : null,
    aHoras(r.trabajado_min), aHoras(r.referencia_min), r.referencia_min === null ? null : aHoras(r.trabajado_min - r.referencia_min),
    aHoras(r.min_extendido), r.min_tarde, estadosDia(r).join(" + "), r.manual ? "Sí" : "No",
    r.min_tarde > 0 ? "Sí" : "No", r.decidido ? "Decidido" : r.pendiente ? "Pendiente de decisión" : "Sin decisión",
    r.decidido ? aHoras(r.dec_jornada) : null, r.decidido ? aHoras(r.dec_extra) : null, r.decidido ? aHoras(r.dec_sobrepasa) : null, r.decidido ? aHoras(r.dec_cambio) : null, r.decidido ? aHoras(r.dec_nocomputa) : null,
    (r.decision ?? []).filter((t) => t.tipo === "CAMBIO_TURNO").map((t) => t.turno_codigo ?? "Horario libre").join(", ") || null,
    detalleDecision(r.decision, zona), (r.decision ?? [])[0]?.usuario ?? null,
  ]);
}

const hh = (iso: string, zona: string) => horaLocal(iso, zona);
export function detalleDecision(t: DecisionTramo[] | null, zona: string): string | null {
  return t && t.length ? t.map((x) => `${hh(x.desde, zona)}–${hh(x.hasta, zona)} ${ROTULO_DEC[x.tipo]}`).join(" · ") : null;
}

export const ENCABEZADO_DECISIONES = ["Legajo", "Empleado", "Área", "Sector", "Proceso", "Fecha", "Tipo de decisión", "Desde", "Hasta", "Horas (en el rango fichado)", "Turno destino", "Observación", "Decidido por", "Decidido el"];
/** Hoja «Decisiones»: una fila por rango decidido (jornada, extra, sobrepasa, cambio de turno, no se computa). */
export function filasExcelDecisiones(filas: JornadaDiaFila[], fecha: string, zona: string): Celda[][] {
  const out: Celda[][] = [];
  for (const r of filas) for (const t of r.decision ?? []) {
    out.push([r.legajo, r.nombre_completo, r.area_nombre, r.sector_nombre, r.proceso_nombre, f(fecha), ROTULO_DEC[t.tipo], hh(t.desde, zona), hh(t.hasta, zona), aHoras(t.minutos ?? 0),
      t.tipo === "CAMBIO_TURNO" ? (t.turno_codigo ?? "Horario libre") : null, t.observacion ?? null, t.usuario ?? null, t.creado ? new Date(t.creado).toLocaleString("es-AR", { timeZone: zona }) : null]);
  }
  return out;
}

export function filasExcelPeriodo(filas: JornadaResumen[]): Celda[][] {
  return filas.map((r) => [
    r.legajo, r.nombre_completo, r.area_nombre, r.sector_nombre, r.proceso_nombre, r.tipo_pago ? ROTULO_TIPO[r.tipo_pago] : "Sin definir",
    r.turno_actual, r.horas_jornada, r.dias_planificados, r.dias_sin_fichadas, r.dias_con_fichadas, aHoras(r.planificado_min), aHoras(r.min_en_turno),
    aHoras(r.min_extendido), aHoras(r.min_sin_jornada), aHoras(r.min_extra_marcado), r.dias_tarde, r.min_tarde, r.dias_sin_jornada, r.incompletas,
    aHoras(r.min_jornada_dec), aHoras(r.min_extra_dec), aHoras(r.min_sobrepasa_dec), aHoras(r.min_cambio_dec), aHoras(r.min_nocomputa_dec), r.dias_decididos, r.dias_pendientes,
  ]);
}

/** Hoja «Criterios»: qué filtros se aplicaron y cómo se calculó, para que el archivo se entienda solo. */
export function hojaCriterios(e: EstadoJornadas, desde: string, hasta: string, nombres: { area?: string; sector?: string; proceso?: string }, tolerancia?: number | null): Celda[][] {
  const r: Celda[][] = [["Criterio", "Valor"]];
  if (e.vista === "dia") { r.push(["Fecha", f(e.dia)], ["Lista", rotuloFiltros(e.filtros, e.todos)]); } else { r.push(["Período", `${f(desde)} al ${f(hasta)}`]); }
  r.push(["Tipo de empleado", e.tipo ? ROTULO_TIPO[e.tipo] : "Jornal y mensual"], ["Área", nombres.area ?? "Todas"], ["Sector", nombres.sector ?? "Todos"], ["Proceso", nombres.proceso ?? "Todos"], ["Búsqueda", e.q || null]);
  if (e.vista === "dia") {
    r.push([null, null], ["Ausente", "Tiene turno con horario ese día y no fichó, y el día no está marcado como extra."],
      ["Referencia", "Con turno: el menor entre el horario del turno y las horas de jornada del empleado. Sin turno: sus horas de jornada. Sin ninguna de las dos no se evalúa."],
      ["Sobrepasa / no cumple", `Trabajó más que la referencia + tolerancia, o menos que la referencia - tolerancia${tolerancia != null ? ` (tolerancia configurada: ${tolerancia} min)` : ""}. Trabajado = tiempo fichado dentro y fuera del turno.`],
      ["Fichada manual", "Si el día tiene fichadas cargadas a mano desde el panel, las horas y el estado ya las incluyen (columna «Fichada manual»). No afectan a la conciliación."],
      ["Decisiones del día", "Cada rango decidido (jornada, extra, sobrepasa, cambio de turno, no se computa) figura en las columnas de horas y en la hoja «Decisiones». «Sobrepasa» y «No se computa» no se pagan como extra. Las horas se miden contra lo fichado. «Pendiente de decisión»: fichó fuera de su turno por más de la tolerancia y nadie lo resolvió. No afecta a la Conciliación, las solicitudes ni el ranking."],
      ["Ingresó tarde", "La primera entrada supera el inicio del turno en más que la tolerancia configurada."]);
  }
  r.push([null, null], ["Generado", new Date().toLocaleString("es-AR")], ["Nota", "Las horas están en decimal (7,5 = 7 h 30 min). Los feriados no se tienen en cuenta."]);
  return r;
}

type Hoja = { nombre: string; filas: Celda[][]; anchos?: number[] };

/** Arma el libro (hojas con ancho de columna). Separado de la descarga para poder probarlo. */
export async function armarLibro(hojas: Hoja[]) {
  const X = await import("@e965/xlsx");
  const wb = X.utils.book_new();
  for (const h of hojas) {
    const ws = X.utils.aoa_to_sheet(h.filas);
    ws["!cols"] = (h.anchos ?? h.filas[0].map((_, i) => Math.min(40, Math.max(10, ...h.filas.slice(0, 200).map((r) => String(r[i] ?? "").length)) + 2))).map((w) => ({ wch: w }));
    X.utils.book_append_sheet(wb, ws, h.nombre.slice(0, 31));
  }
  return { X, wb };
}

/** Arma y descarga un .xlsx en el navegador. */
export async function descargarXlsx(nombreArchivo: string, hojas: Hoja[]): Promise<void> {
  const { X, wb } = await armarLibro(hojas);
  X.writeFile(wb, nombreArchivo);
}
