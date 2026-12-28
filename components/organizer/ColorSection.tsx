"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { usePanel } from "@/components/organizer/panel-context";
import { Button } from "@/components/ui/button";
import { shieldColors } from "@/lib/torneos/shield";
import { DEFAULT_ACCENT } from "@/lib/torneos/theme";
import { updateTournament } from "@/lib/torneos/tournaments-api";
import { cn } from "@/lib/utils";

/** El color del panel: los del escudo, el verde de TorneAR o uno propio. Se ve antes de guardarlo. */
export function ColorSection() {
  const { detail, reload, previewAccent } = usePanel();
  const t = detail.tournament;
  const saved = t.accent_color ?? DEFAULT_ACCENT;
  const [picked, setPicked] = useState<string | null>(null);
  const [found, setFound] = useState<{ url: string | null; colors: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const value = picked ?? saved;
  const colors = found?.url === t.shield_url ? found.colors : [];

  useEffect(() => {
    let alive = true;
    void shieldColors(t.shield_url).then((c) => alive && setFound({ url: t.shield_url, colors: c }));
    return () => {
      alive = false;
    };
  }, [t.shield_url]);

  // Al salir sin guardar vuelve el color guardado.
  useEffect(() => () => previewAccent(null), [previewAccent]);

  const pick = (color: string | null) => {
    setPicked(color);
    previewAccent(color);
  };

  const save = async () => {
    setBusy(true);
    const r = await updateTournament(t.id, { accent_color: value === DEFAULT_ACCENT ? null : value });
    if (r.error !== null) toast.error(r.error);
    else {
      await reload();
      pick(null);
      toast.success("Color guardado.");
    }
    setBusy(false);
  };

  const swatch = (color: string, label: string) => (
    <button
      key={color}
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={value === color}
      disabled={busy}
      onClick={() => pick(color)}
      className={cn("size-11 rounded-full border border-chalk-line outline-2 outline-offset-2 focus-visible:outline-solid", value === color ? "outline-solid outline-chalk" : "outline-transparent focus-visible:outline-chalk")}
      style={{ background: color }}
    />
  );

  return (
    <section>
      <h2 className="chalk-rule">Color</h2>
      <p className="mt-4 max-w-prose text-[15px] text-chalk-dim">Tiñe este panel y las placas para Instagram. La app sigue igual. Si es muy oscuro, se aclara un poco para que se lea.</p>
      <div className="mt-4 flex flex-wrap items-end gap-x-8 gap-y-4">
        {colors.length > 0 ? (
          <div>
            <p className="mb-2 text-sm text-chalk-dim">Del escudo</p>
            <div className="flex gap-3">{colors.map((c, i) => swatch(c, `Color ${i + 1} del escudo`))}</div>
          </div>
        ) : null}
        <div>
          <p className="mb-2 text-sm text-chalk-dim">TorneAR</p>
          <div className="flex">{swatch(DEFAULT_ACCENT, "Verde de TorneAR")}</div>
        </div>
        <label className="text-sm text-chalk-dim">
          <span className="mb-2 block">Otro</span>
          <input type="color" value={value} disabled={busy} onChange={(e) => pick(e.target.value.toLowerCase())} className="block h-11 w-20 cursor-pointer rounded-md border border-chalk-line bg-pitch-deep p-1" />
        </label>
      </div>
      <div className="mt-5 flex gap-2">
        <Button size="lg" disabled={busy || value === saved} onClick={() => void save()}>{busy ? <Loader2 className="animate-spin" aria-hidden /> : null} Guardar el color</Button>
        {value !== saved ? <Button size="lg" variant="ghost" disabled={busy} onClick={() => pick(null)}>Descartar</Button> : null}
      </div>
    </section>
  );
}
