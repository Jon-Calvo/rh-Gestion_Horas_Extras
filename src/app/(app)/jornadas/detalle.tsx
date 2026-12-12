"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Modal } from "@/components/ui/modal";
import { Badge, Spinner } from "@/components/ui/misc";
import { createClient } from "@/lib/supabase/client";
import { mensajeError } from "@/lib/errors";
import { useRpc } from "@/lib/use-accion";
import { diaSemana, resumenDecision, ejeHorario, fmtMin, geometriaDia, hoyEn, horaLocal, mesesDelAnio, rangoPeriodo, rotuloDecision, rotuloFichada, type ModoPeriodo } from "@/lib/jornadas";
import type { JornadaDia } from "@/lib/types";
import { BarraDia, EjeHoras, Leyenda } from "./barra";
import { ModalFichadaManual } from "./fichada-manual";
import { BadgeDec, PanelDecision } from "./decision";
import { horaConDia, PanelFichadas } from "./correcciones";

const fmtDia = (f: string) => `${diaSemana(f)} ${f.slice(8, 10)}/${f.slice(5, 7)}`;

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

  const ultimoRango = useRef("");
  useEffect(() => {
    let vivo = true;
    const clave = `${empleado.empleado_id}|${rango.desde}|${rango.hasta}`;
    if (ultimoRango.current !== clave) { ultimoRango.current = clave; setDias(null); } // al recargar tras una corrección se conserva lo que está abierto
    setError(null);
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
                <FilaDia key={d.fecha} d={d} geo={geos[i]} eje={eje} zona={zona} puedeMarcar={puedeMarcar} empleado={empleado} abierto={abierto === d.fecha} onAbrir={() => setAbierto(abierto === d.fecha ? null : d.fecha)} onCambio={() => { recargar(); }} />
              ))}
            </div>
          )}
      </div>
    </Modal>
  );
}

