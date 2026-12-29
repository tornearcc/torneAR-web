"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Shield } from "@/components/organizer/Shield";
import { usePanel } from "@/components/organizer/panel-context";
import { LiveStrip } from "@/components/organizer/LiveStrip";
import { useLive } from "@/components/organizer/use-live";
import { ValidatePanel } from "@/components/organizer/ValidatePanel";
import { useDiscardGuard } from "@/components/organizer/use-discard-guard";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { trackOrganizer } from "@/lib/organizer-usage";
import { resultSignature } from "@/lib/torneos/panel-logic";
import type { MatchProposal, TournamentMatchDetail, TournamentMatchTeam } from "@/lib/torneos/schemas";
import {
  eventsPayload,
  formatMatchDay,
  formatMatchTime,
  isMatchClosed,
  needsPenalties,
  resultFormFromEvents,
  teamGoalSum,
  type MatchStatus,
  type ResultForm,
} from "@/lib/torneos/tournament-helpers";
import {
  annulTournamentMatch,
  correctTournamentResult,
  deleteTournamentMatch,
  getMatchProposals,
  getMatchSuspendedPlayers,
  getDivisionBracket,
  getTournamentMatch,
  submitTournamentResult,
} from "@/lib/torneos/tournaments-api";
import { cn } from "@/lib/utils";

interface Loaded {
  detail: TournamentMatchDetail;
  proposals: MatchProposal[];
  suspended: Set<string>;
}

interface Props {
  matchId: string;
  /** Lo que ya se había escrito en la fila. */
  startScore?: { a: number; b: number };
  onClose: () => void;
  onSaved: () => Promise<void>;
}

async function fetchMatch(matchId: string): Promise<{ data: Loaded; error: null } | { data: null; error: string }> {
  const [d, s] = await Promise.all([getTournamentMatch(matchId), getMatchSuspendedPlayers(matchId)]);
  if (d.error !== null) return { data: null, error: d.error };
  let proposals: MatchProposal[] = [];
  if ((d.data.control?.proposal_count ?? 0) > 0) {
    const p = await getMatchProposals(matchId);
    if (p.error !== null) return { data: null, error: p.error };
    proposals = p.data;
  }
  return { data: { detail: d.data, proposals, suspended: new Set((s.data ?? []).map((x) => x.player_id)) }, error: null };
}

/** Un partido: validar lo que cargaron los capitanes, cargar el resultado completo, corregirlo o anularlo. */
export function MatchDialog({ matchId, startScore, onClose, onSaved }: Props) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [ownResult, setOwnResult] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const { requestClose, discardDialog } = useDiscardGuard(dirty, onClose);

  const load = useCallback(async () => {
    const r = await fetchMatch(matchId);
    if (r.error !== null) setError(r.error);
    else {
      setLoaded(r.data);
      setDirty(false);
      setVersion((v) => v + 1);
    }
  }, [matchId]);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  const m = loaded?.detail.match;
  const closed = m ? isMatchClosed(m.status as MatchStatus) : false;
  const validating = !!loaded && !closed && loaded.proposals.length > 0 && !ownResult;

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && requestClose()}>
      <DialogContent className="flex max-h-[92dvh] flex-col gap-0 p-0 sm:max-w-5xl">
        <DialogHeader className="px-6 pb-4 pt-6">
          <DialogTitle className="text-xl">{validating ? "Validar resultado" : closed ? "Corregir resultado" : "Cargar resultado"}</DialogTitle>
          <DialogDescription>
            {m
              ? [m.round_name, m.scheduled_at ? `${formatMatchDay(m.scheduled_at)}, ${formatMatchTime(m.scheduled_at)}` : "Sin horario", m.venue_name].filter(Boolean).join(" · ")
              : "Cargando el partido…"}
          </DialogDescription>
        </DialogHeader>
        {error ? <p role="alert" className="px-6 pb-6">{error}</p> : null}
        {loaded && validating ? (
          <ValidatePanel detail={loaded.detail} proposals={loaded.proposals} onBusy={setBusy} onOwnResult={() => setOwnResult(true)} onSaved={onSaved} />
        ) : loaded && !loaded.detail.can_load ? (
          <p className="px-6 pb-6">No podés cargar este partido: es de tu propio equipo o no tenés permiso en este torneo.</p>
        ) : loaded ? (
          <ResultEditor key={version} loaded={loaded} startScore={startScore} closed={closed} busy={busy} onBusy={setBusy} onDirty={setDirty} onClose={requestClose} onReload={load} onSaved={onSaved} />
        ) : null}
        {discardDialog}
      </DialogContent>
    </Dialog>
  );
}

