"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Shield } from "@/components/organizer/Shield";
import { usePanel } from "@/components/organizer/panel-context";
import { Button } from "@/components/ui/button";
import { completeTieOrder, lastQualifyingPosition, tableTies, tieKey, tiesThatMatter, tieTitle, type TableTie } from "@/lib/torneos/tournament-helpers";
import { setDivisionTiebreak } from "@/lib/torneos/tournaments-api";
import { cn } from "@/lib/utils";

/** Los empates que deciden quién clasifica o contra quién: el organizador elige el orden. */
export function TieBreaks() {
  const { standings, division, canManage } = usePanel();
  if (!division) return null;
  const league = division.stages.find((s) => s.kind === "LIGA");
  const ties = tiesThatMatter(tableTies(standings), lastQualifyingPosition(league));
  if (!canManage || ties.length === 0) return null;
  return (
    <div className="mt-6 space-y-4">
      {ties.map((t) => <TieBreak key={tieKey(t)} divisionId={division.id} tie={t} />)}
    </div>
  );
}

function TieBreak({ divisionId, tie }: { divisionId: string; tie: TableTie }) {
  const { reload } = usePanel();
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const order = completeTieOrder(tie.teams.map((t) => t.team_id), picked);

  if (tie.resolved && !editing) {
    return (
      <p className="text-[15px] text-chalk-dim">
        Empate ya definido: {tie.teams.map((t, i) => `${tie.from + i}.º ${t.team_name}`).join(", ")}.{" "}
        <button type="button" onClick={() => setEditing(true)} className="font-medium text-go underline-offset-4 hover:underline">Cambiar</button>
      </p>
    );
  }

  const save = async () => {
    if (!order) return;
    setBusy(true);
    const r = await setDivisionTiebreak(divisionId, order);
    if (r.error !== null) toast.error(r.error);
    else toast.success("Orden guardado. La tabla ya está al día.");
    await reload();
    setBusy(false);
    setPicked([]);
    setEditing(false);
  };

  return (
    <section className="max-w-xl rounded-md border border-card-yellow/50 p-4">
      <h2 className="font-semibold text-card-yellow">{tieTitle(tie)}</h2>
      <p className="mt-1 text-[15px] text-chalk-dim">Son iguales en todos los criterios de desempate. Tocalos en el orden en que quedan, por ejemplo después de un sorteo.</p>
      <ul className="mt-3 divide-y divide-chalk-line border-y border-chalk-line">
        {tie.teams.map((t) => {
          const at = (order ?? picked).indexOf(t.team_id);
          return (
            <li key={t.team_id}>
              <button
                type="button"
                disabled={busy}
                onClick={() => setPicked(picked.includes(t.team_id) ? picked.filter((x) => x !== t.team_id) : [...(order ? [] : picked), t.team_id])}
                className="flex min-h-12 w-full items-center gap-3 px-1 text-left hover:bg-slate"
              >
                <span className={cn("w-8 text-center font-semibold tabular-nums", at >= 0 ? "text-go" : "text-chalk-faint")}>
                  {at >= 0 ? `${tie.from + at}.º` : <><span aria-hidden>–</span><span className="sr-only">Sin puesto</span></>}
                </span>
                <Shield url={t.shield_url} name={t.team_name} size={28} />
                <span className="font-medium">{t.team_name}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex gap-2">
        <Button disabled={!order || busy} onClick={() => void save()}>{busy ? <Loader2 className="animate-spin" aria-hidden /> : null} Guardar el orden</Button>
        {tie.resolved ? <Button variant="ghost" disabled={busy} onClick={() => { setPicked([]); setEditing(false); }}>Dejarlo como está</Button> : null}
      </div>
    </section>
  );
}
