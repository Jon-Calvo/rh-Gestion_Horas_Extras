"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Modal } from "@/components/ui/modal";
import { Badge, Spinner } from "@/components/ui/misc";
import { createClient } from "@/lib/supabase/client";
import { mensajeError } from "@/lib/errors";
import { useRpc } from "@/lib/use-accion";
import { diaSemana, ejeHorario, fmtMin, geometriaDia, horaLocal, mesesDelAnio, rangoPeriodo, type ModoPeriodo } from "@/lib/jornadas";
import type { JornadaDia } from "@/lib/types";
import { BarraDia, EjeHoras, Leyenda } from "./barra";

const fmtDia = (f: string) => `${diaSemana(f)} ${f.slice(8, 10)}/${f.slice(5, 7)}`;
const hm = (min: number) => `${String(Math.floor(((min % 1440) + 1440) % 1440 / 60)).padStart(2, "0")}:${String(((min % 60) + 60) % 60).padStart(2, "0")}`;

export function DetalleEmpleado({ empleado, desde, hasta, modo, zona, puedeMarcar, onCerrar }: {
  empleado: { empleado_id: string; nombre_completo: string; legajo: string }; desde: string; hasta: string; modo: ModoPeriodo; zona: string; puedeMarcar: boolean; onCerrar: () => void;
}) {
  // En la vista anual el detalle diario se pide de a un mes (la base limita a 93 días por consulta).
  const meses = useMemo(() => mesesDelAnio(desde.slice(0, 4)), [desde]);
  const [mes, setMes] = useState(meses[0]);
  const rango = modo === "anio" ? rangoPeriodo("mes", mes) : { desde, hasta };
  const [dias, setDias] = useState<JornadaDia[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [verTodos, setVerTodos] = useState(false);
  const [abierto, setAbierto] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    setDias(null); setError(null);
    createClient().rpc("rpc_jornadas_dias", { p_empleado_id: empleado.empleado_id, p_desde: rango.desde, p_hasta: rango.hasta }).then(({ data, error: e }) => {
      if (!vivo) return;
      if (e) setError(mensajeError(e)); else setDias((data ?? []) as JornadaDia[]);
    });
    return () => { vivo = false; };
  }, [empleado.empleado_id, rango.desde, rango.hasta, version]);

  const visibles = useMemo(() => (dias ?? []).filter((d) => verTodos || d.planificado_min !== null || d.pares.length > 0 || d.marca), [dias, verTodos]);
  const geos = useMemo(() => visibles.map((d) => geometriaDia(d, zona)), [visibles, zona]);
  const eje = useMemo(() => ejeHorario(geos), [geos]);
  const recargar = useCallback(() => setVersion((v) => v + 1), []);

  return (
    <Modal abierto onCerrar={onCerrar} ancho titulo={`${empleado.nombre_completo} (${empleado.legajo})`}>
      <div className="space-y-3">
        {modo === "anio" && (
          <div className="flex flex-wrap gap-1" role="group" aria-label="Mes">
            {meses.map((m) => <button key={m} className={`btn btn-sm ${m === mes ? "btn-primary" : "btn-secondary"}`} aria-pressed={m === mes} onClick={() => setMes(m)}>{new Intl.DateTimeFormat("es-AR", { timeZone: "UTC", month: "short" }).format(new Date(`${m}T00:00:00Z`))}</button>)}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Leyenda />
          <label className="inline-flex items-center gap-1.5 text-xs text-muted"><input type="checkbox" checked={verTodos} onChange={(e) => setVerTodos(e.target.checked)} />Mostrar días libres sin fichadas</label>
        </div>
        {error ? <p className="text-sm" style={{ color: "var(--danger)" }}>{error}</p>
          : dias === null ? <div className="py-10 text-center"><Spinner /></div>
          : visibles.length === 0 ? <p className="text-sm text-muted py-6 text-center">No hay días con turno ni fichadas en este período.</p>
          : (
            <div className="space-y-1">
              <div className="grid grid-cols-[5.5rem_1fr] sm:grid-cols-[5.5rem_1fr_13rem] gap-x-3"><span /><EjeHoras eje={eje} /><span className="hidden sm:block" /></div>
              {visibles.map((d, i) => (
                <FilaDia key={d.fecha} d={d} geo={geos[i]} eje={eje} zona={zona} puedeMarcar={puedeMarcar} empleadoId={empleado.empleado_id} abierto={abierto === d.fecha} onAbrir={() => setAbierto(abierto === d.fecha ? null : d.fecha)} onCambio={() => { setAbierto(null); recargar(); }} />
              ))}
            </div>
          )}
      </div>
    </Modal>
  );
}

function FilaDia({ d, geo, eje, zona, puedeMarcar, empleadoId, abierto, onAbrir, onCambio }: {
  d: JornadaDia; geo: ReturnType<typeof geometriaDia>; eje: { desde: number; hasta: number }; zona: string; puedeMarcar: boolean; empleadoId: string; abierto: boolean; onAbrir: () => void; onCambio: () => void;
}) {
  const sinFichadas = d.pares.length === 0;
  return (
    <div className="rounded-lg border px-2 py-1.5" style={{ borderColor: "var(--border)" }}>
      <div className="grid grid-cols-[5.5rem_1fr] sm:grid-cols-[5.5rem_1fr_13rem] gap-x-3 gap-y-1 items-center">
        <div className="text-xs"><div className="font-semibold">{fmtDia(d.fecha)}</div><div className="text-muted">{d.turno_codigo ?? (d.origen === "NINGUNO" ? "sin turno" : "libre")}</div></div>
        <BarraDia geo={geo} eje={eje} />
        <div className="text-xs col-span-2 sm:col-span-1 flex flex-wrap items-center gap-1">
          {sinFichadas ? (d.planificado_min !== null ? <Badge tono="ambar">Sin fichadas</Badge> : null) : <span className="tabular-nums">{d.pares.map((p) => `${horaLocal(p.e, zona)}–${p.s ? horaLocal(p.s, zona) : "?"}`).join(" · ")}</span>}
          {d.min_tarde > 0 && <Badge tono="rojo">Tarde {fmtMin(d.min_tarde)}</Badge>}
          {d.marca === "TURNO_ADELANTADO" && <Badge tono="azul">Adelantó turno</Badge>}
          {d.marca === "EXTRA" && <Badge tono="violeta">Extra</Badge>}
          {d.incompletas > 0 && <Badge tono="gris">Sin salida</Badge>}
        </div>
      </div>
      {!sinFichadas && <div className="mt-1 text-xs text-muted flex flex-wrap gap-x-3">
        <span>En turno {fmtMin(d.min_en_turno)}</span><span>Fuera de turno {fmtMin(d.min_extendido)}</span>
        {d.min_sin_jornada > 0 && <span>Sin jornada {fmtMin(d.min_sin_jornada)}</span>}{d.min_extra_marcado > 0 && <span>Extra {fmtMin(d.min_extra_marcado)}</span>}
        {d.observacion && <span>· «{d.observacion}»</span>}
        {puedeMarcar && <button className="underline" style={{ color: "var(--primary)" }} onClick={onAbrir}>{abierto ? "Cerrar" : d.marca ? "Cambiar marca" : "Marcar…"}</button>}
      </div>}
      {abierto && <FormMarca d={d} zona={zona} empleadoId={empleadoId} onCambio={onCambio} />}
    </div>
  );
}

function FormMarca({ d, zona, empleadoId, onCambio }: { d: JornadaDia; zona: string; empleadoId: string; onCambio: () => void }) {
  const { rpc, ocupado } = useRpc();
  const primera = d.pares.length ? horaLocal(d.pares[0].e, zona) : "07:00";
  const ultima = [...d.pares].reverse().find((p) => p.s)?.s;
  const [ini, setIni] = useState(d.marca === "TURNO_ADELANTADO" && d.inicio ? horaLocal(d.inicio, zona) : primera);
  const [fin, setFin] = useState(() => {
    if (d.marca === "TURNO_ADELANTADO" && d.fin) return horaLocal(d.fin, zona);
    if (d.planificado_min) { const [h, m] = primera.split(":").map(Number); return hm(h * 60 + m + d.planificado_min); }
    return ultima ? horaLocal(ultima, zona) : "16:00";
  });
  const [obs, setObs] = useState(d.observacion ?? "");
  const mover = async (tipo: "TURNO_ADELANTADO" | "EXTRA") => {
    const r = await rpc("rpc_jornada_marcar", { p_empleado_id: empleadoId, p_fecha: d.fecha, p_tipo: tipo, p_hora_inicio: tipo === "EXTRA" ? null : ini, p_hora_fin: tipo === "EXTRA" ? null : fin, p_observacion: obs.trim() || null }, tipo === "EXTRA" ? "Día marcado como extra" : "Turno adelantado registrado");
    if (r.ok) onCambio();
  };
  const quitar = async () => { const r = await rpc("rpc_jornada_quitar_marca", { p_empleado_id: empleadoId, p_fecha: d.fecha }, "Marca quitada"); if (r.ok) onCambio(); };
  return (
    <div className="mt-2 rounded-lg p-3 space-y-3" style={{ background: "var(--surface-2)" }}>
      <p className="text-xs text-muted">La marca solo cambia cómo se ve este panel; no modifica solicitudes ni el ranking.</p>
      <div className="grid gap-2 sm:grid-cols-4">
        <label className="block"><span className="label">Inicio real del turno</span><input className="input" type="time" value={ini} onChange={(e) => setIni(e.target.value)} /></label>
        <label className="block"><span className="label">Fin real del turno</span><input className="input" type="time" value={fin} onChange={(e) => setFin(e.target.value)} /></label>
        <label className="block sm:col-span-2"><span className="label">Observación (opcional)</span><input className="input" value={obs} maxLength={200} onChange={(e) => setObs(e.target.value)} /></label>
      </div>
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-primary btn-sm" disabled={!!ocupado || !ini || !fin || ini === fin} onClick={() => mover("TURNO_ADELANTADO")}>Adelantó el turno</button>
        <button className="btn btn-secondary btn-sm" disabled={!!ocupado} onClick={() => mover("EXTRA")}>Es extra (todo el día)</button>
        {d.marca && <button className="btn btn-ghost btn-sm" disabled={!!ocupado} onClick={quitar}>Quitar marca</button>}
      </div>
    </div>
  );
}
