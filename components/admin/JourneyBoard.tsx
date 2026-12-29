import { funnel, type Journey, type Step } from "@/lib/journey";
import type { StuckMatch } from "@/lib/journey-data";
import { cn } from "@/lib/utils";

const n = (v: number) => v.toLocaleString("es-AR");

const REASONS = [
  ["SIN_PROPUESTA", "Nadie propuso día"],
  ["SIN_RESPUESTA", "Propuesta sin responder"],
  ["RECHAZADA", "Propuesta rechazada, sin otra"],
] as const;

export function JourneyBoard({ journey: j }: { journey: Journey }) {
  return (
    <div className="grid gap-x-12 gap-y-12 xl:grid-cols-2">
      <Funnel
        title="Personas"
        hint={j.accounts === null ? "Perfiles de la zona creados en el período" : "Cuentas creadas en el período"}
        steps={[
          ...(j.accounts === null ? [] : [{ label: "Crearon la cuenta", value: j.accounts }]),
          { label: "Completaron el perfil", value: j.profiles },
          { label: "Están en un equipo", value: j.in_team },
        ]}
      />
      <Funnel
        title="Equipos"
        hint="Equipos creados en el período, sin los de torneo"
        steps={[
          { label: "Creados", value: j.teams },
          { label: "Con 2 o más personas", value: j.teams_2plus },
          { label: "Llegan al mínimo", value: j.teams_ready },
        ]}
      />
      <Challenges c={j.challenges} />
      <Funnel
        title="Partidos comunes"
        hint="Acordados en el período"
        steps={[
          { label: "Acordados", value: j.matches.agreed },
          { label: "Con día propuesto", value: j.matches.proposed },
          { label: "Confirmados", value: j.matches.confirmed },
          { label: "Jugados", value: j.matches.played },
        ]}
      />
    </div>
  );
}

export function TournamentsUse({ journey: j, zone }: { journey: Journey; zone: string | null }) {
  return (
    <div className="grid gap-x-12 gap-y-12 xl:grid-cols-2">
      <Block title="Torneos" hint="Aparte, para que no tapen a los partidos comunes">
        <Rows rows={[["Partidos jugados", j.tournament_played]]} />
      </Block>
      <Block title="Panel web de organizadores" hint={zone ? "Qué usan, de todas las zonas" : "Qué usan. Se cuenta desde fines de diciembre de 2026"}>
        <Rows
          rows={[
            ["Personas que entraron", j.organizer_web.people],
            ["Resultados cargados", j.organizer_web.results],
            ["Planillas abiertas", j.organizer_web.sheets],
            ["Placas para Instagram", j.organizer_web.cards],
          ]}
        />
      </Block>
    </div>
  );
}

function Block({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <section className="min-w-0">
      <h2 className="chalk-rule mb-1">{title}</h2>
      <p className="mb-4 text-sm text-chalk-dim">{hint}</p>
      {children}
    </section>
  );
}

