"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { FIELD } from "@/components/organizer/field";
import { Check, Field } from "@/components/organizer/form";
import { usePanel } from "@/components/organizer/panel-context";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { fixtureDates, lastKickoff, nextSaturday } from "@/lib/torneos/panel-logic";
import { fixturePreview, formatMatchDay } from "@/lib/torneos/tournament-helpers";
import { generateLeagueFixture, setEntryGroup } from "@/lib/torneos/tournaments-api";
import { cn } from "@/lib/utils";

const WEEKDAYS = [
  { value: 1, label: "Lun" },
  { value: 2, label: "Mar" },
  { value: 3, label: "Mié" },
  { value: 4, label: "Jue" },
  { value: 5, label: "Vie" },
  { value: 6, label: "Sáb" },
  { value: 0, label: "Dom" },
];

const day = (date: string) => formatMatchDay(new Date(`${date}T12:00`).toISOString());

/** Arma todas las fechas de la liga o de las zonas, con vista previa de los días. */
export function FixtureBuilder() {
  const { detail, division, entries, fixture, canManage, reload } = usePanel();
  const router = useRouter();
  const venues = detail.tournament.venues;
  const stage = division?.stages.find((s) => s.kind === "LIGA");
  const [chosenLegs, setLegs] = useState<1 | 2 | null>(null);
  const [start, setStart] = useState(() => nextSaturday(new Date()));
  const [weekdays, setWeekdays] = useState<number[]>([6]);
  const [time, setTime] = useState("14:00");
  const [minutes, setMinutes] = useState("60");
  const [off, setOff] = useState<string[]>([]); // canchas que no se usan
  const [skip, setSkip] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const legs = chosenLegs ?? (stage?.legs === 2 ? 2 : 1);
  const zoned = (stage?.group_count ?? 1) > 1;
  // Un equipo recién sumado se muestra en la zona A, pero en la base no tiene zona.
  const teams = useMemo(
    () => entries.filter((e) => e.status === "ACEPTADO").map((e) => ({ ...e, group_label: e.group_label ?? (zoned ? "A" : null) })),
    [entries, zoned],
  );
  const preview = fixturePreview(teams, legs);
  const home = `/organizador/${detail.tournament.id}`;

  if (!canManage) return <p className="text-chalk-dim">El fixture lo arman el organizador y los administradores.</p>;
  if (!division || !stage) {
    return (
      <p className="text-chalk-dim">
        {division ? "Esta división se juega por eliminación: los partidos salen de " : "Primero sumá una división desde "}
        <Link href={division ? `${home}/llave` : `${home}/torneo`} className="font-medium text-go hover:underline">{division ? "la llave" : "Torneo"}</Link>.
      </p>
    );
  }

  const league = fixture.filter((m) => m.stage_kind === "LIGA");
  const started = league.some((m) => m.status !== "PENDIENTE" && m.status !== "CONFIRMADO");
  const sizes = new Map<string, number>();
  for (const t of teams) sizes.set(t.group_label ?? "", (sizes.get(t.group_label ?? "") ?? 0) + 1);
  const lonely = [...sizes].filter(([, n]) => n === 1).map(([z]) => z);
  const perRound = [...sizes.values()].reduce((sum, n) => sum + Math.floor(n / 2), 0);
  const used = venues.filter((v) => !off.includes(v.id));
  const mins = Number(minutes);
  const okMinutes = Number.isInteger(mins) && mins >= 20 && mins <= 240;
  const dates = fixtureDates(start, weekdays, skip, preview.rounds);
  const last = time && okMinutes ? lastKickoff(time, mins, perRound, used.length) : null;

  const problem =
    detail.tournament.status === "CANCELADO" || detail.tournament.status === "FINALIZADO"
      ? "El torneo ya no está en juego."
      : started
        ? "Ya hay resultados cargados: el fixture no se puede volver a armar. Cambiá los partidos de a uno desde Fechas."
        : preview.matches === 0
          ? "Hacen falta al menos 2 equipos en una zona para armar el fixture."
          : lonely.length > 0
            ? `${lonely[0] ? `La zona ${lonely[0]}` : "Un equipo sin zona"} tiene un solo equipo y se queda sin partidos. Acomodalo en Equipos.`
            : weekdays.length === 0
              ? "Elegí al menos un día de la semana."
              : !start || !time
                ? "Faltan el primer día o la hora."
                : !okMinutes
                  ? "El turno tiene que durar entre 20 y 240 minutos."
                  : division.counts_for_ranking && used.length === 0
                    ? "Suma al ranking: hace falta al menos una cancha. Se agregan en Torneo."
                    : last === null
                      ? "Con esos horarios los últimos partidos pasan la medianoche. Empezá antes, acortá el turno o sumá canchas."
                      : null;

  const generate = async () => {
    setConfirming(false);
    setBusy(true);
    if (zoned) {
      for (const e of entries.filter((x) => x.status === "ACEPTADO" && !x.group_label)) {
        const r = await setEntryGroup(e.entry_id, "A");
        if (r.error !== null) {
          toast.error(r.error);
          setBusy(false);
          return;
        }
      }
    }
    const r = await generateLeagueFixture(stage.id, {
      legs,
      start_date: start,
      weekdays,
      start_time: time,
      match_minutes: mins,
      venue_ids: used.map((v) => v.id),
      skip_dates: skip,
    });
    await reload();
    setBusy(false);
    if (r.error !== null) {
      toast.error(r.error);
      return;
    }
    toast.success(`Fixture armado: ${r.data} partidos.`);
    router.push(`${home}/fechas`);
  };

  return (
    <div className="max-w-5xl">
      <Link href={`${home}/fechas`} className="inline-flex items-center gap-2 text-sm text-chalk-dim hover:text-chalk"><ArrowLeft className="size-4" aria-hidden /> Fechas</Link>
      <h1 className="mt-3 text-[28px] font-semibold tracking-tight">Armar el fixture</h1>
      <div className="mt-8 grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <fieldset disabled={busy || started} className="min-w-0 space-y-6">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Ruedas">
              <select value={legs} onChange={(e) => setLegs(e.target.value === "2" ? 2 : 1)} className={FIELD}>
                <option value={1}>Solo ida</option>
                <option value={2}>Ida y vuelta</option>
              </select>
            </Field>
            <Field label="Primer día"><input type="date" value={start} onChange={(e) => setStart(e.target.value)} className={FIELD} /></Field>
            <Field label="Primer partido"><input type="time" step={300} value={time} onChange={(e) => setTime(e.target.value)} className={FIELD} /></Field>
            <Field label="Minutos entre un partido y el siguiente"><input type="number" min={20} max={240} step={5} value={minutes} onChange={(e) => setMinutes(e.target.value)} className={FIELD} /></Field>
          </div>
          <div role="group" aria-label="Días que se juega">
            <p className="mb-2 text-sm text-chalk-dim">Días que se juega</p>
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAYS.map((d) => {
                const on = weekdays.includes(d.value);
                return (
                  <button key={d.value} type="button" aria-pressed={on} onClick={() => setWeekdays(on ? weekdays.filter((x) => x !== d.value) : [...weekdays, d.value])} className={cn("h-10 w-14 rounded-md border text-[15px] font-medium", on ? "border-go bg-go/20 text-go" : "border-chalk-line text-chalk-dim hover:bg-slate")}>
                    {d.label}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-sm text-chalk-faint">Cada día es una fecha entera: con sábado y domingo se juegan dos por fin de semana.</p>
          </div>
          <div>
            <p className="text-sm text-chalk-dim">Canchas</p>
            {venues.length === 0 ? (
              <p className="mt-2 text-[15px]">El torneo no tiene canchas. <Link href={`${home}/torneo`} className="font-medium text-go hover:underline">Agregalas en Torneo</Link>.</p>
            ) : (
              venues.map((v) => <Check key={v.id} label={v.name} checked={!off.includes(v.id)} onChange={(on) => setOff(on ? off.filter((x) => x !== v.id) : [...off, v.id])} />)
            )}
            <p className="text-sm text-chalk-faint">En cada cancha se cuenta un partido por turno.</p>
          </div>
          <div>
            <Field label="Fechas sin partidos (feriados, fiestas)" className="sm:max-w-64">
              <input type="date" value="" onChange={(e) => e.target.value && !skip.includes(e.target.value) && setSkip([...skip, e.target.value].sort())} className={FIELD} />
            </Field>
            {skip.length > 0 ? (
              <ul className="mt-3 flex flex-wrap gap-2">
                {skip.map((d) => (
                  <li key={d}>
                    <button type="button" aria-label={`Quitar ${day(d)}`} onClick={() => setSkip(skip.filter((x) => x !== d))} className="flex h-9 items-center gap-2 rounded-md border border-chalk-line px-3 text-sm hover:bg-slate">
                      {day(d)} <X className="size-3.5" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </fieldset>

        <aside aria-label="Vista previa" className="min-w-0">
          <h2 className="chalk-rule">Cómo queda</h2>
          {preview.matches > 0 ? (
            <p className="mt-4">
              Con {preview.teams} equipos{sizes.size > 1 ? ` en ${sizes.size} zonas` : ""}: {preview.rounds} {preview.rounds === 1 ? "fecha" : "fechas"} y {preview.matches} {preview.matches === 1 ? "partido" : "partidos"}.
            </p>
          ) : null}
          {last && dates.length > 0 && !problem ? (
            <>
              <p className="mt-1 text-sm text-chalk-dim">{last === time ? `Todos a las ${time}.` : `De ${time} a ${last} (último partido).`}</p>
              <ol className="mt-3 max-h-80 overflow-y-auto">
                {dates.map((d, i) => (
                  <li key={d} className="flex justify-between border-t border-chalk-line py-2 text-[15px]">
                    <span>Fecha {i + 1}</span>
                    <span className="tabular-nums text-chalk-dim">{day(d)}</span>
                  </li>
                ))}
              </ol>
            </>
          ) : null}
          {problem ? <p role="status" className="mt-4 text-[15px] text-card-yellow">{problem}</p> : null}
          <Button size="lg" className="mt-5 w-full" disabled={busy || problem !== null} onClick={() => (league.length > 0 ? setConfirming(true) : void generate())}>
            {busy ? <Loader2 className="animate-spin" aria-hidden /> : null} {league.length > 0 ? "Volver a armar" : "Armar el fixture"}
          </Button>
        </aside>
      </div>
      <ConfirmDialog open={confirming} onOpenChange={setConfirming} title="Volver a armar" message={`Se borran los ${league.length} partidos actuales, con sus horarios, y se arma todo de nuevo con estas opciones.`} confirmLabel="Volver a armar" tone="danger" onConfirm={() => void generate()} />
    </div>
  );
}
