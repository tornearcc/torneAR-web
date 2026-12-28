"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getTournamentLive } from "@/lib/torneos/tournaments-api";

export interface LiveScore {
  a: number;
  b: number;
}

const POLL_MS = 15_000;

/** Marcadores de los partidos en vivo del torneo. Se actualizan solos mientras `active`. */
export function useLive(tournamentId: string, active: boolean) {
  const [scores, setScores] = useState<Record<string, LiveScore>>({});
  const edits = useRef(0);

  const refresh = useCallback(async () => {
    const before = edits.current;
    const r = await getTournamentLive(tournamentId);
    // Si se tocó el marcador mientras viajaba, esta respuesta ya es vieja.
    if (r.error === null && before === edits.current) {
      setScores(Object.fromEntries(r.data.map((m) => [m.match_id, { a: m.goals_a ?? 0, b: m.goals_b ?? 0 }])));
    }
  }, [tournamentId]);

  const set = useCallback((matchId: string, score: LiveScore) => {
    edits.current += 1;
    setScores((s) => ({ ...s, [matchId]: score }));
  }, []);

  useEffect(() => {
    if (!active) return;
    void Promise.resolve().then(refresh);
    const timer = setInterval(() => document.visibilityState === "visible" && void refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [active, refresh]);

  return { scores, refresh, set };
}
