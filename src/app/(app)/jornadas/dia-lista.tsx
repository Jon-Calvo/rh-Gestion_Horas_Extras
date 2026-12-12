"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MultiFiltro } from "@/components/ui/multi-filtro";
import { Badge } from "@/components/ui/misc";
import { resumenDecision, estadosDia, fechaIsoLocal, FILTROS_DECISION, FILTROS_DIA, FILTROS_FICHADA, FILTROS_JORNADA, fmtMin, horaLocal, rotuloDecision, rotuloFichada, ROTULO_FILTRO, ROTULO_GRUPO, ROTULO_TIPO, urlJornadas, type EstadoJornadas, type FiltroDia } from "@/lib/jornadas";
import { ModalFichadaManual, type Objetivo } from "./fichada-manual";
import type { JornadaDiaConteos, JornadaDiaFila } from "@/lib/types";
import { DetalleEmpleado } from "./detalle";
import { ModalDecidirLote } from "./decision";
import { ModalCorregirLote } from "./correcciones";

const CLAVE_CONTEO: Record<FiltroDia, keyof JornadaDiaConteos> = { ausentes: "ausentes", tarde: "tarde", sobrepasan: "sobrepasan", no_cumplen: "no_cumplen", sin_salida: "sin_salida", sin_entrada: "sin_entrada", incompletas: "incompletas", fuera_jornada: "fuera_jornada", extra: "extra", adelanto: "adelanto", manual: "manual", cambio_turno: "cambio_turno", decidido: "decidido", pendiente_decision: "pendiente_decision", reloj: "reloj", no_requiere: "no_requiere", anomalias: "anomalias", repetidas: "repetidas", par_largo: "par_largo", par_corto: "par_corto", jornada_excesiva: "jornada_excesiva" };
const TONO: Record<string, "rojo" | "ambar" | "azul" | "violeta" | "verde" | "gris"> = { "Ausente": "rojo", "Ingresó tarde": "ambar", "Sobrepasa la jornada": "violeta", "No cumple la jornada": "ambar", "Sin salida": "ambar", "Sin entrada": "ambar", "Fuera de jornada": "violeta", "Fichada repetida": "rojo", "Entrada y salida muy distantes": "rojo", "Entrada y salida casi iguales": "violeta", "Jornada excesiva": "violeta", "Cumple": "verde", "Sin referencia": "gris" };
const GRUPOS: { rot: string; lista: FiltroDia[] }[] = [{ rot: ROTULO_GRUPO.fichada, lista: FILTROS_FICHADA }, { rot: ROTULO_GRUPO.decision, lista: FILTROS_DECISION }, { rot: ROTULO_GRUPO.jornada, lista: FILTROS_JORNADA }];

const diaDistinto = (iso: string, dia: string, zona: string) => { const f = fechaIsoLocal(iso, zona); return f === dia ? null : <span className="text-xs text-muted"> ({f.slice(8, 10)}/{f.slice(5, 7)})</span>; };

