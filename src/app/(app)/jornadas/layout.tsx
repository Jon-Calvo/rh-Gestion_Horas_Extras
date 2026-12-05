import { getSesion } from "@/lib/session";
import { PageHeader, Vacio } from "@/components/ui/misc";
import { TabsJornadas } from "./tabs";

export const metadata = { title: "Jornadas" };

export default async function JornadasLayout({ children }: { children: React.ReactNode }) {
  const s = (await getSesion())!;
  if (!s.flags.puedeVerJornadas) return <><PageHeader titulo="Jornadas" /><Vacio titulo="No tenés permiso para ver Jornadas" detalle="Pedile a un administrador el permiso «Ver Jornadas»." /></>;
  const tabs = [{ href: "/jornadas", texto: "Panel" }, { href: "/jornadas/turnos", texto: "Turnos" }];
  if (s.flags.puedeMarcarJornadas) tabs.push({ href: "/jornadas/asignacion", texto: "Asignación" }, { href: "/jornadas/importaciones", texto: "Importaciones de fichadas" });
  return <><PageHeader titulo="Jornadas" subtitulo="Horas fichadas frente al turno de cada empleado, dentro de tu alcance de visibilidad." /><TabsJornadas tabs={tabs} />{children}</>;
}
