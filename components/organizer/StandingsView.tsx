"use client";

import { useState } from "react";
import { ImageDown } from "lucide-react";
import { RoundCardDialog } from "@/components/organizer/RoundCardDialog";
import { StandingsTable, standingsByZone } from "@/components/organizer/StandingsTable";
import { TieBreaks } from "@/components/organizer/TieBreaks";
import { usePanel } from "@/components/organizer/panel-context";
import { Button } from "@/components/ui/button";

export function StandingsView() {
  const { standings, division } = usePanel();
  const [sharing, setSharing] = useState(false);
  const zones = standingsByZone(standings);
  const league = division?.stages.find((s) => s.kind === "LIGA");
  const qualify = league?.qualify_per_group ?? null;
  const plata = league?.plata_per_group ?? null;

  return (
    <div className="max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[28px] font-semibold tracking-tight">Tabla</h1>
        {zones.length > 0 ? (
          <Button variant="outline" onClick={() => setSharing(true)}><ImageDown aria-hidden /> Placa para Instagram</Button>
        ) : null}
      </div>
      {zones.length === 0 ? <p className="mt-6 text-chalk-dim">La tabla aparece cuando haya equipos anotados.</p> : null}
      <TieBreaks />
      {zones.map(({ zone, rows }) => (
        <section key={zone ?? "unica"} className="mt-8">
          {zone ? <h2 className="chalk-rule">Zona {zone}</h2> : null}
          <StandingsTable rows={rows} qualify={qualify} plata={plata} />
        </section>
      ))}
      {qualify !== null && !plata && zones.length > 0 ? (
        <p className="mt-4 text-sm text-chalk-dim">Con el puesto resaltado, los {qualify} que clasifican{zones.length > 1 ? " por zona" : ""}.</p>
      ) : null}
      {sharing ? <RoundCardDialog round={null} onClose={() => setSharing(false)} /> : null}
    </div>
  );
}
