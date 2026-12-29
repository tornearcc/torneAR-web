"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { FIELD } from "@/components/organizer/field";
import { usePanel } from "@/components/organizer/panel-context";
import { useDiscardGuard } from "@/components/organizer/use-discard-guard";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { fromLocalInputs, toLocalInputs } from "@/lib/torneos/panel-logic";
import { isMatchClosed, type FixtureRound } from "@/lib/torneos/tournament-helpers";
import { getTournamentMatch, updateTournamentMatch } from "@/lib/torneos/tournaments-api";

/** La cancha del partido no está entre las del torneo: se deja como está. */
const KEEP = "misma";

interface Row {
  date: string;
  time: string;
  venue: string;
}

/** Día, hora y cancha de todos los partidos sin jugar de una fecha. */
export function ScheduleDialog({ round, onClose }: { round: FixtureRound; onClose: () => void }) {
  const { detail, reload } = usePanel();
  const venues = detail.tournament.venues;
  // Foto del momento en que se abrió: una recarga de fondo no pisa lo que se escribe.
  const [matches] = useState(() => round.matches.filter((m) => !isMatchClosed(m.status)));
  const [initial] = useState<Record<string, Row>>(() =>
    Object.fromEntries(
      matches.map((m) => [
        m.match_id,
        { ...toLocalInputs(m.scheduled_at), venue: m.venue_name ? (venues.find((v) => v.name === m.venue_name)?.id ?? KEEP) : "" },
      ]),
    ),
  );
  const [rows, setRows] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const set = (id: string, patch: Partial<Row>) => setRows((all) => ({ ...all, [id]: { ...all[id], ...patch } }));
  const changed = matches.filter((m) => {
    const a = initial[m.match_id];
    const b = rows[m.match_id];
    return !done.includes(m.match_id) && (a.date !== b.date || a.time !== b.time || a.venue !== b.venue);
  });

  const { requestClose, discardDialog } = useDiscardGuard(changed.length > 0, onClose);

  const copyFirst = () => {
    const first = rows[matches[0].match_id];
    setRows((all) =>
      Object.fromEntries(
        Object.entries(all).map(([id, r]) => [id, { ...r, date: first.date, venue: first.venue === KEEP ? r.venue : first.venue }]),
      ),
    );
  };

  const save = async () => {
    setSaving(true);
    const failed: Record<string, string> = {};
    const ok: string[] = [];
    for (const m of changed) {
      const row = rows[m.match_id];
      const at = fromLocalInputs(row.date, row.time);
      if (at === undefined) {
        failed[m.match_id] = row.date ? "Falta la hora." : "Falta el día.";
        continue;
      }
      let venueId: string | null = row.venue || null;
      if (row.venue === KEEP) {
        const d = await getTournamentMatch(m.match_id);
        if (d.error !== null) {
          failed[m.match_id] = d.error;
          continue;
        }
        venueId = d.data.match.venue_id;
      }
      const r = await updateTournamentMatch(m.match_id, at, venueId, m.match_type);
      if (r.error !== null) failed[m.match_id] = r.error;
      else ok.push(m.match_id);
    }
    setErrors(failed);
    setDone((d) => [...d, ...ok]);
    if (ok.length > 0) {
      await reload();
      toast.success(ok.length === 1 ? "Horario guardado." : `${ok.length} horarios guardados.`);
    }
    setSaving(false);
    if (Object.keys(failed).length === 0) onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !saving && requestClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="text-xl">Horarios y canchas · {round.name}</DialogTitle>
          <DialogDescription>Al guardar, a los jugadores con cuenta de cada partido que cambies les llega un aviso.</DialogDescription>
        </DialogHeader>
        <ul className="border-t border-chalk-line">
          {matches.map((m, i) => {
            const row = rows[m.match_id];
            const label = `${m.team_a_name} vs. ${m.team_b_name}`;
            return (
              <li key={m.match_id} className="border-b border-chalk-line py-3">
                <div className="grid items-center gap-2 md:grid-cols-[minmax(0,1fr)_9.5rem_8.5rem_12rem]">
                  <p className="font-medium leading-tight">{label}</p>
                  <input type="date" aria-label={`Día de ${label}`} value={row.date} onChange={(e) => set(m.match_id, { date: e.target.value })} className={FIELD} />
                  <input type="time" step={300} aria-label={`Hora de ${label}`} value={row.time} onChange={(e) => set(m.match_id, { time: e.target.value })} className={FIELD} />
                  <select aria-label={`Cancha de ${label}`} value={row.venue} onChange={(e) => set(m.match_id, { venue: e.target.value })} className={FIELD}>
                    <option value="">Sin cancha</option>
                    {initial[m.match_id].venue === KEEP ? <option value={KEEP}>{m.venue_name}</option> : null}
                    {venues.map((v) => (
                      <option key={v.id} value={v.id}>{v.name}</option>
                    ))}
                  </select>
                </div>
                {errors[m.match_id] ? <p role="alert" className="mt-1.5 text-sm text-card-red">{errors[m.match_id]}</p> : null}
                {i === 0 && matches.length > 1 ? (
                  <button type="button" onClick={copyFirst} className="mt-2 text-sm font-medium text-go underline-offset-4 hover:underline">
                    Usar este día y esta cancha en todos
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
        <DialogFooter>
          <Button variant="ghost" onClick={requestClose} disabled={saving}>Cancelar</Button>
          <Button onClick={() => void save()} disabled={saving || changed.length === 0}>
            {saving ? <Loader2 className="animate-spin" aria-hidden /> : null}
            {changed.length > 1 ? `Guardar ${changed.length} partidos` : "Guardar y avisar"}
          </Button>
        </DialogFooter>
        {discardDialog}
      </DialogContent>
    </Dialog>
  );
}
