/** Estado de los filtros de Estadísticas que viaja en la URL (compartible). */
export interface EstadoStats { mes: string | null; anio: string | null; tipo: string | null; area: string[]; sector: string[]; proceso: string[]; solicitante: string[] }

/** Arma /estadisticas?… omitiendo lo que está en su valor por defecto. Si hay año, no se manda mes. */
export function urlStats(e: EstadoStats, mesActual: string): string {
  const p = new URLSearchParams();
  if (e.anio) p.set("anio", e.anio); else if (e.mes && e.mes !== mesActual) p.set("mes", e.mes);
  if (e.tipo) p.set("tipo", e.tipo);
  for (const c of CAMPOS) if (e[c].length) p.set(c, e[c].join(","));
  const q = p.toString();
  return q ? `/estadisticas?${q}` : "/estadisticas";
}

export type CampoStats = "area" | "sector" | "proceso" | "solicitante";
export const CAMPOS: CampoStats[] = ["area", "sector", "proceso", "solicitante"];
export const MAX_ELEGIDOS = 100;

/** Lista de ids de la URL («a,b,c»): descarta lo que no es UUID y los repetidos. */
export function parseLista(v?: string): string[] {
  if (!v) return [];
  return [...new Set(v.split(",").map((x) => x.trim().toLowerCase()).filter((x) => UUID_RE.test(x)))].slice(0, MAX_ELEGIDOS);
}

/**
 * Cambia los elegidos de un filtro. Al cambiar un nivel se quitan, de los niveles de abajo (Área → Sector → Proceso),
 * los que ya no pertenecen a lo elegido; Solicitante es independiente.
 */
export function cambiarFiltro(e: EstadoStats, campo: CampoStats, valores: string[], jerarquia?: { sectores: { id: string; area_id: string }[]; procesos: { id: string; sector_id: string }[] }): EstadoStats {
  const n: EstadoStats = { ...e, [campo]: [...new Set(valores)] };
  if (jerarquia) {
    if (campo === "area" && n.area.length) n.sector = n.sector.filter((id) => { const s = jerarquia.sectores.find((x) => x.id === id); return !s || n.area.includes(s.area_id); });
    if ((campo === "area" || campo === "sector")) {
      n.proceso = n.proceso.filter((id) => {
        const p = jerarquia.procesos.find((x) => x.id === id); if (!p) return true;
        const sec = jerarquia.sectores.find((x) => x.id === p.sector_id);
        return (!n.sector.length || n.sector.includes(p.sector_id)) && (!n.area.length || !sec || n.area.includes(sec.area_id));
      });
    }
  }
  return n;
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
