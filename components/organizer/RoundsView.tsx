"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CalendarClock, ChevronLeft, ChevronRight, ImageDown, Loader2, Plus, Printer, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { AddMatchDialog } from "@/components/organizer/AddMatchDialog";
import { MatchDialog } from "@/components/organizer/MatchDialog";
import { RoundCardDialog } from "@/components/organizer/RoundCardDialog";
import { ScheduleDialog } from "@/components/organizer/ScheduleDialog";
import { Shield } from "@/components/organizer/Shield";
import { StandingsTable, standingsByZone } from "@/components/organizer/StandingsTable";
import { useLive, type LiveScore } from "@/components/organizer/use-live";
import { usePanel } from "@/components/organizer/panel-context";
import { Button } from "@/components/ui/button";
import { parseDraft, type ScoreDraft } from "@/lib/torneos/panel-logic";
import { trackOrganizer } from "@/lib/organizer-usage";
import { openMatchSheets } from "@/lib/torneos/print";
import {
  currentRoundIndex,
  formatMatchDay,
  formatMatchTime,
  formatScore,
  groupFixtureByRound,
  isMatchClosed,
  needsPenalties,
  type DivisionFixtureRow,
} from "@/lib/torneos/tournament-helpers";
import { submitTournamentResult } from "@/lib/torneos/tournaments-api";

type Drafts = Record<string, ScoreDraft>;

