"use client";

import { useState } from "react";
import { Minus, Plus, Radio } from "lucide-react";
import { toast } from "sonner";
import type { LiveScore } from "@/components/organizer/use-live";
import { Button } from "@/components/ui/button";
import { cancelTournamentLive, setTournamentLiveScore, startTournamentMatchLive } from "@/lib/torneos/tournaments-api";

interface Props {
  matchId: string;
  live: boolean;
  score: LiveScore;
  names: [string, string];
  disabled: boolean;
  onScore: (s: LiveScore) => void;
  /** Cambió el estado del partido: hay que volver a leerlo. */
  onStatus: () => Promise<void>;
}

/** «Empezar en vivo» y el marcador que ve todo el mundo mientras se juega. */
export function LiveStrip({ matchId, live, score, names, disabled, onScore, onStatus }: Props) {
  const [busy, setBusy] = useState(false);

  const toggle = async (action: typeof startTournamentMatchLive) => {
    setBusy(true);
    const r = await action(matchId);
    if (r.error !== null) toast.error(r.error);
    await onStatus();
    setBusy(false);
  };

  const update = async (next: LiveScore) => {
    setBusy(true);
    onScore(next);
    const r = await setTournamentLiveScore(matchId, next.a, next.b);
    if (r.error !== null) {
      onScore(score);
      toast.error(r.error);
    }
    setBusy(false);
  };

  if (!live) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-chalk-line py-3">
        <p className="min-w-0 flex-1 text-sm text-chalk-dim">En vivo, todos ven el marcador en la app mientras se juega.</p>
        <Button variant="outline" disabled={disabled || busy} onClick={() => void toggle(startTournamentMatchLive)}><Radio aria-hidden /> Empezar en vivo</Button>
      </div>
    );
  }

  const side = (key: "a" | "b", name: string) => (
    <div className="flex items-center gap-1.5">
      <span className="max-w-40 truncate text-sm">{name}</span>
      <Button variant="outline" size="icon" aria-label={`Un gol menos de ${name}`} disabled={disabled || busy || score[key] === 0} onClick={() => void update({ ...score, [key]: score[key] - 1 })}><Minus aria-hidden /></Button>
      <span className="w-7 text-center text-xl font-semibold tabular-nums" aria-label={`En vivo: ${score[key]} de ${name}`}>{score[key]}</span>
      <Button variant="outline" size="icon" aria-label={`Un gol más de ${name}`} disabled={disabled || busy || score[key] === 99} onClick={() => void update({ ...score, [key]: score[key] + 1 })}><Plus aria-hidden /></Button>
    </div>
  );

  return (
    <div className="border-b border-chalk-line py-3">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <p className="flex items-center gap-2 font-semibold text-card-red"><Radio className="size-4" aria-hidden /> En vivo</p>
        {side("a", names[0])}
        {side("b", names[1])}
        <Button variant="ghost" className="ml-auto" disabled={disabled || busy} onClick={() => void toggle(cancelTournamentLive)}>Volver a programado</Button>
      </div>
      <p className="mt-1.5 text-sm text-chalk-dim">Cada cambio se ve al instante en la app. Cuando termine, guardá el resultado oficial abajo.</p>
    </div>
  );
}