function Rows({ rows }: { rows: [string, number][] }) {
  return (
    <dl className="divide-y divide-chalk-line border-y border-chalk-line text-[15px]">
      {rows.map(([label, value]) => (
        <div key={label} className="flex min-h-11 items-center justify-between gap-4">
          <dt>{label}</dt>
          <dd className="font-semibold tabular-nums">{n(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

function Funnel({ title, hint, steps }: { title: string; hint: string; steps: Step[] }) {
  return (
    <Block title={title} hint={hint}>
      <ol className="space-y-3">
        {funnel(steps).map((r) => (
          <li key={r.label} className="grid grid-cols-[minmax(0,1fr)_auto_3.5rem] items-center gap-x-3 gap-y-1.5 text-[15px] sm:grid-cols-[11rem_minmax(0,1fr)_3.5rem_3.5rem]">
            <span>{r.label}</span>
            <span aria-hidden className="order-last col-span-3 h-3.5 overflow-hidden rounded-[4px] bg-slate sm:order-none sm:col-span-1">
              <span
                className={cn("block h-full rounded-r-[4px]", r.worst ? "bg-card-yellow" : "bg-go")}
                style={{ width: r.value > 0 ? `max(3px, ${r.width}%)` : 0 }}
              />
            </span>
            <span className="text-right font-semibold tabular-nums">{n(r.value)}</span>
            <span className={cn("text-right text-sm tabular-nums", r.worst ? "font-semibold text-card-yellow" : "text-chalk-dim")}>
              {r.rate === null ? "" : `${r.rate} %`}
              {r.worst ? <span className="sr-only"> (donde más se frena)</span> : null}
            </span>
          </li>
        ))}
      </ol>
    </Block>
  );
}

function Challenges({ c }: { c: Journey["challenges"] }) {
  const parts = [
    { label: "Nadie respondió", value: c.unanswered, color: "bg-card-yellow" },
    { label: "Aceptados", value: c.accepted, color: "bg-go" },
    { label: "Rechazados", value: c.rejected, color: "bg-info-secondary" },
    { label: "Cancelados o en espera", value: c.cancelled + c.waiting, color: "bg-chalk-faint" },
  ];
  return (
    <Block title="Desafíos" hint={`${n(c.sent)} ${c.sent === 1 ? "enviado" : "enviados"} en el período`}>
      {c.sent > 0 ? (
        <div aria-hidden className="mb-4 flex h-5 gap-0.5">
          {parts.filter((p) => p.value > 0).map((p) => (
            <span key={p.label} className={cn("min-w-1 rounded-[3px]", p.color)} style={{ flexGrow: p.value, flexBasis: 0 }} />
          ))}
        </div>
      ) : null}
      <dl className="grid gap-x-8 gap-y-2 text-[15px] sm:grid-cols-2">
        {parts.map((p) => (
          <div key={p.label} className="flex items-center justify-between gap-3">
            <dt className="flex items-center gap-2"><span aria-hidden className={cn("size-2.5 rounded-[3px]", p.color)} />{p.label}</dt>
            <dd className="font-semibold tabular-nums">{n(p.value)}</dd>
          </div>
        ))}
      </dl>
    </Block>
  );
}

function daysAgo(iso: string, now: number) {
  const days = Math.floor((now - new Date(iso).getTime()) / 86_400_000);
  return days <= 0 ? "hoy" : days === 1 ? "hace 1 día" : `hace ${days} días`;
}

/** Cada motivo se abre y muestra los equipos: cuántos jugadores tienen y desde cuándo esperan. */
export function StuckMatches({ matches, now }: { matches: StuckMatch[]; now: number }) {
  return (
    <section>
      <h2 className="chalk-rule mb-1">Partidos trabados hoy</h2>
      <p className="mb-4 text-sm text-chalk-dim">
        {matches.length === 0
          ? "No hay partidos comunes acordados sin confirmar."
          : `${n(matches.length)} ${matches.length === 1 ? "acordado" : "acordados"} sin confirmar. No depende de las fechas de arriba.`}
      </p>
      {REASONS.map(([reason, label]) => {
        const list = matches.filter((m) => m.reason === reason);
        if (list.length === 0) return null;
        return (
          <details key={reason} className="group border-t border-chalk-line last:border-b">
            <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-4 text-[15px] hover:bg-slate">
              <span className="flex items-center gap-2"><span aria-hidden className="text-chalk-faint transition-transform group-open:rotate-90">›</span>{label}</span>
              <span className="pr-1 font-semibold tabular-nums">{list.length}</span>
            </summary>
            <ul className="pb-4 pl-5">
              {list.map((m) => (
                <li key={m.match_id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-0.5 border-t border-chalk-line py-3 text-[15px]">
                  <span>
                    <Team name={m.team_a} members={m.members_a} needed={m.needed} /> <span className="text-chalk-faint">vs.</span>{" "}
                    <Team name={m.team_b} members={m.members_b} needed={m.needed} />
                  </span>
                  <span className="text-sm text-chalk-dim">
                    {m.zone} · {m.match_type === "RANKING" ? "Por el ranking" : "Amistoso"} · {daysAgo(m.since, now)}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        );
      })}
    </section>
  );
}

function Team({ name, members, needed }: { name: string; members: number; needed: number }) {
  return (
    <>
      <span className="font-medium">{name}</span>{" "}
      <span className={cn("text-sm", members < needed ? "text-card-yellow" : "text-chalk-dim")}>
        ({members} {members === 1 ? "jugador" : "jugadores"}{members < needed ? `, mínimo ${needed}` : ""})
      </span>
    </>
  );
}
