"use client";
import { useMemo, useState } from "react";
import { Badge, Vacio } from "@/components/ui/misc";
import { SelectorMultiple } from "@/components/ui/selector-multiple";
import { useRpc } from "@/lib/use-accion";
import type { Proceso, Sector, Turno } from "@/lib/types";

export interface EmpAsig { id: string; legajo: string; nombre: string; area_id: string | null; sector_id: string | null; proceso_id: string | null; sector: string | null; proceso: string | null; turno: string | null; horas: number | null }
export interface Excepcion { id: string; empleado_id: string | null; sector_id: string | null; proceso_id: string | null; turno_id: string; desde: string; hasta: string; motivo: string | null }

const f = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;

/** Lista de empleados con filtro de texto y casillas. */
function Selector({ empleados, sel, setSel, columnas }: { empleados: EmpAsig[]; sel: Set<string>; setSel: (s: Set<string>) => void; columnas?: boolean }) {
  const [q, setQ] = useState("");
  const lista = useMemo(() => {
    const t = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return empleados.filter((e) => t.every((x) => `${e.legajo} ${e.nombre} ${e.sector ?? ""} ${e.proceso ?? ""}`.toLowerCase().includes(x)));
  }, [empleados, q]);
  const mostrados = lista.slice(0, 200);
  const alternar = (id: string) => { const n = new Set(sel); if (n.has(id)) n.delete(id); else n.add(id); setSel(n); };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <input className="input !w-64" placeholder="Filtrar por legajo, nombre, sector o proceso" value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => { const n = new Set(sel); mostrados.forEach((e) => n.add(e.id)); setSel(n); }}>Elegir los {mostrados.length} mostrados</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSel(new Set())}>Limpiar ({sel.size})</button>
      </div>
      <div className="card max-h-64 overflow-y-auto divide-y" style={{ borderColor: "var(--border)" }}>
        {mostrados.map((e) => (
          <label key={e.id} className="flex items-center gap-2 px-3 py-1.5 text-sm cursor-pointer">
            <input type="checkbox" checked={sel.has(e.id)} onChange={() => alternar(e.id)} />
            <span className="w-16 text-muted">{e.legajo}</span><span className="flex-1 min-w-0 truncate">{e.nombre}{(e.sector || e.proceso) && <span className="text-xs text-muted"> · {[e.sector, e.proceso].filter(Boolean).join(" / ")}</span>}</span>
            {columnas && <span className="text-xs text-muted">{e.turno ?? "sin turno"}{e.horas ? ` · ${e.horas} h` : ""}</span>}
          </label>
        ))}
        {mostrados.length === 0 && <p className="p-3 text-sm text-muted">Sin resultados.</p>}
      </div>
      {lista.length > mostrados.length && <p className="text-xs text-muted">Mostrando 200 de {lista.length}. Afiná el filtro para ver el resto.</p>}
    </div>
  );
}

