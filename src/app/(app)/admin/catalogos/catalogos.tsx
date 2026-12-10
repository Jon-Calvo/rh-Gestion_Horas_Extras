"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Badge } from "@/components/ui/misc";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { mensajeError } from "@/lib/errors";
import { decimalATexto, parseDecimal } from "@/lib/format";
import { DIAS_CORTO, DIAS_SEMANA } from "@/lib/types";
import { ImportarFeriados } from "./importar-feriados";
import { ThOrden, useOrden } from "@/components/ui/orden";

type Fila = Record<string, unknown>;
type Tipo = "text" | "number" | "date" | "time" | "bool" | "color" | "select" | "ref" | "dia" | "entero";
interface Col { k: string; t: string; tipo: Tipo; req?: boolean; opciones?: string[]; ref?: string; refLabel?: string; def?: unknown; lista?: boolean; ayuda?: string; soloLista?: boolean }
interface Def { id: string; titulo: string; cols: Col[]; orden: string; sinActivo?: boolean }

const DEFS: Def[] = [
  { id: "areas", titulo: "Áreas", orden: "nombre", cols: [{ k: "numero", t: "N°", tipo: "entero", lista: true, soloLista: true }, { k: "nombre", t: "Nombre", tipo: "text", req: true, lista: true }, { k: "activo", t: "Activo", tipo: "bool", def: true, lista: true }] },
  { id: "sectores", titulo: "Sectores", orden: "nombre", cols: [{ k: "numero", t: "N°", tipo: "entero", lista: true, soloLista: true }, { k: "area_id", t: "Área", tipo: "ref", ref: "areas", refLabel: "nombre", req: true, lista: true }, { k: "nombre", t: "Nombre", tipo: "text", req: true, lista: true }, { k: "activo", t: "Activo", tipo: "bool", def: true, lista: true }] },
  { id: "procesos", titulo: "Procesos", orden: "nombre", cols: [{ k: "numero", t: "N°", tipo: "entero", lista: true, soloLista: true }, { k: "sector_id", t: "Sector", tipo: "ref", ref: "sectores", refLabel: "nombre", req: true, lista: true }, { k: "nombre", t: "Nombre", tipo: "text", req: true, lista: true }, { k: "activo", t: "Activo", tipo: "bool", def: true, lista: true }] },
  { id: "motivos", titulo: "Motivos", orden: "motivo", cols: [{ k: "numero", t: "N°", tipo: "entero", lista: true, soloLista: true }, { k: "motivo", t: "Motivo", tipo: "text", req: true, lista: true }, { k: "tipo", t: "Tipo", tipo: "select", opciones: ["PRODUCTIVO", "IMPRODUCTIVO"], def: "PRODUCTIVO", lista: true }, { k: "requiere_aprobacion", t: "Requiere aprobación", tipo: "bool", def: true, lista: true }, { k: "activo", t: "Activo", tipo: "bool", def: true, lista: true }] },
  { id: "categoria_tipos", titulo: "Tipos de categoría", orden: "codigo", cols: [{ k: "numero", t: "N°", tipo: "entero", lista: true, soloLista: true }, { k: "codigo", t: "Código", tipo: "text", req: true, lista: true }, { k: "descripcion", t: "Descripción", tipo: "text", lista: true }, { k: "activo", t: "Activo", tipo: "bool", def: true, lista: true }] },
  { id: "categorias", titulo: "Valor hora por categoría", orden: "vigente_desde", sinActivo: true, cols: [{ k: "categoria_tipo_id", t: "Tipo de categoría", tipo: "ref", ref: "categoria_tipos", refLabel: "codigo", req: true, lista: true }, { k: "valor_hora", t: "Valor hora", tipo: "number", req: true, lista: true }, { k: "moneda", t: "Moneda", tipo: "text", req: true, def: "ARS", lista: true }, { k: "vigente_desde", t: "Vigente desde", tipo: "date", req: true, lista: true }, { k: "vigente_hasta", t: "Vigente hasta", tipo: "date", lista: true }] },
  { id: "conceptos_horarios", titulo: "Criterios horarios", orden: "numero", cols: [{ k: "numero", t: "N°", tipo: "entero", lista: true, soloLista: true }, { k: "descripcion", t: "Descripción", tipo: "text", req: true, lista: true, ayuda: "Nombre del criterio, ej.: «Extras Nocturnas (al 50%)». Es la columna que aparece en el Excel de solicitudes." }, { k: "multiplicador", t: "Multiplicador", tipo: "number", req: true, def: 1, lista: true, ayuda: "Factor normal. Al cambiarlo se actualizan todas las franjas que usan este criterio." }, { k: "multiplicador_feriado", t: "Mult. feriado", tipo: "number", lista: true, ayuda: "Factor para horas en feriado (reemplaza al normal). Vacío = usa el normal." }, { k: "activo", t: "Activo", tipo: "bool", def: true, lista: true }] },
  { id: "bandas_horarias", titulo: "Franjas horarias", orden: "hora_desde", cols: [{ k: "concepto_id", t: "Criterio", tipo: "ref", ref: "conceptos_horarios", refLabel: "descripcion", req: true, lista: true, ayuda: "El criterio define el nombre y los factores. Se administra en «Criterios horarios»." }, { k: "hora_desde", t: "Desde", tipo: "time", req: true, lista: true }, { k: "hora_hasta", t: "Hasta", tipo: "time", req: true, lista: true, ayuda: "Si es menor que «Desde» (ej. 22:00 a 06:00) la franja cruza la medianoche y pertenece al día en que empieza." }, { k: "dia_desde", t: "Día desde", tipo: "dia", req: true, def: 1, lista: true }, { k: "dia_hasta", t: "Día hasta", tipo: "dia", req: true, def: 5, lista: true, ayuda: "Rango inclusive. Si «Día desde» es mayor (ej. sábado a martes) el rango pasa por el domingo. Para un solo día, elegí el mismo." }, { k: "multiplicador", t: "Multiplicador", tipo: "number", lista: true, soloLista: true }, { k: "multiplicador_feriado", t: "Mult. feriado", tipo: "number", lista: true, soloLista: true }, { k: "activo", t: "Activo", tipo: "bool", def: true, lista: true }] },
  { id: "feriados", titulo: "Feriados", orden: "fecha", sinActivo: true, cols: [{ k: "fecha", t: "Fecha", tipo: "date", req: true, lista: true }, { k: "descripcion", t: "Descripción", tipo: "text", lista: true }] },
  { id: "ib_configuracion", titulo: "Configuración IB", orden: "descripcion", cols: [{ k: "numero", t: "N°", tipo: "entero", lista: true, soloLista: true }, { k: "descripcion", t: "Descripción", tipo: "text", req: true, lista: true }, { k: "activo", t: "Activo", tipo: "bool", def: true, lista: true }] },
  { id: "bandas_ranking", titulo: "Bandas de ranking", orden: "ranking_inferior", cols: [{ k: "descripcion", t: "Descripción", tipo: "text", req: true, lista: true }, { k: "ranking_inferior", t: "Ranking desde", tipo: "number", req: true, lista: true }, { k: "ranking_superior", t: "Ranking hasta", tipo: "number", lista: true }, { k: "color", t: "Color", tipo: "color", req: true, def: "#64748B", lista: true }, { k: "aplica_a_solicitud", t: "Aplica a solicitud", tipo: "bool", def: true, lista: true }, { k: "aplica_a_real", t: "Aplica a real", tipo: "bool", def: false, lista: true }, { k: "bloqueo_seleccion", t: "Selección", tipo: "select", opciones: ["PERMITIDO", "ADVERTENCIA", "BLOQUEADO"], def: "PERMITIDO", lista: true }, { k: "activo", t: "Activo", tipo: "bool", def: true, lista: true }] },
];

