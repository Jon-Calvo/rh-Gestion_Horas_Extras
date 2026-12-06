import { ejeHorario, etiquetaPeriodo, fmtMin, geometriaDia, minutosPorTipo, moverPeriodo, rangoPeriodo } from "../src/lib/jornadas";
let fallos = 0; const t = (n: string, c: boolean, x?: unknown) => { console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : " -> " + JSON.stringify(x))); if (!c) fallos++; };
const Z = "America/Argentina/Buenos_Aires";
const d = (fecha: string, ini: string | null, fin: string | null, pares: [string, string | null][], o: Record<string, unknown> = {}): any => ({
  empleado_id: "e", fecha, turno_id: null, turno_codigo: null, origen: "ASIGNACION", inicio: ini && `${fecha}T${ini}:00-03:00`, fin: fin && `${fecha}T${fin}:00-03:00`,
  planificado_min: null, marca: null, observacion: null, pares: pares.map(([e, s]) => ({ e: `${fecha}T${e}:00-03:00`, s: s && `${fecha}T${s}:00-03:00` })), incompletas: 0,
  min_en_turno: 0, min_extendido: 0, min_sin_jornada: 0, min_extra_marcado: 0, min_tarde: 0, ...o });

t("fmtMin", fmtMin(570) === "9:30" && fmtMin(0) === "0:00" && fmtMin(null) === "—" && fmtMin(61) === "1:01");
t("semana: lunes a domingo (miércoles 14/10/2026)", JSON.stringify(rangoPeriodo("semana", "2026-10-14")) === '{"desde":"2026-10-12","hasta":"2026-10-18"}');
t("semana: un domingo pertenece a la semana que termina", rangoPeriodo("semana", "2026-10-18").desde === "2026-10-12");
t("mes y año", JSON.stringify(rangoPeriodo("mes", "2026-02-10")) === '{"desde":"2026-02-01","hasta":"2026-02-28"}' && rangoPeriodo("anio", "2026-06-01").hasta === "2026-12-31");
t("mover período", moverPeriodo("semana", "2026-10-14", -1) === "2026-10-07" && moverPeriodo("mes", "2026-01-31", -1) === "2025-12-28" && moverPeriodo("anio", "2026-05-10", 1) === "2027-05-10");
t("etiquetas", etiquetaPeriodo("semana", "2026-10-14") === "Semana del 12/10/2026 al 18/10/2026" && etiquetaPeriodo("anio", "2026-10-14") === "Año 2026" && /octubre/.test(etiquetaPeriodo("mes", "2026-10-14")));

