"use client";

import { useRef, useState } from "react";
import { ImageUp, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { FIELD } from "@/components/organizer/field";
import { Shield } from "@/components/organizer/Shield";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { shieldFromFile } from "@/lib/torneos/image";
import type { TournamentEntryDetail } from "@/lib/torneos/schemas";
import { SHIELD_PRESETS } from "@/lib/torneos/shield-presets";
import { updateTournamentTeam, uploadTournamentShield } from "@/lib/torneos/tournaments-api";
import { cn } from "@/lib/utils";

/** Nombre y escudo de un equipo que todavía no tiene capitán en TorneAR. */
export function TeamIdentityDialog({ entry, onClose, onSaved }: { entry: TournamentEntryDetail; onClose: () => void; onSaved: () => Promise<void> }) {
  const [name, setName] = useState(entry.team.name);
  const [shield, setShield] = useState(entry.team.shield_url);
  const [busy, setBusy] = useState<"subir" | "guardar" | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const upload = async (picked: File | undefined) => {
    if (!picked) return;
    setBusy("subir");
    try {
      const { base64, mimeType } = await shieldFromFile(picked);
      const r = await uploadTournamentShield(base64, mimeType);
      if (r.error !== null) toast.error(r.error);
      else setShield(r.data);
    } catch (e) {
      console.warn("No se pudo leer la imagen", e);
      toast.error("No se pudo leer esa imagen. Probá con un PNG o un JPG.");
    }
    setBusy(null);
    if (file.current) file.current.value = "";
  };

  const save = async () => {
    setBusy("guardar");
    const r = await updateTournamentTeam(entry.entry_id, name.trim(), shield);
    if (r.error !== null) {
      toast.error(r.error);
      setBusy(null);
      return;
    }
    await onSaved();
    toast.success("Equipo actualizado.");
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl">Nombre y escudo</DialogTitle>
          <DialogDescription>Los podés cambiar hasta que el capitán reclame el equipo.</DialogDescription>
        </DialogHeader>
        <label className="text-sm text-chalk-dim">
          Nombre
          <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} className={cn(FIELD, "mt-1.5")} />
        </label>
        <div className="flex items-center gap-4">
          <Shield url={shield} name={name || "?"} size={72} />
          <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label="Subir un escudo" tabIndex={-1} onChange={(e) => void upload(e.target.files?.[0])} />
          <Button variant="outline" size="lg" disabled={busy !== null} onClick={() => file.current?.click()}>
            {busy === "subir" ? <Loader2 className="animate-spin" aria-hidden /> : <ImageUp aria-hidden />} Subir una imagen
          </Button>
        </div>
        <fieldset>
          <legend className="mb-2 text-sm text-chalk-dim">O elegí uno de estos</legend>
          <div className="flex flex-wrap gap-2">
            {SHIELD_PRESETS.map((path, i) => (
              <button
                key={path}
                type="button"
                aria-label={`Escudo ${i + 1}`}
                aria-pressed={shield === path}
                onClick={() => setShield(path)}
                className={cn("rounded-full outline-2 outline-offset-2 focus-visible:outline-solid", shield === path ? "outline-solid outline-go" : "outline-transparent focus-visible:outline-chalk")}
              >
                <Shield url={path} name="" size={48} />
              </button>
            ))}
          </div>
        </fieldset>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={busy !== null}>Cancelar</Button>
          <Button onClick={() => void save()} disabled={busy !== null || name.trim().length < 2}>
            {busy === "guardar" ? <Loader2 className="animate-spin" aria-hidden /> : null} Guardar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