export function Asignacion({ hoy, turnos, empleados, sectores, procesos, excepciones }: { hoy: string; turnos: Turno[]; empleados: EmpAsig[]; sectores: Sector[]; procesos: Proceso[]; excepciones: Excepcion[] }) {
  const { rpc, ocupado } = useRpc();
  const activos = turnos.filter((t) => t.activo);
  const sectoresCon = useMemo(() => sectores.filter((s) => empleados.some((e) => e.sector_id === s.id)), [sectores, empleados]);
  const procesosCon = useMemo(() => procesos.filter((p) => empleados.some((e) => e.proceso_id === p.id)), [procesos, empleados]);

  // 1) Asignar turno
  const [turno, setTurno] = useState(""); const [desde, setDesde] = useState(hoy);
  const [ambito, setAmbito] = useState<"empleados" | "sector" | "proceso">("empleados");
  const [sector, setSector] = useState(""); const [proceso, setProceso] = useState(""); const [selA, setSelA] = useState<Set<string>>(new Set());
  const nA = ambito === "empleados" ? selA.size : ambito === "sector" ? empleados.filter((e) => e.sector_id === sector).length : empleados.filter((e) => e.proceso_id === proceso).length;
  const okA = !!turno && !!desde && ((ambito === "empleados" && selA.size > 0) || (ambito === "sector" && !!sector) || (ambito === "proceso" && !!proceso));
  const asignar = async () => {
    const r = await rpc<number>("rpc_asignar_turno", { p_turno_id: turno, p_desde: desde, p_empleado_ids: ambito === "empleados" ? [...selA] : null, p_sector_id: ambito === "sector" ? sector : null, p_proceso_id: ambito === "proceso" ? proceso : null }, "Turno asignado");
    if (r.ok) setSelA(new Set());
  };

  // 2) Excepción (adelanto de turno / rotación puntual)
  const [xTurno, setXTurno] = useState(""); const [xDesde, setXDesde] = useState(hoy); const [xHasta, setXHasta] = useState(hoy);
  const [xAmbito, setXAmbito] = useState<"sector" | "proceso" | "empleado">("sector"); const [xMotivo, setXMotivo] = useState("");
  const [xSectores, setXSectores] = useState<string[]>([]); const [xProcesos, setXProcesos] = useState<string[]>([]); const [xEmps, setXEmps] = useState<string[]>([]);
  const xSel = xAmbito === "sector" ? xSectores : xAmbito === "proceso" ? xProcesos : xEmps;
  const okX = !!xTurno && !!xDesde && !!xHasta && xHasta >= xDesde && xSel.length > 0;
  const opcEmp = useMemo(() => empleados.map((e) => ({ id: e.id, label: `${e.legajo} · ${e.nombre}`, grupo: [e.sector, e.proceso].filter(Boolean).join(" / ") || "Sin sector" })), [empleados]);
  const opcSec = useMemo(() => sectoresCon.map((s) => ({ id: s.id, label: s.nombre })), [sectoresCon]);
  const opcPro = useMemo(() => procesosCon.map((p) => ({ id: p.id, label: p.nombre, grupo: sectores.find((s) => s.id === p.sector_id)?.nombre })), [procesosCon, sectores]);
  const guardarX = async () => {
    const r = await rpc<number>("rpc_guardar_excepciones_turno", { p_turno_id: xTurno, p_desde: xDesde, p_hasta: xHasta, p_empleado_ids: xAmbito === "empleado" ? xEmps : null, p_sector_ids: xAmbito === "sector" ? xSectores : null, p_proceso_ids: xAmbito === "proceso" ? xProcesos : null, p_motivo: xMotivo.trim() || null }, "Excepciones guardadas");
    if (r.ok) { setXMotivo(""); setXEmps([]); setXSectores([]); setXProcesos([]); }
  };

  // 3) Horas de jornada
  const [horas, setHoras] = useState(""); const [selH, setSelH] = useState<Set<string>>(new Set());
  const horasNum = Number(horas.replace(",", "."));
  const okH = selH.size > 0 && horasNum > 0 && horasNum <= 24;
  const guardarH = async () => { const r = await rpc("rpc_guardar_horas_jornada", { p_empleado_ids: [...selH], p_horas: horasNum }, "Horas de jornada guardadas"); if (r.ok) setSelH(new Set()); };

  const nombreEmp = (id: string | null) => { const e = empleados.find((x) => x.id === id); return e ? `${e.nombre} (${e.legajo})` : "empleado fuera de tu alcance"; };
  const codTurno = (id: string) => turnos.find((t) => t.id === id)?.codigo ?? "?";

  return (
    <div className="space-y-6">
      <section className="card p-5 space-y-4">
        <div><h2 className="font-semibold">Asignar turno base</h2><p className="text-sm text-muted">Rige desde la fecha elegida en adelante: reemplaza lo que hubiera desde ese día y recorta la asignación anterior. Para turnos rotativos, repetí la asignación cada vez que rota, o usá una excepción por fechas.</p></div>
        {activos.length === 0 ? <Vacio titulo="No hay turnos activos" detalle="Un administrador debe crearlos en la pestaña Turnos." /> : <>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block"><span className="label">Turno</span><select className="input" value={turno} onChange={(e) => setTurno(e.target.value)}><option value="">Elegir…</option>{activos.map((t) => <option key={t.id} value={t.id}>{t.codigo} — {t.nombre}</option>)}</select></label>
            <label className="block"><span className="label">Desde</span><input className="input" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></label>
            <label className="block"><span className="label">A quién</span><select className="input" value={ambito} onChange={(e) => setAmbito(e.target.value as typeof ambito)}><option value="empleados">Empleados elegidos</option><option value="sector">Todo un sector</option><option value="proceso">Todo un proceso</option></select></label>
          </div>
          {ambito === "sector" && <label className="block max-w-sm"><span className="label">Sector</span><select className="input" value={sector} onChange={(e) => setSector(e.target.value)}><option value="">Elegir…</option>{sectoresCon.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></label>}
          {ambito === "proceso" && <label className="block max-w-sm"><span className="label">Proceso</span><select className="input" value={proceso} onChange={(e) => setProceso(e.target.value)}><option value="">Elegir…</option>{procesosCon.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></label>}
          {ambito === "empleados" && <Selector empleados={empleados} sel={selA} setSel={setSelA} columnas />}
          <div className="flex items-center gap-3"><button className="btn btn-primary" disabled={!okA || !!ocupado} onClick={asignar}>{ocupado === "rpc_asignar_turno" ? <span className="spinner" /> : `Asignar a ${nA} empleado${nA === 1 ? "" : "s"}`}</button></div>
        </>}
      </section>

      <section className="card p-5 space-y-4">
        <div><h2 className="font-semibold">Excepciones por fechas</h2><p className="text-sm text-muted">Un turno distinto durante un rango de fechas (máx. 93 días), para varios empleados, sectores o procesos, por ejemplo cuando el sector adelanta el turno. Tiene prioridad sobre el turno base. Para un sector, todos sus empleados activos deben estar dentro de tu alcance.</p></div>
        {activos.length > 0 && <>
          <div className="grid gap-3 sm:grid-cols-4">
            <label className="block"><span className="label">Turno</span><select className="input" value={xTurno} onChange={(e) => setXTurno(e.target.value)}><option value="">Elegir…</option>{activos.map((t) => <option key={t.id} value={t.id}>{t.codigo}</option>)}</select></label>
            <label className="block"><span className="label">Desde</span><input className="input" type="date" value={xDesde} onChange={(e) => setXDesde(e.target.value)} /></label>
            <label className="block"><span className="label">Hasta</span><input className="input" type="date" value={xHasta} min={xDesde} onChange={(e) => setXHasta(e.target.value)} /></label>
            <label className="block"><span className="label">Para</span><select className="input" value={xAmbito} onChange={(e) => setXAmbito(e.target.value as typeof xAmbito)}><option value="sector">Uno o varios sectores</option><option value="proceso">Uno o varios procesos</option><option value="empleado">Uno o varios empleados</option></select></label>
          </div>
          {xAmbito === "empleado" && <SelectorMultiple opciones={opcEmp} seleccion={xEmps} onChange={setXEmps} etiqueta="empleados" singular="empleado" />}
          {xAmbito === "sector" && <SelectorMultiple opciones={opcSec} seleccion={xSectores} onChange={setXSectores} etiqueta="sectores" singular="sector" />}
          {xAmbito === "proceso" && <SelectorMultiple opciones={opcPro} seleccion={xProcesos} onChange={setXProcesos} etiqueta="procesos" singular="proceso" />}
          <label className="block max-w-xl"><span className="label">Motivo (opcional)</span><input className="input" maxLength={200} value={xMotivo} onChange={(e) => setXMotivo(e.target.value)} /></label>
          <button className="btn btn-primary" disabled={!okX || !!ocupado} onClick={guardarX}>{`Guardar excepción para ${xSel.length} ${xAmbito === "empleado" ? "empleado" : xAmbito}${xSel.length === 1 ? "" : xAmbito === "empleado" ? "s" : "s"}`}</button>
        </>}
        {excepciones.length > 0 && (
          <div className="overflow-x-auto"><table className="tbl">
            <thead><tr><th>Para</th><th>Turno</th><th>Desde</th><th>Hasta</th><th>Motivo</th><th /></tr></thead>
            <tbody>{excepciones.map((x) => (
              <tr key={x.id}><td>{x.sector_id ? <Badge tono="azul">Sector {sectores.find((s) => s.id === x.sector_id)?.nombre ?? "?"}</Badge> : x.proceso_id ? <Badge tono="violeta">Proceso {procesos.find((s) => s.id === x.proceso_id)?.nombre ?? "?"}</Badge> : nombreEmp(x.empleado_id)}</td><td>{codTurno(x.turno_id)}</td><td>{f(x.desde)}</td><td>{f(x.hasta)}</td><td className="text-xs text-muted">{x.motivo ?? "—"}</td>
                <td><button className="btn btn-ghost btn-sm" disabled={!!ocupado} onClick={() => rpc("rpc_quitar_excepcion_turno", { p_id: x.id }, "Excepción quitada")}>Quitar</button></td></tr>
            ))}</tbody>
          </table></div>
        )}
      </section>

      <section className="card p-5 space-y-4">
        <div><h2 className="font-semibold">Horas de jornada</h2><p className="text-sm text-muted">Para empleados sin turno asignado: se toman las primeras horas fichadas del día como «dentro de jornada». Con turno asignado rige el horario del turno.</p></div>
        <label className="block max-w-40"><span className="label">Horas por día</span><input className="input" inputMode="decimal" placeholder="8" value={horas} onChange={(e) => setHoras(e.target.value)} /></label>
        <Selector empleados={empleados} sel={selH} setSel={setSelH} columnas />
        <button className="btn btn-primary" disabled={!okH || !!ocupado} onClick={guardarH}>Guardar para {selH.size} empleado{selH.size === 1 ? "" : "s"}</button>
      </section>
    </div>
  );
}
