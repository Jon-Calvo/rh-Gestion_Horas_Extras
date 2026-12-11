"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MultiFiltro } from "@/components/ui/multi-filtro";
import { Badge } from "@/components/ui/misc";
import { resumenDecision, estadosDia, FILTROS_DIA, fmtMin, horaLocal, ROTULO_FILTRO, ROTULO_TIPO, urlJornadas, type EstadoJornadas, type FiltroDia } from "@/lib/jornadas";
import { ModalFichadaManual, type Objetivo } from "./fichada-manual";
import type { JornadaDiaConteos, JornadaDiaFila } from "@/lib/types";
import { DetalleEmpleado } from "./detalle";
import { ModalDecidirLote } from "./decision";

const CLAVE_CONTEO: Record<FiltroDia, keyof JornadaDiaConteos> = { ausentes: "ausentes", tarde: "tarde", sobrepasan: "sobrepasan", no_cumplen: "no_cumplen", sin_salida: "sin_salida", sin_entrada: "sin_entrada", incompletas: "incompletas", fuera_jornada: "fuera_jornada", extra: "extra", adelanto: "adelanto", manual: "manual", cambio_turno: "cambio_turno", decidido: "decidido", pendiente_decision: "pendiente_decision" };
const TONO: Record<string, "rojo" | "ambar" | "azul" | "violeta" | "verde" | "gris"> = { "Ausente": "rojo", "Ingresó tarde": "ambar", "Sobrepasa la jornada": "violeta", "No cumple la jornada": "ambar", "Sin salida": "gris", "Sin entrada": "gris", "Fuera de jornada": "violeta", "Fichada manual": "azul", "Cambio de turno": "azul", "Pendiente de decisión": "ambar", "Cumple": "verde", "Sin referencia": "gris" };

export function ListaDia({ filas, total, conteos, porPagina, estado, hoy, zona, puedeMarcar, tolerancia }: {
  filas: JornadaDiaFila[]; total: number; conteos: JornadaDiaConteos | null; porPagina: number; estado: EstadoJornadas; hoy: string; zona: string; puedeMarcar: boolean; tolerancia: number | null;
}) {
  const router = useRouter();
  const [sel, setSel] = useState<JornadaDiaFila | null>(null);
  const [elegidos, setElegidos] = useState<Set<string>>(new Set());
  const [fichar, setFichar] = useState<Objetivo[] | null>(null);
  const [decidir, setDecidir] = useState<Objetivo[] | null>(null);
  const alternar = (id: string) => setElegidos((a) => { const n = new Set(a); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const ausentesVisibles = filas.filter((f) => f.ausente);
  const todosAusentes = ausentesVisibles.length > 0 && ausentesVisibles.every((f) => elegidos.has(f.empleado_id));
  const paginas = Math.max(1, Math.ceil(total / porPagina));
  const url = (n: Partial<EstadoJornadas>) => urlJornadas({ ...estado, pag: 1, ...n }, hoy);
  return (
    <>
      <div className="card p-3 flex flex-wrap items-end gap-3">
        <div className="w-full sm:w-80">
          <MultiFiltro etiqueta="Mostrar" vacio={`Todos los que tuvieron actividad${conteos ? ` (${conteos.con_actividad})` : ""}`}
            opciones={FILTROS_DIA.map((f) => ({ id: f, label: ROTULO_FILTRO[f], cant: conteos ? conteos[CLAVE_CONTEO[f]] : undefined }))}
            seleccion={estado.filtros} onChange={(ids) => { setElegidos(new Set()); router.push(url({ filtros: FILTROS_DIA.filter((f) => ids.includes(f)), todos: estado.todos })); }} />
        </div>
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
              <thead><tr>{puedeMarcar && <th className="w-8"><span className="sr-only">Elegir</span></th>}<th>Legajo</th><th>Empleado</th><th>Área / Sector / Proceso</th><th>Tipo</th><th>Turno</th><th>Entrada</th><th>Salida</th><th className="text-right">Trabajado</th><th className="text-right">Referencia</th><th className="text-right">Tarde</th><th>Estado</th><th>Decisión</th><th /></tr></thead>
              <tbody>
                {filas.map((f) => (
                  <tr key={f.empleado_id}>
                    {puedeMarcar && <td><input type="checkbox" aria-label={`Elegir a ${f.nombre_completo}`} checked={elegidos.has(f.empleado_id)} onChange={() => alternar(f.empleado_id)} /></td>}
                    <td className="whitespace-nowrap">{f.legajo}</td>
                    <td className="font-medium">{f.nombre_completo}</td>
                    <td className="text-xs text-muted">{[f.area_nombre, f.sector_nombre, f.proceso_nombre].filter(Boolean).join(" / ") || "—"}</td>
                    <td className="text-xs">{f.tipo_pago ? ROTULO_TIPO[f.tipo_pago] : <span className="text-muted">Sin definir</span>}</td>
                    <td className="text-xs whitespace-nowrap">{f.turno_codigo ?? "—"}{f.inicio && f.fin && <div className="text-muted">{horaLocal(f.inicio, zona)}–{horaLocal(f.fin, zona)}</div>}</td>
                    <td className="tabular-nums">{f.primera_entrada ? horaLocal(f.primera_entrada, zona) : "—"}</td>
                    <td className="tabular-nums">{f.ultima_salida ? horaLocal(f.ultima_salida, zona) : "—"}</td>
                    <td className="text-right tabular-nums">{f.ausente ? "—" : fmtMin(f.trabajado_min)}</td>
                    <td className="text-right tabular-nums">{fmtMin(f.referencia_min)}</td>
                    <td className="text-right tabular-nums">{f.min_tarde > 0 ? `${f.min_tarde} min` : "—"}</td>
                    <td><div className="flex flex-wrap gap-1">{estadosDia(f).map((e) => <Badge key={e} tono={TONO[e] ?? "gris"}>{e}</Badge>)}</div></td>
                    <td className="text-xs">{f.decidido ? resumenDecision(f) : f.pendiente ? <span style={{ color: "var(--warning)" }}>Sin decidir</span> : <span className="text-muted">—</span>}</td>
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
      {sel && <DetalleEmpleado empleado={sel} desde={estado.dia} hasta={estado.dia} modo="semana" zona={zona} puedeMarcar={puedeMarcar} onCerrar={() => { setSel(null); router.refresh(); }} />}
    </>
  );
}
