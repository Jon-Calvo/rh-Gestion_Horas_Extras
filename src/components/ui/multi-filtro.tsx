"use client";
import { useEffect, useMemo, useRef, useState } from "react";

export interface OpcionFiltro { id: string; label: string; grupo?: string; cant?: number }

/**
 * Filtro desplegable de selección múltiple. Las casillas se eligen sin recargar nada y el cambio
 * se aplica una sola vez al cerrar el desplegable (o con «Aplicar»), para no consultar al servidor por cada clic.
 */
export function MultiFiltro({ etiqueta, opciones, seleccion, onChange, vacio = "Todos", buscador = true }: {
  etiqueta: string; opciones: OpcionFiltro[]; seleccion: string[]; onChange: (ids: string[]) => void; vacio?: string; buscador?: boolean;
}) {
  const [abierto, setAbierto] = useState(false);
  const [borrador, setBorrador] = useState<string[]>(seleccion);
  const [q, setQ] = useState("");
  const raiz = useRef<HTMLDivElement>(null);
  const ref = useRef({ borrador, seleccion, onChange });
  ref.current = { borrador, seleccion, onChange };

  const cerrar = () => {
    const { borrador: b, seleccion: s, onChange: cb } = ref.current;
    setAbierto(false); setQ("");
    if (b.length !== s.length || b.some((x) => !s.includes(x))) cb(b);
  };
  useEffect(() => { if (!abierto) setBorrador(seleccion); }, [seleccion, abierto]);
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => { if (raiz.current && !raiz.current.contains(e.target as Node)) cerrar(); };
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") { setBorrador(ref.current.seleccion); setAbierto(false); setQ(""); } };
    document.addEventListener("mousedown", fuera); document.addEventListener("keydown", tecla);
    return () => { document.removeEventListener("mousedown", fuera); document.removeEventListener("keydown", tecla); };
  }, [abierto]); // eslint-disable-line react-hooks/exhaustive-deps

  const sel = useMemo(() => new Set(borrador), [borrador]);
  const visibles = useMemo(() => { const n = q.trim().toLowerCase(); return opciones.filter((o) => !n || `${o.grupo ?? ""} ${o.label}`.toLowerCase().includes(n)); }, [opciones, q]);
  const grupos = useMemo(() => {
    const m = new Map<string, OpcionFiltro[]>();
    for (const o of visibles) { const g = o.grupo ?? ""; const l = m.get(g); if (l) l.push(o); else m.set(g, [o]); }
    return [...m.entries()];
  }, [visibles]);
  const alternar = (id: string) => setBorrador((b) => (b.includes(id) ? b.filter((x) => x !== id) : [...b, id]));
  const porId = useMemo(() => new Map(opciones.map((o) => [o.id, o.label])), [opciones]);
  const resumen = seleccion.length === 0 ? vacio : seleccion.length === 1 ? (porId.get(seleccion[0]) ?? "1 elegido") : `${seleccion.length} elegidos`;

  return (
    <div className="relative block min-w-0" ref={raiz}>
      <span className="label">{etiqueta}</span>
      <button type="button" className="input text-left flex items-center justify-between gap-2" aria-haspopup="listbox" aria-expanded={abierto}
        onClick={() => (abierto ? cerrar() : setAbierto(true))}>
        <span className={`truncate ${seleccion.length ? "font-semibold" : ""}`}>{resumen}</span><span aria-hidden className="text-xs opacity-60">▾</span>
      </button>
      {abierto && (
        <div className="absolute z-30 mt-1 w-full min-w-64 rounded-lg border shadow-lg" style={{ background: "var(--surface, var(--card, #fff))", borderColor: "var(--border)" }} role="listbox" aria-multiselectable="true">
          {buscador && opciones.length > 6 && <div className="p-2 border-b" style={{ borderColor: "var(--border)" }}><input className="input" type="search" autoFocus placeholder="Buscar…" aria-label={`Buscar en ${etiqueta}`} value={q} onChange={(e) => setQ(e.target.value)} /></div>}
          <div className="max-h-64 overflow-auto py-1">
            {grupos.length === 0 && <div className="text-xs text-muted px-3 py-3">Sin resultados</div>}
            {grupos.map(([g, ops]) => (
              <div key={g}>
                {g && <div className="px-3 pt-2 pb-1 text-[11px] uppercase tracking-wide text-muted">{g}</div>}
                {ops.map((o) => (
                  <label key={o.id} className="flex items-center gap-2 px-3 py-1.5 text-sm cursor-pointer hover:bg-black/5 dark:hover:bg-white/5">
                    <input type="checkbox" checked={sel.has(o.id)} onChange={() => alternar(o.id)} />
                    <span className="flex-1 min-w-0 truncate">{o.label}</span>
                    {o.cant !== undefined && <span className="text-xs text-muted tabular-nums">{o.cant}</span>}
                  </label>
                ))}
              </div>
            ))}
          </div>
          <div className="flex justify-between gap-2 p-2 border-t" style={{ borderColor: "var(--border)" }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setBorrador([])} disabled={borrador.length === 0}>Limpiar</button>
            <button type="button" className="btn btn-primary btn-sm" onClick={cerrar}>Aplicar</button>
          </div>
        </div>
      )}
    </div>
  );
}
