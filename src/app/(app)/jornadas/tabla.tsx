"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/misc";
import { fmtMin, urlJornadas, type EstadoJornadas } from "@/lib/jornadas";
import type { JornadaResumen } from "@/lib/types";
import { BarraResumen, Leyenda } from "./barra";
import { DetalleEmpleado } from "./detalle";

export function TablaPanel({ filas, total, porPagina, estado, hoy, desde, hasta, zona, puedeMarcar }: {
  filas: JornadaResumen[]; total: number; porPagina: number; estado: EstadoJornadas; hoy: string; desde: string; hasta: string; zona: string; puedeMarcar: boolean;
}) {
  const router = useRouter();
  const [sel, setSel] = useState<JornadaResumen | null>(null);
  const paginas = Math.max(1, Math.ceil(total / porPagina));
  const pag = (n: number) => urlJornadas({ ...estado, pag: n }, hoy);
  return (
    <>
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead><tr><th>Legajo</th><th>Empleado</th><th>Área / Sector / Proceso</th><th>Tipo</th><th>Turno</th><th className="text-right">Planificado</th><th className="text-right">En turno</th><th className="text-right">Fuera de turno</th><th className="text-right">Sin jornada / extra</th><th className="min-w-28">Distribución</th><th>Avisos</th><th /></tr></thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.empleado_id}>
                  <td className="whitespace-nowrap">{f.legajo}</td>
                  <td className="font-medium">{f.nombre_completo}</td>
                  <td className="text-xs text-muted">{[f.area_nombre, f.sector_nombre, f.proceso_nombre].filter(Boolean).join(" / ") || "—"}</td>
                  <td className="text-xs">{f.tipo_pago ? (f.tipo_pago === "JORNAL" ? "Jornal" : "Mensual") : <span className="text-muted">Sin definir</span>}</td>
                  <td>{f.turno_actual ?? (f.horas_jornada ? <span className="text-muted text-xs">{f.horas_jornada} h</span> : <span className="text-muted">—</span>)}</td>
                  <td className="text-right tabular-nums">{fmtMin(f.planificado_min)}</td>
                  <td className="text-right tabular-nums">{fmtMin(f.min_en_turno)}</td>
                  <td className="text-right tabular-nums">{fmtMin(f.min_extendido)}</td>
                  <td className="text-right tabular-nums">{fmtMin(f.min_sin_jornada + f.min_extra_marcado)}</td>
                  <td><BarraResumen turno={f.min_en_turno} ext={f.min_extendido} otros={f.min_sin_jornada + f.min_extra_marcado} /></td>
                  <td><div className="flex flex-wrap gap-1">
                    {f.dias_tarde > 0 && <Badge tono="rojo">Tarde {f.dias_tarde} d · {fmtMin(f.min_tarde)}</Badge>}
                    {f.dias_sin_fichadas > 0 && <Badge tono="ambar">Sin fichadas {f.dias_sin_fichadas} d</Badge>}
                    {f.dias_sin_jornada > 0 && <Badge tono="violeta">Fuera de jornada {f.dias_sin_jornada} d</Badge>}
                    {f.incompletas > 0 && <Badge tono="gris">Incompletas {f.incompletas}</Badge>}
                    {f.dias_pendientes > 0 && <Badge tono="ambar">Sin decidir {f.dias_pendientes} d</Badge>}
                    {f.dias_decididos > 0 && <Badge tono="verde" >Decididos {f.dias_decididos} d{f.min_extra_dec > 0 ? ` · extra ${fmtMin(f.min_extra_dec)}` : ""}</Badge>}
                  </div></td>
                  <td><button className="btn btn-secondary btn-sm" onClick={() => setSel(f)}>Ver detalle</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t text-sm">
          <span className="text-muted">{total} empleado{total === 1 ? "" : "s"} · página {estado.pag} de {paginas}</span>
          <div className="flex gap-2">
            {estado.pag > 1 ? <Link className="btn btn-secondary btn-sm" href={pag(estado.pag - 1)}>◀ Anterior</Link> : <span className="btn btn-secondary btn-sm" aria-disabled style={{ opacity: 0.5 }}>◀ Anterior</span>}
            {estado.pag < paginas ? <Link className="btn btn-secondary btn-sm" href={pag(estado.pag + 1)}>Siguiente ▶</Link> : <span className="btn btn-secondary btn-sm" aria-disabled style={{ opacity: 0.5 }}>Siguiente ▶</span>}
          </div>
        </div>
      </div>
      <Leyenda />
      {sel && <DetalleEmpleado empleado={sel} desde={desde} hasta={hasta} modo={estado.modo} zona={zona} puedeMarcar={puedeMarcar} onCerrar={() => { setSel(null); router.refresh(); }} />}
    </>
  );
}
