import type { GeometriaDia, TipoSeg } from "@/lib/jornadas";

export const COLOR_SEG: Record<TipoSeg, string> = {
  turno: "var(--success)", extendido: "var(--warning)", extra: "var(--accent)",
  sinJornada: "repeating-linear-gradient(45deg, color-mix(in srgb, var(--muted) 55%, transparent) 0 4px, transparent 4px 8px)",
};
export const ROTULO_SEG: Record<TipoSeg, string> = { turno: "En turno", extendido: "Fuera de turno", extra: "Extra marcado", sinJornada: "Sin jornada" };

/** Barra horaria de un día. Posiciones en % sobre el eje [desde, hasta] (horas). */
export function BarraDia({ geo, eje }: { geo: GeometriaDia; eje: { desde: number; hasta: number } }) {
  const ini = eje.desde * 60, span = (eje.hasta - eje.desde) * 60;
  const pos = (m: number) => Math.max(0, Math.min(100, ((m - ini) / span) * 100));
  const caja = (a: number, b: number) => ({ left: `${pos(a)}%`, width: `${Math.max(0.4, pos(b) - pos(a))}%` });
  return (
    <div className="relative h-6 rounded-md" style={{ background: "var(--surface-2)" }} aria-hidden>
      {geo.plan && <div className="absolute inset-y-0 rounded-sm" style={{ ...caja(geo.plan.a, geo.plan.b), border: "1.5px dashed color-mix(in srgb, var(--muted) 70%, transparent)" }} />}
      {geo.tarde && <div className="absolute inset-y-1 rounded-sm" style={{ ...caja(geo.tarde.a, geo.tarde.b), background: "repeating-linear-gradient(45deg, var(--danger) 0 3px, transparent 3px 6px)" }} />}
      {geo.segs.map((s, i) => <div key={i} className="absolute inset-y-1 rounded-sm" style={{ ...caja(s.a, s.b), background: COLOR_SEG[s.tipo] }} />)}
      {geo.pins.map((m, i) => <div key={i} className="absolute inset-y-0 w-px" style={{ left: `${pos(m)}%`, background: "var(--text)", opacity: 0.55 }} />)}
    </div>
  );
}

export function EjeHoras({ eje }: { eje: { desde: number; hasta: number } }) {
  const paso = eje.hasta - eje.desde > 18 ? 3 : 2;
  const marcas: number[] = [];
  for (let h = Math.ceil(eje.desde / paso) * paso; h <= eje.hasta; h += paso) marcas.push(h);
  return (
    <div className="relative h-4 text-[10px] text-muted" aria-hidden>
      {marcas.map((h) => <span key={h} className="absolute -translate-x-1/2" style={{ left: `${((h - eje.desde) / (eje.hasta - eje.desde)) * 100}%` }}>{String(h % 24).padStart(2, "0")}</span>)}
    </div>
  );
}

export function Leyenda() {
  const item = (fondo: string, t: string, borde?: boolean) => <span key={t} className="inline-flex items-center gap-1.5"><span className="inline-block w-4 h-3 rounded-sm" style={{ background: borde ? "transparent" : fondo, border: borde ? "1.5px dashed var(--muted)" : undefined }} />{t}</span>;
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      {item("", "Turno planificado", true)}
      {item(COLOR_SEG.turno, "Dentro del turno")}
      {item(COLOR_SEG.extendido, "Fuera del turno (extendido)")}
      {item("repeating-linear-gradient(45deg, var(--danger) 0 3px, transparent 3px 6px)", "Llegada tarde")}
      {item(COLOR_SEG.extra, "Extra marcado")}
      {item(COLOR_SEG.sinJornada, "Sin jornada definida")}
    </div>
  );
}

/** Barra apilada chica para la tabla resumen (proporciones del total fichado). */
export function BarraResumen({ turno, ext, otros }: { turno: number; ext: number; otros: number }) {
  const total = turno + ext + otros;
  if (total <= 0) return <span className="text-muted text-xs">sin fichadas</span>;
  const w = (v: number) => `${(v / total) * 100}%`;
  return (
    <div className="flex h-2.5 w-full min-w-24 rounded-full overflow-hidden" style={{ background: "var(--surface-2)" }} aria-hidden>
      <div style={{ width: w(turno), background: COLOR_SEG.turno }} /><div style={{ width: w(ext), background: COLOR_SEG.extendido }} /><div style={{ width: w(otros), background: "var(--accent)" }} />
    </div>
  );
}