type Confirm = "correct" | "annul" | "wo" | "delete" | null;

function ResultEditor({
  loaded,
  startScore,
  closed,
  busy,
  onBusy,
  onDirty,
  onClose,
  onReload,
  onSaved,
}: {
  loaded: Loaded;
  startScore?: { a: number; b: number };
  closed: boolean;
  busy: boolean;
  onBusy: (b: boolean) => void;
  onDirty: (d: boolean) => void;
  onClose: () => void;
  onReload: () => Promise<void>;
  onSaved: () => Promise<void>;
}) {
  const router = useRouter();
  const { detail: panel, canManage, fixture, reload } = usePanel();
  const { detail, suspended } = loaded;
  const { match } = detail;
  const isLive = match.status === "EN_VIVO";
  const live = useLive(panel.tournament.id, isLive);
  const liveScore = live.scores[match.id] ?? { a: 0, b: 0 };
  // null: todavía no se tocó. En un partido en vivo sigue al marcador en vivo.
  const [ownA, setGoalsA] = useState<number | null>(match.goals_a ?? startScore?.a ?? null);
  const [ownB, setGoalsB] = useState<number | null>(match.goals_b ?? startScore?.b ?? null);
  const goalsA = ownA ?? (isLive ? liveScore.a : 0);
  const goalsB = ownB ?? (isLive ? liveScore.b : 0);
  const [penA, setPenA] = useState(match.penalties_a ?? 0);
  const [penB, setPenB] = useState(match.penalties_b ?? 0);
  const [form, setForm] = useState<ResultForm>(() => resultFormFromEvents(detail.events));
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [woWinner, setWoWinner] = useState<"A" | "B" | null>(null);

  const teamA = detail.teams.find((t) => t.side === "A");
  const teamB = detail.teams.find((t) => t.side === "B");
  const minA = useMemo(() => teamGoalSum(form.goals, teamA?.players.map((p) => p.player_id) ?? []), [form.goals, teamA]);
  const minB = useMemo(() => teamGoalSum(form.goals, teamB?.players.map((p) => p.player_id) ?? []), [form.goals, teamB]);
  // El marcador nunca queda por debajo de los goles cargados a jugadores.
  const shownA = Math.max(goalsA, minA);
  const shownB = Math.max(goalsB, minB);
  const withPenalties = needsPenalties(match.stage_kind, shownA, shownB, null);
  const penaltiesMissing = withPenalties && penA === penB;

  const values = JSON.stringify([ownA, ownB, penA, penB, form]);
  const [initial] = useState(values);
  useEffect(() => onDirty(values !== initial), [values, initial, onDirty]);
  const bracketNote =
    match.stage_kind === "LIGA" && fixture.some((m) => m.stage_kind === "LLAVE")
      ? " La llave ya está armada: si cambian los puestos, los cruces quedan como están hasta que la vuelvas a armar."
      : "";

  /** La llave quedó con una tabla vieja: se avisa al guardar, con el camino a la llave. */
  const warnStaleBracket = async () => {
    if (!bracketNote) return;
    const r = await getDivisionBracket(match.division_id);
    if (!r.data?.table_changed) return;
    toast.warning("Cambió la tabla y la llave quedó con los cruces de antes.", {
      duration: 12_000,
      action: { label: "Ver la llave", onClick: () => router.push(`/organizador/${panel.tournament.id}/llave`) },
    });
  };

  /** Otra persona pudo tocarlo desde la app mientras esto estaba abierto. */
  const changedMeanwhile = async () => {
    const now = await getTournamentMatch(match.id);
    if (now.error !== null) {
      toast.error(now.error);
      return true;
    }
    if (resultSignature(now.data) === resultSignature(detail)) return false;
    toast.error("Alguien cambió este partido mientras lo editabas. Te mostramos cómo quedó.");
    await Promise.all([onReload(), reload()]); // el diálogo y la lista de atrás
    return true;
  };

  const run = async (action: () => Promise<{ error: string | null }>, success: string, isResult = false) => {
    onBusy(true);
    try {
      if (await changedMeanwhile()) return;
      const r = await action();
      if (r.error !== null) {
        toast.error(r.error);
        return;
      }
      toast.success(success);
      if (isResult) trackOrganizer("resultado", panel.tournament.id);
      await warnStaleBracket();
      await onSaved();
    } finally {
      onBusy(false);
      setConfirm(null);
    }
  };

  const save = (wo: "A" | "B" | null) => {
    const input = {
      matchId: match.id,
      goalsA: wo ? 0 : shownA,
      goalsB: wo ? 0 : shownB,
      events: wo ? [] : eventsPayload(form),
      wo,
      penaltiesA: !wo && withPenalties ? penA : null,
      penaltiesB: !wo && withPenalties ? penB : null,
    };
    return run(() => (closed ? correctTournamentResult(input) : submitTournamentResult(input)), "Resultado oficial. La tabla ya está al día.", true);
  };

  return (
    <>
      {/* El marcador queda fijo: se ve subir mientras se cargan los goleadores. */}
      <div className="shrink-0 px-6">
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4 border-y border-chalk-line py-4">
          <TeamName team={teamA} align="right" />
          <div className="flex items-center gap-2">
            <NumberField label={`Goles de ${teamA?.name}`} value={shownA} min={minA} onChange={setGoalsA} big />
            <span className="text-chalk-faint" aria-hidden>–</span>
            <NumberField label={`Goles de ${teamB?.name}`} value={shownB} min={minB} onChange={setGoalsB} big />
          </div>
          <TeamName team={teamB} align="left" />
        </div>

        {withPenalties ? (
          <div className="flex flex-wrap items-center justify-center gap-3 border-b border-chalk-line py-4">
            <p className="text-card-yellow">Empate en la llave: cargá los penales.</p>
            <NumberField label={`Penales de ${teamA?.name}`} value={penA} onChange={setPenA} />
            <span className="text-chalk-faint" aria-hidden>–</span>
            <NumberField label={`Penales de ${teamB?.name}`} value={penB} onChange={setPenB} />
          </div>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">
        {/* Empezar o volver a programado relee el partido: con algo cargado se perdería. */}
        {!closed && teamA && teamB && (isLive || form.played.length === 0) ? (
          <LiveStrip
            matchId={match.id}
            live={isLive}
            score={liveScore}
            names={[teamA.name, teamB.name]}
            disabled={busy}
            onScore={(s) => live.set(match.id, s)}
            onStatus={async () => {
              await Promise.all([onReload(), reload()]);
            }}
          />
        ) : null}
        <p className="py-4 text-[15px] text-chalk-dim">Goleadores y tarjetas son opcionales. Al cargar uno, el jugador queda marcado como que jugó.</p>
        <div className="grid gap-x-8 gap-y-8 lg:grid-cols-2">
          {[teamA, teamB].map((t) => (t ? <RosterEvents key={t.team_id} team={t} form={form} onChange={setForm} suspended={suspended} /> : null))}
        </div>
      </div>

      <DialogFooter className="items-center border-t border-chalk-line px-6 py-4 sm:justify-between">
        {confirm === "wo" ? (
          <>
            <fieldset className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <legend className="sr-only">Quién ganó por WO</legend>
              <span className="text-[15px]">¿Quién ganó? No se cargan goles ni tarjetas.</span>
              {([["A", teamA], ["B", teamB]] as const).map(([side, t]) => (
                <label key={side} className="flex items-center gap-2 text-[15px]">
                  <input type="radio" name="wo" checked={woWinner === side} onChange={() => setWoWinner(side)} className="size-4 accent-go" />
                  {t?.name}
                </label>
              ))}
            </fieldset>
            <ConfirmButtons busy={busy} disabled={!woWinner} label="Confirmar WO" onCancel={() => setConfirm(null)} onConfirm={() => void save(woWinner)} />
          </>
        ) : confirm ? (
          <>
            <p className="text-[15px]">
              {confirm === "delete"
                ? "El partido se borra del fixture. No se puede deshacer."
                : confirm === "annul"
                ? "El partido sale de la fecha y deja de contar para la tabla y los goleadores. No se puede deshacer."
                : "Se recalculan el puntaje de los dos equipos, la tabla y los goleadores."}
              {confirm === "delete" ? null : bracketNote}
            </p>
            <ConfirmButtons
              busy={busy}
              danger={confirm !== "correct"}
              label={confirm === "delete" ? "Borrar partido" : confirm === "annul" ? "Anular partido" : "Corregir"}
              onCancel={() => setConfirm(null)}
              onConfirm={() =>
                void (confirm === "delete"
                  ? run(() => deleteTournamentMatch(match.id), "Partido borrado.")
                  : confirm === "annul"
                    ? run(() => annulTournamentMatch(match.id), "Partido anulado.")
                    : save(null))
              }
            />
          </>
        ) : (
          <>
            <div className="flex gap-1">
              <Button variant="ghost" disabled={busy} onClick={() => setConfirm("wo")}>Marcar WO</Button>
              {closed ? (
                <Button variant="ghost" className="text-card-red" disabled={busy} onClick={() => setConfirm("annul")}>Anular partido</Button>
              ) : canManage && match.stage_kind === "LIGA" && !isLive ? (
                <Button variant="ghost" className="text-card-red" disabled={busy} onClick={() => setConfirm("delete")}>Borrar partido</Button>
              ) : null}
            </div>
            <div className="flex gap-2">
              <Button variant="ghost" disabled={busy} onClick={onClose}>Cancelar</Button>
              <Button disabled={busy || penaltiesMissing} onClick={() => (closed ? setConfirm("correct") : void save(null))}>
                {busy ? <Loader2 className="animate-spin" aria-hidden /> : null}
                {closed ? "Guardar corrección" : "Guardar oficial"}
              </Button>
            </div>
          </>
        )}
      </DialogFooter>
    </>
  );
}

function ConfirmButtons({ busy, disabled, danger, label, onCancel, onConfirm }: { busy: boolean; disabled?: boolean; danger?: boolean; label: string; onCancel: () => void; onConfirm: () => void }) {
  return (
    <div className="flex shrink-0 gap-2">
      <Button variant="ghost" disabled={busy} onClick={onCancel}>Volver</Button>
      <Button
        disabled={busy || disabled}
        onClick={onConfirm}
        className={cn(danger && "bg-danger-error-container text-danger-on-error-container hover:bg-danger-error-container/85")}
      >
        {busy ? <Loader2 className="animate-spin" aria-hidden /> : null}
        {label}
      </Button>
    </div>
  );
}

function TeamName({ team, align }: { team: TournamentMatchTeam | undefined; align: "left" | "right" }) {
  return (
    <div className={cn("flex min-w-0 items-center gap-3", align === "right" ? "flex-row-reverse text-right" : "")}>
      <Shield url={team?.shield_url ?? null} name={team?.name ?? "?"} size={44} />
      <p className="line-clamp-2 font-semibold leading-tight">{team?.name ?? "A definir"}</p>
    </div>
  );
}

function NumberField({ label, value, min = 0, max = 99, big, onChange }: { label: string; value: number; min?: number; max?: number; big?: boolean; onChange: (n: number) => void }) {
  return (
    <input
      type="number"
      inputMode="numeric"
      aria-label={label}
      min={min}
      max={max}
      value={value}
      onFocus={(e) => e.target.select()}
      onChange={(e) => onChange(Math.min(max, Math.max(min, Math.trunc(Number(e.target.value) || 0))))}
      className={cn(
        "rounded-md border border-chalk-line bg-pitch-deep text-center font-semibold tabular-nums outline-none focus:border-go",
        big ? "h-14 w-16 text-2xl" : "h-10 w-14",
        !big && value === 0 && "text-chalk-faint",
      )}
    />
  );
}

function bump(map: Record<string, number>, id: string, value: number): Record<string, number> {
  const next = { ...map };
  if (value <= 0) delete next[id];
  else next[id] = value;
  return next;
}

function RosterEvents({ team, form, onChange, suspended }: { team: TournamentMatchTeam; form: ResultForm; onChange: (f: ResultForm) => void; suspended: Set<string> }) {
  const withPlayed = (id: string, f: ResultForm): ResultForm => (f.played.includes(id) ? f : { ...f, played: [...f.played, id] });
  const all = team.players.length > 0 && team.players.every((p) => form.played.includes(p.player_id));
  const ids = team.players.map((p) => p.player_id);

  if (team.players.length === 0) {
    return (
      <section>
        <h3 className="font-semibold">{team.name}</h3>
        <p className="mt-2 text-[15px] text-chalk-dim">Este equipo no tiene jugadores cargados. Igual podés guardar el marcador.</p>
      </section>
    );
  }
  return (
    <section className="min-w-0">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-semibold">{team.name}</h3>
        <button
          type="button"
          className="text-sm font-medium text-go underline-offset-4 hover:underline"
          onClick={() =>
            onChange({
              ...form,
              // Al desmarcar quedan los que tienen algo cargado: esos seguro jugaron.
              played: all
                ? form.played.filter((id) => !ids.includes(id) || form.goals[id] || form.yellows[id] || form.reds[id] || form.mvpId === id)
                : [...new Set([...form.played, ...ids])],
            })
          }
        >
          {all ? "Desmarcar a todos" : "Jugaron todos"}
        </button>
      </div>
      <table className="mt-2 w-full text-[15px]">
        <thead>
          <tr className="text-sm text-chalk-faint">
            <th scope="col" className="py-1.5 text-left font-medium">Jugó</th>
            <th scope="col" className="w-16 py-1.5 text-center font-medium">Goles</th>
            <th scope="col" className="py-1.5 text-right font-medium">Tarjetas y figura</th>
          </tr>
        </thead>
        <tbody>
          {team.players.map((p) => {
            const id = p.player_id;
            const yellow = (form.yellows[id] ?? 0) > 0;
            const red = (form.reds[id] ?? 0) > 0;
            const mvp = form.mvpId === id;
            return (
              <tr key={id} className="border-t border-chalk-line">
                <td className="py-1.5 pr-2">
                  <label className="flex min-h-9 cursor-pointer items-center gap-3">
                    <input
                      type="checkbox"
                      checked={form.played.includes(id)}
                      onChange={(e) => onChange({ ...form, played: e.target.checked ? [...form.played, id] : form.played.filter((x) => x !== id) })}
                      className="size-4 shrink-0 accent-go"
                    />
                    <span className="leading-tight">
                      {p.shirt_number !== null ? <span className="tabular-nums text-chalk-faint">{p.shirt_number} </span> : null}
                      {p.display_name}
                      {suspended.has(id) ? <span className="block text-sm font-medium text-card-red">Suspendido</span> : null}
                    </span>
                  </label>
                </td>
                <td className="py-1.5 text-center">
                  <NumberField label={`Goles de ${p.display_name}`} value={form.goals[id] ?? 0} max={20} onChange={(v) => onChange(withPlayed(id, { ...form, goals: bump(form.goals, id, v) }))} />
                </td>
                <td className="py-1.5">
                  <div className="flex justify-end gap-1.5">
                    <Toggle label={`Amarilla a ${p.display_name}`} on={yellow} tone="yellow" onClick={() => onChange(withPlayed(id, { ...form, yellows: bump(form.yellows, id, yellow ? 0 : 1) }))} />
                    <Toggle label={`Roja a ${p.display_name}`} on={red} tone="red" onClick={() => onChange(withPlayed(id, { ...form, reds: bump(form.reds, id, red ? 0 : 1) }))} />
                    <Toggle label={`${p.display_name}, figura del partido`} on={mvp} tone="go" onClick={() => onChange(withPlayed(id, { ...form, mvpId: mvp ? null : id }))}>Figura</Toggle>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

function Toggle({ label, on, tone, onClick, children }: { label: string; on: boolean; tone: "yellow" | "red" | "go"; onClick: () => void; children?: React.ReactNode }) {
  const onClass = { yellow: "border-card-yellow bg-card-yellow/20", red: "border-card-red bg-card-red/20", go: "border-go bg-go/20 text-go" }[tone];
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={on}
      onClick={onClick}
      className={cn("inline-flex h-9 min-w-9 items-center justify-center rounded-md border px-2 text-sm font-medium", on ? onClass : "border-chalk-line text-chalk-dim hover:bg-slate")}
    >
      {children ?? <span aria-hidden className={cn("h-4 w-3 rounded-[2px]", tone === "yellow" ? "bg-card-yellow" : "bg-card-red", !on && "opacity-40")} />}
    </button>
  );
}
