"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Copy, Download } from "lucide-react";
import { toast } from "sonner";
import { standingsByZone } from "@/components/organizer/StandingsTable";
import { usePanel } from "@/components/organizer/panel-context";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { trackOrganizer } from "@/lib/organizer-usage";
import { downloadUrl } from "@/lib/torneos/print";
import { CARD_SIZE, drawCard, roundCard, standingsCard, type CardContent, type CardFormat } from "@/lib/torneos/round-card";
import type { FixtureRound } from "@/lib/torneos/tournament-helpers";
import { cn } from "@/lib/utils";

const slug = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Placa de la fecha o de la tabla, lista para subir a Instagram. */
export function RoundCardDialog({ round, onClose }: { round: FixtureRound | null; onClose: () => void }) {
  const { detail, division, standings } = usePanel();
  const { name, shield_url: shieldUrl, accent_color: accent } = detail.tournament;
  const canvas = useRef<HTMLCanvasElement>(null);
  const [format, setFormat] = useState<CardFormat>("post");
  const [picked, setPicked] = useState(0);
  const [drawn, setDrawn] = useState<string | null>(null);

  const options = useMemo(() => {
    const league = division?.stages.find((s) => s.kind === "LIGA");
    const qualify = league?.qualify_per_group ?? null;
    const plata = league?.plata_per_group ?? null;
    const list: { label: string; content: CardContent }[] = round ? [{ label: round.name, content: roundCard(round) }] : [];
    for (const { zone, rows } of standingsByZone(standings)) {
      list.push({ label: zone ? `Tabla zona ${zone}` : "Tabla", content: standingsCard(rows, zone, qualify, plata) });
    }
    return list;
  }, [round, standings, division]);

  const option = options[picked] ?? options[0];
  const current = `${format}|${picked}`;

  useEffect(() => {
    // Se dibuja aparte y se copia al final: cambiar rápido de opción no mezcla dos placas.
    let alive = true;
    const draft = document.createElement("canvas");
    drawCard(draft, { tournament: name, tournamentShield: shieldUrl, accent, format, content: option.content })
      .then(() => {
        const target = canvas.current;
        if (!alive || !target) return;
        target.width = draft.width;
        target.height = draft.height;
        target.getContext("2d")?.drawImage(draft, 0, 0);
        setDrawn(`${format}|${picked}`);
      })
      .catch((e) => {
        console.error("No se pudo dibujar la placa", e);
        if (alive) toast.error("No se pudo armar la placa. Probá de nuevo.");
      });
    return () => {
      alive = false;
    };
  }, [name, shieldUrl, accent, format, picked, option]);

  const blob = () =>
    new Promise<Blob>((resolve, reject) => canvas.current?.toBlob((b) => (b ? resolve(b) : reject(new Error("vacía"))), "image/png"));

  const download = async () => {
    try {
      const url = URL.createObjectURL(await blob());
      downloadUrl(url, `${slug(name)}-${slug(option.label)}${format === "historia" ? "-historia" : ""}.png`);
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      trackOrganizer("placa", detail.tournament.id);
    } catch {
      toast.error("No se pudo descargar la placa.");
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob() })]);
      trackOrganizer("placa", detail.tournament.id);
      toast.success("Imagen copiada: pegala en WhatsApp Web o donde quieras.");
    } catch {
      toast.error("Este navegador no deja copiar imágenes. Descargala.");
    }
  };

  const { w, h } = CARD_SIZE[format];
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[94dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="text-xl">Placa para Instagram</DialogTitle>
          <DialogDescription>Si la fecha no se jugó salen los horarios; si se jugó, los resultados.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_15rem]">
          <canvas
            ref={canvas}
            role="img"
            aria-label={`Placa: ${option.label}`}
            data-ready={drawn === current}
            className={cn("mx-auto h-auto max-h-[70dvh] w-auto max-w-full rounded-md bg-pitch-deep transition-opacity", drawn !== current && "opacity-50")}
            style={{ aspectRatio: `${w} / ${h}` }}
          />
          <div className="flex flex-col gap-6">
            <Choice legend="Qué mostrar" value={picked} options={options.map((o, i) => ({ value: i, label: o.label }))} onChange={setPicked} />
            <Choice
              legend="Medida"
              value={format}
              options={[{ value: "post" as const, label: "Publicación (4:5)" }, { value: "historia" as const, label: "Historia (9:16)" }]}
              onChange={setFormat}
            />
            <div className="flex flex-col gap-2 md:mt-auto">
              <Button size="lg" disabled={drawn !== current} onClick={() => void download()}><Download aria-hidden /> Descargar</Button>
              <Button variant="outline" disabled={drawn !== current} onClick={() => void copy()}><Copy aria-hidden /> Copiar imagen</Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Choice<T extends string | number>({ legend, value, options, onChange }: { legend: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm text-chalk-dim">{legend}</legend>
      {options.map((o) => (
        <label key={o.value} className="flex min-h-10 cursor-pointer items-center gap-3 text-[15px]">
          <input type="radio" name={legend} checked={value === o.value} onChange={() => onChange(o.value)} className="size-4 accent-go" />
          {o.label}
        </label>
      ))}
    </fieldset>
  );
}
