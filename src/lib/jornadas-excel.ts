import { aHoras, estadosDia, fechaLocal, horaLocal, ROTULO_DEC, rotuloDecision, rotuloFichada, rotuloFiltros, ROTULO_TIPO, type EstadoJornadas } from "@/lib/jornadas";
import type { DecisionTramo, JornadaDiaFila, JornadaResumen } from "@/lib/types";

type Celda = string | number | null;
const f = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;

export const ENCABEZADO_DIA = [
  // Identificación
  "Legajo", "Empleado", "Área", "Sector", "Proceso", "Tipo",
  // Control
  "Fichada", "Estado de la decisión", "Estado de jornada",
  // Previsto
  "Turno", "Horario previsto", "Referencia (h)",
  // Lo fichado
  "Fichado: fecha entrada", "Fichado: hora entrada", "Fichado: fecha salida", "Fichado: hora salida", "Fichado: total (h)", "Fichado: dentro de turno (h)", "Fichado: fuera de turno (h)",
  "Llegada tarde (min)", "Llegó tarde", "Anomalías de fichada", "Correcciones aplicadas",
  // Lo decidido
  "Decidido: origen", "Decidido: turno asignado", "Decidido: fecha entrada", "Decidido: hora entrada", "Decidido: fecha salida", "Decidido: hora salida", "Decidido: trabajado (h)", "Decidido: diferencia con la referencia (h)",
  "Decidido: jornada cumplida (h)", "Decidido: horas extra (h)", "Decidido: sobrepasa la jornada (h)", "Decidido: cambio de turno (h)", "Decidido: no se computa (h)", "Decidido: turno destino del cambio", "Decidido: detalle", "Decidido: observación", "Decidido por", "Decidido el",
];
export const ENCABEZADO_PERIODO = ["Legajo", "Empleado", "Área", "Sector", "Proceso", "Tipo", "Turno actual", "Horas de jornada", "Días planificados", "Días sin fichadas", "Días con fichadas", "Planificado (h)", "En turno (h)", "Fuera de turno (h)", "Sin jornada (h)", "Extra marcado (h)", "Días llegó tarde", "Llegada tarde (min)", "Días fuera de jornada", "Fichadas incompletas", "Jornada decidida (h)", "Extra decidida (h)", "Sobrepasa decidida (h)", "Cambio de turno decidido (h)", "No computa decidido (h)", "Días con decisión", "Días pendientes de decisión", "Días con anomalías de fichada", "Días con fichada manual"];

export function anomaliasTxt(r: Pick<JornadaDiaFila, "repetida" | "par_largo" | "par_corto" | "jornada_excesiva" | "sin_salida" | "sin_entrada">): string | null {
  const p: string[] = [];
  if (r.sin_salida) p.push("Entrada sin salida");
  if (r.sin_entrada) p.push("Salida sin entrada");
  if (r.repetida) p.push("Fichada repetida");
  if (r.par_largo) p.push("Entrada y salida muy distantes");
  if (r.par_corto) p.push("Entrada y salida casi iguales");
  if (r.jornada_excesiva) p.push("Jornada excesiva");
  return p.length ? p.join(" + ") : null;
}

/** Lo decidido de un día: la decisión tomada o, si no requiere decisión, la jornada dentro de su turno (marcada como automática). */
export function decididoDia(r: JornadaDiaFila, zona: string) {
  const vacio = { origen: null as string | null, turno: null as string | null, fe: null as string | null, he: null as string | null, fs: null as string | null, hs: null as string | null, trab: null as number | null, dif: null as number | null };
  const t = (r.decision ?? []).filter((x) => x.tipo !== "NO_COMPUTA");
  if (r.decidido && t.length) {
    const ini = t.reduce((m, x) => (x.desde < m ? x.desde : m), t[0].desde), fin = t.reduce((m, x) => (x.hasta > m ? x.hasta : m), t[0].hasta);
    const trab = r.dec_jornada + r.dec_extra + r.dec_cambio;
    const dest = t.find((x) => x.tipo === "CAMBIO_TURNO");
    return { origen: "Decisión manual", turno: dest ? (dest.turno_codigo ?? "Horario libre") : r.turno_codigo, fe: fechaLocal(ini, zona), he: horaLocal(ini, zona), fs: fechaLocal(fin, zona), hs: horaLocal(fin, zona), trab: aHoras(trab), dif: r.referencia_min === null ? null : aHoras(trab - r.referencia_min) };
  }
  if (r.estado_decision === "NO_REQUIERE" && r.primera_entrada && r.ultima_salida) {
    const ini = r.inicio && r.inicio > r.primera_entrada ? r.inicio : r.primera_entrada;
    const fin = r.fin && r.fin < r.ultima_salida ? r.fin : r.ultima_salida;
    const trab = Math.max(0, r.trabajado_min - r.min_extendido);
    return { ...vacio, origen: "Automático (dentro de su turno)", turno: r.turno_codigo, fe: fechaLocal(ini, zona), he: horaLocal(ini, zona), fs: fechaLocal(fin, zona), hs: horaLocal(fin, zona), trab: aHoras(trab), dif: r.referencia_min === null ? null : aHoras(trab - r.referencia_min) };
  }
  return vacio;
}

