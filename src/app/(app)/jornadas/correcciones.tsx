"use client";
import { useCallback, useEffect, useState } from "react";
import { Modal } from "@/components/ui/modal";
import { Badge, Spinner } from "@/components/ui/misc";
import { createClient } from "@/lib/supabase/client";
import { mensajeError } from "@/lib/errors";
import { useRpc } from "@/lib/use-accion";
import { aInstante, fechaIsoLocal, horaLocal, sumarDias } from "@/lib/jornadas";
import type { AccionCorreccion, CorreccionPrevia, FichadaDia, JornadaDia, MotivoAjuste, SituacionFichada } from "@/lib/types";

export const MOTIVOS: { id: MotivoAjuste; label: string }[] = [
  { id: "TARJETA_OTRA_PERSONA", label: "Tarjeta usada por otra persona" }, { id: "REPETIDA", label: "Fichada repetida" }, { id: "ERROR_DE_FICHADA", label: "Error de fichada" },
  { id: "OLVIDO_DE_FICHAR", label: "Olvido de fichar" }, { id: "OTRO", label: "Otro (explicar en la observación)" },
];
const SITUACION: Record<SituacionFichada, { t: string; tono: "verde" | "ambar" | "rojo" | "gris" | "violeta" }> = {
  OK: { t: "Correcta", tono: "verde" }, SIN_SALIDA: { t: "Entrada sin salida", tono: "ambar" }, SIN_ENTRADA: { t: "Salida sin entrada", tono: "ambar" },
  REPETIDA: { t: "Repetida", tono: "rojo" }, PAR_LARGO: { t: "Par muy distante", tono: "rojo" }, PAR_CORTO: { t: "Par casi igual", tono: "violeta" }, DESCARTADA: { t: "Descartada", tono: "gris" },
};
const motivoTxt = (m: string | null) => MOTIVOS.find((x) => x.id === m)?.label ?? m ?? "";

/** Hora local de una fichada; si cae en otro día que el panel, se agrega la fecha (dd/mm). */
export const horaConDia = (iso: string, dia: string, zona: string) => { const f = fechaIsoLocal(iso, zona); return f === dia ? horaLocal(iso, zona) : `${f.slice(8, 10)}/${f.slice(5, 7)} ${horaLocal(iso, zona)}`; };

type Edicion = { clave: string; tipo: "DESCARTAR" | "CORREGIR" | "AGREGAR"; fila?: FichadaDia; tipoNuevo?: "ENTRADA" | "SALIDA" };

