"use client";
import { useState } from "react";
import { Modal } from "@/components/ui/modal";
import { useRpc } from "@/lib/use-accion";

interface Omitida { empleado_id: string; legajo: string; nombre: string; motivo: string }
interface Resultado { creadas: number; omitidas: Omitida[] }
export interface Objetivo { empleado_id: string; legajo: string; nombre_completo: string }

/** Carga una fichada manual (entrada + salida) para uno o varios empleados en un día. Por defecto usa el horario del turno de cada uno. */
export function ModalFichadaManual({ objetivos, fecha, onCerrar, onHecho }: { objetivos: Objetivo[]; fecha: string; onCerrar: () => void; onHecho: () => void }) {
  const { rpc, ocupado } = useRpc();
  const [modo, setModo] = useState<"turno" | "elegir">("turno");
  const [ini, setIni] = useState("07:00");
  const [fin, setFin] = useState("16:00");
  const [obs, setObs] = useState("");
  const [res, setRes] = useState<Resultado | null>(null);
  const fd = `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}/${fecha.slice(0, 4)}`;
  const confirmar = async () => {
    const r = await rpc<Resultado>("rpc_fichada_manual", {
      p_empleado_ids: objetivos.map((o) => o.empleado_id), p_fecha: fecha,
      p_entrada: modo === "elegir" ? ini : null, p_salida: modo === "elegir" ? fin : null, p_observacion: obs.trim() || null,
    }, undefined, { refrescar: false });
    if (!r.ok || !r.data) return;
    setRes(r.data); onHecho();
  };
  return (
    <Modal abierto onCerrar={onCerrar} titulo={res ? "Resultado de la fichada manual" : `Marcar como presente · ${fd}`}>
      {res ? (
        <div className="space-y-3 text-sm">
          <p><strong>{res.creadas}</strong> empleado{res.creadas === 1 ? "" : "s"} marcado{res.creadas === 1 ? "" : "s"} como presente{res.creadas === 1 ? "" : "s"}.</p>
          {res.omitidas.length > 0 && (
            <div><p className="font-semibold" style={{ color: "var(--warning)" }}>{res.omitidas.length} no se pudo{res.omitidas.length === 1 ? "" : "ieron"} marcar:</p>
              <ul className="list-disc pl-5 mt-1 space-y-0.5">{res.omitidas.map((o) => <li key={o.empleado_id}>{o.legajo} · {o.nombre}: {o.motivo}</li>)}</ul></div>
          )}
          <div className="flex justify-end"><button className="btn btn-primary" onClick={onCerrar}>Listo</button></div>
        </div>
      ) : (
        <div className="space-y-4 text-sm">
          <div>
            <p className="font-semibold mb-1">{objetivos.length === 1 ? `${objetivos[0].nombre_completo} (${objetivos[0].legajo})` : `${objetivos.length} empleados`}</p>
            {objetivos.length > 1 && <p className="text-xs text-muted max-h-20 overflow-auto">{objetivos.map((o) => `${o.legajo} ${o.nombre_completo}`).join(" · ")}</p>}
          </div>
          <fieldset className="space-y-2">
            <label className="flex items-start gap-2"><input type="radio" name="modo" checked={modo === "turno"} onChange={() => setModo("turno")} /><span><strong>Horario de su turno</strong><br /><span className="text-xs text-muted">Entrada y salida según el turno que tenía cada uno ese día.</span></span></label>
            <label className="flex items-start gap-2"><input type="radio" name="modo" checked={modo === "elegir"} onChange={() => setModo("elegir")} /><span><strong>Elegir horario</strong><br /><span className="text-xs text-muted">Se aplica a todos los elegidos. Si la salida es menor o igual a la entrada, cruza la medianoche.</span></span></label>
          </fieldset>
          {modo === "elegir" && (
            <div className="grid grid-cols-2 gap-2">
              <label className="block"><span className="label">Hora de ingreso</span><input className="input" type="time" value={ini} onChange={(e) => setIni(e.target.value)} /></label>
              <label className="block"><span className="label">Hora de salida</span><input className="input" type="time" value={fin} onChange={(e) => setFin(e.target.value)} /></label>
            </div>
          )}
          <label className="block"><span className="label">Observación (opcional)</span><input className="input" value={obs} maxLength={200} placeholder="Ej.: el reloj estaba fuera de servicio" onChange={(e) => setObs(e.target.value)} /></label>
          <p className="text-xs text-muted">Solo afecta al panel de Jornadas y a sus exportaciones. No modifica la conciliación, las solicitudes ni el ranking.</p>
          <div className="flex justify-end gap-2">
            <button className="btn btn-secondary" onClick={onCerrar}>Cancelar</button>
            <button className="btn btn-primary" disabled={!!ocupado || (modo === "elegir" && (!ini || !fin || ini === fin))} onClick={confirmar}>{ocupado ? "Guardando…" : "Confirmar presencia"}</button>
          </div>
        </div>
      )}
    </Modal>
  );
}