/** Una hoja por catálogo; las referencias (área, sector, criterio…) salen con su nombre, no con el id. */
function hojasCatalogos(datos: Record<string, Fila[]>) {
  const txt = (c: Col, v: unknown): string | number | null => {
    if (v === null || v === undefined || v === "") return null;
    if (c.tipo === "bool") return v ? "Sí" : "No";
    if (c.tipo === "ref") { const f = (datos[c.ref!] ?? []).find((x) => x.id === v); return f ? String(f[c.refLabel!]) : null; }
    if (c.tipo === "date") return String(v).split("-").reverse().join("/");
    if (c.tipo === "time") return String(v).slice(0, 5);
    if (c.tipo === "dia") return `${DIAS_CORTO[Number(v) - 1] ?? v}`;
    if (c.tipo === "entero" || c.tipo === "number") return Number(v);
    return String(v);
  };
  return DEFS.map((d) => {
    const cols = d.cols;
    const filas = [...(datos[d.id] ?? [])].sort((a, b) => String(a[d.orden] ?? "").localeCompare(String(b[d.orden] ?? ""), "es", { numeric: true }));
    return { nombre: d.titulo, filas: [cols.map((c) => c.t), ...filas.map((f) => cols.map((c) => txt(c, f[c.k])))] };
  });
}

