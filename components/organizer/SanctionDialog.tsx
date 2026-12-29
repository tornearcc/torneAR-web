"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { FIELD } from "@/components/organizer/field";
import { usePanel } from "@/components/organizer/panel-context";
import { useDiscardGuard } from "@/components/organizer/use-discard-guard";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { addTournamentSanction, getEntryPlayers, setAutoSanctionMatches, type DivisionSanctionRow, type EntryPlayerRow } from "@/lib/torneos/tournaments-api";
import { cn } from "@/lib/utils";

export type SanctionKind = "SUSPENSION" | "PUNTOS";

const LABEL = "text-sm text-chalk-dim";

/** Suspender a un jugador o quitarle puntos a un equipo. */
export function SanctionDialog({ kind, onClose }: { kind: SanctionKind; onClose: () => void }) {
  const { division, entries, reload } = usePanel();
  const [entryId, setEntryId] = useState("");
  const [players, setPlayers] = useState<{ entryId: string; rows: EntryPlayerRow[] } | null>(null);
  const [playerId, setPlayerId] = useState("");
  const [amount, setAmount] = useState(kind === "PUNTOS" ? "3" : "1");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const suspending = kind === "SUSPENSION";
  const max = suspending ? 20 : 30;
  const n = Number(amount);
  const validAmount = /^\d+$/.test(amount) && n >= 1 && n <= max;
  const teams = entries.filter((e) => e.status === "ACEPTADO").sort((a, b) => a.team_name.localeCompare(b.team_name, "es"));
  const team = teams.find((e) => e.entry_id === entryId);
  const rows = players?.entryId === entryId ? players.rows : null;

  const { requestClose, discardDialog } = useDiscardGuard(entryId !== "" || reason.trim() !== "", onClose);

  const pickTeam = async (id: string) => {
    setEntryId(id);
    setPlayerId("");
    if (!suspending || !id) return;
    const r = await getEntryPlayers(id);
    if (r.error !== null) toast.error(r.error);
    setPlayers({ entryId: id, rows: r.data ?? [] });
  };

  const save = async () => {
    if (!division || !team) return;
    setBusy(true);
    const r = await addTournamentSanction({
      divisionId: division.id,
      kind,
      teamId: team.team_id,
      playerId: suspending ? playerId : undefined,
      matches: suspending ? n : undefined,
      points: suspending ? undefined : n,
      reason: reason.trim() || undefined,
    });
    if (r.error !== null) {
      toast.error(r.error);
      setBusy(false);
      return;
    }
    await reload();
    toast.success("Sanción guardada.");
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && requestClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl">{suspending ? "Suspender a un jugador" : "Quitar puntos a un equipo"}</DialogTitle>
          <DialogDescription>{suspending ? "Va a figurar marcado al cargar el resultado y en la planilla." : "La tabla se recalcula al guardar."}</DialogDescription>
        </DialogHeader>
        <label className={LABEL}>
          Equipo
          <select value={entryId} onChange={(e) => void pickTeam(e.target.value)} className={cn(FIELD, "mt-1.5")}>
            <option value="">Elegí un equipo</option>
            {teams.map((e) => <option key={e.entry_id} value={e.entry_id}>{e.team_name}</option>)}
          </select>
        </label>
        {suspending ? (
          <label className={LABEL}>
            Jugador
            <select value={playerId} disabled={!rows?.length} onChange={(e) => setPlayerId(e.target.value)} className={cn(FIELD, "mt-1.5")}>
              <option value="">{!entryId ? "Primero elegí el equipo" : !rows ? "Cargando…" : rows.length === 0 ? "Este equipo no tiene jugadores cargados" : "Elegí un jugador"}</option>
              {(rows ?? []).map((p) => <option key={p.player_id} value={p.player_id}>{p.display_name}</option>)}
            </select>
          </label>
        ) : null}
        <label className={LABEL}>
          {suspending ? "Fechas" : "Puntos"}
          <input type="number" min={1} max={max} value={amount} onChange={(e) => setAmount(e.target.value)} className={cn(FIELD, "mt-1.5 w-24")} />
        </label>
        <label className={LABEL}>
          Motivo (opcional)
          <input value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} className={cn(FIELD, "mt-1.5")} />
        </label>
        <DialogFooter>
          <Button variant="ghost" onClick={requestClose} disabled={busy}>Cancelar</Button>
          <Button onClick={() => void save()} disabled={busy || !validAmount || !team || (suspending && !playerId)}>
            {busy ? <Loader2 className="animate-spin" aria-hidden /> : null} Guardar sanción
          </Button>
        </DialogFooter>
        {discardDialog}
      </DialogContent>
    </Dialog>
  );
}

/** Cambiar las fechas de una suspensión por tarjetas. */
export function AdjustSanctionDialog({ sanction, onClose }: { sanction: DivisionSanctionRow; onClose: () => void }) {
  const { reload } = usePanel();
  const current = sanction.matches ?? 1;
  const [value, setValue] = useState(current);
  const [busy, setBusy] = useState(false);
  const options = [...new Set([0, 1, 2, 3, 4, 5, current])].sort((a, b) => a - b);

  const save = async () => {
    setBusy(true);
    const r = await setAutoSanctionMatches(sanction.id, value);
    if (r.error !== null) {
      toast.error(r.error);
      setBusy(false);
      return;
    }
    await reload();
    toast.success(value === 0 ? "Sanción levantada." : "Fechas actualizadas.");
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl">Fechas para {sanction.player_name ?? sanction.team_name}</DialogTitle>
          <DialogDescription>{sanction.reason ?? "Sanción por tarjetas"}. El cambio se mantiene aunque después se corrija el partido.</DialogDescription>
        </DialogHeader>
        <label className={LABEL}>
          Cuántas fechas cumple
          <select value={value} onChange={(e) => setValue(Number(e.target.value))} className={cn(FIELD, "mt-1.5")}>
            {options.map((o) => <option key={o} value={o}>{o === 0 ? "Sin sanción" : o === 1 ? "1 fecha" : `${o} fechas`}</option>)}
          </select>
        </label>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={busy}>Cancelar</Button>
          <Button onClick={() => void save()} disabled={busy || value === current}>
            {busy ? <Loader2 className="animate-spin" aria-hidden /> : null} Guardar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