/** Cada fichada del día (reloj y manuales) con su situación; permite agregar, corregir, descartar y restaurar. Nunca modifica los datos del reloj. */
export function PanelFichadas({ d, empleadoId, zona, puedeMarcar, onCambio }: { d: JornadaDia; empleadoId: string; zona: string; puedeMarcar: boolean; onCambio: () => void }) {
  const [filas, setFilas] = useState<FichadaDia[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ver, setVer] = useState(0);
  const [ed, setEd] = useState<Edicion | null>(null);
  const bloqueado = (d.dec_n ?? 0) > 0;
  useEffect(() => {
    let vivo = true;
    createClient().rpc("rpc_fichadas_dia", { p_empleado_id: empleadoId, p_fecha: d.fecha }).then(({ data, error: e }) => {
      if (!vivo) return;
      if (e) setError(mensajeError(e)); else { setFilas((data ?? []) as FichadaDia[]); setError(null); }
    });
    return () => { vivo = false; };
  }, [empleadoId, d.fecha, ver]);
  const hecho = useCallback(() => { setEd(null); setVer((v) => v + 1); onCambio(); }, [onCambio]);
  const clave = (x: FichadaDia) => `${x.origen}|${x.fecha_hora_original}|${x.tipo_original}`;
  const puede = puedeMarcar && !bloqueado;
  return (
    <div className="mt-2 rounded-lg p-3 space-y-2" style={{ background: "var(--surface-2)" }}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold">Fichadas del día</p>
        {puede && <div className="flex gap-1.5"><button className="btn btn-secondary btn-sm" onClick={() => setEd({ clave: "nueva-e", tipo: "AGREGAR", tipoNuevo: "ENTRADA" })}>Agregar entrada</button><button className="btn btn-secondary btn-sm" onClick={() => setEd({ clave: "nueva-s", tipo: "AGREGAR", tipoNuevo: "SALIDA" })}>Agregar salida</button></div>}
      </div>
      {bloqueado && puedeMarcar && <p className="text-xs" style={{ color: "var(--warning)" }}>Este día ya tiene una decisión: quitala primero para corregir las fichadas.</p>}
      {error ? <p className="text-sm" style={{ color: "var(--danger)" }}>{error}</p> : filas === null ? <Spinner /> : filas.length === 0 ? <p className="text-xs text-muted">No hay fichadas para este día.</p> : (
        <ul className="space-y-1.5">
          {filas.map((x) => {
            const sit = SITUACION[x.estado]; const k = clave(x);
            return (
              <li key={k} className="rounded-md border px-2 py-1.5 text-xs" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="tabular-nums font-semibold w-24" style={x.ajuste === "DESCARTADA" ? { textDecoration: "line-through" } : undefined}>{horaConDia(x.fecha_hora, d.fecha, zona)}</span>
                  <span className="w-16">{x.tipo === "ENTRADA" ? "Entrada" : "Salida"}</span>
                  <Badge tono={x.origen === "MANUAL" ? "azul" : "gris"}>{x.origen === "MANUAL" ? "Manual" : "Reloj"}</Badge>
                  <Badge tono={sit.tono}>{sit.t}</Badge>
                  {x.ajuste === "CORREGIDA" && <span className="text-muted">corregida (reloj: {horaConDia(x.fecha_hora_original, d.fecha, zona)}{x.tipo !== x.tipo_original ? `, era ${x.tipo_original.toLowerCase()}` : ""})</span>}
                  {x.motivo && <span className="text-muted">{motivoTxt(x.motivo)}{x.observacion ? ` — ${x.observacion}` : ""}{x.usuario ? ` · ${x.usuario}` : ""}</span>}
                  {x.origen === "MANUAL" && x.observacion && !x.motivo && <span className="text-muted">«{x.observacion}»</span>}
                  {puede && <span className="ml-auto flex gap-2">
                    {x.ajuste === "DESCARTADA" ? <AccionAjuste etiqueta="Restaurar" fila={x} d={d} empleadoId={empleadoId} accion="RESTAURAR" onHecho={hecho} />
                      : x.origen === "RELOJ" ? <>
                        <button className="underline" style={{ color: "var(--primary)" }} onClick={() => setEd({ clave: k, tipo: "CORREGIR", fila: x })}>Corregir…</button>
                        <button className="underline" style={{ color: "var(--danger)" }} onClick={() => setEd({ clave: k, tipo: "DESCARTAR", fila: x })}>Descartar…</button>
                        {x.ajuste === "CORREGIDA" && <AccionAjuste etiqueta="Restaurar" fila={x} d={d} empleadoId={empleadoId} accion="RESTAURAR" onHecho={hecho} />}
                      </> : <>
                        <button className="underline" style={{ color: "var(--primary)" }} onClick={() => setEd({ clave: k, tipo: "CORREGIR", fila: x })}>Corregir…</button>
                        <AccionAjuste etiqueta="Quitar" fila={x} d={d} empleadoId={empleadoId} accion="QUITAR" onHecho={hecho} peligro />
                      </>}
                  </span>}
                </div>
                {ed && ed.clave === k && <FormEdicion ed={ed} d={d} zona={zona} empleadoId={empleadoId} onHecho={hecho} onCancelar={() => setEd(null)} />}
              </li>
            );
          })}
        </ul>
      )}
      {ed?.tipo === "AGREGAR" && <FormEdicion ed={ed} d={d} zona={zona} empleadoId={empleadoId} onHecho={hecho} onCancelar={() => setEd(null)} />}
      <p className="text-xs text-muted">Los datos del reloj no se modifican: lo descartado o corregido queda registrado con su motivo y se puede restaurar. Solo afecta a Jornadas y a sus exportaciones; no toca la conciliación, las solicitudes ni el ranking.</p>
    </div>
  );
}

function AccionAjuste({ etiqueta, fila, d, empleadoId, accion, onHecho, peligro }: { etiqueta: string; fila: FichadaDia; d: JornadaDia; empleadoId: string; accion: "RESTAURAR" | "QUITAR"; onHecho: () => void; peligro?: boolean }) {
  const { rpc, ocupado } = useRpc();
  const ir = async () => {
    const reloj = fila.origen === "RELOJ";
    const r = await rpc("rpc_fichada_ajustar", { p_empleado_id: empleadoId, p_fecha: d.fecha, p_origen: fila.origen, p_fecha_hora: reloj ? fila.fecha_hora_original : fila.fecha_hora, p_tipo: reloj ? fila.tipo_original : fila.tipo, p_accion: accion }, accion === "RESTAURAR" ? "Fichada restaurada" : "Fichada manual quitada", { refrescar: false });
    if (r.ok) onHecho();
  };
  return <button className="underline" disabled={!!ocupado} style={{ color: peligro ? "var(--danger)" : "var(--primary)" }} onClick={ir}>{etiqueta}</button>;
}

