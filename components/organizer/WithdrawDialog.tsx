"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { FIELD } from "@/components/organizer/field";
import { usePanel } from "@/components/organizer/panel-context";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { isMatchClosed } from "@/lib/torneos/tournament-helpers";
import { expelTournamentTeam, withdrawTournamentEntry, type WithdrawMode } from "@/lib/torneos/tournaments-api";
import { cn } from "@/lib/utils";

type Choice = WithdrawMode | "EXPULSAR";

const OPTIONS: { value: Choice; title: string; detail: string }[] = [
  { value: "ANULAR", title: "Anular sus partidos", detail: "Los que le quedan no se juegan. En la llave pasa el rival." },
  { value: "PERDER", title: "Dárselos por perdidos", detail: "Cada rival suma el WO." },
  { value: "REEMPLAZAR", title: "Lo reemplaza otro equipo", detail: "El nuevo toma su zona y sus partidos pendientes." },
  { value: "EXPULSAR", title: "Expulsarlo", detail: "Pierde los pendientes y queda registrado en Sanciones." },
];

export function WithdrawDialog({ entryId, teamId, teamName, onClose, onDone }: { entryId: string; teamId: string; teamName: string; onClose: () => void; onDone: () => Promise<void> }) {
  const { entries, fixture } = usePanel();
  const [choice, setChoice] = useState<Choice>("ANULAR");
  const [replacement, setReplacement] = useState("");
  const [reason, setReason] = useState("");
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);

  const pending = fixture.filter((m) => (m.team_a_id === teamId || m.team_b_id === teamId) && !isMatchClosed(m.status)).length;
  const playing = new Set(fixture.flatMap((m) => [m.team_a_id, m.team_b_id]));
  const candidates = entries.filter((e) => e.status === "ACEPTADO" && e.entry_id !== entryId && !playing.has(e.team_id));

  const submit = async () => {
    setBusy(true);
    const why = reason.trim();
    const r =
      choice === "EXPULSAR"
        ? await expelTournamentTeam(entryId, why)
        : await withdrawTournamentEntry(entryId, choice, choice === "REEMPLAZAR" ? replacement : undefined, why || undefined);
    if (r.error !== null) {
      toast.error(r.error);
      setBusy(false);
      return;
    }
    await onDone();
    toast.success(choice === "EXPULSAR" ? `${teamName} quedó expulsado.` : `${teamName} quedó dado de baja.`);
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl">Dar de baja a {teamName}</DialogTitle>
          <DialogDescription>
            {pending === 0 ? "No le quedan partidos por jugar." : pending === 1 ? "Le queda 1 partido por jugar." : `Le quedan ${pending} partidos por jugar.`} Lo que ya jugó sigue contando para sus rivales.
          </DialogDescription>
        </DialogHeader>
        <fieldset disabled={busy}>
          <legend className="mb-1 text-sm text-chalk-dim">¿Qué pasa con sus partidos?</legend>
          {OPTIONS.map((o) => (
            <label key={o.value} className="flex cursor-pointer items-start gap-3 border-b border-chalk-line py-2.5">
              <input type="radio" name="baja" checked={choice === o.value} onChange={() => { setChoice(o.value); setSure(false); }} className="mt-1 size-4 accent-go" />
              <span>
                <span className="block font-medium">{o.title}</span>
                <span className="text-sm text-chalk-dim">{o.detail}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {choice === "REEMPLAZAR" ? (
          candidates.length === 0 ? (
            <p className="text-sm text-card-yellow">Primero sumá al equipo nuevo en Equipos. Tiene que estar aceptado y sin partidos.</p>
          ) : (
            <label className="text-sm text-chalk-dim">
              Equipo que lo reemplaza
              <select value={replacement} onChange={(e) => setReplacement(e.target.value)} className={cn(FIELD, "mt-1.5")}>
                <option value="">Elegí un equipo</option>
                {candidates.map((c) => <option key={c.entry_id} value={c.entry_id}>{c.team_name}</option>)}
              </select>
            </label>
          )
        ) : null}
        <label className="text-sm text-chalk-dim">
          Motivo (opcional)
          <input value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} className={cn(FIELD, "mt-1.5")} />
        </label>
        <label className="flex cursor-pointer items-center gap-3 text-[15px]">
          <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} className="size-4 accent-go" />
          Entiendo que sale de la tabla y no se puede deshacer
        </label>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={busy}>Cancelar</Button>
          <Button
            onClick={() => void submit()}
            disabled={busy || !sure || (choice === "REEMPLAZAR" && !replacement)}
            className="bg-danger-error-container text-danger-on-error-container hover:bg-danger-error-container/85"
          >
            {busy ? <Loader2 className="animate-spin" aria-hidden /> : null} {choice === "EXPULSAR" ? "Expulsar" : "Dar de baja"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
