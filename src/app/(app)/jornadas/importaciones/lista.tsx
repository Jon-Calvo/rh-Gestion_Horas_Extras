"use client";
import { useState } from "react";
import { Modal } from "@/components/ui/modal";
import { Vacio } from "@/components/ui/misc";
import { fmtFechaHora } from "@/lib/format";
import { useRpc } from "@/lib/use-accion";
import type { ImportacionFichadas } from "@/lib/types";

const f = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;

export function ListaImportaciones({ filas, zona }: { filas: ImportacionFichadas[]; zona: string }) {
  const [borrar, setBorrar] = useState<ImportacionFichadas | null>(null);
  const [texto, setTexto] = useState("");
  const { rpc, ocupado } = useRpc();
  if (filas.length === 0) return <Vacio titulo="Todavía no se importó ningún archivo de fichadas" />;
  const confirmar = async () => {
    if (!borrar) return;
    const r = await rpc<{ fichadas_borradas: number }>("rpc_borrar_importacion_fichadas", { p_id: borrar.id });
    if (r.ok) { setBorrar(null); setTexto(""); }
  };
  return (
    <>
      <div className="card overflow-hidden"><div className="overflow-x-auto">
        <table className="tbl">
          <thead><tr><th>Archivo</th><th>Período</th><th className="text-right">Eventos en el archivo</th><th className="text-right">Nuevos</th><th className="text-right">Fichadas que conserva</th><th>Cargado</th><th className="text-right">Conciliaciones (aprox.)</th><th /></tr></thead>
          <tbody>
            {filas.map((i) => (
              <tr key={i.id}>
                <td className="font-medium break-all">{i.archivo}</td>
                <td className="whitespace-nowrap">{f(i.periodo_desde)} al {f(i.periodo_hasta)}</td>
                <td className="text-right tabular-nums">{i.eventos_total}</td>
                <td className="text-right tabular-nums">{i.eventos_nuevos}</td>
                <td className="text-right tabular-nums">{i.eventos_actuales}</td>
                <td className="text-xs">{fmtFechaHora(i.created_at, zona)}<div className="text-muted">{i.usuario_nombre ?? "—"}</div></td>
                <td className="text-right tabular-nums" title="Solicitudes conciliadas por fichada cuyo inicio cae dentro del período del archivo">{i.conciliaciones_periodo}</td>
                <td><button className="btn btn-danger btn-sm" onClick={() => { setTexto(""); setBorrar(i); }}>Borrar</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div></div>
      <p className="text-xs text-muted mt-2">«Fichadas que conserva» son las que quedaron asociadas a este archivo; si otro archivo traía las mismas fichadas, pertenecen al primero que se importó. «Conciliaciones» es una aproximación por período, no un vínculo exacto.</p>
      <Modal abierto={!!borrar} onCerrar={() => setBorrar(null)} titulo="Borrar archivo de fichadas">
        {borrar && (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (texto === borrar.archivo) confirmar(); }}>
            <p className="text-sm">Se borrarán las <b>{borrar.eventos_actuales}</b> fichadas de <b>{borrar.archivo}</b> y el registro de la importación. Las horas reales ya confirmadas en solicitudes <b>no se modifican</b>. Podés volver a importar el archivo correcto después.</p>
            {borrar.conciliaciones_periodo > 0 && <p className="text-sm" style={{ color: "var(--warning)" }}>Hay aproximadamente {borrar.conciliaciones_periodo} conciliación(es) hechas por fichada en este período.</p>}
            <label className="block"><span className="label">Para confirmar, escribí el nombre exacto del archivo</span><input className="input" value={texto} onChange={(e) => setTexto(e.target.value)} autoFocus /></label>
            <div className="flex justify-end gap-2"><button type="button" className="btn btn-secondary" onClick={() => setBorrar(null)}>Volver</button><button className="btn btn-danger" disabled={texto !== borrar.archivo || !!ocupado}>{ocupado ? <span className="spinner" /> : "Borrar archivo"}</button></div>
          </form>
        )}
      </Modal>
    </>
  );
}
