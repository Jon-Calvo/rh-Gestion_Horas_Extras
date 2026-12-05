"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { etiquetaPeriodo, moverPeriodo, urlJornadas, type EstadoJornadas, type ModoPeriodo } from "@/lib/jornadas";
import type { Area, Proceso, Sector } from "@/lib/types";

export function FiltrosPanel({ estado, hoy, areas, sectores, procesos }: { estado: EstadoJornadas; hoy: string; areas: Area[]; sectores: Sector[]; procesos: Proceso[] }) {
  const router = useRouter();
  const [texto, setTexto] = useState(estado.q);
  const ir = (n: Partial<EstadoJornadas>) => router.push(urlJornadas({ ...estado, pag: 1, ...n }, hoy));
  const sects = sectores.filter((x) => !estado.area || x.area_id === estado.area);
  const procs = procesos.filter((x) => (!estado.sector || x.sector_id === estado.sector) && (!estado.area || sectores.find((s) => s.id === x.sector_id)?.area_id === estado.area));
  const modos: [ModoPeriodo, string][] = [["semana", "Semana"], ["mes", "Mes"], ["anio", "Año"]];
  return (
    <div className="card p-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Período">
        <div className="inline-flex rounded-lg overflow-hidden border" style={{ borderColor: "var(--border)" }}>
          {modos.map(([m, t]) => <button key={m} className={`btn btn-sm ${estado.modo === m ? "btn-primary" : "btn-ghost"}`} aria-pressed={estado.modo === m} onClick={() => ir({ modo: m })}>{t}</button>)}
        </div>
        <button className="btn btn-secondary btn-sm" aria-label="Período anterior" onClick={() => ir({ fecha: moverPeriodo(estado.modo, estado.fecha, -1) })}>◀</button>
        <span className="text-sm font-semibold min-w-48 text-center capitalize">{etiquetaPeriodo(estado.modo, estado.fecha)}</span>
        <button className="btn btn-secondary btn-sm" aria-label="Período siguiente" onClick={() => ir({ fecha: moverPeriodo(estado.modo, estado.fecha, 1) })}>▶</button>
        <button className="btn btn-ghost btn-sm" onClick={() => ir({ fecha: hoy })}>Hoy</button>
        <input className="input !w-40" type="date" value={estado.fecha} max={hoy} aria-label="Ir a la fecha" onChange={(e) => e.target.value && ir({ fecha: e.target.value })} />
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block"><span className="label">Área</span>
          <select className="input" value={estado.area ?? ""} onChange={(e) => ir({ area: e.target.value || null, sector: null, proceso: null })}><option value="">Todas</option>{areas.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select></label>
        <label className="block"><span className="label">Sector</span>
          <select className="input" value={estado.sector ?? ""} onChange={(e) => ir({ sector: e.target.value || null, proceso: null })}><option value="">Todos</option>{sects.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select></label>
        <label className="block"><span className="label">Proceso</span>
          <select className="input" value={estado.proceso ?? ""} onChange={(e) => ir({ proceso: e.target.value || null })}><option value="">Todos</option>{procs.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select></label>
        <form className="block" onSubmit={(e) => { e.preventDefault(); ir({ q: texto.trim() }); }}>
          <span className="label">Buscar empleado</span>
          <div className="flex gap-1.5"><input className="input" value={texto} maxLength={80} placeholder="Legajo o nombre" onChange={(e) => setTexto(e.target.value)} /><button className="btn btn-secondary" type="submit">Buscar</button></div>
        </form>
      </div>
    </div>
  );
}
