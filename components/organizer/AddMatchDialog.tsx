"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { FIELD } from "@/components/organizer/field";
import { Field } from "@/components/organizer/form";
import { usePanel } from "@/components/organizer/panel-context";
import { useDiscardGuard } from "@/components/organizer/use-discard-guard";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { fromLocalInputs, roundIdForZone } from "@/lib/torneos/panel-logic";
import type { FixtureRound } from "@/lib/torneos/tournament-helpers";
import { createTournamentMatch, createTournamentRound } from "@/lib/torneos/tournaments-api";

const NEW = "nueva";

/** Un partido suelto, en una fecha que ya existe o en una nueva. */
export function AddMatchDialog({ rounds, current, onClose, onAdded }: { rounds: FixtureRound[]; current: string | null; onClose: () => void; onAdded: (roundId: string) => Promise<void> }) {
  const { detail, division, entries, fixture } = usePanel();
  const venues = detail.tournament.venues;
  const stage = division?.stages.find((s) => s.kind === "LIGA");
  const teams = entries.filter((e) => e.status === "ACEPTADO").sort((a, b) => a.team_name.localeCompare(b.team_name, "es"));
  const [round, setRound] = useState(current ?? NEW);
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [venue, setVenue] = useState(venues.length === 1 ? venues[0].id : "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Si el partido falla después de crear la fecha, el reintento usa la misma.
  const [created, setCreated] = useState<string | null>(null);

  const already = a && b ? fixture.find((m) => m.stage_kind === "LIGA" && [m.team_a_id, m.team_b_id].includes(a) && [m.team_a_id, m.team_b_id].includes(b)) : undefined;

  const { requestClose, discardDialog } = useDiscardGuard(!!(a || b || date || time), onClose);

  const save = async () => {
    const at = fromLocalInputs(date, time);
    if (at === undefined) return setError(date ? "Falta la hora." : "Falta el día.");
    if (!stage) return;
    setError(null);
    setBusy(true);
    const zone = teams.find((t) => t.team_id === a)?.group_label ?? null;
    const picked = rounds.find((r) => r.roundId === round);
    let roundId = picked ? roundIdForZone(picked, zone) : created;
    if (!roundId) {
      const r = await createTournamentRound(stage.id, undefined, zone ?? undefined);
      if (r.error !== null) {
        setError(r.error);
        setBusy(false);
        return;
      }
      roundId = r.data;
      setCreated(r.data);
    }
    const r = await createTournamentMatch(roundId, a, b, at ?? undefined, venue || undefined);
    if (r.error !== null) {
      setError(r.error);
      setBusy(false);
      return;
    }
    await onAdded(picked ? picked.roundId : roundId);
    toast.success("Partido sumado.");
    onClose();
  };

  const team = (label: string, value: string, onChange: (v: string) => void, other: string) => (
    <Field label={label}>
      <select value={value} onChange={(e) => onChange(e.target.value)} className={FIELD}>
        <option value="">Elegí un equipo</option>
        {teams.filter((t) => t.team_id !== other).map((t) => <option key={t.team_id} value={t.team_id}>{t.team_name}</option>)}
      </select>
    </Field>
  );

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && requestClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl">Sumar un partido</DialogTitle>
          <DialogDescription>El horario se puede dejar para después.</DialogDescription>
        </DialogHeader>
        <Field label="Fecha">
          <select value={round} onChange={(e) => setRound(e.target.value)} className={FIELD}>
            {rounds.map((r) => <option key={r.roundId} value={r.roundId}>{r.name}</option>)}
            <option value={NEW}>Una fecha nueva</option>
          </select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          {team("Local", a, setA, b)}
          {team("Visitante", b, setB, a)}
          <Field label="Día"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={FIELD} /></Field>
          <Field label="Hora"><input type="time" step={300} value={time} onChange={(e) => setTime(e.target.value)} className={FIELD} /></Field>
        </div>
        <Field label="Cancha">
          <select value={venue} onChange={(e) => setVenue(e.target.value)} className={FIELD}>
            <option value="">Sin cancha</option>
            {venues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
        </Field>
        {already ? <p className="text-sm text-card-yellow">Ojo: ya se enfrentan en {already.round_name}.</p> : null}
        {error ? <p role="alert" className="text-sm text-card-red">{error}</p> : null}
        <DialogFooter>
          <Button variant="ghost" disabled={busy} onClick={requestClose}>Cancelar</Button>
          <Button disabled={busy || !a || !b} onClick={() => void save()}>{busy ? <Loader2 className="animate-spin" aria-hidden /> : null} Sumar partido</Button>
        </DialogFooter>
        {discardDialog}
      </DialogContent>
    </Dialog>
  );
}
