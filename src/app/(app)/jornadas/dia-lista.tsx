"use client";
import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/ui/misc";
import { estadosDia, FILTROS_DIA, fmtMin, horaLocal, ROTULO_FILTRO, ROTULO_TIPO, urlJornadas, type EstadoJornadas, type FiltroDia } from "@/lib/jornadas";
import type { JornadaDiaConteos, JornadaDiaFila } from "@/lib/types";
import { DetalleEmpleado } from "./detalle";

const CLAVE_CONTEO: Record<FiltroDia, keyof JornadaDiaConteos> = { todos: "con_actividad", ausentes: "ausentes", sobrepasan: "sobrepasan", no_cumplen: "no_cumplen", tarde: "tarde" };
const TONO: Record<string, "rojo" | "ambar" | "azul" | "violeta" | "verde" | "gris"> = { "Ausente": "rojo", "Ingresó tarde": "ambar", "Sobrepasa la jornada": "violeta", "No cumple la jornada": "ambar", "Sin salida": "gris", "Cumple": "verde", "Sin referencia": "gris" };

export function ListaDia({ filas, total, conteos, porPagina, estado, hoy, zona, puedeMarcar, tolerancia }: {
  filas: JornadaDiaFila[]; total: number; conteos: JornadaDiaConteos | null; porPagina: number; estado: EstadoJornadas; hoy: string; zona: string; puedeMarcar: boolean; tolerancia: number | null;
}) {
  const [sel, setSel] = useState<JornadaDiaFila | null>(null);
  const paginas = Math.max(1, Math.ceil(total / porPagina));
  const url = (n: Partial<EstadoJornadas>) => urlJornadas({ ...estado, pag: 1, ...n }, hoy);
  return (
    <>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Lista del día">
        {FILTROS_DIA.map((f) => {
          const activo = estado.filtro === f; const n = conteos ? conteos[CLAVE_CONTEO[f]] : null;
          return <Link key={f} href={url({ filtro: f })} aria-current={activo ? "true" : undefined} className={`btn btn-sm ${activo ? "btn-primary" : "btn-secondary"}`}>{ROTULO_FILTRO[f]}{n !== null && <span className="ml-1.5 px-1.5 rounded-full text-[11px]" style={{ background: activo ? "rgba(255,255,255,.25)" : "var(--surface-2)" }}>{n}</span>}</Link>;
        })}
      </div>
      {estado.dia === hoy && <p className="text-xs" style={{ color: "var(--warning)" }}>Es hoy: el día no terminó, así que quienes todavía no ficharon figuran como ausentes.</p>}
      {filas.length === 0 ? (
        <div className="card p-8 text-center text-sm text-muted">No hay empleados en esta lista para el día elegido.</div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead><tr><th>Legajo</th><th>Empleado</th><th>Área / Sector / Proceso</th><th>Tipo</th><th>Turno</th><th>Entrada</th><th>Salida</th><th className="text-right">Trabajado</th><th className="text-right">Referencia</th><th className="text-right">Tarde</th><th>Estado</th><th /></tr></thead>
              <tbody>
                {filas.map((f) => (
                  <tr key={f.empleado_id}>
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
                    <td><button className="btn btn-secondary btn-sm" onClick={() => setSel(f)}>Ver detalle</button></td>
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
      {sel && <DetalleEmpleado empleado={sel} desde={estado.dia} hasta={estado.dia} modo="semana" zona={zona} puedeMarcar={puedeMarcar} onCerrar={() => setSel(null)} />}
    </>
  );
}