// Mismos casos que las pruebas SQL (JO-2, JO-3, JO-31): la geometría coincide con los minutos que calcula la base
const lun = geometriaDia(d("2026-10-12", "07:00", "16:30", [["06:58", "16:34"]]), Z);
t("lunes: 570 en turno + 6 extendidos", minutosPorTipo(lun).turno === 570 && minutosPorTipo(lun).extendido === 6 && lun.tarde === null, minutosPorTipo(lun));
const mar = geometriaDia(d("2026-10-13", "07:00", "16:30", [["07:42", "18:55"]], { min_tarde: 42 }), Z);
t("martes: 528 en turno + 145 extendidos y 42 min de tarde", minutosPorTipo(mar).turno === 528 && minutosPorTipo(mar).extendido === 145 && mar.tarde!.b - mar.tarde!.a === 42, [minutosPorTipo(mar), mar.tarde]);
const adel = geometriaDia(d("2026-10-13", "07:30", "17:00", [["07:42", "18:55"]], { min_tarde: 12, marca: "TURNO_ADELANTADO" }), Z);
t("con turno adelantado (07:30–17:00): 558 + 115", minutosPorTipo(adel).turno === 558 && minutosPorTipo(adel).extendido === 115);
const dom = geometriaDia(d("2026-10-18", null, null, [["08:00", "12:00"]], { origen: "ASIGNACION", min_sin_jornada: 240 }), Z);
t("día libre: 240 «sin jornada»", minutosPorTipo(dom).sinJornada === 240 && dom.plan === null);
const ext = geometriaDia(d("2026-10-18", null, null, [["08:00", "12:00"]], { marca: "EXTRA", min_extra_marcado: 240 }), Z);
t("marca EXTRA: todo es extra", minutosPorTipo(ext).extra === 240 && minutosPorTipo(ext).sinJornada === 0);
const sinT = geometriaDia(d("2026-10-12", null, null, [["07:00", "17:00"]], { origen: "NINGUNO", min_en_turno: 480, min_extendido: 120 }), Z);
t("sin turno con 8 h de jornada: 480 + 120", minutosPorTipo(sinT).turno === 480 && minutosPorTipo(sinT).extendido === 120);
const par2 = geometriaDia(d("2026-10-16", "07:00", "16:30", [["07:00", "12:00"], ["13:00", "16:30"]]), Z);
t("dos pares el mismo día: 510 en turno", minutosPorTipo(par2).turno === 510);
const inc = geometriaDia(d("2026-10-15", "07:00", "16:30", [["07:00", null]], { incompletas: 1 }), Z);
t("entrada sin salida: sin segmentos, con pin", inc.segs.length === 0 && inc.pins.length === 1);
const noche = geometriaDia({ ...d("2026-10-12", null, null, [], { origen: "ASIGNACION" }), inicio: "2026-10-12T22:00:00-03:00", fin: "2026-10-13T06:00:00-03:00", pares: [{ e: "2026-10-12T21:55:00-03:00", s: "2026-10-13T06:05:00-03:00" }] }, Z);
t("turno nocturno: 480 en turno + 10 extendidos, el eje pasa de 24 h", minutosPorTipo(noche).turno === 480 && minutosPorTipo(noche).extendido === 10 && noche.plan!.b === 30 * 60, [minutosPorTipo(noche), noche.plan]);
const eje = ejeHorario([lun, mar]);
t("el eje contiene todo y mide al menos 12 h", eje.desde <= 5 && eje.hasta >= 20 && eje.hasta - eje.desde >= 12, eje);
t("el eje crece con el turno nocturno", ejeHorario([noche]).hasta >= 31);
import { leerEstado, urlJornadas, estadosDia, aHoras } from "../src/lib/jornadas";
import { filasExcelDia, filasExcelPeriodo, ENCABEZADO_DIA, ENCABEZADO_PERIODO, hojaCriterios } from "../src/lib/jornadas-excel";
const H = "2026-10-14";
const e0 = leerEstado({}, H);
t("estado por defecto", e0.vista === "periodo" && e0.modo === "semana" && e0.fecha === H && e0.dia === "2026-10-13" && e0.filtro === "todos" && e0.tipo === null && e0.pag === 1 && urlJornadas(e0, H) === "/jornadas");
const e1 = leerEstado({ modo: "mes", fecha: "2026-09-01", area: "10000000-0000-0000-0000-000000000001", q: "  perez ", pag: "3", sector: "no-uuid", tipo: "jornal" }, H);
t("estado válido", e1.modo === "mes" && e1.sector === null && e1.q === "perez" && e1.pag === 3 && e1.tipo === "JORNAL");
t("round-trip de URL del período", urlJornadas(e1, H) === "/jornadas?modo=mes&fecha=2026-09-01&tipo=jornal&area=10000000-0000-0000-0000-000000000001&q=perez&pag=3");
t("parámetros inválidos vuelven al defecto", leerEstado({ modo: "x", fecha: "ayer", pag: "-2" }, H).modo === "semana" && leerEstado({ fecha: "ayer" }, H).fecha === H && leerEstado({ pag: "-2" }, H).pag === 1 && leerEstado({ tipo: "diario" }, H).tipo === null && leerEstado({ filtro: "x" }, H).filtro === "todos");
const d1 = leerEstado({ vista: "dia", dia: "2026-10-12", filtro: "ausentes", tipo: "mensual" }, H);
t("vista por día", d1.vista === "dia" && d1.dia === "2026-10-12" && d1.filtro === "ausentes" && d1.tipo === "MENSUAL" && urlJornadas(d1, H) === "/jornadas?vista=dia&dia=2026-10-12&filtro=ausentes&tipo=mensual");
t("por día sin cambios omite ayer y «todos»", urlJornadas(leerEstado({ vista: "dia" }, H), H) === "/jornadas?vista=dia");
t("un día futuro o inexistente vuelve a ayer", leerEstado({ vista: "dia", dia: "2026-12-31" }, H).dia === "2026-10-13" && leerEstado({ vista: "dia", dia: "2026-02-30" }, H).dia === "2026-10-13");
t("el día por defecto es ayer también al cruzar de mes", leerEstado({}, "2026-11-01").dia === "2026-10-31");
const fila = (o: Record<string, unknown> = {}): any => ({ empleado_id: "e", legajo: "L1", nombre_completo: "Ana", area_nombre: "A", sector_nombre: "S", proceso_nombre: "P", tipo_pago: "JORNAL", turno_codigo: "M95", inicio: "2026-10-12T07:00:00-03:00", fin: "2026-10-12T16:30:00-03:00", planificado_min: 570, referencia_min: 570, trabajado_min: 576, min_extendido: 6, min_tarde: 0, primera_entrada: "2026-10-12T06:58:00-03:00", ultima_salida: "2026-10-12T16:34:00-03:00", incompletas: 0, marca: null, ausente: false, tarde: false, sobrepasa: true, no_cumple: false, total_filas: 1, ...o });
t("estados del día", estadosDia(fila()).join() === "Sobrepasa la jornada" && estadosDia(fila({ sobrepasa: false })).join() === "Cumple" && estadosDia(fila({ sobrepasa: false, referencia_min: null })).join() === "Sin referencia" && estadosDia(fila({ ausente: true, sobrepasa: false })).join() === "Ausente" && estadosDia(fila({ tarde: true, no_cumple: true, sobrepasa: false, incompletas: 1 })).join() === "Ingresó tarde,No cumple la jornada,Sin salida");
t("minutos a horas decimales", aHoras(570) === 9.5 && aHoras(576) === 9.6 && aHoras(0) === 0 && aHoras(null) === null && aHoras(1) === 0.02);
const x = filasExcelDia([fila(), fila({ ausente: true, sobrepasa: false, trabajado_min: 0, primera_entrada: null, ultima_salida: null, tipo_pago: null })], "America/Argentina/Buenos_Aires");
t("Excel del día: columnas = encabezado y horas en decimal", x[0].length === ENCABEZADO_DIA.length && x[0][10] === 9.6 && x[0][11] === 9.5 && x[0][12] === 0.1 && x[0][8] === "06:58" && x[0][9] === "16:34" && x[0][7] === "07:00–16:30" && x[0][15] === "Sobrepasa la jornada" && x[0][5] === "Jornal", x[0]);
t("Excel del día: ausente sin entrada/salida y tipo «Sin definir»", x[1][8] === null && x[1][9] === null && x[1][5] === "Sin definir" && x[1][15] === "Ausente" && x[1][12] === -9.5, x[1]);
const xp = filasExcelPeriodo([{ empleado_id: "e", legajo: "L1", nombre_completo: "Ana", area_nombre: "A", sector_nombre: "S", proceso_nombre: "P", horas_jornada: 8, turno_actual: "M95", total_filas: 1, dias_planificados: 5, dias_sin_fichadas: 1, dias_con_fichadas: 4, planificado_min: 2850, min_en_turno: 2280, min_extendido: 30, min_sin_jornada: 0, min_extra_marcado: 240, min_tarde: 42, dias_tarde: 1, dias_sin_jornada: 0, incompletas: 0, tipo_pago: "MENSUAL" }]);
t("Excel del período: columnas = encabezado", xp[0].length === ENCABEZADO_PERIODO.length && xp[0][5] === "Mensual" && xp[0][11] === 47.5 && xp[0][12] === 38 && xp[0][15] === 4, xp[0]);
const cr = hojaCriterios(d1, "2026-10-12", "2026-10-12", { area: "Planta" }, 10);
t("hoja de criterios: fecha, lista, tipo y tolerancia", cr.some((r) => r[0] === "Fecha" && r[1] === "12/10/2026") && cr.some((r) => r[0] === "Lista" && r[1] === "Ausentes") && cr.some((r) => r[0] === "Tipo de empleado" && r[1] === "Mensual") && cr.some((r) => String(r[1]).includes("tolerancia configurada: 10 min")));
import { resumenHorario, minutosHorario } from "../src/lib/jornadas";
const sem = (l: [string, string] | null, s: [string, string] | null) => [1, 2, 3, 4, 5, 6, 7].map((dia) => { const h = dia <= 5 ? l : dia === 6 ? s : null; return { dia, hora_inicio: h ? h[0] : null, hora_fin: h ? h[1] : null }; });
t("resumen de turno L–V y sábado", resumenHorario(sem(["07:00:00", "16:30:00"], ["07:00:00", "11:00:00"])) === "Lun–Vie 07:00–16:30 · Sáb 07:00–11:00 · Dom libre", resumenHorario(sem(["07:00:00", "16:30:00"], ["07:00:00", "11:00:00"])));
t("resumen: todo libre", resumenHorario([]) === "Lun–Dom libre");
t("minutos de horario", minutosHorario("07:00", "16:30") === 570 && minutosHorario("22:00", "06:00") === 480);
import { armarLibro } from "../src/lib/jornadas-excel";
(async () => {
  const { X, wb } = await armarLibro([{ nombre: "Día", filas: [ENCABEZADO_DIA, ...x] }, { nombre: "Criterios", filas: cr, anchos: [24, 90] }]);
  const buf = X.write(wb, { type: "buffer", bookType: "xlsx" });
  const wb2 = X.read(buf, { type: "buffer" });
  const filas = X.utils.sheet_to_json(wb2.Sheets["Día"], { header: 1 }) as unknown[][];
  t("el .xlsx generado se vuelve a leer con sus dos hojas", wb2.SheetNames.join() === "Día,Criterios" && filas.length === 3 && filas[0][0] === "Legajo" && filas[1][10] === 9.6 && filas[2][15] === "Ausente", filas);
  process.exit(fallos ? 1 : 0);
})();
