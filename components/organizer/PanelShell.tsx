"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeftRight, Ban, ChartNoAxesColumn, CalendarDays, LayoutList, ListOrdered, LogOut, Settings, Trophy, Users } from "lucide-react";
import { Shield } from "@/components/organizer/Shield";
import { usePanel } from "@/components/organizer/panel-context";
import { signOutOrganizer } from "@/lib/organizer-auth-actions";
import { STATUS_LABEL } from "@/lib/torneos/labels";
import { cn } from "@/lib/utils";

const SECTIONS = [
  { path: "", label: "Resumen", icon: LayoutList },
  { path: "/fechas", label: "Fechas", icon: CalendarDays },
  { path: "/tabla", label: "Tabla", icon: ListOrdered },
  { path: "/equipos", label: "Equipos", icon: Users, manageOnly: true },
  { path: "/llave", label: "Llave", icon: Trophy, bracketOnly: true },
  { path: "/sanciones", label: "Sanciones", icon: Ban },
  { path: "/estadisticas", label: "Estadísticas", icon: ChartNoAxesColumn },
  { path: "/torneo", label: "Torneo", icon: Settings, manageOnly: true },
];

export function PanelShell({ children }: { children: React.ReactNode }) {
  const { detail, division, canManage, selectDivision } = usePanel();
  const pathname = usePathname();
  const t = detail.tournament;
  const base = `/organizador/${t.id}`;
  const hasBracket = division?.stages.some((s) => s.kind === "LLAVE") ?? false;
  const sections = SECTIONS.filter((s) => (!s.manageOnly || canManage) && (!s.bracketOnly || hasBracket));

  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="border-b border-chalk-line bg-pitch-deep lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:border-b-0 lg:border-r">
        <div className="flex items-center gap-3 px-4 py-4 lg:px-5 lg:py-6">
          <Shield url={t.shield_url} name={t.name} size={40} />
          <div className="min-w-0">
            <p className="line-clamp-2 font-semibold leading-tight">{t.name}</p>
            <p className="mt-0.5 text-sm text-chalk-dim">{STATUS_LABEL[t.status]}</p>
          </div>
          {/* En la compu está al pie de la barra. Desde «Mis torneos» también se cierra la sesión. */}
          <Link href="/organizador" className="ml-auto shrink-0 rounded-md px-2 py-2 text-sm text-chalk-dim hover:bg-slate lg:hidden">
            Mis torneos
          </Link>
        </div>
        <nav aria-label="Secciones del torneo" className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col">
          {sections.map(({ path, label, icon: Icon }) => {
            const active = path === "" ? pathname === base : pathname.startsWith(base + path);
            return (
              <Link
                key={path}
                href={base + path}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-10 items-center gap-3 rounded-md px-3 text-[15px] font-medium",
                  active ? "bg-slate-high text-chalk" : "text-chalk-dim hover:bg-slate hover:text-chalk",
                )}
              >
                <Icon className={cn("size-4", active && "text-go")} aria-hidden />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="hidden px-3 pb-4 lg:mt-auto lg:block">
          <Link href="/organizador" className="flex h-10 items-center gap-3 rounded-md px-3 text-sm text-chalk-dim hover:bg-slate">
            <ArrowLeftRight className="size-4" aria-hidden /> Mis torneos
          </Link>
          <form action={signOutOrganizer}>
            <button type="submit" className="flex h-10 w-full items-center gap-3 rounded-md px-3 text-sm text-chalk-dim hover:bg-slate">
              <LogOut className="size-4" aria-hidden /> Cerrar sesión
            </button>
          </form>
        </div>
      </aside>

      <main className="min-w-0 px-4 py-6 md:px-8 md:py-8">
        {detail.divisions.length > 1 ? (
          <label className="mb-6 flex w-fit items-center gap-3 text-sm text-chalk-dim">
            División
            <select
              value={division?.id ?? ""}
              onChange={(e) => selectDivision(e.target.value)}
              className="h-10 rounded-md border border-chalk-line bg-pitch-deep px-3 text-[15px] text-chalk"
            >
              {detail.divisions.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </label>
        ) : null}
        {children}
      </main>
    </div>
  );
}
