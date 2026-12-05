"use client";
import { useState } from "react";
import { Modal } from "@/components/ui/modal";
import { Badge, Vacio } from "@/components/ui/misc";
import { DIAS_CORTO, minutosHorario, resumenHorario, fmtMin } from "@/lib/jornadas";
import { useRpc } from "@/lib/use-accion";
import type { Turno, TurnoDia } from "@/lib/types";

interface DiaForm { trabaja: boolean; inicio: string; fin: string }
const vacio = (): DiaForm[] => Array.from({ length: 7 }, (_, i) => ({ trabaja: i < 5, inicio: "07:00", fin: "16:30" }));

export function ListaTurnos({ turnos, dias, esAdmin }: { turnos: Turno[]; dias: TurnoDia[]; esAdmin: boolean }) {
  const [edit, setEdit] = useState<{ id: string | null; codigo: string; nombre: string; activo: boolean; dias: DiaForm[] } | null>(null);
  const { rpc, ocupado } = useRpc();
  const diasDe = (id: string) => dias.filter((d) => d.turno_id === id);

  const abrir = (t: Turno | null) => {
    if (!t) return setEdit({ id: null, codigo: "", nombre: "", activo: true, dias: vacio() });
    const m = new Map(diasDe(t.id).map((d) => [d.dia, d]));
    setEdit({ id: t.id, codigo: t.codigo, nombre: t.nombre, activo: t.activo, dias: Array.from({ length: 7 }, (_, i) => { const d = m.get(i + 1); return d?.hora_inicio && d.hora_fin ? { trabaja: true, inicio: d.hora_inicio.slice(0, 5), fin: d.hora_fin.slice(0, 5) } : { trabaja: false, inicio: "07:00", fin: "16:30" }; }) });
  };
  const guardar = async () => {
    if (!edit) return;
    const p_dias = edit.dias.map((d, i) => (d.trabaja ? { dia: i + 1, inicio: d.inicio, fin: d.fin } : { dia: i + 1, inicio: null, fin: null }));
    const r = await rpc("rpc_guardar_turno", { p_id: edit.id, p_codigo: edit.codigo.trim(), p_nombre: edit.nombre.trim(), p_activo: edit.activo, p_dias }, "Turno guardado");
    if (r.ok) setEdit(null);
  };
  const set = (i: number, c: Partial<DiaForm>) => setEdit((e) => e && { ...e, dias: e.dias.map((d, j) => (j === i ? { ...d, ...c } : d)) });
  const copiarLunes = () => setEdit((e) => e && { ...e, dias: e.dias.map((d) => ({ ...d, inicio: e.dias[0].inicio, fin: e.dias[0].fin, trabaja: d.trabaja })) });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">Cada turno es una semana tipo con hora de inicio y fin por día. Si el fin es menor que el inicio, el turno cruza la medianoche. {esAdmin ? "" : "Solo un administrador puede crearlos o modificarlos."}</p>
        {esAdmin && <button className="btn btn-primary" onClick={() => abrir(null)}>+ Nuevo turno</button>}
      </div>
      {turnos.length === 0 ? <Vacio titulo="Todavía no hay turnos" detalle={esAdmin ? "Creá el primero con «Nuevo turno»." : undefined} /> : (
        <div className="card overflow-hidden"><div className="overflow-x-auto"><table className="tbl">
          <thead><tr><th>N°</th><th>Código</th><th>Nombre</th><th>Semana</th><th>Estado</th>{esAdmin && <th />}</tr></thead>
          <tbody>{turnos.map((t) => (
            <tr key={t.id}><td>{t.numero}</td><td className="font-semibold">{t.codigo}</td><td>{t.nombre}</td><td className="text-xs">{resumenHorario(diasDe(t.id))}</td>
              <td><Badge tono={t.activo ? "verde" : "gris"}>{t.activo ? "Activo" : "Inactivo"}</Badge></td>
              {esAdmin && <td><button className="btn btn-secondary btn-sm" onClick={() => abrir(t)}>Editar</button></td>}</tr>
          ))}</tbody>
        </table></div></div>
      )}
      <Modal abierto={!!edit} onCerrar={() => setEdit(null)} titulo={edit?.id ? "Editar turno" : "Nuevo turno"} ancho>
        {edit && (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); guardar(); }}>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block"><span className="label">Código (el que va en el Excel)</span><input className="input" required maxLength={30} value={edit.codigo} onChange={(e) => setEdit({ ...edit, codigo: e.target.value })} /></label>
              <label className="block sm:col-span-2"><span className="label">Nombre</span><input className="input" required value={edit.nombre} onChange={(e) => setEdit({ ...edit, nombre: e.target.value })} /></label>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between"><span className="label !mb-0">Horario por día</span><button type="button" className="btn btn-ghost btn-sm" onClick={copiarLunes}>Copiar el horario del lunes a todos</button></div>
              {edit.dias.map((d, i) => (
                <div key={i} className="grid grid-cols-[3.5rem_5.5rem_1fr_1fr_4rem] items-center gap-2">
                  <span className="text-sm font-medium">{DIAS_CORTO[i]}</span>
                  <label className="inline-flex items-center gap-1.5 text-xs"><input type="checkbox" checked={d.trabaja} onChange={(e) => set(i, { trabaja: e.target.checked })} />Trabaja</label>
                  <input className="input" type="time" aria-label={`Inicio ${DIAS_CORTO[i]}`} disabled={!d.trabaja} value={d.inicio} onChange={(e) => set(i, { inicio: e.target.value })} />
                  <input className="input" type="time" aria-label={`Fin ${DIAS_CORTO[i]}`} disabled={!d.trabaja} value={d.fin} onChange={(e) => set(i, { fin: e.target.value })} />
                  <span className="text-xs text-muted tabular-nums">{d.trabaja && d.inicio && d.fin && d.inicio !== d.fin ? fmtMin(minutosHorario(d.inicio, d.fin)) : "libre"}</span>
                </div>
              ))}
            </div>
            <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={edit.activo} onChange={(e) => setEdit({ ...edit, activo: e.target.checked })} />Activo (se puede asignar)</label>
            <div className="flex justify-end gap-2"><button type="button" className="btn btn-secondary" onClick={() => setEdit(null)}>Cancelar</button><button className="btn btn-primary" disabled={!!ocupado || !edit.codigo.trim() || !edit.nombre.trim()}>{ocupado ? <span className="spinner" /> : "Guardar"}</button></div>
          </form>
        )}
      </Modal>
    </div>
  );
}
