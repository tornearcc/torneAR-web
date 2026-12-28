"use client";

import { useRef, useState } from "react";
import { ImageUp, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Shield } from "@/components/organizer/Shield";
import { Button } from "@/components/ui/button";
import { shieldFromFile } from "@/lib/torneos/image";
import { SHIELD_PRESETS } from "@/lib/torneos/shield-presets";
import { uploadTournamentShield } from "@/lib/torneos/tournaments-api";
import { cn } from "@/lib/utils";

/** Escudo de un equipo o de un torneo: subir una imagen o elegir uno prediseñado. */
export function ShieldPicker({ value, name, disabled, onChange, onBusy }: { value: string | null; name: string; disabled?: boolean; onChange: (url: string) => void; onBusy?: (busy: boolean) => void }) {
  const [uploading, setUploading] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  const upload = async (picked: File | undefined) => {
    if (!picked) return;
    setUploading(true);
    onBusy?.(true);
    try {
      const { base64, mimeType } = await shieldFromFile(picked);
      const r = await uploadTournamentShield(base64, mimeType);
      if (r.error !== null) toast.error(r.error);
      else onChange(r.data);
    } catch (e) {
      console.warn("No se pudo leer la imagen", e);
      toast.error("No se pudo leer esa imagen. Probá con un PNG o un JPG.");
    }
    setUploading(false);
    onBusy?.(false);
    if (file.current) file.current.value = "";
  };

  return (
    <>
      <div className="flex items-center gap-4">
        <Shield url={value} name={name || "?"} size={72} />
        <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label="Subir un escudo" tabIndex={-1} onChange={(e) => void upload(e.target.files?.[0])} />
        <Button type="button" variant="outline" size="lg" disabled={disabled || uploading} onClick={() => file.current?.click()}>
          {uploading ? <Loader2 className="animate-spin" aria-hidden /> : <ImageUp aria-hidden />} Subir una imagen
        </Button>
      </div>
      <fieldset disabled={disabled}>
        <legend className="mb-2 text-sm text-chalk-dim">O elegí uno de estos</legend>
        <div className="flex flex-wrap gap-2">
          {SHIELD_PRESETS.map((path, i) => (
            <button
              key={path}
              type="button"
              aria-label={`Escudo ${i + 1}`}
              aria-pressed={value === path}
              onClick={() => onChange(path)}
              className={cn("rounded-full outline-2 outline-offset-2 focus-visible:outline-solid", value === path ? "outline-solid outline-go" : "outline-transparent focus-visible:outline-chalk")}
            >
              <Shield url={path} name="" size={48} />
            </button>
          ))}
        </div>
      </fieldset>
    </>
  );
}