const DIAS_OPC = [[-1, "día anterior"], [0, "mismo día"], [1, "día siguiente"]] as const;

function FormEdicion({ ed, d, zona, empleadoId, onHecho, onCancelar }: { ed: Edicion; d: JornadaDia; zona: string; empleadoId: string; onHecho: () => void; onCancelar: () => void }) {
  const { rpc, ocupado } = useRpc();
  const f = ed.fila;
  const dif = (iso: string) => { const a = fechaIsoLocal(iso, zona); return a === d.fecha ? 0 : a > d.fecha ? 1 : -1; };
  const [hora, setHora] = useState(f ? horaLocal(f.fecha_hora, zona) : "07:00");
  const [dia, setDia] = useState<number>(f ? dif(f.fecha_hora) : ed.tipoNuevo === "SALIDA" && d.pares.some((p) => !p.s) && d.fin ? 0 : 0);
  const [tipo, setTipo] = useState<"ENTRADA" | "SALIDA">(f ? f.tipo : ed.tipoNuevo!);
  const [motivo, setMotivo] = useState<MotivoAjuste | "">(ed.tipo === "AGREGAR" ? "OLVIDO_DE_FICHAR" : ed.tipo === "DESCARTAR" ? "ERROR_DE_FICHADA" : f?.origen === "RELOJ" ? "ERROR_DE_FICHADA" : "");
  const [obs, setObs] = useState("");
  const reloj = f?.origen === "RELOJ";
  const pideMotivo = ed.tipo === "DESCARTAR" || (ed.tipo === "CORREGIR" && reloj);
  const invalido = !motivo && pideMotivo ? true : motivo === "OTRO" && !obs.trim() ? true : ed.tipo !== "DESCARTAR" && !hora;
  const guardar = async () => {
    const inst = aInstante(d.fecha, hora, zona, dia);
    if (ed.tipo === "AGREGAR") {
      const r = await rpc("rpc_fichada_manual_evento", { p_empleado_id: empleadoId, p_fecha: d.fecha, p_tipo: tipo, p_fecha_hora: inst, p_observacion: [motivo ? motivoTxt(motivo) : null, obs.trim() || null].filter(Boolean).join(" — ") || null }, tipo === "SALIDA" ? "Salida agregada" : "Entrada agregada", { refrescar: false });
      if (r.ok) onHecho(); return;
    }
    const orig = reloj ? f!.fecha_hora_original : f!.fecha_hora, otipo = reloj ? f!.tipo_original : f!.tipo;
    const r = await rpc("rpc_fichada_ajustar", {
      p_empleado_id: empleadoId, p_fecha: d.fecha, p_origen: f!.origen, p_fecha_hora: orig, p_tipo: otipo, p_accion: ed.tipo,
      p_nueva_fecha_hora: ed.tipo === "CORREGIR" ? inst : null, p_nuevo_tipo: ed.tipo === "CORREGIR" && tipo !== otipo ? tipo : null, p_motivo: motivo || null, p_observacion: obs.trim() || null,
    }, ed.tipo === "DESCARTAR" ? "Fichada descartada" : "Fichada corregida", { refrescar: false });
    if (r.ok) onHecho();
  };
  return (
    <div className="mt-2 rounded-lg p-3 space-y-2 border" style={{ borderColor: "var(--border)" }}>
      <p className="text-xs font-semibold">{ed.tipo === "AGREGAR" ? `Agregar ${tipo === "ENTRADA" ? "entrada" : "salida"} a mano` : ed.tipo === "DESCARTAR" ? "Descartar esta fichada" : "Corregir esta fichada"}</p>
      <div className="grid gap-2 sm:grid-cols-4">
        {ed.tipo !== "DESCARTAR" && <>
          <label className="block"><span className="label">Hora</span><input className="input" type="time" value={hora} onChange={(e) => setHora(e.target.value)} /></label>
          <label className="block"><span className="label">Día</span><select className="input" value={dia} onChange={(e) => setDia(Number(e.target.value))}>{DIAS_OPC.map(([n, t]) => <option key={n} value={n}>{t} ({sumarDias(d.fecha, n).slice(8, 10)}/{sumarDias(d.fecha, n).slice(5, 7)})</option>)}</select></label>
          {ed.tipo === "CORREGIR" && <label className="block"><span className="label">Tipo</span><select className="input" value={tipo} onChange={(e) => setTipo(e.target.value as "ENTRADA" | "SALIDA")}><option value="ENTRADA">Entrada</option><option value="SALIDA">Salida</option></select></label>}
        </>}
        <label className="block"><span className="label">Motivo{pideMotivo ? "" : " (opcional)"}</span><select className="input" value={motivo} onChange={(e) => setMotivo(e.target.value as MotivoAjuste | "")}><option value="">—</option>{MOTIVOS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select></label>
        <label className="block sm:col-span-4"><span className="label">Observación{motivo === "OTRO" ? "" : " (opcional)"}</span><input className="input" maxLength={300} value={obs} onChange={(e) => setObs(e.target.value)} /></label>
      </div>
      <div className="flex gap-2 justify-end"><button className="btn btn-secondary btn-sm" onClick={onCancelar}>Cancelar</button><button className={`btn btn-sm ${ed.tipo === "DESCARTAR" ? "btn-danger" : "btn-primary"}`} disabled={!!ocupado || invalido} onClick={guardar}>{ed.tipo === "DESCARTAR" ? "Descartar" : "Guardar"}</button></div>
    </div>
  );
}

interface Obj { empleado_id: string; legajo: string; nombre_completo: string }
interface ResAplicar { aplicadas: number; omitidas: { empleado_id: string; legajo: string; nombre: string; motivo: string }[] }
const ACCIONES: { id: AccionCorreccion; titulo: string; ayuda: string }[] = [
  { id: "COMPLETAR_SALIDA", titulo: "Completar la salida que falta", ayuda: "Para quienes tienen una entrada sin salida (olvidaron fichar al irse)." },
  { id: "COMPLETAR_ENTRADA", titulo: "Completar la entrada que falta", ayuda: "Para quienes tienen una salida sin entrada (olvidaron fichar al llegar)." },
  { id: "DESCARTAR_REPETIDAS", titulo: "Descartar fichadas repetidas", ayuda: "Descarta las fichadas iguales seguidas (mismo tipo, a pocos minutos) y se queda con la primera. Nada se descarta solo: primero ves la previa." },
];

/** Corrección grupal de fichadas de un día: se ve la previa de cada empleado y recién después se aplica. */
export function ModalCorregirLote({ objetivos, fecha, onCerrar, onHecho }: { objetivos: Obj[]; fecha: string; onCerrar: () => void; onHecho: () => void }) {
  const { rpc, ocupado } = useRpc();
  const [accion, setAccion] = useState<AccionCorreccion>("COMPLETAR_SALIDA");
  const [modo, setModo] = useState<"TURNO" | "HORA">("TURNO");
  const [hora, setHora] = useState("16:30");
  const [motivo, setMotivo] = useState<MotivoAjuste>("OLVIDO_DE_FICHAR");
  const [obs, setObs] = useState("");
  const [previa, setPrevia] = useState<CorreccionPrevia[] | null>(null);
  const [res, setRes] = useState<ResAplicar | null>(null);
  const params = () => accion === "DESCARTAR_REPETIDAS" ? {} : { modo: modo === "HORA" ? "HORA" : accion === "COMPLETAR_SALIDA" ? "FIN_TURNO" : "INICIO_TURNO", ...(modo === "HORA" ? { hora } : {}) };
  const args = () => ({ p_empleado_ids: objetivos.map((o) => o.empleado_id), p_fecha: fecha, p_accion: accion, p_params: params() });
  const cambiar = (a: AccionCorreccion) => { setAccion(a); setPrevia(null); setMotivo(a === "DESCARTAR_REPETIDAS" ? "REPETIDA" : "OLVIDO_DE_FICHAR"); };
  const ver = async () => { const r = await rpc<CorreccionPrevia[]>("rpc_fichada_corregir_previa", args(), undefined, { refrescar: false }); if (r.ok) setPrevia(r.data ?? []); };
  const aplicar = async () => { const r = await rpc<ResAplicar>("rpc_fichada_corregir_aplicar", { ...args(), p_motivo: motivo, p_observacion: obs.trim() || null }, undefined, { refrescar: false }); if (r.ok && r.data) { setRes(r.data); onHecho(); } };
  const fd = `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}/${fecha.slice(0, 4)}`;
  const aplicables = previa?.filter((p) => p.aplicable).length ?? 0;
  return (
    <Modal abierto onCerrar={onCerrar} ancho titulo={res ? "Resultado de la corrección" : `Corregir fichadas · ${fd}`}>
      {res ? (
        <div className="space-y-3 text-sm">
          <p><strong>{res.aplicadas}</strong> empleado{res.aplicadas === 1 ? "" : "s"} corregido{res.aplicadas === 1 ? "" : "s"}.</p>
          {res.omitidas.length > 0 && <div><p className="font-semibold" style={{ color: "var(--warning)" }}>{res.omitidas.length} no se pudo{res.omitidas.length === 1 ? "" : "ieron"} corregir (revisalos de a uno):</p>
            <ul className="list-disc pl-5 mt-1 space-y-0.5">{res.omitidas.map((o) => <li key={o.empleado_id}>{o.legajo} · {o.nombre}: {o.motivo}</li>)}</ul></div>}
          <div className="flex justify-end"><button className="btn btn-primary" onClick={onCerrar}>Listo</button></div>
        </div>
      ) : (
        <div className="space-y-4 text-sm">
          <p className="text-xs text-muted">{objetivos.length === 1 ? `${objetivos[0].nombre_completo} (${objetivos[0].legajo})` : `${objetivos.length} empleados elegidos`}</p>
          <fieldset className="space-y-2">
            {ACCIONES.map((a) => <label key={a.id} className="flex items-start gap-2"><input type="radio" name="acc" checked={accion === a.id} onChange={() => cambiar(a.id)} /><span><strong>{a.titulo}</strong><br /><span className="text-xs text-muted">{a.ayuda}</span></span></label>)}
          </fieldset>
          {accion !== "DESCARTAR_REPETIDAS" && (
            <div className="grid gap-2 sm:grid-cols-3">
              <label className="block"><span className="label">{accion === "COMPLETAR_SALIDA" ? "Hora de salida" : "Hora de entrada"}</span>
                <select className="input" value={modo} onChange={(e) => { setModo(e.target.value as "TURNO" | "HORA"); setPrevia(null); }}><option value="TURNO">{accion === "COMPLETAR_SALIDA" ? "Fin de su turno" : "Inicio de su turno"}</option><option value="HORA">Una hora fija</option></select></label>
              {modo === "HORA" && <label className="block"><span className="label">Hora</span><input className="input" type="time" value={hora} onChange={(e) => { setHora(e.target.value); setPrevia(null); }} /></label>}
            </div>
          )}
          <div className="grid gap-2 sm:grid-cols-3">
            <label className="block"><span className="label">Motivo</span><select className="input" value={motivo} onChange={(e) => setMotivo(e.target.value as MotivoAjuste)}>{MOTIVOS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select></label>
            <label className="block sm:col-span-2"><span className="label">Observación{motivo === "OTRO" ? "" : " (opcional)"}</span><input className="input" maxLength={300} value={obs} onChange={(e) => setObs(e.target.value)} /></label>
          </div>
          <div><button className="btn btn-secondary btn-sm" disabled={!!ocupado} onClick={ver}>{ocupado === "rpc_fichada_corregir_previa" ? "Calculando…" : previa ? "Recalcular la previa" : "Ver qué se va a hacer"}</button></div>
          {previa && (
            <div className="max-h-64 overflow-auto rounded-lg border" style={{ borderColor: "var(--border)" }}>
              <table className="tbl"><thead><tr><th>Legajo</th><th>Empleado</th><th>Qué pasaría</th></tr></thead>
                <tbody>{previa.map((p) => <tr key={p.empleado_id}><td>{p.legajo}</td><td>{p.nombre_completo}</td><td className="text-xs">{p.aplicable ? <span style={{ color: "var(--success)" }}>{p.detalle}</span> : <span style={{ color: "var(--warning)" }}>No se corrige: {p.motivo}</span>}</td></tr>)}</tbody></table>
            </div>
          )}
          <p className="text-xs text-muted">No se corrige a quien ya tiene una decisión ni los casos ambiguos (varias entradas sin salida, etc.): esos se revisan de a uno. Solo afecta a Jornadas y a sus exportaciones; no toca la conciliación, las solicitudes ni el ranking.</p>
          <div className="flex justify-end gap-2"><button className="btn btn-secondary" onClick={onCerrar}>Cancelar</button><button className="btn btn-primary" disabled={!!ocupado || !previa || aplicables === 0 || (motivo === "OTRO" && !obs.trim())} onClick={aplicar}>{ocupado === "rpc_fichada_corregir_aplicar" ? "Aplicando…" : `Aplicar a ${aplicables}`}</button></div>
        </div>
      )}
    </Modal>
  );
}
