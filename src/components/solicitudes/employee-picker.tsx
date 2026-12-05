"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { fmtHoras } from "@/lib/format";
import { bandaPara } from "@/lib/ranking";
import type { BandaRanking, EmpleadoResumen } from "@/lib/types";

export function EmployeePicker({ bandas, excluir, onElegir, ocupado, etiquetaBoton = "Elegir" }: { bandas: BandaRanking[]; excluir: string[]; onElegir: (e: EmpleadoResumen) => void; ocupado?: boolean; etiquetaBoton?: string }) {
  const [q, setQ] = useState("");
  const [filas, setFilas] = useState<EmpleadoResumen[]>([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(async () => {
      setCargando(true); setError(null);
      const sb = createClient();
      // Un solo campo: busca en legajo, nombre, área, sector y proceso (todas las palabras deben coincidir). Migración 0008.
      let res = await sb.rpc("rpc_buscar_empleados", { p_texto: q.trim() || null, p_limite: 50 });
      if (res.error && /rpc_buscar_empleados|schema cache|PGRST202/i.test(`${res.error.message} ${res.error.code ?? ""}`)) {
        // Sin la migración 0008: búsqueda anterior por legajo o nombre dentro del alcance.
        let qb = sb.from("vista_empleados_resumen").select("*").eq("estado", "ACTIVO").order("nombre_completo").limit(50);
        const txt = q.trim().replace(/[%,()]/g, " ");
        if (txt) qb = qb.or(`legajo.ilike.%${txt}%,nombre_completo.ilike.%${txt}%`);
        res = await qb as never;
      }
      const { data, error } = res as { data: unknown; error: { message: string } | null };
      setFilas(((data ?? []) as EmpleadoResumen[]).filter((e) => !excluir.includes(e.id)));
      setCargando(false);
    }, 250);
    return () => clearTimeout(t);
  }, [q, excluir]);

  return (
    <div>
      <input className="input" autoFocus type="search" placeholder="Buscar por legajo, nombre, área, sector o proceso…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar empleado" />
      <p className="text-xs text-muted mt-1">Podés combinar palabras, por ejemplo «empaque turno» o «1234 logística». Se muestran hasta 50 resultados: escribí más para acotar.</p>
      <div className="mt-3 border rounded-xl divide-y max-h-80 overflow-y-auto">
        {cargando && <div className="p-4 text-sm text-muted flex gap-2"><span className="spinner" /> Buscando…</div>}
        {!cargando && error && <div className="p-4 text-sm" style={{ color: "var(--danger)" }}>{error}</div>}
        {!cargando && !error && filas.length === 0 && <div className="p-4 text-sm text-muted">Sin resultados.</div>}
        {filas.map((e) => {
          const b = bandaPara(e.ranking_horas, bandas, "solicitud");
          return (
            <div key={e.id} className="flex items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <div className="font-medium text-sm truncate">{e.nombre_completo} <span className="text-muted font-normal">· {e.legajo}</span></div>
                <div className="text-xs text-muted truncate">{[e.area_nombre, e.sector_nombre, e.proceso_nombre].filter(Boolean).join(" · ") || "Sin área"} · {e.categoria_codigo}</div>
              </div>
              <div className="text-right text-xs">
                <div className="font-semibold">{fmtHoras(e.ranking_horas)} h</div>
                {b && <div style={{ color: b.color }}>{b.descripcion}{b.bloqueo_seleccion === "BLOQUEADO" ? " (bloqueado)" : ""}</div>}
              </div>
              <button className="btn btn-primary btn-sm" disabled={ocupado || b?.bloqueo_seleccion === "BLOQUEADO"} onClick={() => onElegir(e)}>{etiquetaBoton}</button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
