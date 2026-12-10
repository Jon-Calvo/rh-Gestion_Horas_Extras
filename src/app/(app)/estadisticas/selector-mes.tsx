"use client";
import { useRouter } from "next/navigation";
import { sumarMeses, type OpcionesStats } from "@/lib/kpis";
import { MultiFiltro } from "@/components/ui/multi-filtro";
import { cambiarFiltro, CAMPOS, urlStats, type CampoStats, type EstadoStats } from "@/lib/stats-url";

/** Período (mes o año completo) y tipo de empleado. */
export function SelectorMes({ estado, actual, conTipo }: { estado: EstadoStats; actual: string; conTipo: boolean }) {
  const router = useRouter();
  const esAnio = !!estado.anio;
  const mes = estado.mes ?? actual, anioActual = Number(actual.slice(0, 4));
  const anio = Number(estado.anio ?? mes.slice(0, 4));
  const ir = (n: Partial<EstadoStats>) => router.push(urlStats({ ...estado, ...n }, actual));
  const irMes = (m: string) => { if (/^\d{4}-\d{2}$/.test(m)) ir({ mes: m, anio: null }); };
  const irAnio = (a: number) => { if (a >= 2000 && a <= anioActual) ir({ anio: String(a), mes: null }); };
  return (
    <div className="no-print flex flex-wrap items-center gap-1.5" role="group" aria-label="Período y tipo de empleado">
      {conTipo && <select className="input !w-44" value={estado.tipo ?? ""} aria-label="Tipo de empleado" onChange={(e) => ir({ tipo: e.target.value || null })}>
        <option value="">Jornal y mensual</option><option value="JORNAL">Solo jornal</option><option value="MENSUAL">Solo mensual</option>
      </select>}
      <div className="inline-flex rounded-lg overflow-hidden border" style={{ borderColor: "var(--border)" }} role="group" aria-label="Tipo de período">
        <button className={`btn btn-sm ${!esAnio ? "btn-primary" : "btn-ghost"}`} aria-pressed={!esAnio} onClick={() => ir({ anio: null, mes: mes })}>Mes</button>
        <button className={`btn btn-sm ${esAnio ? "btn-primary" : "btn-ghost"}`} aria-pressed={esAnio} onClick={() => ir({ anio: String(anio), mes: null })}>Año completo</button>
      </div>
      {esAnio ? <>
        <button className="btn btn-secondary btn-sm" aria-label="Año anterior" disabled={anio <= 2000} onClick={() => irAnio(anio - 1)}>◀</button>
        <input className="input !w-24" type="number" min={2000} max={anioActual} value={anio} onChange={(e) => irAnio(Number(e.target.value))} aria-label="Elegir año" />
        <button className="btn btn-secondary btn-sm" aria-label="Año siguiente" disabled={anio >= anioActual} onClick={() => irAnio(anio + 1)}>▶</button>
        <button className="btn btn-ghost btn-sm" disabled={anio === anioActual} onClick={() => irAnio(anioActual)}>Año actual</button>
      </> : <>
        <button className="btn btn-secondary btn-sm" aria-label="Mes anterior" onClick={() => irMes(sumarMeses(mes, -1))}>◀</button>
        <input className="input !w-40" type="month" value={mes} max={actual} onChange={(e) => irMes(e.target.value)} aria-label="Elegir mes" />
        <button className="btn btn-secondary btn-sm" aria-label="Mes siguiente" disabled={mes >= actual} onClick={() => irMes(sumarMeses(mes, 1))}>▶</button>
        <button className="btn btn-ghost btn-sm" disabled={mes === actual} onClick={() => irMes(actual)}>Mes actual</button>
      </>}
    </div>
  );
}

/** Área → Sector → Proceso (en cascada) y Solicitante. Selección múltiple; sin elegir = sin filtro. */
export function SelectoresAlcance({ estado, actual, opciones }: { estado: EstadoStats; actual: string; opciones: OpcionesStats }) {
  const router = useRouter();
  const cambiar = (c: CampoStats, v: string[]) => router.push(urlStats(cambiarFiltro(estado, c, v, opciones), actual));
  const sectores = opciones.sectores.filter((s) => !estado.area.length || estado.area.includes(s.area_id));
  const procesos = opciones.procesos.filter((p) => (!estado.sector.length || estado.sector.includes(p.sector_id)) && (!estado.area.length || estado.area.includes(opciones.sectores.find((s) => s.id === p.sector_id)?.area_id ?? "")));
  const hay = CAMPOS.some((c) => estado[c].length > 0);
  const nombreSector = (id: string) => opciones.sectores.find((s) => s.id === id)?.nombre;
  return (
    <div className="no-print card p-3 mb-4" role="group" aria-label="Filtros por área, sector, proceso y solicitante">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <MultiFiltro etiqueta="Área" vacio="Todas las áreas" opciones={opciones.areas.map((x) => ({ id: x.id, label: x.nombre }))} seleccion={estado.area} onChange={(v) => cambiar("area", v)} />
        <MultiFiltro etiqueta="Sector" vacio="Todos los sectores" opciones={sectores.map((x) => ({ id: x.id, label: x.nombre }))} seleccion={estado.sector} onChange={(v) => cambiar("sector", v)} />
        <MultiFiltro etiqueta="Proceso" vacio="Todos los procesos" opciones={procesos.map((x) => ({ id: x.id, label: x.nombre, grupo: nombreSector(x.sector_id) }))} seleccion={estado.proceso} onChange={(v) => cambiar("proceso", v)} />
        <MultiFiltro etiqueta="Solicitante" vacio="Todos los solicitantes" opciones={opciones.solicitantes.map((x) => ({ id: x.id, label: x.nombre }))} seleccion={estado.solicitante} onChange={(v) => cambiar("solicitante", v)} />
      </div>
      {hay && <div className="mt-2 text-right"><button className="btn btn-ghost btn-sm" onClick={() => router.push(urlStats({ ...estado, area: [], sector: [], proceso: [], solicitante: [] }, actual))}>Quitar filtros</button></div>}
    </div>
  );
}