/** Filas del Excel de un día: primero lo fichado y después lo decidido. Las horas van como número decimal (7,5 = 7 h 30 min) para poder sumar y filtrar. */
export function filasExcelDia(filas: JornadaDiaFila[], zona: string): Celda[][] {
  return filas.map((r) => {
    const d = decididoDia(r, zona), hay = r.decidido;
    return [
      r.legajo, r.nombre_completo, r.area_nombre, r.sector_nombre, r.proceso_nombre, r.tipo_pago ? ROTULO_TIPO[r.tipo_pago] : "Sin definir",
      rotuloFichada(r), rotuloDecision(r), estadosDia(r).join(" + "),
      r.turno_codigo, r.inicio && r.fin ? `${horaLocal(r.inicio, zona)}–${horaLocal(r.fin, zona)}` : null, aHoras(r.referencia_min),
      r.primera_entrada ? fechaLocal(r.primera_entrada, zona) : null, r.primera_entrada ? horaLocal(r.primera_entrada, zona) : null,
      r.ultima_salida ? fechaLocal(r.ultima_salida, zona) : null, r.ultima_salida ? horaLocal(r.ultima_salida, zona) : null,
      aHoras(r.trabajado_min), aHoras(Math.max(0, r.trabajado_min - r.min_extendido)), aHoras(r.min_extendido),
      r.min_tarde, r.min_tarde > 0 ? "Sí" : "No", anomaliasTxt(r), r.ajustes_txt ?? null,
      d.origen, d.turno, d.fe, d.he, d.fs, d.hs, d.trab, d.dif,
      hay ? aHoras(r.dec_jornada) : null, hay ? aHoras(r.dec_extra) : null, hay ? aHoras(r.dec_sobrepasa) : null, hay ? aHoras(r.dec_cambio) : null, hay ? aHoras(r.dec_nocomputa) : null,
      (r.decision ?? []).filter((t) => t.tipo === "CAMBIO_TURNO").map((t) => t.turno_codigo ?? "Horario libre").join(", ") || null,
      detalleDecision(r.decision, zona), (r.decision ?? [])[0]?.observacion ?? null, (r.decision ?? [])[0]?.usuario ?? null,
      (r.decision ?? [])[0]?.creado ? new Date((r.decision ?? [])[0].creado!).toLocaleString("es-AR", { timeZone: zona }) : null,
    ];
  });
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
    aHoras(r.min_jornada_dec), aHoras(r.min_extra_dec), aHoras(r.min_sobrepasa_dec), aHoras(r.min_cambio_dec), aHoras(r.min_nocomputa_dec), r.dias_decididos, r.dias_pendientes, r.dias_anomalia ?? null, r.dias_manuales ?? null,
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
      ["Fichada", "«Reloj»: la entrada y la salida son las del reloj. «Manual»: se cargó o corrigió a mano alguna de ellas (o se descartó una fichada del reloj). Los datos originales del reloj nunca se modifican."],
      ["Estado de la decisión", "«Pendiente»: hay que decidir (fichó fuera de su turno por más de la tolerancia, o tiene fichadas incompletas). «Decidido»: se tomó la decisión. «No requiere»: el día se desarrolló dentro de su turno."],
      ["Estado de jornada", "Cómo estuvo el día: ausente, tarde, sobrepasa, no cumple, sin entrada/salida, fuera de jornada o anomalías de fichada (repetidas, entrada y salida muy distantes o casi iguales, jornada excesiva)."],
      ["Lo fichado", "Lo que dicen las fichadas (con las correcciones aplicadas, que figuran en «Correcciones aplicadas»): fechas y horas de la primera entrada y la última salida, y las horas dentro y fuera de turno."],
      ["Lo decidido", "Lo que se resolvió para el pago: rangos de jornada, extra, sobrepasa, cambio de turno y no se computa. «Trabajado» decidido = jornada + extra + cambio de turno (sobrepasa y no se computa no suman). En días «No requiere» se toma la parte fichada dentro de su turno, marcada como «Automático»."],
      ["Decisiones del día", "Cada rango decidido (jornada, extra, sobrepasa, cambio de turno, no se computa) figura en las columnas de horas y en la hoja «Decisiones». «Sobrepasa» y «No se computa» no se pagan como extra. Las horas se miden contra lo fichado. No afecta a la Conciliación, las solicitudes ni el ranking."],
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
