import type { JornadaDia } from "@/lib/types";

export type ModoPeriodo = "semana" | "mes" | "anio";

const UTC = (s: string) => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d); };
const fmtD = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const sumarDias = (s: string, n: number) => fmtD(UTC(s) + n * 86400000);

/** Minutos → "9:30". */
export function fmtMin(min: number | null | undefined): string {
  if (min === null || min === undefined) return "—";
  const m = Math.round(Math.abs(min));
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
}

/** Rango del período que contiene a `ref` (YYYY-MM-DD): semana lunes–domingo, mes o año completo. */
export function rangoPeriodo(modo: ModoPeriodo, ref: string): { desde: string; hasta: string } {
  if (modo === "anio") return { desde: `${ref.slice(0, 4)}-01-01`, hasta: `${ref.slice(0, 4)}-12-31` };
  if (modo === "mes") {
    const [y, m] = ref.split("-").map(Number);
    return { desde: `${ref.slice(0, 7)}-01`, hasta: fmtD(Date.UTC(y, m, 0)) };
  }
  const dow = (new Date(UTC(ref)).getUTCDay() + 6) % 7; // 0 = lunes
  const desde = sumarDias(ref, -dow);
  return { desde, hasta: sumarDias(desde, 6) };
}

/** Mueve la fecha de referencia un período hacia adelante/atrás. */
export function moverPeriodo(modo: ModoPeriodo, ref: string, delta: number): string {
  if (modo === "semana") return sumarDias(ref, 7 * delta);
  const [y, m, d] = ref.split("-").map(Number);
  if (modo === "anio") return `${String(y + delta).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(Math.min(d, 28)).padStart(2, "0")}`;
  const t = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(Math.min(d, 28)).padStart(2, "0")}`;
}

export function etiquetaPeriodo(modo: ModoPeriodo, ref: string): string {
  const { desde, hasta } = rangoPeriodo(modo, ref);
  const f = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;
  if (modo === "anio") return `Año ${desde.slice(0, 4)}`;
  if (modo === "mes") return new Intl.DateTimeFormat("es-AR", { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(UTC(desde)));
  return `Semana del ${f(desde)} al ${f(hasta)}`;
}

/** Meses (YYYY-MM-01) de un año, para el detalle diario en la vista anual. */
export const mesesDelAnio = (anio: string) => Array.from({ length: 12 }, (_, i) => `${anio}-${String(i + 1).padStart(2, "0")}-01`);

export const DIAS_CORTO = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
export const diaSemana = (fecha: string) => DIAS_CORTO[(new Date(UTC(fecha)).getUTCDay() + 6) % 7];

/** Minutos transcurridos desde las 00:00 locales de `fecha` hasta el instante `iso`, en la zona `tz` (puede superar 1440 si cruza la medianoche). */
export function minutosDelDia(iso: string, fecha: string, tz: string): number {
  const p = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(iso));
  const g = (t: string) => Number(p.find((x) => x.type === t)!.value);
  return Math.round((Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute")) - UTC(fecha)) / 60000);
}

export type TipoSeg = "turno" | "extendido" | "sinJornada" | "extra";
export interface Seg { a: number; b: number; tipo: TipoSeg }
export type TipoDec = "JORNADA" | "EXTRA" | "SOBREPASA" | "CAMBIO_TURNO" | "NO_COMPUTA";
export interface SegDec { a: number; b: number; tipo: TipoDec }
export interface GeometriaDia { plan: { a: number; b: number } | null; segs: Seg[]; tarde: { a: number; b: number } | null; pins: number[]; dec: SegDec[] }

/**
 * Geometría para dibujar la barra de un día (minutos desde las 00:00 locales). Es solo presentación:
 * los totales (en turno / extendido / tarde…) los calcula la base de datos (fn_jornada_dias).
 */
export function geometriaDia(d: JornadaDia, tz: string): GeometriaDia {
  const plan = d.inicio && d.fin ? { a: minutosDelDia(d.inicio, d.fecha, tz), b: minutosDelDia(d.fin, d.fecha, tz) } : null;
  const segs: Seg[] = [];
  const pins: number[] = [];
  let cupo = d.min_en_turno; // día sin turno pero con horas de jornada: las primeras horas cuentan «en turno»
  for (const p of d.pares) {
    const a = minutosDelDia(p.e, d.fecha, tz);
    pins.push(a);
    if (!p.s) continue;
    const b = minutosDelDia(p.s, d.fecha, tz);
    pins.push(b);
    if (d.marca === "EXTRA") { segs.push({ a, b, tipo: "extra" }); continue; }
    if (plan) {
      const i0 = Math.max(a, plan.a), i1 = Math.min(b, plan.b);
      if (a < plan.a) segs.push({ a, b: Math.min(b, plan.a), tipo: "extendido" });
      if (i1 > i0) segs.push({ a: i0, b: i1, tipo: "turno" });
      if (b > plan.b) segs.push({ a: Math.max(a, plan.b), b, tipo: "extendido" });
    } else if (d.origen === "NINGUNO" && (d.min_en_turno > 0 || d.min_extendido > 0)) {
      const dentro = Math.min(b - a, cupo); cupo -= dentro;
      if (dentro > 0) segs.push({ a, b: a + dentro, tipo: "turno" });
      if (b - a - dentro > 0) segs.push({ a: a + dentro, b, tipo: "extendido" });
    } else segs.push({ a, b, tipo: "sinJornada" });
  }
  const prim = d.pares.length ? minutosDelDia(d.pares[0].e, d.fecha, tz) : null;
  const dec: SegDec[] = (d.decision ?? []).map((t) => ({ a: minutosDelDia(t.desde, d.fecha, tz), b: minutosDelDia(t.hasta, d.fecha, tz), tipo: t.tipo }));
  for (const t of dec) pins.push(t.a, t.b);
  return { plan, segs, tarde: plan && d.min_tarde > 0 && prim !== null ? { a: plan.a, b: prim } : null, pins, dec };
}

/** Minutos por tipo de una geometría (para comprobar contra los totales de la base). */
export function minutosPorTipo(g: GeometriaDia): Record<TipoSeg, number> {
  const r: Record<TipoSeg, number> = { turno: 0, extendido: 0, sinJornada: 0, extra: 0 };
  for (const s of g.segs) r[s.tipo] += s.b - s.a;
  return r;
}

/** Eje horario [desde, hasta] en horas enteras que contiene todos los días mostrados (mínimo 12 h). */
export function ejeHorario(geos: GeometriaDia[]): { desde: number; hasta: number } {
  let lo = 6 * 60, hi = 20 * 60;
  for (const g of geos) {
    const v = [...(g.plan ? [g.plan.a, g.plan.b] : []), ...g.segs.flatMap((s) => [s.a, s.b]), ...g.pins];
    for (const x of v) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
  }
  let desde = Math.max(0, Math.floor(lo / 60) - 1), hasta = Math.min(36, Math.ceil(hi / 60) + 1);
  if (hasta - desde < 12) hasta = Math.min(36, desde + 12);
  return { desde, hasta };
}

/** Horario local "HH:mm" de un instante. */
export function horaLocal(iso: string, tz: string): string {
  return new Intl.DateTimeFormat("es-AR", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type VistaJornadas = "periodo" | "dia";
export type FiltroDia = "ausentes" | "tarde" | "sobrepasan" | "no_cumplen" | "sin_salida" | "sin_entrada" | "incompletas" | "fuera_jornada" | "extra" | "adelanto" | "manual" | "cambio_turno" | "decidido" | "pendiente_decision"
  | "reloj" | "no_requiere" | "anomalias" | "repetidas" | "par_largo" | "par_corto" | "jornada_excesiva";
export type TipoPago = "JORNAL" | "MENSUAL";
/** Los filtros se agrupan en tres conceptos que no se mezclan: cómo se fichó, cómo está la decisión y cómo estuvo la jornada. */
export const FILTROS_FICHADA: FiltroDia[] = ["reloj", "manual"];
export const FILTROS_DECISION: FiltroDia[] = ["pendiente_decision", "decidido", "no_requiere", "cambio_turno"];
export const FILTROS_JORNADA: FiltroDia[] = ["ausentes", "tarde", "sobrepasan", "no_cumplen", "sin_salida", "sin_entrada", "incompletas", "fuera_jornada", "extra", "adelanto", "anomalias", "repetidas", "par_largo", "par_corto", "jornada_excesiva"];
export const FILTROS_DIA: FiltroDia[] = [...FILTROS_FICHADA, ...FILTROS_DECISION, ...FILTROS_JORNADA];
export interface EstadoJornadas {
  vista: VistaJornadas; modo: ModoPeriodo; fecha: string; dia: string; filtros: FiltroDia[]; todos: boolean; tipo: TipoPago | null;
  area: string | null; sector: string | null; proceso: string | null; q: string; pag: number;
}

const FECHA_RE = /^\d{4}-\d{2}-\d{2}$/;
const fechaValida = (v?: string) => !!v && FECHA_RE.test(v) && !Number.isNaN(Date.parse(v)) && new Date(Date.parse(v)).toISOString().slice(0, 10) === v;

/** Lee y valida los parámetros de la URL del panel (todo lo desconocido vuelve al valor por defecto). El día por defecto es ayer. */
export function leerEstado(sp: Record<string, string | undefined>, hoy: string): EstadoJornadas {
  const modo: ModoPeriodo = sp.modo === "mes" || sp.modo === "anio" ? sp.modo : "semana";
  const fecha = fechaValida(sp.fecha) ? sp.fecha! : hoy;
  const ayer = sumarDias(hoy, -1);
  const dia = fechaValida(sp.dia) && sp.dia! <= hoy ? sp.dia! : ayer;
  const id = (v?: string) => (v && UUID_RE.test(v) ? v.toLowerCase() : null);
  const pag = Number(sp.pag);
  const filtros = FILTROS_DIA.filter((f) => (sp.filtro ?? "").toLowerCase().split(",").includes(f));
  const t = (sp.tipo ?? "").toUpperCase();
  return {
    vista: sp.vista === "dia" ? "dia" : "periodo", modo, fecha, dia, filtros, todos: sp.todos === "1" && filtros.length > 1, tipo: t === "JORNAL" || t === "MENSUAL" ? t : null,
    area: id(sp.area), sector: id(sp.sector), proceso: id(sp.proceso), q: (sp.q ?? "").trim().slice(0, 80),
    pag: Number.isInteger(pag) && pag >= 1 && pag <= 1000 ? pag : 1,
  };
}

/** URL del panel con el estado dado; omite los valores por defecto. */
export function urlJornadas(e: EstadoJornadas, hoy: string): string {
  const p = new URLSearchParams();
  if (e.vista === "dia") {
    p.set("vista", "dia");
    if (e.dia !== sumarDias(hoy, -1)) p.set("dia", e.dia);
    if (e.filtros.length) p.set("filtro", e.filtros.join(","));
    if (e.todos && e.filtros.length > 1) p.set("todos", "1");
  } else {
    if (e.modo !== "semana") p.set("modo", e.modo);
    if (e.fecha !== hoy) p.set("fecha", e.fecha);
  }
  if (e.tipo) p.set("tipo", e.tipo.toLowerCase());
  if (e.area) p.set("area", e.area);
  if (e.sector) p.set("sector", e.sector);
  if (e.proceso) p.set("proceso", e.proceso);
  if (e.q) p.set("q", e.q);
  if (e.pag > 1) p.set("pag", String(e.pag));
  const s = p.toString();
  return s ? `/jornadas?${s}` : "/jornadas";
}

/** Fecha de hoy (YYYY-MM-DD) en la zona dada. */
export function hoyEn(tz: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

/** Resumen legible de la semana de un turno: agrupa días consecutivos con el mismo horario. «Dom libre» si no trabaja. */
export function resumenHorario(dias: { dia: number; hora_inicio: string | null; hora_fin: string | null }[]): string {
  const porDia = new Map(dias.map((d) => [d.dia, d]));
  const txt = (n: number) => { const d = porDia.get(n); return d && d.hora_inicio && d.hora_fin ? `${d.hora_inicio.slice(0, 5)}–${d.hora_fin.slice(0, 5)}` : "libre"; };
  const grupos: { a: number; b: number; t: string }[] = [];
  for (let n = 1; n <= 7; n++) {
    const t = txt(n), g = grupos[grupos.length - 1];
    if (g && g.t === t) g.b = n; else grupos.push({ a: n, b: n, t });
  }
  return grupos.map((g) => `${g.a === g.b ? DIAS_CORTO[g.a - 1] : `${DIAS_CORTO[g.a - 1]}–${DIAS_CORTO[g.b - 1]}`} ${g.t}`).join(" · ");
}

/** Minutos de un horario HH:mm–HH:mm (si el fin es menor o igual que el inicio, cruza la medianoche). */
export function minutosHorario(ini: string, fin: string): number {
  const m = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
  const d = m(fin) - m(ini);
  return d > 0 ? d : d + 1440;
}

export const ROTULO_DEC: Record<TipoDec, string> = { JORNADA: "Jornada cumplida", EXTRA: "Hora extra", SOBREPASA: "Sobrepasa la jornada", CAMBIO_TURNO: "Cambio de turno", NO_COMPUTA: "No se computa" };
export const ROTULO_DEC_CORTO: Record<TipoDec, string> = { JORNADA: "Jornada", EXTRA: "Extra", SOBREPASA: "Sobrepasa", CAMBIO_TURNO: "Cambio de turno", NO_COMPUTA: "No computa" };
/** Texto corto de la decisión de un día: «Jornada 9:30 · Extra 2:00». */
export function resumenDecision(f: { dec_jornada: number; dec_extra: number; dec_sobrepasa: number; dec_cambio: number; dec_nocomputa: number }): string {
  const p: string[] = [];
  if (f.dec_jornada > 0) p.push(`Jornada ${fmtMin(f.dec_jornada)}`);
  if (f.dec_extra > 0) p.push(`Extra ${fmtMin(f.dec_extra)}`);
  if (f.dec_sobrepasa > 0) p.push(`Sobrepasa ${fmtMin(f.dec_sobrepasa)}`);
  if (f.dec_cambio > 0) p.push(`Cambio de turno ${fmtMin(f.dec_cambio)}`);
  if (f.dec_nocomputa > 0) p.push(`No computa ${fmtMin(f.dec_nocomputa)}`);
  return p.join(" · ");
}

export const ROTULO_FILTRO: Record<FiltroDia, string> = {
  ausentes: "Ausentes", tarde: "Ingresaron tarde", sobrepasan: "Sobrepasan la jornada", no_cumplen: "No cumplen la jornada", sin_salida: "Sin salida", sin_entrada: "Sin entrada",
  incompletas: "Incompletas (sin entrada o sin salida)", fuera_jornada: "Fuera de jornada", extra: "Con extra", adelanto: "Turno adelantado", manual: "Fichada manual", reloj: "Fichada del reloj",
  cambio_turno: "Cambio de turno decidido", decidido: "Decidido", pendiente_decision: "Pendiente", no_requiere: "No requiere decisión",
  anomalias: "Con anomalías de fichada", repetidas: "Fichadas repetidas", par_largo: "Entrada y salida muy distantes", par_corto: "Entrada y salida casi iguales", jornada_excesiva: "Jornada excesiva",
};
export const ROTULO_GRUPO = { fichada: "Fichada", decision: "Estado de la decisión", jornada: "Estado de jornada" } as const;
export const ROTULO_TIPO: Record<string, string> = { JORNAL: "Jornal", MENSUAL: "Mensual" };
/** Fichas del RPC: vacío = todos los que tuvieron actividad ese día. */
export const tokensRpc = (f: FiltroDia[]): string[] | null => (f.length ? f.map((x) => x.toUpperCase()) : null);
export const rotuloFiltros = (f: FiltroDia[], todos: boolean): string => (f.length ? f.map((x) => ROTULO_FILTRO[x]).join(todos ? " y " : " o ") : "Todos los que tuvieron actividad");

type FilaEstado = { ausente: boolean; tarde: boolean; sobrepasa: boolean; no_cumple: boolean; incompletas: number; referencia_min: number | null; sin_salida?: boolean; sin_entrada?: boolean; fuera_jornada?: boolean;
  repetida?: boolean; par_largo?: boolean; par_corto?: boolean; jornada_excesiva?: boolean; manual?: boolean; fichada_origen?: "RELOJ" | "MANUAL"; pendiente?: boolean; decidido?: boolean; estado_decision?: "PENDIENTE" | "DECIDIDO" | "NO_REQUIERE" | null };

/** «Estado de jornada»: cómo estuvo el día (una persona puede tener varios: tarde + sobrepasa). No incluye cómo se fichó ni la decisión. */
export function estadosDia(f: FilaEstado): string[] {
  const r: string[] = [];
  if (f.ausente) r.push("Ausente");
  if (f.tarde) r.push("Ingresó tarde");
  if (f.sobrepasa) r.push("Sobrepasa la jornada");
  if (f.no_cumple) r.push("No cumple la jornada");
  if (f.sin_salida ?? f.incompletas > 0) r.push("Sin salida");
  if (f.sin_entrada) r.push("Sin entrada");
  if (f.fuera_jornada) r.push("Fuera de jornada");
  if (f.repetida) r.push("Fichada repetida");
  if (f.par_largo) r.push("Entrada y salida muy distantes");
  if (f.par_corto) r.push("Entrada y salida casi iguales");
  if (f.jornada_excesiva) r.push("Jornada excesiva");
  if (r.length === 0) r.push(f.referencia_min === null ? "Sin referencia" : "Cumple");
  return r;
}

/** «Fichada»: Reloj si todo lo que cuenta salió del reloj; Manual si se cargó o corrigió algo a mano. */
export const rotuloFichada = (f: { fichada_origen?: "RELOJ" | "MANUAL" | null; manual?: boolean; ausente?: boolean }): "Reloj" | "Manual" | "—" =>
  f.ausente && !f.manual ? "—" : (f.fichada_origen ?? (f.manual ? "MANUAL" : "RELOJ")) === "MANUAL" ? "Manual" : "Reloj";

/** «Estado de la decisión»: Pendiente / Decidido / No requiere (el día cumplió dentro de su turno). */
export function rotuloDecision(f: { estado_decision?: "PENDIENTE" | "DECIDIDO" | "NO_REQUIERE" | null; decidido?: boolean; pendiente?: boolean }): "Pendiente" | "Decidido" | "No requiere" | "—" {
  const e = f.estado_decision ?? (f.decidido ? "DECIDIDO" : f.pendiente ? "PENDIENTE" : null);
  return e === "DECIDIDO" ? "Decidido" : e === "PENDIENTE" ? "Pendiente" : e === "NO_REQUIERE" ? "No requiere" : "—";
}

/** Fecha local aaaa-mm-dd de un instante, en la zona dada. */
export const fechaIsoLocal = (iso: string, tz: string): string => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));

/** Fecha local dd/mm/aaaa de un instante, en la zona dada. */
export function fechaLocal(iso: string, tz: string): string {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
  return `${p.slice(8, 10)}/${p.slice(5, 7)}/${p.slice(0, 4)}`;
}

/** Minutos → horas decimales con 2 decimales (para analizar en Excel). */
export const aHoras = (min: number | null | undefined): number | null => (min === null || min === undefined ? null : Math.round((min / 60) * 100) / 100);

/** Instante (ISO) de una fecha y hora «de pared» en la zona dada; `diaMas` suma días (p. ej. una salida de turno noche). */
export function aInstante(fecha: string, hora: string, tz: string, diaMas = 0): string {
  const [y, mo, d] = sumarDias(fecha, diaMas).split("-").map(Number);
  const [h, mi] = hora.split(":").map(Number);
  const pared = Date.UTC(y, mo - 1, d, h, mi);
  const partes = (t: number) => Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(t)).map((p) => [p.type, Number(p.value)]));
  const off = (t: number) => { const p = partes(t); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - t; };
  let t = pared - off(pared);
  t = pared - off(t);
  return new Date(t).toISOString();
}
