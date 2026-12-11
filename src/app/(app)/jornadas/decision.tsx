"use client";
import { useEffect, useMemo, useState } from "react";
import { Modal } from "@/components/ui/modal";
import { Badge } from "@/components/ui/misc";
import { createClient } from "@/lib/supabase/client";
import { useRpc } from "@/lib/use-accion";
import { aInstante, fmtMin, horaLocal, minutosDelDia, ROTULO_DEC, resumenDecision, type TipoDec } from "@/lib/jornadas";
import type { DecisionTramo, JornadaDia, Turno } from "@/lib/types";

export interface Reglas { modo?: "AUTO" | "CAMBIO_TURNO" | "TODO_EXTRA"; antes?: TipoDec; excedente?: TipoDec; extra_max_min?: number | null; extra_hasta?: string | null; resto?: TipoDec; margen_min?: number | null; redondeo_min?: number | null; reemplazar?: boolean }

const TIPOS: TipoDec[] = ["JORNADA", "EXTRA", "SOBREPASA", "CAMBIO_TURNO", "NO_COMPUTA"];
const hm = (min: number) => `${String(Math.floor(((min % 1440) + 1440) % 1440 / 60)).padStart(2, "0")}:${String(((min % 60) + 60) % 60).padStart(2, "0")}`;
const aMin = (h: string) => { const [a, b] = h.split(":").map(Number); return a * 60 + b; };
const TONO_DEC: Record<TipoDec, "verde" | "violeta" | "ambar" | "azul" | "gris"> = { JORNADA: "verde", EXTRA: "violeta", SOBREPASA: "ambar", CAMBIO_TURNO: "azul", NO_COMPUTA: "gris" };
export const BadgeDec = ({ tipo }: { tipo: TipoDec }) => <Badge tono={TONO_DEC[tipo]}>{ROTULO_DEC[tipo]}</Badge>;

interface Fila { tipo: TipoDec; desde: string; hasta: string; turno_id: string | null }

