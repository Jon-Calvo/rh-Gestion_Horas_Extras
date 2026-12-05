import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getSesion } from "@/lib/session";
import { Vacio } from "@/components/ui/misc";
import type { ImportacionFichadas } from "@/lib/types";
import { ListaImportaciones } from "./lista";

export const metadata = { title: "Importaciones de fichadas" };

export default async function Importaciones() {
  const s = (await getSesion())!;
  if (!s.flags.puedeMarcarJornadas) return <Vacio titulo="No tenés permiso para ver las importaciones" detalle="Pedile a un administrador el permiso «Gestionar Jornadas»." />;
  const sb = await createClient();
  const { data, error } = await sb.rpc("rpc_listar_importaciones_fichadas");
  if (error) return <Vacio titulo="No se pudo cargar el listado" detalle={error.message} />;
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">Archivos de fichadas ya cargados. Para importar uno nuevo usá <Link className="underline" href="/conciliacion" style={{ color: "var(--primary)" }}>Conciliación</Link> (requiere el permiso de control de ingreso).</p>
      <ListaImportaciones filas={(data ?? []) as ImportacionFichadas[]} zona={s.zona} />
    </div>
  );
}
