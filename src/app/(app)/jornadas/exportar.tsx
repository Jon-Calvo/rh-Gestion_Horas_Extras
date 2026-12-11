"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/toast";
import { mensajeError } from "@/lib/errors";
import { tokensRpc, type EstadoJornadas } from "@/lib/jornadas";
import { descargarXlsx, ENCABEZADO_DIA, ENCABEZADO_PERIODO, filasExcelDecisiones, ENCABEZADO_DECISIONES, filasExcelDia, filasExcelPeriodo, hojaCriterios } from "@/lib/jornadas-excel";
import type { JornadaDiaFila, JornadaResumen } from "@/lib/types";

export interface NombresFiltro { area?: string; sector?: string; proceso?: string }

/** Trae TODAS las filas del filtro actual (no solo la página en pantalla) y arma el Excel. */
export function BotonExcel({ estado, desde, hasta, zona, nombres, tolerancia }: { estado: EstadoJornadas; desde: string; hasta: string; zona: string; nombres: NombresFiltro; tolerancia: number | null }) {
  const [ocupado, setOcupado] = useState(false);
  const toast = useToast();
  const exportar = async () => {
    setOcupado(true);
    try {
      const sb = createClient();
      const comunes = { p_area_id: estado.area, p_sector_id: estado.sector, p_proceso_id: estado.proceso, p_texto: estado.q || null, p_tipo_pago: estado.tipo };
      let hoja: { nombre: string; filas: (string | number | null)[][] }; let archivo: string; let extra: { nombre: string; filas: (string | number | null)[][] }[] = [];
      if (estado.vista === "dia") {
        const todas: JornadaDiaFila[] = [];
        for (let off = 0; off < 20000; off += 500) {
          const { data, error } = await sb.rpc("rpc_jornadas_dia", { p_fecha: estado.dia, p_filtros: tokensRpc(estado.filtros), p_modo: estado.todos ? "TODOS" : "CUALQUIERA", ...comunes, p_limite: 500, p_offset: off });
          if (error) throw error;
          const lote = (data ?? []) as JornadaDiaFila[]; todas.push(...lote);
          if (lote.length < 500) break;
        }
        hoja = { nombre: "Día", filas: [ENCABEZADO_DIA, ...filasExcelDia(todas, zona)] };
        const dec = filasExcelDecisiones(todas, estado.dia, zona);
        if (dec.length) extra = [{ nombre: "Decisiones", filas: [ENCABEZADO_DECISIONES, ...dec] }];
        archivo = `jornadas_${estado.dia}${estado.filtros.length ? `_${estado.filtros.join("+")}` : ""}${estado.tipo ? `_${estado.tipo.toLowerCase()}` : ""}.xlsx`;
        if (todas.length === 0) { toast("info", "No hay filas para exportar con estos filtros."); return; }
      } else {
        const todas: JornadaResumen[] = [];
        for (let off = 0; off < 20000; off += 100) {
          const { data, error } = await sb.rpc("rpc_jornadas_resumen", { p_desde: desde, p_hasta: hasta, ...comunes, p_limite: 100, p_offset: off });
          if (error) throw error;
          const lote = (data ?? []) as JornadaResumen[]; todas.push(...lote);
          if (lote.length < 100) break;
        }
        hoja = { nombre: "Período", filas: [ENCABEZADO_PERIODO, ...filasExcelPeriodo(todas)] };
        archivo = `jornadas_${desde}_a_${hasta}${estado.tipo ? `_${estado.tipo.toLowerCase()}` : ""}.xlsx`;
        if (todas.length === 0) { toast("info", "No hay filas para exportar con estos filtros."); return; }
      }
      await descargarXlsx(archivo, [hoja, ...extra, { nombre: "Criterios", filas: hojaCriterios(estado, desde, hasta, nombres, tolerancia), anchos: [24, 90] }]);
      toast("ok", `Excel generado (${hoja.filas.length - 1} filas).`);
    } catch (e) { toast("error", mensajeError(e)); } finally { setOcupado(false); }
  };
  return <button className="btn btn-secondary btn-sm" disabled={ocupado} onClick={exportar}>{ocupado ? <><span className="spinner" /> Generando…</> : "Exportar a Excel"}</button>;
}