export function CatalogosAdmin({ datos }: { datos: Record<string, Fila[]> }) {
  const [tab, setTab] = useState(DEFS[0].id);
  const [exportando, setExportando] = useState(false);
  const def = DEFS.find((d) => d.id === tab)!;
  const exportar = async () => {
    setExportando(true);
    try { const { descargarXlsx } = await import("@/lib/jornadas-excel"); await descargarXlsx(`catalogos_${new Date().toISOString().slice(0, 10)}.xlsx`, hojasCatalogos(datos)); } finally { setExportando(false); }
  };
  return (
    <>
      <div className="flex justify-end mb-2"><button className="btn btn-secondary btn-sm" onClick={exportar} disabled={exportando}>{exportando ? "Exportando…" : "Exportar catálogos a Excel"}</button></div>
      <div className="flex gap-1 overflow-x-auto mb-4 pb-1" role="tablist">{DEFS.map((d) => (
        <button key={d.id} role="tab" aria-selected={tab === d.id} onClick={() => setTab(d.id)} className={`btn btn-sm whitespace-nowrap ${tab === d.id ? "btn-primary" : "btn-ghost"}`}>{d.titulo}</button>))}</div>
      <Tabla key={def.id} def={def} filas={datos[def.id] ?? []} datos={datos} />
    </>
  );
}