function FilaDia({ d, geo, eje, zona, puedeMarcar, empleado, abierto, onAbrir, onCambio }: {
  d: JornadaDia; geo: ReturnType<typeof geometriaDia>; eje: { desde: number; hasta: number }; zona: string; puedeMarcar: boolean; empleado: { empleado_id: string; nombre_completo: string; legajo: string }; abierto: boolean; onAbrir: () => void; onCambio: () => void;
}) {
  const empleadoId = empleado.empleado_id;
  const sinFichadas = d.pares.length === 0;
  const [ficharAbierto, setFicharAbierto] = useState(false);
  const [fichadas, setFichadas] = useState(false);
  const { rpc, ocupado } = useRpc();
  const puedeCargar = puedeMarcar && d.fecha <= hoyEn(zona) && (d.planificado_min !== null || !sinFichadas || (d.manuales ?? 0) > 0);
  const origen = (d.manuales ?? 0) > 0 || (d.ajustadas ?? 0) > 0 ? "MANUAL" as const : "RELOJ" as const;
  const estDec = (d.dec_n ?? 0) > 0 ? "DECIDIDO" as const : d.pendiente ? "PENDIENTE" as const : "NO_REQUIERE" as const;
  const hayAnomalia = d.jornada_excesiva === true || d.incompletas > 0 || (d.sin_entrada ?? 0) > 0 || (d.repetidas ?? 0) > 0 || (d.pares_largos ?? 0) > 0 || (d.pares_cortos ?? 0) > 0;
  const quitarManuales = async () => { const r = await rpc("rpc_quitar_fichadas_manuales", { p_empleado_id: empleadoId, p_fecha: d.fecha }, "Fichadas manuales quitadas"); if (r.ok) onCambio(); };
  return (
    <div className="rounded-lg border px-2 py-1.5" style={{ borderColor: "var(--border)" }}>
      <div className="grid grid-cols-[5.5rem_1fr] sm:grid-cols-[5.5rem_1fr_13rem] gap-x-3 gap-y-1 items-center">
        <div className="text-xs"><div className="font-semibold">{fmtDia(d.fecha)}</div><div className="text-muted">{d.turno_codigo ?? (d.origen === "NINGUNO" ? "sin turno" : "libre")}</div></div>
        <BarraDia geo={geo} eje={eje} />
        <div className="text-xs col-span-2 sm:col-span-1 flex flex-wrap items-center gap-1">
          {sinFichadas ? (d.planificado_min !== null ? <Badge tono="ambar">Sin fichadas</Badge> : null) : <span className="tabular-nums">{d.pares.map((p) => `${horaConDia(p.e, d.fecha, zona)}${p.em ? "✎" : ""}–${p.s ? `${horaConDia(p.s, d.fecha, zona)}${p.sm ? "✎" : ""}` : "?"}`).join(" · ")}</span>}
        </div>
      </div>
      {!sinFichadas && (
        <div className="mt-1 text-xs flex flex-wrap items-center gap-1" aria-label="Estado del día">
          <Badge tono={rotuloFichada({ fichada_origen: origen }) === "Manual" ? "azul" : "gris"}>Fichada: {rotuloFichada({ fichada_origen: origen })}</Badge>
          {(() => { const e = rotuloDecision({ estado_decision: estDec }); return <Badge tono={e === "Pendiente" ? "ambar" : e === "Decidido" ? "verde" : "gris"}>Decisión: {e}</Badge>; })()}
          {d.min_tarde > 0 && <Badge tono="rojo">Tarde {fmtMin(d.min_tarde)}</Badge>}
          {d.decision?.map((t, i) => <BadgeDec key={i} tipo={t.tipo} />)}
          {d.marca === "TURNO_ADELANTADO" && <Badge tono="azul">Adelantó turno</Badge>}
          {d.marca === "EXTRA" && <Badge tono="violeta">Extra</Badge>}
          {d.incompletas > 0 && <Badge tono="ambar">Sin salida</Badge>}
          {(d.sin_entrada ?? 0) > 0 && <Badge tono="ambar">Sin entrada</Badge>}
          {(d.repetidas ?? 0) > 0 && <Badge tono="rojo">Repetida{(d.repetidas ?? 0) > 1 ? `s (${d.repetidas})` : ""}</Badge>}
          {(d.pares_largos ?? 0) > 0 && <Badge tono="rojo">Entrada y salida muy distantes</Badge>}
          {(d.pares_cortos ?? 0) > 0 && <Badge tono="violeta">Entrada y salida casi iguales</Badge>}
          {d.jornada_excesiva && <Badge tono="violeta">Jornada excesiva</Badge>}
        </div>
      )}
      {!sinFichadas && <div className="mt-1 text-xs text-muted flex flex-wrap gap-x-3">
        <span>En turno {fmtMin(d.min_en_turno)}</span><span>Fuera de turno {fmtMin(d.min_extendido)}</span>
        {d.min_sin_jornada > 0 && <span>Sin jornada {fmtMin(d.min_sin_jornada)}</span>}{d.min_extra_marcado > 0 && <span>Extra {fmtMin(d.min_extra_marcado)}</span>}
        {(d.dec_n ?? 0) > 0 && <span className="font-medium">Decisión: {resumenDecision(d)}</span>}
        {d.observacion && <span>· «{d.observacion}»</span>}
        {puedeMarcar && <button className="underline" style={{ color: "var(--primary)" }} onClick={onAbrir}>{abierto ? "Cerrar" : (d.dec_n ?? 0) > 0 ? "Cambiar decisión" : "Decidir…"}</button>}
      </div>}
      {(puedeCargar || (hayAnomalia && !sinFichadas) || !sinFichadas) && (
        <div className="mt-1 text-xs flex flex-wrap gap-x-3 gap-y-1">
          {!sinFichadas && <button className="underline" style={{ color: hayAnomalia ? "var(--warning)" : "var(--primary)" }} onClick={() => setFichadas((v) => !v)}>{fichadas ? "Cerrar fichadas" : hayAnomalia ? "Revisar y corregir fichadas" : puedeMarcar ? "Ver / corregir fichadas" : "Ver fichadas"}</button>}
          {puedeCargar && sinFichadas && <button className="underline" style={{ color: "var(--primary)" }} onClick={() => setFicharAbierto(true)}>Se presentó: cargar fichada manual</button>}
          {puedeCargar && (d.manuales ?? 0) > 0 && (d.dec_n ?? 0) === 0 && <button className="underline" disabled={!!ocupado} style={{ color: "var(--danger)" }} onClick={quitarManuales}>Quitar fichadas manuales del día</button>}
        </div>
      )}
      {fichadas && <PanelFichadas d={d} empleadoId={empleadoId} zona={zona} puedeMarcar={puedeMarcar} onCambio={onCambio} />}
      {ficharAbierto && <ModalFichadaManual objetivos={[empleado]} fecha={d.fecha} onCerrar={() => setFicharAbierto(false)} onHecho={onCambio} />}
      {abierto && <PanelDecision d={d} zona={zona} empleadoId={empleadoId} onCambio={() => { onAbrir(); onCambio(); }} />}
    </div>
  );
}
