"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { descargarXlsx } from "@/lib/jornadas-excel";
import { mensajeError } from "@/lib/errors";
import type { EmpleadoResumen } from "@/lib/types";

const TIPO = { JORNAL: "Jornal", MENSUAL: "Mensual" } as const;
export const ENCABEZADO_EMPLEADOS = ["legajo", "nombre_completo", "categoria", "area", "sector", "proceso", "estado", "ib", "ranking_real", "tipo", "horas_jornada", "turno"];

/** Misma estructura que la plantilla de importación: el archivo exportado se puede volver a importar. */
export function ExportarEmpleados({ filas }: { filas: EmpleadoResumen[] }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const exportar = async () => {
    setBusy(true); setErr(null);
    try {
      const sb = createClient();
      const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
      const [h, t] = await Promise.all([
        sb.from("empleados").select("id,horas_jornada").limit(5000),
        sb.from("empleado_turnos").select("empleado_id,desde,hasta,turnos(codigo)").lte("desde", hoy).limit(20000),
      ]);
      if (h.error) throw h.error;
      const horas = new Map((h.data ?? []).map((x: { id: string; horas_jornada: number | null }) => [x.id, x.horas_jornada]));
      const turno = new Map<string, string>();
      for (const x of (t.data ?? []) as unknown as { empleado_id: string; hasta: string | null; turnos: { codigo: string } | { codigo: string }[] | null }[]) {
        if (x.hasta && x.hasta < hoy) continue;
        const c = Array.isArray(x.turnos) ? x.turnos[0]?.codigo : x.turnos?.codigo;
        if (c) turno.set(x.empleado_id, c);
      }
      const datos = filas.map((e) => [e.legajo, e.nombre_completo, e.categoria_codigo, e.area_nombre, e.sector_nombre, e.proceso_nombre, e.estado, e.ib_descripcion,
        e.ranking_horas_real, e.tipo_pago ? TIPO[e.tipo_pago] : null, horas.get(e.id) ?? null, turno.get(e.id) ?? null]);
      await descargarXlsx(`empleados_${hoy}.xlsx`, [{ nombre: "Empleados", filas: [ENCABEZADO_EMPLEADOS, ...datos] }]);
    } catch (e) { setErr(mensajeError(e)); } finally { setBusy(false); }
  };
  return (<span className="inline-flex flex-col items-end"><button className="btn btn-secondary" onClick={exportar} disabled={busy}>{busy ? "Exportando…" : "Exportar empleados"}</button>{err && <span className="text-xs text-red-600">{err}</span>}</span>);
}