function Tabla({ def, filas, datos }: { def: Def; filas: Fila[]; datos: Record<string, Fila[]> }) {
  const [edit, setEdit] = useState<Fila | "nuevo" | null>(null);
  const [importando, setImportando] = useState(false);
  const ord = useMemo(() => [...filas].sort((a, b) => String(a[def.orden] ?? "").localeCompare(String(b[def.orden] ?? ""), "es", { numeric: true })), [filas, def.orden]);
  const refTxt = (c: Col, v: unknown) => { const f = (datos[c.ref!] ?? []).find((x) => x.id === v); return f ? String(f[c.refLabel!]) : "—"; };
  const mostrar = (c: Col, f: Fila) => {
    const v = f[c.k];
    if (c.tipo === "bool") return <Badge tono={v ? "verde" : "gris"}>{v ? "Sí" : "No"}</Badge>;
    if (c.tipo === "ref") return refTxt(c, v);
    if (c.tipo === "date") return v ? String(v).split("-").reverse().join("/") : "—";
    if (c.tipo === "time") return v ? String(v).slice(0, 5) : "—";
    if (c.tipo === "dia") return v === undefined || v === null ? "—" : `${v} · ${DIAS_CORTO[Number(v) - 1]}`;
    if (c.tipo === "entero") return v === null || v === undefined ? "—" : String(v);
    if (c.tipo === "number") return v === null || v === undefined || v === "" ? "—" : decimalATexto(v as number);
    if (c.tipo === "color") return <span className="inline-flex items-center gap-2"><span style={{ width: 14, height: 14, borderRadius: 4, background: String(v), border: "1px solid var(--border)" }} />{String(v)}</span>;
    return v === null || v === undefined || v === "" ? "—" : String(v);
  };
  // Texto visible de cada celda: es lo que se busca y, salvo números/fechas, lo que se ordena.
  const texto = (c: Col, f: Fila): string => {
    const v = f[c.k];
    if (c.tipo === "bool") return v ? "Sí" : "No";
    if (c.tipo === "ref") return refTxt(c, v);
    if (c.tipo === "date") return v ? String(v).split("-").reverse().join("/") : "";
    if (c.tipo === "time") return v ? String(v).slice(0, 5) : "";
    if (c.tipo === "dia") return v === undefined || v === null ? "" : `${v} ${DIAS_CORTO[Number(v) - 1]}`;
    if (c.tipo === "number") return v === null || v === undefined || v === "" ? "" : decimalATexto(v as number);
    return v === null || v === undefined ? "" : String(v);
  };
  const [q, setQ] = useState("");
  const visibles = useMemo(() => {
    const n = q.trim().toLowerCase();
    return n ? ord.filter((f) => def.cols.filter((c) => c.lista).some((c) => texto(c, f).toLowerCase().includes(n))) : ord;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ord, q, def, datos]);
  const { ordenadas, orden, alternar } = useOrden<Fila>(visibles, (f, k) => {
    const c = def.cols.find((x) => x.k === k)!;
    if (c.tipo === "number" || c.tipo === "entero") { const v = f[k]; return v === null || v === undefined || v === "" ? null : Number(v); }
    if (c.tipo === "date" || c.tipo === "time") return f[k] === null || f[k] === undefined ? null : String(f[k]); // ISO: ordena bien como texto
    if (c.tipo === "dia") return f[k] === null || f[k] === undefined ? null : Number(f[k]);
    return texto(c, f);
  });
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <input className="input sm:max-w-xs" type="search" placeholder={`Buscar en ${def.titulo.toLowerCase()}…`} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar" />
        <span className="text-xs text-muted">{ordenadas.length === filas.length ? `${filas.length} registro(s)` : `${ordenadas.length} de ${filas.length}`}</span>
      </div>
      <div className="flex justify-end gap-2 mb-3">{def.id === "feriados" && <button className="btn btn-secondary" onClick={() => setImportando(true)}>Importar Excel / CSV</button>}<button className="btn btn-primary" onClick={() => setEdit("nuevo")}>+ Agregar</button></div>
      <div className="card overflow-hidden"><div className="overflow-x-auto"><table className="tbl"><thead><tr>{def.cols.filter((c) => c.lista).map((c) => <ThOrden key={c.k} clave={c.k} orden={orden} alternar={alternar}>{c.t}</ThOrden>)}<th /></tr></thead>
        <tbody>{ordenadas.length === 0 ? <tr><td colSpan={def.cols.length + 1} className="text-center text-muted py-8">{q ? "Ningún registro coincide con la búsqueda" : "Sin registros"}</td></tr> : ordenadas.map((f) => (
          <tr key={String(f.id)}>{def.cols.filter((c) => c.lista).map((c) => <td key={c.k}>{mostrar(c, f)}</td>)}<td className="text-right"><button className="btn btn-secondary btn-sm" onClick={() => setEdit(f)}>Editar</button></td></tr>))}</tbody></table></div></div>
      {importando && <ImportarFeriados existentes={filas} onCerrar={() => setImportando(false)} />}
      {edit && <Form def={def} fila={edit === "nuevo" ? null : edit} datos={datos} onCerrar={() => setEdit(null)} />}
    </>
  );
}

