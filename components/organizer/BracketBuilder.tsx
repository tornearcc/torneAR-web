"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeftRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { FIELD } from "@/components/organizer/field";
import { TieBreaks } from "@/components/organizer/TieBreaks";
import { usePanel } from "@/components/organizer/panel-context";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { keepBracketOrder } from "@/lib/torneos/panel-logic";
import type { BracketProposal, BracketProposalSlot, TournamentDivision } from "@/lib/torneos/schemas";
import { bracketLabel, bracketRoundName, isMatchClosed, lastQualifyingPosition, positionRange, swapBracketSlots, tableTies, tiesThatMatter } from "@/lib/torneos/tournament-helpers";
import { createBracket, proposeBracket, updateBracketOptions, updateTournamentStage } from "@/lib/torneos/tournaments-api";
import { cn } from "@/lib/utils";

interface Props {
  division: TournamentDivision;
  stageId: string;
  rebuilding: boolean;
  onCancel: () => void;
  onBuilt: () => Promise<void>;
}

/** Armar la llave: la propuesta sale de la tabla, se ajustan los cruces y se confirma. */
export function BracketBuilder({ division, stageId, rebuilding, onCancel, onBuilt }: Props) {
  const { fixture, standings, loadedAt, reload } = usePanel();
  const [proposal, setProposal] = useState<BracketProposal | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [slots, setSlots] = useState<BracketProposalSlot[]>([]);
  const [plata, setPlata] = useState<BracketProposalSlot[]>([]);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const league = division.stages.find((s) => s.kind === "LIGA");

  const load = useCallback(async () => {
    const r = await proposeBracket(stageId);
    setError(r.error);
    setProposal(r.data);
    if (r.data) {
      const { slots: next, plata: nextPlata = [] } = r.data;
      setSlots((prev) => keepBracketOrder(prev, next));
      setPlata((prev) => keepBracketOrder(prev, nextPlata));
    }
  }, [stageId]);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load, loadedAt]);

  const change = async (action: Promise<{ error: string | null }>) => {
    setBusy(true);
    const r = await action;
    if (r.error !== null) toast.error(r.error);
    await Promise.all([load(), reload()]);
    setBusy(false);
  };

  const confirm = async () => {
    setBusy(true);
    const r = await createBracket(stageId, slots.map((s) => s?.team_id ?? null), plata.length > 0 ? plata.map((s) => s?.team_id ?? null) : undefined);
    if (r.error !== null) toast.error(r.error);
    else {
      await onBuilt();
      toast.success(`Llave armada: ${r.data} partidos. Ponéles horario en «Fechas».`);
    }
    setBusy(false);
    setConfirming(false);
  };

  const pending = fixture.filter((m) => m.stage_kind === "LIGA" && !isMatchClosed(m.status)).length;
  const openTie = tiesThatMatter(tableTies(standings), lastQualifyingPosition(league)).some((t) => !t.resolved);
  const size = proposal?.size ?? 0;
  const rounds = size > 1 ? Math.round(Math.log2(size)) : 0;
  const plataFromTable = !!proposal?.split && proposal.split_after_round === 0;
  const plataMissing = plataFromTable && plata.length === 0;

  return (
    <div>
      <div className="mt-6 flex flex-wrap items-end gap-x-8 gap-y-5">
        {league ? (
          <label className="text-sm text-chalk-dim">
            {proposal?.split ? "Van a la Copa de Oro" : "Clasifican"}{league.group_count > 1 ? " por zona" : ""}
            <select
              value={league.qualify_per_group ?? ""}
              disabled={busy}
              onChange={(e) => void change(updateTournamentStage(league.id, league.legs === 2 ? 2 : 1, league.group_count, Number(e.target.value)))}
              className={cn(FIELD, "mt-1.5 block w-full min-w-32")}
            >
              {league.qualify_per_group === null ? <option value="">Elegí</option> : null}
              {Array.from({ length: 16 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
            </select>
          </label>
        ) : null}
        {proposal?.split && league ? (
          <label className="text-sm text-chalk-dim">
            La Copa de Plata la juegan
            <select value={proposal.split_after_round} disabled={busy} onChange={(e) => void change(updateBracketOptions(stageId, proposal.third_place, Number(e.target.value)))} className={cn(FIELD, "mt-1.5 block w-72 max-w-full")}>
              <option value={0}>Los que siguen en la tabla</option>
              {Array.from({ length: Math.max(0, rounds - 1) }, (_, i) => <option key={i + 1} value={i + 1}>Los que pierden en {bracketRoundName(size / 2 ** (i + 1))} de Oro</option>)}
            </select>
          </label>
        ) : null}
        {proposal ? (
          <label className="flex h-10 cursor-pointer items-center gap-3 text-[15px]">
            <input type="checkbox" checked={proposal.third_place} disabled={busy} onChange={(e) => void change(updateBracketOptions(stageId, e.target.checked, null))} className="size-4 accent-go" />
            Partido por el tercer puesto
          </label>
        ) : null}
      </div>

      {plataFromTable && league?.qualify_per_group ? (
        <p className={cn("mt-3 text-[15px]", plataMissing ? "text-card-yellow" : "text-chalk-dim")}>
          {league.plata_per_group
            ? `A la Copa de Plata: ${positionRange(league.qualify_per_group + 1, league.plata_per_group).toLowerCase()}${league.group_count > 1 ? " de cada zona" : ""}.`
            : "No quedan equipos en la tabla para la Copa de Plata: bajá los que van a la Oro."}
        </p>
      ) : null}

      <TieBreaks />
      {error ? <p role="alert" className="mt-8 text-card-yellow">{error}</p> : null}
      {!proposal && !error ? <p className="mt-8 text-chalk-dim">Armando la propuesta…</p> : null}
      {proposal && slots.length > 0 ? (
        <>
          <section className="mt-10">
            <p className="max-w-prose text-[15px] text-chalk-dim">
              {pending > 0 ? "Así quedaría con la tabla de hoy. " : "Armada con la tabla. "}
              Para cambiar un cruce, tocá un equipo y después otro{plata.length > 0 ? " de la misma copa" : ""}: se intercambian.
            </p>
            <SlotPairs key={`oro-${slots.length}`} title={plata.length > 0 ? bracketLabel("ORO") : null} slots={slots} busy={busy} onChange={setSlots} />
            {plata.length > 0 ? <SlotPairs key={`plata-${plata.length}`} title={bracketLabel("PLATA")} slots={plata} busy={busy} onChange={setPlata} /> : null}
          </section>
          <div className="sticky bottom-0 mt-4 flex flex-wrap items-center justify-end gap-3 bg-pitch py-4">
            {pending > 0 ? <p className="mr-auto text-[15px] text-card-yellow">{pending === 1 ? "Falta 1 partido" : `Faltan ${pending} partidos`} de la fase anterior. Se confirma cuando estén todos.</p> : null}
            {rebuilding ? <Button variant="ghost" size="lg" disabled={busy} onClick={onCancel}>Cancelar</Button> : null}
            <Button size="lg" disabled={busy || pending > 0 || plataMissing} onClick={() => setConfirming(true)}>
              {busy ? <Loader2 className="animate-spin" aria-hidden /> : null} Confirmar llave
            </Button>
          </div>
        </>
      ) : null}

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Confirmar la llave"
        message={`${openTie ? "Hay un empate sin definir: si seguís, esos equipos quedan por orden alfabético. " : ""}${rebuilding ? "Se borra la llave anterior, que no tiene resultados, con sus horarios, y se arma esta." : "Se crean los partidos de la primera ronda. Podés volver a armarla hasta que cargues el primer resultado."}`}
        confirmLabel="Confirmar"
        loading={busy}
        onConfirm={() => void confirm()}
      />
    </div>
  );
}

/** Los cruces de la primera ronda de una llave: tocar dos equipos los intercambia. */
function SlotPairs({ title, slots, busy, onChange }: { title: string | null; slots: BracketProposalSlot[]; busy: boolean; onChange: (slots: BracketProposalSlot[]) => void }) {
  const [selected, setSelected] = useState<number | null>(null);
  return (
    <div className="mt-6">
      <h2 className="chalk-rule">{title ? `${title} · ` : ""}{bracketRoundName(slots.length / 2)}</h2>
      <ol className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2">
        {Array.from({ length: slots.length / 2 }, (_, k) => (
          <li key={k} className="overflow-hidden rounded-md border border-chalk-line">
            {[2 * k, 2 * k + 1].map((i) => (
              <button
                key={i}
                type="button"
                disabled={busy}
                aria-pressed={selected === i}
                onClick={() => {
                  if (selected !== null && selected !== i) onChange(swapBracketSlots(slots, selected, i));
                  setSelected(selected === null ? i : null);
                }}
                className={cn("flex min-h-11 w-full items-center gap-3 px-3 text-left first:border-b first:border-chalk-line", selected === i ? "bg-go/15" : "hover:bg-slate")}
              >
                <span className="w-16 shrink-0 text-sm text-chalk-faint">{slots[i]?.label}</span>
                <span className={cn("min-w-0 flex-1 truncate", slots[i] ? "font-medium" : "text-chalk-faint")}>{slots[i]?.team_name ?? "Pasa directo"}</span>
                {selected === i ? <ArrowLeftRight className="size-4 text-go" aria-hidden /> : null}
              </button>
            ))}
          </li>
        ))}
      </ol>
    </div>
  );
}
