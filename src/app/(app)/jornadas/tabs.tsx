"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function TabsJornadas({ tabs }: { tabs: { href: string; texto: string }[] }) {
  const p = usePathname();
  return (
    <nav className="flex gap-1 mb-5 border-b overflow-x-auto" aria-label="Secciones de Jornadas">
      {tabs.map((t) => {
        const activo = t.href === "/jornadas" ? p === "/jornadas" : p.startsWith(t.href);
        return <Link key={t.href} href={t.href} aria-current={activo ? "page" : undefined}
          className="px-3.5 py-2 text-sm font-medium whitespace-nowrap -mb-px border-b-2" style={{ borderColor: activo ? "var(--primary)" : "transparent", color: activo ? "var(--primary)" : "var(--muted)" }}>{t.texto}</Link>;
      })}
    </nav>
  );
}