function Form({ def, fila, datos, onCerrar }: { def: Def; fila: Fila | null; datos: Record<string, Fila[]>; onCerrar: () => void }) {
  const toast = useToast(); const router = useRouter();
  const [v, setV] = useState<Record<string, unknown>>(() => Object.fromEntries(def.cols.filter((c) => !c.soloLista).map((c) => {
    const ini = fila ? (fila[c.k] ?? (c.tipo === "dia" ? (c.k === "dia_hasta" ? 7 : 1) : c.tipo === "bool" ? false : "")) : (c.def ?? (c.tipo === "bool" ? false : ""));
    return [c.k, c.tipo === "number" ? decimalATexto(ini as number) : ini];
  })));
  const [ocupado, setOcupado] = useState(false);
  const guardar = async (e: React.FormEvent) => {
    e.preventDefault(); setOcupado(true);
    const payload: Record<string, unknown> = {};
    for (const c of def.cols.filter((c) => !c.soloLista)) {
      const x = v[c.k];
      if (c.tipo === "number") {
        const n = parseDecimal(x as string);
        if (String(x ?? "").trim() !== "" && n === null) { setOcupado(false); toast("error", `«${c.t}» debe ser un número (podés usar coma o punto).`); return; }
        payload[c.k] = n;
      } else payload[c.k] = c.tipo === "bool" ? !!x : c.tipo === "dia" ? Number(x) : x === "" ? null : x;
    }
    const sb = createClient();
    const { error } = fila ? await sb.from(def.id).update(payload).eq("id", fila.id as string) : await sb.from(def.id).insert(payload);
    setOcupado(false);
    if (error) { toast("error", mensajeError(error)); return; }
    toast("ok", "Guardado"); router.refresh(); onCerrar();
  };
  const eliminar = async () => {
    if (!fila || !confirm("¿Eliminar este registro? Si está en uso, la base lo va a rechazar.")) return;
    const { error } = await createClient().from(def.id).delete().eq("id", fila.id as string);
    if (error) { toast("error", mensajeError(error)); return; }
    toast("ok", "Eliminado"); router.refresh(); onCerrar();
  };
  return (
    <Modal abierto onCerrar={onCerrar} titulo={`${fila ? "Editar" : "Agregar"} · ${def.titulo}`}>
      <form onSubmit={guardar} className="space-y-3">
        {def.cols.filter((c) => !c.soloLista).map((c) => (
          <label key={c.k} className={c.tipo === "bool" ? "flex items-center gap-2 text-sm" : "block"}>
            {c.tipo === "bool" ? <><input type="checkbox" checked={!!v[c.k]} onChange={(e) => setV({ ...v, [c.k]: e.target.checked })} />{c.t}</> : <>
              <span className="label">{c.t}{c.req && " *"}</span>
              {c.tipo === "select" ? <select className="input" value={String(v[c.k])} onChange={(e) => setV({ ...v, [c.k]: e.target.value })}>{c.opciones!.map((o) => <option key={o}>{o}</option>)}</select>
              : c.tipo === "ref" ? <select className="input" required={c.req} value={String(v[c.k])} onChange={(e) => setV({ ...v, [c.k]: e.target.value })}><option value="">Elegir…</option>{(datos[c.ref!] ?? []).map((o) => <option key={String(o.id)} value={String(o.id)}>{String(o[c.refLabel!])}</option>)}</select>
              : c.tipo === "color" ? <div className="flex gap-2"><input type="color" className="h-10 w-14 rounded" value={String(v[c.k]) || "#64748B"} onChange={(e) => setV({ ...v, [c.k]: e.target.value.toUpperCase() })} /><input className="input" value={String(v[c.k])} pattern="#[0-9A-Fa-f]{6}" onChange={(e) => setV({ ...v, [c.k]: e.target.value })} /></div>
              : c.tipo === "dia" ? <select className="input" required value={String(v[c.k])} onChange={(e) => setV({ ...v, [c.k]: Number(e.target.value) })}>{DIAS_SEMANA.map((d, i) => <option key={d} value={i + 1}>{i + 1} — {d}</option>)}</select>
              : <input className="input" type={c.tipo === "number" ? "text" : c.tipo} inputMode={c.tipo === "number" ? "decimal" : undefined} placeholder={c.tipo === "number" ? "Ej.: 1,5" : undefined} required={c.req} value={String(v[c.k] ?? "")} onChange={(e) => setV({ ...v, [c.k]: e.target.value })} />}
              {c.tipo === "number" && !c.ayuda && <span className="text-xs text-muted mt-1 block">Coma o punto como decimal.</span>}
              {c.ayuda && <span className="text-xs text-muted mt-1 block">{c.ayuda}</span>}</>}
          </label>))}
        <div className="flex justify-between gap-2 pt-2">{fila ? <button type="button" className="btn btn-danger" onClick={eliminar}>Eliminar</button> : <span />}
          <div className="flex gap-2"><button type="button" className="btn btn-secondary" onClick={onCerrar}>Cancelar</button><button className="btn btn-primary" disabled={ocupado}>{ocupado ? <span className="spinner" /> : "Guardar"}</button></div></div>
      </form>
    </Modal>
  );
}
