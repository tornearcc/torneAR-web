"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { FIELD } from "@/components/organizer/field";
import { ShieldPicker } from "@/components/organizer/ShieldPicker";
import { useDiscardGuard } from "@/components/organizer/use-discard-guard";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { TournamentEntryDetail } from "@/lib/torneos/schemas";
import { updateTournamentTeam } from "@/lib/torneos/tournaments-api";
import { cn } from "@/lib/utils";

/** Nombre y escudo de un equipo que todavía no tiene capitán en TorneAR. */
export function TeamIdentityDialog({ entry, onClose, onSaved }: { entry: TournamentEntryDetail; onClose: () => void; onSaved: () => Promise<void> }) {
  const [name, setName] = useState(entry.team.name);
  const [shield, setShield] = useState(entry.team.shield_url);
  const [busy, setBusy] = useState(false);

  const { requestClose, discardDialog } = useDiscardGuard(name !== entry.team.name || shield !== entry.team.shield_url, onClose);

  const save = async () => {
    setBusy(true);
    const r = await updateTournamentTeam(entry.entry_id, name.trim(), shield);
    if (r.error !== null) {
      toast.error(r.error);
      setBusy(false);
      return;
    }
    await onSaved();
    toast.success("Equipo actualizado.");
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && requestClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl">Nombre y escudo</DialogTitle>
          <DialogDescription>Los podés cambiar hasta que el capitán reclame el equipo.</DialogDescription>
        </DialogHeader>
        <label className="text-sm text-chalk-dim">
          Nombre
          <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} className={cn(FIELD, "mt-1.5")} />
        </label>
        <ShieldPicker value={shield} name={name} disabled={busy} onChange={setShield} onBusy={setBusy} />
        <DialogFooter>
          <Button variant="ghost" onClick={requestClose} disabled={busy}>Cancelar</Button>
          <Button onClick={() => void save()} disabled={busy || name.trim().length < 2}>
            {busy ? <Loader2 className="animate-spin" aria-hidden /> : null} Guardar
          </Button>
        </DialogFooter>
        {discardDialog}
      </DialogContent>
    </Dialog>
  );
}