export function ListaDia({ filas, total, conteos, porPagina, estado, hoy, zona, puedeMarcar, tolerancia }: {
  filas: JornadaDiaFila[]; total: number; conteos: JornadaDiaConteos | null; porPagina: number; estado: EstadoJornadas; hoy: string; zona: string; puedeMarcar: boolean; tolerancia: number | null;
}) {
  const router = useRouter();
  const [sel, setSel] = useState<JornadaDiaFila | null>(null);
  const [elegidos, setElegidos] = useState<Set<string>>(new Set());
  const [fichar, setFichar] = useState<Objetivo[] | null>(null);
  const [decidir, setDecidir] = useState<Objetivo[] | null>(null);
  const [corregir, setCorregir] = useState<Objetivo[] | null>(null);
  const alternar = (id: string) => setElegidos((a) => { const n = new Set(a); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const ausentesVisibles = filas.filter((f) => f.ausente);
  const todosAusentes = ausentesVisibles.length > 0 && ausentesVisibles.every((f) => elegidos.has(f.empleado_id));
  const paginas = Math.max(1, Math.ceil(total / porPagina));
  const url = (n: Partial<EstadoJornadas>) => urlJornadas({ ...estado, pag: 1, ...n }, hoy);
  return (
    <>
      <div className="card p-3 flex flex-wrap items-end gap-3">
        {GRUPOS.map((g) => (
          <div key={g.rot} className="w-full sm:w-64">
            <MultiFiltro etiqueta={g.rot} buscador={g.lista.length > 8} vacio={g.rot === ROTULO_GRUPO.jornada && conteos ? `Todos (${conteos.con_actividad} con actividad)` : "Todos"}
              opciones={g.lista.map((f) => ({ id: f, label: ROTULO_FILTRO[f], cant: conteos ? conteos[CLAVE_CONTEO[f]] : undefined }))}
              seleccion={estado.filtros.filter((f) => g.lista.includes(f))}
              onChange={(ids) => { setElegidos(new Set()); router.push(url({ filtros: FILTROS_DIA.filter((f) => (g.lista.includes(f) ? ids.includes(f) : estado.filtros.includes(f))), todos: estado.todos })); }} />
          </div>
        ))}
        {estado.filtros.length > 1 && (
          <label className="inline-flex items-center gap-1.5 text-sm pb-2" title="Si está activo, solo aparecen quienes cumplen todas las condiciones elegidas a la vez.">
            <input type="checkbox" checked={estado.todos} onChange={(e) => router.push(url({ todos: e.target.checked }))} />Cumplir todas a la vez
          </label>
        )}
        {estado.filtros.length > 0 && <button className="btn btn-ghost btn-sm mb-1" onClick={() => router.push(url({ filtros: [], todos: false }))}>Quitar filtros</button>}
        {puedeMarcar && (
          <div className="ml-auto flex flex-wrap items-center gap-2 pb-1">
            <button className="btn btn-secondary btn-sm" disabled={ausentesVisibles.length === 0} onClick={() => setElegidos(todosAusentes ? new Set() : new Set(ausentesVisibles.map((f) => f.empleado_id)))}>{todosAusentes ? "Deseleccionar ausentes" : `Elegir los ${ausentesVisibles.length} ausentes de la página`}</button>
            <button className="btn btn-primary btn-sm" disabled={elegidos.size === 0} onClick={() => setFichar(filas.filter((f) => elegidos.has(f.empleado_id)))}>Marcar presentes ({elegidos.size})</button>
            <button className="btn btn-primary btn-sm" disabled={elegidos.size === 0} onClick={() => setCorregir(filas.filter((f) => elegidos.has(f.empleado_id)))}>Corregir fichadas ({elegidos.size})</button>
            <button className="btn btn-primary btn-sm" disabled={elegidos.size === 0} onClick={() => setDecidir(filas.filter((f) => elegidos.has(f.empleado_id)))}>Decidir jornada ({elegidos.size})</button>
          </div>
        )}
      </div>
      {estado.dia === hoy && <p className="text-xs" style={{ color: "var(--warning)" }}>Es hoy: el día no terminó, así que quienes todavía no ficharon figuran como ausentes.</p>}
      {filas.length === 0 ? (
        <div className="card p-8 text-center text-sm text-muted">No hay empleados que cumplan los filtros elegidos para este día.</div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead><tr>{puedeMarcar && <th className="w-8"><span className="sr-only">Elegir</span></th>}<th>Legajo</th><th>Empleado</th><th>Área / Sector / Proceso</th><th>Tipo</th><th>Turno</th><th>Fichada</th><th>Entrada</th><th>Salida</th><th className="text-right">Trabajado</th><th className="text-right">Referencia</th><th className="text-right">Tarde</th><th>Estado de jornada</th><th>Estado de la decisión</th><th /></tr></thead>
              <tbody>
                {filas.map((f) => (
                  <tr key={f.empleado_id}>
                    {puedeMarcar && <td><input type="checkbox" aria-label={`Elegir a ${f.nombre_completo}`} checked={elegidos.has(f.empleado_id)} onChange={() => alternar(f.empleado_id)} /></td>}
                    <td className="whitespace-nowrap">{f.legajo}</td>
                    <td className="font-medium">{f.nombre_completo}</td>
                    <td className="text-xs text-muted">{[f.area_nombre, f.sector_nombre, f.proceso_nombre].filter(Boolean).join(" / ") || "—"}</td>
                    <td className="text-xs">{f.tipo_pago ? ROTULO_TIPO[f.tipo_pago] : <span className="text-muted">Sin definir</span>}</td>
                    <td className="text-xs whitespace-nowrap">{f.turno_codigo ?? "—"}{f.inicio && f.fin && <div className="text-muted">{horaLocal(f.inicio, zona)}–{horaLocal(f.fin, zona)}</div>}</td>
                    <td><Badge tono={rotuloFichada(f) === "Manual" ? "azul" : "gris"}>{rotuloFichada(f)}</Badge></td>
                    <td className="tabular-nums whitespace-nowrap">{f.primera_entrada ? <>{horaLocal(f.primera_entrada, zona)}{diaDistinto(f.primera_entrada, estado.dia, zona)}</> : "—"}</td>
                    <td className="tabular-nums whitespace-nowrap">{f.ultima_salida ? <>{horaLocal(f.ultima_salida, zona)}{diaDistinto(f.ultima_salida, estado.dia, zona)}</> : "—"}</td>
                    <td className="text-right tabular-nums">{f.ausente ? "—" : fmtMin(f.trabajado_min)}</td>
                    <td className="text-right tabular-nums">{fmtMin(f.referencia_min)}</td>
                    <td className="text-right tabular-nums">{f.min_tarde > 0 ? `${f.min_tarde} min` : "—"}</td>
                    <td><div className="flex flex-wrap gap-1">{estadosDia(f).map((e) => <Badge key={e} tono={TONO[e] ?? "gris"}>{e}</Badge>)}</div></td>
                    <td className="text-xs">{(() => { const e = rotuloDecision(f); return <><Badge tono={e === "Pendiente" ? "ambar" : e === "Decidido" ? "verde" : "gris"}>{e}</Badge>{f.decidido && <div className="text-muted mt-0.5">{resumenDecision(f)}</div>}</>; })()}</td>
                    <td className="whitespace-nowrap"><button className="btn btn-secondary btn-sm" onClick={() => setSel(f)}>Ver detalle</button>{puedeMarcar && f.ausente && <button className="btn btn-primary btn-sm ml-1" onClick={() => setFichar([f])}>Se presentó</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t text-sm">
            <span className="text-muted">{total} empleado{total === 1 ? "" : "s"} · página {estado.pag} de {paginas}</span>
            <div className="flex gap-2">
              {estado.pag > 1 ? <Link className="btn btn-secondary btn-sm" href={urlJornadas({ ...estado, pag: estado.pag - 1 }, hoy)}>◀ Anterior</Link> : <span className="btn btn-secondary btn-sm" aria-disabled style={{ opacity: 0.5 }}>◀ Anterior</span>}
              {estado.pag < paginas ? <Link className="btn btn-secondary btn-sm" href={urlJornadas({ ...estado, pag: estado.pag + 1 }, hoy)}>Siguiente ▶</Link> : <span className="btn btn-secondary btn-sm" aria-disabled style={{ opacity: 0.5 }}>Siguiente ▶</span>}
            </div>
          </div>
        </div>
      )}
      <p className="text-xs text-muted">Referencia = horas de jornada del día (el menor entre el horario del turno y las horas de jornada del empleado; sin turno, sus horas de jornada). «Sobrepasa» y «no cumple» se miden con la tolerancia de fichadas{tolerancia != null ? ` (${tolerancia} min)` : ""}. «Ausente» = tiene turno ese día y no fichó. No se tienen en cuenta feriados.</p>
      {fichar && <ModalFichadaManual objetivos={fichar} fecha={estado.dia} onCerrar={() => { setFichar(null); setElegidos(new Set()); }} onHecho={() => router.refresh()} />}
      {decidir && <ModalDecidirLote objetivos={decidir} fecha={estado.dia} onCerrar={() => { setDecidir(null); setElegidos(new Set()); }} onHecho={() => router.refresh()} />}
      {corregir && <ModalCorregirLote objetivos={corregir} fecha={estado.dia} onCerrar={() => { setCorregir(null); setElegidos(new Set()); }} onHecho={() => router.refresh()} />}
      {sel && <DetalleEmpleado empleado={sel} desde={estado.dia} hasta={estado.dia} modo="semana" zona={zona} puedeMarcar={puedeMarcar} onCerrar={() => { setSel(null); router.refresh(); }} />}
    </>
  );
}
