"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { usePanel } from "@/components/organizer/panel-context";
import { formatMatchDay, formatMatchTime, organizerSummary } from "@/lib/torneos/tournament-helpers";
import { cn } from "@/lib/utils";

const names = (list: string[]) => (list.length > 4 ? `${list.slice(0, 4).join(", ")} y ${list.length - 4} más` : list.join(", "));

export function SummaryView() {
  const { detail, canManage, division, fixture, entries, pendingIds, suspendedCount, followers, loadedAt } = usePanel();
  const home = `/organizador/${detail.tournament.id}`;
  const base = `${home}/fechas`;
  const teams = canManage ? `${home}/equipos` : undefined;
  const s = organizerSummary(fixture, entries, division?.min_roster ?? null, new Date(loadedAt));
  const toValidate = fixture.filter((m) => pendingIds.includes(m.match_id));
  const toLoad = s.toLoad.filter((m) => !pendingIds.includes(m.match_id));
  const vs = (m: { team_a_name: string; team_b_name: string }) => `${m.team_a_name} vs. ${m.team_b_name}`;
  const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

  const items: { title: string; detail: string; href?: string }[] = [];
  if (canManage && detail.tournament.status === "BORRADOR") items.push({ title: "El torneo está en borrador", detail: "Todavía no lo ve nadie. Revisá lo que falta y publicalo.", href: `${home}/torneo` });
  if (canManage && division?.stages.some((x) => x.kind === "LIGA") && fixture.length === 0 && entries.filter((e) => e.status === "ACEPTADO").length > 1) items.push({ title: "Falta armar el fixture", detail: "Elegí los días y las canchas: las fechas se arman solas.", href: `${base}/armar` });
  if (toValidate.length) items.push({ title: count(toValidate.length, "resultado para validar", "resultados para validar"), detail: names(toValidate.map(vs)), href: `${base}?partido=${toValidate[0].match_id}` });
  if (toLoad.length) items.push({ title: count(toLoad.length, "resultado para cargar", "resultados para cargar"), detail: names(toLoad.map(vs)), href: base });
  if (s.requests.length) items.push({ title: count(s.requests.length, "pedido para entrar", "pedidos para entrar"), detail: names(s.requests.map((r) => r.team_name)), href: teams });
  if (s.shortRosters.length) items.push({ title: count(s.shortRosters.length, "equipo incompleto", "equipos incompletos"), detail: `No llegan a ${division?.min_roster} jugadores: ${names(s.shortRosters.map((r) => r.team_name))}.`, href: teams });
  if (suspendedCount) items.push({ title: count(suspendedCount, "jugador suspendido", "jugadores suspendidos"), detail: "Figuran marcados al cargar el resultado y en la planilla.", href: `${home}/sanciones` });

  return (
    <div className="max-w-3xl">
      <h1 className="text-[28px] font-semibold tracking-tight">Resumen</h1>
      {followers > 0 ? (
        <p className="mt-1 text-chalk-dim">{followers === 1 ? "1 persona sigue tu torneo" : `${followers.toLocaleString("es-AR")} personas siguen tu torneo`}</p>
      ) : null}

      <section className="mt-8">
        <h2 className="chalk-rule">Para resolver</h2>
        {items.length === 0 ? <p className="py-4">Todo al día. No hay nada pendiente.</p> : null}
        <ul>
          {items.map((i) => {
            const body = (
              <>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{i.title}</span>
                  <span className="text-[15px] text-chalk-dim">{i.detail}</span>
                </span>
                {i.href ? <ChevronRight className="size-5 shrink-0 text-chalk-faint" aria-hidden /> : null}
              </>
            );
            const row = "flex items-center gap-4 rounded-md px-2 py-3.5";
            return (
              <li key={i.title} className="border-b border-chalk-line">
                {i.href ? <Link href={i.href} className={cn(row, "hover:bg-slate")}>{body}</Link> : <div className={row}>{body}</div>}
              </li>
            );
          })}
        </ul>
      </section>

      {s.upcoming.length > 0 ? (
        <section className="mt-10">
          <h2 className="chalk-rule">Próximos partidos</h2>
          <ul>
            {s.upcoming.map((m) => (
              <li key={m.match_id} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-chalk-line px-2 py-3.5">
                <span className="w-36 shrink-0 text-[15px] tabular-nums text-chalk-dim">{formatMatchDay(m.scheduled_at)} · {formatMatchTime(m.scheduled_at)}</span>
                <span className="font-medium">{vs(m)}</span>
                {m.venue_name ? <span className="text-sm text-chalk-faint">{m.venue_name}</span> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