export function RoundsView({ openMatchId }: { openMatchId: string | null }) {
  const { detail, fixture, entries, standings, division, pendingIds, canManage, reload } = usePanel();
  const rounds = useMemo(() => groupFixtureByRound(fixture), [fixture]);
  const [roundId, setRoundId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Drafts>({});
  const [saving, setSaving] = useState<string[]>([]);
  const [open, setOpen] = useState<{ id: string; start?: { a: number; b: number } } | null>(openMatchId ? { id: openMatchId } : null);
  const [scheduling, setScheduling] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [adding, setAdding] = useState(false);
  const live = useLive(detail.tournament.id, fixture.some((m) => m.status === "EN_VIVO"));

  const linked = openMatchId ? rounds.findIndex((r) => r.matches.some((m) => m.match_id === openMatchId)) : -1;
  const picked = rounds.findIndex((r) => r.roundId === roundId);
  const index = picked >= 0 ? picked : linked >= 0 ? linked : currentRoundIndex(rounds);
  const round = rounds[index];

  const ready = (round?.matches ?? []).filter((m) => !isMatchClosed(m.status) && !pendingIds.includes(m.match_id) && parseDraft(drafts[m.match_id]));
  const hasDrafts = Object.values(drafts).some((d) => d.a || d.b);

  useEffect(() => {
    if (!hasDrafts) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasDrafts]);

  const base = `/organizador/${detail.tournament.id}`;
  const league = division?.stages.some((s) => s.kind === "LIGA") ?? false;
  const inPlay = detail.tournament.status !== "CANCELADO" && detail.tournament.status !== "FINALIZADO";
  const canAdd = canManage && league && inPlay && entries.filter((e) => e.status === "ACEPTADO").length >= 2;
  const canBuild = canManage && league && inPlay && !fixture.some((m) => m.stage_kind === "LIGA" && m.status !== "PENDIENTE" && m.status !== "CONFIRMADO");
  const addDialog = adding ? (
    <AddMatchDialog
      rounds={rounds.filter((r) => r.matches[0].stage_kind === "LIGA")}
      current={round?.matches[0].stage_kind === "LIGA" ? round.roundId : null}
      onClose={() => setAdding(false)}
      onAdded={async (id) => {
        await reload();
        setRoundId(id);
      }}
    />
  ) : null;

  if (!round) {
    return (
      <div className="max-w-prose">
        <h1 className="text-[28px] font-semibold tracking-tight">Fechas</h1>
        <p className="mt-4 text-chalk-dim">
          {!division
            ? "Primero sumá una división desde Torneo."
            : !league
              ? "Los partidos aparecen cuando armes la llave."
              : canManage
                ? "Todavía no hay partidos. Armá todas las fechas juntas o sumalos de a uno."
                : "Todavía no hay partidos."}
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          {canBuild ? <Button asChild size="lg"><Link href={`${base}/fechas/armar`}><Wand2 aria-hidden /> Armar el fixture</Link></Button> : null}
          {canAdd ? <Button variant="outline" size="lg" onClick={() => setAdding(true)}><Plus aria-hidden /> Sumar un partido</Button> : null}
        </div>
        {addDialog}
      </div>
    );
  }

  /** Guarda de a uno: si uno falla, los demás quedan igual y el que falló conserva lo escrito. */
  const save = async (matches: DivisionFixtureRow[]) => {
    if (saving.length > 0) return;
    setSaving(matches.map((m) => m.match_id));
    let saved = 0;
    for (const m of matches) {
      const score = parseDraft(drafts[m.match_id]);
      if (!score) continue;
      // Un empate en la llave necesita los penales: se completa en el detalle.
      if (needsPenalties(m.stage_kind, score.a, score.b, null)) {
        setOpen({ id: m.match_id, start: score });
        break;
      }
      const r = await submitTournamentResult({ matchId: m.match_id, goalsA: score.a, goalsB: score.b, events: [] });
      if (r.error !== null) {
        toast.error(`${m.team_a_name} vs. ${m.team_b_name}: ${r.error}`);
        continue;
      }
      saved += 1;
      trackOrganizer("resultado", detail.tournament.id);
      clearDraft(m.match_id);
    }
    await reload();
    setSaving([]);
    if (saved > 0) toast.success(saved === 1 ? "Resultado oficial. La tabla ya está al día." : `${saved} resultados oficiales. La tabla ya está al día.`);
  };

  const clearDraft = (id: string) =>
    setDrafts((d) => {
      const next = { ...d };
      delete next[id];
      return next;
    });

  const print = async (ids: string[]) => {
    setPrinting(true);
    const error = await openMatchSheets(ids);
    setPrinting(false);
    if (error) toast.error(error);
    else trackOrganizer("planilla", detail.tournament.id);
  };

  const toPlay = round.matches.filter((m) => !isMatchClosed(m.status));
  const played = round.matches.length - toPlay.length;
  const zones = standingsByZone(standings);
  const leagueStage = division?.stages.find((s) => s.kind === "LIGA");
  const qualify = leagueStage?.qualify_per_group ?? null;
  const plata = leagueStage?.plata_per_group ?? null;

  return (
    <div className="grid gap-x-10 gap-y-10 2xl:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon-lg" aria-label="Fecha anterior" disabled={index === 0} onClick={() => setRoundId(rounds[index - 1].roundId)}>
              <ChevronLeft aria-hidden />
            </Button>
            <h1 className="sr-only">{round.name}</h1>
            <select
              aria-label="Elegir la fecha"
              value={round.roundId}
              onChange={(e) => setRoundId(e.target.value)}
              className="h-11 max-w-60 rounded-md border border-chalk-line bg-pitch-deep px-3 text-lg font-semibold"
            >
              {rounds.map((r) => (
                <option key={r.roundId} value={r.roundId}>{r.name}</option>
              ))}
            </select>
            <Button variant="ghost" size="icon-lg" aria-label="Fecha siguiente" disabled={index === rounds.length - 1} onClick={() => setRoundId(rounds[index + 1].roundId)}>
              <ChevronRight aria-hidden />
            </Button>
          </div>
          <p className="text-[15px] text-chalk-dim">{played} de {round.matches.length} jugados</p>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {canManage && toPlay.length > 0 ? (
            <Button variant="outline" onClick={() => setScheduling(true)}><CalendarClock aria-hidden /> Horarios y canchas</Button>
          ) : null}
          {toPlay.length > 0 ? (
            <Button variant="outline" disabled={printing} onClick={() => void print(toPlay.map((m) => m.match_id))}>
              {printing ? <Loader2 className="animate-spin" aria-hidden /> : <Printer aria-hidden />}
              {toPlay.length === 1 ? "Imprimir planilla" : `Imprimir ${toPlay.length} planillas`}
            </Button>
          ) : null}
          <Button variant="outline" onClick={() => setSharing(true)}><ImageDown aria-hidden /> Placa para Instagram</Button>
          {canAdd ? <Button variant="outline" onClick={() => setAdding(true)}><Plus aria-hidden /> Sumar partido</Button> : null}
          {canBuild ? <Button asChild variant="outline"><Link href={`${base}/fechas/armar`}><Wand2 aria-hidden /> Volver a armar</Link></Button> : null}
        </div>

        <ul className="mt-6 border-t border-chalk-line">
          {round.matches.map((m) => (
            <MatchRow
              key={m.match_id}
              match={m}
              draft={drafts[m.match_id] ?? { a: "", b: "" }}
              toValidate={pendingIds.includes(m.match_id)}
              live={m.status === "EN_VIVO" ? (live.scores[m.match_id] ?? { a: 0, b: 0 }) : null}
              saving={saving.includes(m.match_id)}
              locked={saving.length > 0}
              onDraft={(d) => setDrafts((all) => ({ ...all, [m.match_id]: d }))}
              onSave={() => void save([m])}
              onOpen={() => setOpen({ id: m.match_id, start: parseDraft(drafts[m.match_id]) ?? undefined })}
              onPrint={() => void print([m.match_id])}
            />
          ))}
        </ul>

        {ready.length > 1 ? (
          <div className="sticky bottom-0 -mx-2 mt-4 flex items-center justify-end gap-3 bg-pitch px-2 py-4">
            <Button size="lg" disabled={saving.length > 0} onClick={() => void save(ready)}>
              {saving.length > 0 ? <Loader2 className="animate-spin" aria-hidden /> : null}
              Guardar los {ready.length} resultados
            </Button>
          </div>
        ) : null}
      </div>

      <aside aria-label="Tabla de posiciones" className="flex min-w-0 flex-col gap-8">
        {zones.map(({ zone, rows }) => (
          <section key={zone ?? "unica"}>
            <h2 className="chalk-rule">{zone ? `Zona ${zone}` : "Tabla"}</h2>
            <StandingsTable rows={rows} qualify={qualify} plata={plata} compact />
          </section>
        ))}
      </aside>

      {open ? (
        <MatchDialog
          key={open.id}
          matchId={open.id}
          startScore={open.start}
          onClose={() => {
            setOpen(null);
            if (fixture.some((m) => m.status === "EN_VIVO")) void live.refresh();
          }}
          onSaved={async () => {
            clearDraft(open.id);
            setOpen(null);
            await reload();
          }}
        />
      ) : null}
      {scheduling ? <ScheduleDialog round={round} onClose={() => setScheduling(false)} /> : null}
      {sharing ? <RoundCardDialog round={round} onClose={() => setSharing(false)} /> : null}
      {addDialog}
    </div>
  );
}

const SCORE_INPUT =
  "size-11 rounded-md border border-chalk-line bg-pitch-deep text-center text-lg font-semibold tabular-nums outline-none focus:border-go disabled:opacity-60";

function MatchRow({
  match: m,
  draft,
  toValidate,
  live,
  saving,
  locked,
  onDraft,
  onSave,
  onOpen,
  onPrint,
}: {
  match: DivisionFixtureRow;
  draft: ScoreDraft;
  toValidate: boolean;
  live: LiveScore | null;
  saving: boolean;
  locked: boolean;
  onDraft: (d: ScoreDraft) => void;
  onSave: () => void;
  onOpen: () => void;
  onPrint: () => void;
}) {
  const closed = isMatchClosed(m.status);
  const ready = parseDraft(draft) !== null;
  const input = (side: "a" | "b", team: string) => (
    <input
      inputMode="numeric"
      autoComplete="off"
      aria-label={`Goles de ${team}`}
      value={draft[side]}
      disabled={locked}
      onFocus={(e) => e.target.select()}
      onChange={(e) => onDraft({ ...draft, [side]: e.target.value.replace(/\D/g, "").slice(0, 2) })}
      onKeyDown={(e) => {
        if (e.key === "Enter" && ready) onSave();
      }}
      className={SCORE_INPUT}
    />
  );
  const winner = m.status === "WO_A" ? m.team_a_name : m.status === "WO_B" ? m.team_b_name : null;

  return (
    <li className="border-b border-chalk-line py-3.5">
      <p className="mb-2 text-sm tabular-nums text-chalk-dim">
        {live ? <span className="mr-2 font-semibold text-card-red">En vivo {live.a}–{live.b}</span> : null}
        {[m.scheduled_at ? `${formatMatchDay(m.scheduled_at)}, ${formatMatchTime(m.scheduled_at)}` : "Sin horario", m.venue_name, m.group_label && m.stage_kind === "LIGA" ? `Zona ${m.group_label}` : null]
          .filter(Boolean)
          .join(" · ")}
      </p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="grid min-w-0 flex-1 basis-80 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
          <span className="flex min-w-0 items-center justify-end gap-2.5 text-right font-medium leading-tight">
            <span className="line-clamp-2">{m.team_a_name}</span>
            <Shield url={m.team_a_shield} name={m.team_a_name} size={30} />
          </span>
          {closed ? (
            <span className="min-w-24 text-center text-xl font-semibold tabular-nums">
              {formatScore(m)}
              {winner ? <span className="block max-w-32 text-xs font-normal text-chalk-dim">Ganó {winner}</span> : null}
            </span>
          ) : toValidate ? (
            <span className="min-w-24 text-center text-sm font-medium text-card-yellow">Para validar</span>
          ) : (
            <span className="flex items-center gap-1.5">
              {input("a", m.team_a_name)}
              <span className="text-chalk-faint" aria-hidden>–</span>
              {input("b", m.team_b_name)}
            </span>
          )}
          <span className="flex min-w-0 items-center gap-2.5 font-medium leading-tight">
            <Shield url={m.team_b_shield} name={m.team_b_name} size={30} />
            <span className="line-clamp-2">{m.team_b_name}</span>
          </span>
        </div>
        <div className="ml-auto flex items-center gap-1">
          {closed ? (
            <Button variant="ghost" onClick={onOpen}>Corregir</Button>
          ) : (
            <>
              {toValidate ? (
                <Button onClick={onOpen}>Validar</Button>
              ) : (
                <>
                  <Button variant="ghost" onClick={onOpen} disabled={locked}>{live ? "Marcador en vivo" : "Goles y tarjetas"}</Button>
                  <Button variant={ready ? "default" : "outline"} onClick={onSave} disabled={!ready || locked}>
                    {saving ? <Loader2 className="animate-spin" aria-hidden /> : null}
                    Guardar
                  </Button>
                </>
              )}
              <Button variant="ghost" size="icon" aria-label={`Imprimir la planilla de ${m.team_a_name} y ${m.team_b_name}`} onClick={onPrint}>
                <Printer aria-hidden />
              </Button>
            </>
          )}
        </div>
      </div>
    </li>
  );
}