/** Panel «Decisión del día»: elegir a mano los rangos o cargar una sugerencia calculada por la base. */
export function PanelDecision({ d, zona, empleadoId, onCambio }: { d: JornadaDia; zona: string; empleadoId: string; onCambio: () => void }) {
  const { rpc, ocupado } = useRpc();
  const primeraEnt = d.pares.length ? minutosDelDia(d.pares[0].e, d.fecha, zona) : 0;
  const desdeTramos = (t: DecisionTramo[] | null): Fila[] => (t ?? []).map((x) => ({ tipo: x.tipo, desde: horaLocal(x.desde, zona), hasta: horaLocal(x.hasta, zona), turno_id: x.turno_id }));
  const [filas, setFilas] = useState<Fila[]>(() => desdeTramos(d.decision));
  const [obs, setObs] = useState(d.decision?.[0]?.observacion ?? "");
  const [margen, setMargen] = useState("");
  const [redondeo, setRedondeo] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);
  const [turnos, setTurnos] = useState<Turno[]>([]);
  const [sugerido, setSugerido] = useState(false);

  useEffect(() => {
    let vivo = true;
    createClient().from("turnos").select("id,numero,codigo,nombre,activo").eq("activo", true).order("numero").then(({ data }) => { if (vivo) setTurnos((data ?? []) as Turno[]); });
    return () => { vivo = false; };
  }, []);

  // Una hora «de pared» se ubica en el primer momento posible a partir de 3 h antes de la primera entrada (cubre turnos que cruzan la medianoche).
  const absoluto = (h: string, minimo: number) => { let m = aMin(h); while (m < minimo) m += 1440; return m; };
  const aTramos = () => {
    let corte = primeraEnt - 180;
    return filas.map((f) => {
      const a = absoluto(f.desde, corte);
      const b = absoluto(f.hasta, a + 1);
      corte = a;
      const inst = (m: number) => aInstante(d.fecha, hm(m), zona, Math.floor(m / 1440));
      return { tipo: f.tipo, desde: inst(a), hasta: inst(b), turno_id: f.tipo === "CAMBIO_TURNO" ? f.turno_id : null };
    });
  };
  const duracion = (f: Fila) => { const a = absoluto(f.desde, primeraEnt - 180); return absoluto(f.hasta, a + 1) - a; };

  const sugerir = async (reglas: Reglas, nota: string) => {
    const r = await rpc<{ aplicable: boolean; motivo: string | null; tramos: { tipo: TipoDec; desde: string; hasta: string; turno_id: string | null }[] }[]>(
      "rpc_jornada_decision_previa", { p_empleado_ids: [empleadoId], p_fecha: d.fecha, p_reglas: limpiar(reglas, margen, redondeo) }, undefined, { refrescar: false });
    if (!r.ok) return;
    const x = r.data?.[0];
    if (!x || !x.aplicable) { setAviso(x?.motivo ?? "No se pudo calcular la sugerencia."); return; }
    setAviso(nota); setSugerido(true);
    setFilas(desdeTramos(x.tramos.map((t) => ({ ...t, minutos: 0 }))));
  };
  const guardar = async () => {
    const r = await rpc("rpc_jornada_decision_guardar", { p_empleado_id: empleadoId, p_fecha: d.fecha, p_tramos: aTramos(), p_observacion: obs.trim() || null }, "Decisión guardada");
    if (r.ok) onCambio();
  };
  const quitar = async () => { const r = await rpc("rpc_jornada_decision_quitar", { p_empleado_id: empleadoId, p_fecha: d.fecha }, "Decisión quitada"); if (r.ok) onCambio(); };
  const quitarMarca = async () => { const r = await rpc("rpc_jornada_quitar_marca", { p_empleado_id: empleadoId, p_fecha: d.fecha }, "Marca anterior quitada"); if (r.ok) onCambio(); };
  const cambiar = (i: number, p: Partial<Fila>) => { setSugerido(false); setFilas((a) => a.map((f, j) => (j === i ? { ...f, ...p } : f))); };
  const invalida = filas.length === 0 || filas.some((f) => !f.desde || !f.hasta || f.desde === f.hasta);
  const total = useMemo(() => filas.reduce((s, f) => s + (f.desde && f.hasta && f.desde !== f.hasta ? duracion(f) : 0), 0), [filas]); // eslint-disable-line react-hooks/exhaustive-deps
  const hayDecision = (d.dec_n ?? 0) > 0;

  return (
    <div className="mt-2 rounded-lg p-3 space-y-3" style={{ background: "var(--surface-2)" }}>
      <p className="text-xs text-muted">
        La decisión define qué parte de lo fichado es jornada, extra, sobrepasa, cambio de turno o no se computa. Solo cambia este panel y sus exportaciones: no modifica la Conciliación, las solicitudes ni el ranking.
      </p>
      {d.marca && (
        <p className="text-xs" style={{ color: "var(--warning)" }}>
          Este día tiene una marca anterior ({d.marca === "EXTRA" ? "día extra" : "turno adelantado"}). La decisión por rangos la reemplaza en pantalla. <button className="underline" disabled={!!ocupado} onClick={quitarMarca}>Quitar la marca anterior</button>
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-secondary btn-sm" disabled={!!ocupado} onClick={() => sugerir({}, "Sugerencia: jornada dentro del turno y el resto como extra.")}>① Jornada + extra</button>
        <button className="btn btn-secondary btn-sm" disabled={!!ocupado} onClick={() => sugerir({ excedente: "SOBREPASA" }, "Sugerencia: jornada dentro del turno; lo demás sobrepasa (no se paga).")}>② Jornada; el resto sobrepasa</button>
        <button className="btn btn-secondary btn-sm" disabled={!!ocupado} onClick={() => sugerir({ modo: "CAMBIO_TURNO" }, "Sugerencia: cambio de turno por todo lo fichado.")}>③ Cambio de turno</button>
        <button className="btn btn-secondary btn-sm" disabled={!!ocupado} onClick={() => sugerir({ modo: "TODO_EXTRA" }, "Sugerencia: todo lo fichado es extra.")}>④ Todo extra</button>
      </div>
      <div className="grid gap-2 sm:grid-cols-4">
        <label className="block"><span className="label">Margen (min) para esta decisión</span><input className="input" inputMode="numeric" placeholder="el de Configuración" value={margen} onChange={(e) => setMargen(e.target.value.replace(/\D/g, ""))} /></label>
        <label className="block"><span className="label">Redondeo extra (min)</span><input className="input" inputMode="numeric" placeholder="el de Configuración" value={redondeo} onChange={(e) => setRedondeo(e.target.value.replace(/\D/g, ""))} /></label>
        <p className="text-xs text-muted sm:col-span-2 self-end">Se usan al calcular una sugerencia. El redondeo es hacia abajo y solo afecta a las horas extra; lo que no llega al múltiplo queda «No se computa».</p>
      </div>
      {aviso && <p className="text-xs" style={{ color: "var(--primary)" }}>{aviso}{sugerido ? " Revisá los rangos y guardá para confirmarla." : ""}</p>}

      <div className="space-y-1.5">
        {filas.length === 0 && <p className="text-xs text-muted">Sin rangos. Usá un atajo o agregá un rango a mano.</p>}
        {filas.map((f, i) => (
          <div key={i} className="grid grid-cols-2 sm:grid-cols-[11rem_6rem_6rem_1fr_auto_auto] gap-2 items-end">
            <label className="block col-span-2 sm:col-span-1"><span className="label">Tipo</span>
              <select className="input" value={f.tipo} onChange={(e) => cambiar(i, { tipo: e.target.value as TipoDec })}>{TIPOS.map((t) => <option key={t} value={t}>{ROTULO_DEC[t]}</option>)}</select></label>
            <label className="block"><span className="label">Desde</span><input className="input" type="time" value={f.desde} onChange={(e) => cambiar(i, { desde: e.target.value })} /></label>
            <label className="block"><span className="label">Hasta</span><input className="input" type="time" value={f.hasta} onChange={(e) => cambiar(i, { hasta: e.target.value })} /></label>
            {f.tipo === "CAMBIO_TURNO" ? (
              <label className="block col-span-2 sm:col-span-1"><span className="label">Turno destino</span>
                <select className="input" value={f.turno_id ?? ""} onChange={(e) => cambiar(i, { turno_id: e.target.value || null })}><option value="">Horario libre (sin turno)</option>{turnos.map((t) => <option key={t.id} value={t.id}>{t.codigo} · {t.nombre}</option>)}</select></label>
            ) : <span className="hidden sm:block" />}
            <span className="text-xs tabular-nums text-muted pb-2">{f.desde && f.hasta && f.desde !== f.hasta ? fmtMin(duracion(f)) : "—"}</span>
            <button className="btn btn-ghost btn-sm" aria-label="Quitar rango" onClick={() => { setSugerido(false); setFilas((a) => a.filter((_, j) => j !== i)); }}>✕</button>
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn btn-ghost btn-sm" disabled={filas.length >= 12} onClick={() => { const ult = filas[filas.length - 1]; setFilas((a) => [...a, { tipo: "EXTRA", desde: ult?.hasta ?? "", hasta: "", turno_id: null }]); }}>+ Agregar rango</button>
          {filas.length > 0 && <span className="text-xs text-muted">Total de rangos: {fmtMin(total)} (las horas finales se miden contra lo fichado al guardar). Si «Hasta» es menor que «Desde», es del día siguiente.</span>}
        </div>
      </div>
      <label className="block"><span className="label">Observación (opcional)</span><input className="input" value={obs} maxLength={200} onChange={(e) => setObs(e.target.value)} /></label>
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-primary btn-sm" disabled={!!ocupado || invalida} onClick={guardar}>Guardar decisión</button>
        {hayDecision && <button className="btn btn-ghost btn-sm" disabled={!!ocupado} style={{ color: "var(--danger)" }} onClick={quitar}>Quitar decisión (volver a «sin decidir»)</button>}
      </div>
    </div>
  );
}

function limpiar(r: Reglas, margen: string, redondeo: string): Record<string, unknown> {
  const o: Record<string, unknown> = { ...r };
  if (margen !== "") o.margen_min = Number(margen);
  if (redondeo !== "") o.redondeo_min = Number(redondeo);
  for (const k of Object.keys(o)) if (o[k] === null || o[k] === undefined || o[k] === "") delete o[k];
  return o;
}

interface PrevRow { empleado_id: string; legajo: string; nombre_completo: string; aplicable: boolean; motivo: string | null; ya_decidido: boolean; min_jornada: number; min_extra: number; min_sobrepasa: number; min_cambio: number; min_nocomputa: number }
interface Omitida { empleado_id: string; legajo: string; nombre: string; motivo: string }

/** Decide el mismo criterio para varios empleados de un día. La vista previa y la aplicación las calcula la base. */
export function ModalDecidirLote({ objetivos, fecha, onCerrar, onHecho }: { objetivos: { empleado_id: string; legajo: string; nombre_completo: string }[]; fecha: string; onCerrar: () => void; onHecho: () => void }) {
  const { rpc, ocupado } = useRpc();
  const [escenario, setEscenario] = useState<"extra" | "sobrepasa" | "cambio" | "todo">("extra");
  const [tope, setTope] = useState<"nada" | "min" | "hora">("nada");
  const [topeMin, setTopeMin] = useState("120");
  const [topeHora, setTopeHora] = useState("18:30");
  const [resto, setResto] = useState<"SOBREPASA" | "NO_COMPUTA">("SOBREPASA");
  const [antes, setAntes] = useState<"NO_COMPUTA" | "SOBREPASA" | "EXTRA">("NO_COMPUTA");
  const [margen, setMargen] = useState("");
  const [redondeo, setRedondeo] = useState("");
  const [reemplazar, setReemplazar] = useState(false);
  const [obs, setObs] = useState("");
  const [prev, setPrev] = useState<PrevRow[] | null>(null);
  const [res, setRes] = useState<{ aplicadas: number; omitidas: Omitida[] } | null>(null);
  const fd = `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}/${fecha.slice(0, 4)}`;

  const reglas = (): Record<string, unknown> => {
    const r: Reglas = { reemplazar, antes };
    if (escenario === "sobrepasa") r.excedente = "SOBREPASA";
    if (escenario === "cambio") r.modo = "CAMBIO_TURNO";
    if (escenario === "todo") r.modo = "TODO_EXTRA";
    if (escenario === "extra") {
      r.resto = resto;
      if (tope === "min" && topeMin) r.extra_max_min = Number(topeMin);
      if (tope === "hora" && topeHora) r.extra_hasta = topeHora;
    }
    return limpiar(r, margen, redondeo);
  };
  const ids = objetivos.map((o) => o.empleado_id);
  const previa = async () => {
    const r = await rpc<PrevRow[]>("rpc_jornada_decision_previa", { p_empleado_ids: ids, p_fecha: fecha, p_reglas: reglas() }, undefined, { refrescar: false });
    if (r.ok) setPrev(r.data ?? []);
  };
  const aplicar = async () => {
    const r = await rpc<{ aplicadas: number; omitidas: Omitida[] }>("rpc_jornada_decision_aplicar", { p_empleado_ids: ids, p_fecha: fecha, p_reglas: reglas(), p_observacion: obs.trim() || null }, undefined, { refrescar: false });
    if (!r.ok || !r.data) return;
    setRes(r.data); onHecho();
  };
  const aplicables = prev?.filter((p) => p.aplicable && (reemplazar || !p.ya_decidido)).length ?? 0;

  return (
    <Modal abierto ancho onCerrar={onCerrar} titulo={res ? "Resultado de la decisión" : `Decidir la jornada · ${fd} · ${objetivos.length} empleado${objetivos.length === 1 ? "" : "s"}`}>
      {res ? (
        <div className="space-y-3 text-sm">
          <p><strong>{res.aplicadas}</strong> decisión{res.aplicadas === 1 ? "" : "es"} guardada{res.aplicadas === 1 ? "" : "s"}.</p>
          {res.omitidas.length > 0 && (
            <div><p className="font-semibold" style={{ color: "var(--warning)" }}>{res.omitidas.length} sin decidir:</p>
              <ul className="list-disc pl-5 mt-1 space-y-0.5">{res.omitidas.map((o) => <li key={o.empleado_id}>{o.legajo} · {o.nombre}: {o.motivo}</li>)}</ul></div>
          )}
          <div className="flex justify-end"><button className="btn btn-primary" onClick={onCerrar}>Listo</button></div>
        </div>
      ) : (
        <div className="space-y-4 text-sm">
          <p className="text-muted">Se aplica el mismo criterio a cada empleado según su propio turno y sus fichadas. A quien no se le pueda aplicar (fichadas incompletas, sin superposición con su turno) se le avisa y queda sin decidir. No toca la Conciliación, las solicitudes ni el ranking.</p>
          <fieldset className="space-y-1.5">
            <legend className="label">Criterio</legend>
            {([
              ["extra", "Cumplió la jornada y lo que ficha después del turno es extra"],
              ["sobrepasa", "Cumplió la jornada y lo demás sobrepasa (no se paga)"],
              ["cambio", "Cambio de turno: todo lo fichado es otro turno"],
              ["todo", "Todo lo fichado es extra (día no laborable o fuera de turno)"],
            ] as const).map(([v, t]) => <label key={v} className="flex items-center gap-2"><input type="radio" name="esc" checked={escenario === v} onChange={() => { setEscenario(v); setPrev(null); }} />{t}</label>)}
          </fieldset>
          {escenario === "extra" && (
            <div className="grid gap-2 sm:grid-cols-3 rounded-lg p-3" style={{ background: "var(--surface-2)" }}>
              <label className="block"><span className="label">Tope de la extra</span>
                <select className="input" value={tope} onChange={(e) => { setTope(e.target.value as typeof tope); setPrev(null); }}><option value="nada">Sin tope (todo es extra)</option><option value="min">Hasta N minutos después del turno</option><option value="hora">Hasta una hora fija</option></select></label>
              {tope === "min" && <label className="block"><span className="label">Minutos</span><input className="input" inputMode="numeric" value={topeMin} onChange={(e) => { setTopeMin(e.target.value.replace(/\D/g, "")); setPrev(null); }} /></label>}
              {tope === "hora" && <label className="block"><span className="label">Hora</span><input className="input" type="time" value={topeHora} onChange={(e) => { setTopeHora(e.target.value); setPrev(null); }} /></label>}
              {tope !== "nada" && <label className="block"><span className="label">Lo que supera el tope</span>
                <select className="input" value={resto} onChange={(e) => { setResto(e.target.value as typeof resto); setPrev(null); }}><option value="SOBREPASA">Sobrepasa la jornada</option><option value="NO_COMPUTA">No se computa</option></select></label>}
            </div>
          )}
          <div className="grid gap-2 sm:grid-cols-4">
            <label className="block"><span className="label">Antes del turno</span>
              <select className="input" value={antes} onChange={(e) => { setAntes(e.target.value as typeof antes); setPrev(null); }}><option value="NO_COMPUTA">No se computa</option><option value="SOBREPASA">Sobrepasa</option><option value="EXTRA">Extra</option></select></label>
            <label className="block"><span className="label">Margen (min)</span><input className="input" inputMode="numeric" placeholder="el de Configuración" value={margen} onChange={(e) => { setMargen(e.target.value.replace(/\D/g, "")); setPrev(null); }} /></label>
            <label className="block"><span className="label">Redondeo extra (min)</span><input className="input" inputMode="numeric" placeholder="el de Configuración" value={redondeo} onChange={(e) => { setRedondeo(e.target.value.replace(/\D/g, "")); setPrev(null); }} /></label>
            <label className="flex items-end gap-1.5 pb-2"><input type="checkbox" checked={reemplazar} onChange={(e) => { setReemplazar(e.target.checked); setPrev(null); }} />Reemplazar decisiones ya tomadas</label>
          </div>
          <label className="block"><span className="label">Observación (opcional)</span><input className="input" value={obs} maxLength={200} onChange={(e) => setObs(e.target.value)} /></label>
          <div><button className="btn btn-secondary btn-sm" disabled={!!ocupado} onClick={previa}>Ver vista previa</button></div>
          {prev && (
            <div className="overflow-x-auto rounded-lg border" style={{ borderColor: "var(--border)" }}>
              <table className="tbl">
                <thead><tr><th>Legajo</th><th>Empleado</th><th className="text-right">Jornada</th><th className="text-right">Extra</th><th className="text-right">Sobrepasa</th><th className="text-right">Cambio</th><th className="text-right">No computa</th><th>Resultado</th></tr></thead>
                <tbody>{prev.map((p) => (
                  <tr key={p.empleado_id}>
                    <td>{p.legajo}</td><td>{p.nombre_completo}</td>
                    {p.aplicable ? <>{[p.min_jornada, p.min_extra, p.min_sobrepasa, p.min_cambio, p.min_nocomputa].map((m, i) => <td key={i} className="text-right tabular-nums">{m > 0 ? fmtMin(m) : "—"}</td>)}</> : <td colSpan={5} className="text-xs text-muted">{p.motivo}</td>}
                    <td>{!p.aplicable ? <Badge tono="gris">No aplicable</Badge> : p.ya_decidido && !reemplazar ? <Badge tono="ambar">Ya decidido</Badge> : <Badge tono="verde">Se aplicará</Badge>}</td>
                  </tr>))}</tbody>
              </table>
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button className="btn btn-ghost" onClick={onCerrar}>Cancelar</button>
            <button className="btn btn-primary" disabled={!!ocupado || !prev || aplicables === 0} onClick={aplicar}>Aplicar a {prev ? aplicables : objetivos.length}</button>
          </div>
        </div>
      )}
    </Modal>
  );
}

export { resumenDecision };
