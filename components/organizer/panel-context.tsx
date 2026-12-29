"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  getDivisionEntries,
  getDivisionFixture,
  getDivisionPendingValidations,
  getDivisionSanctions,
  getDivisionStandings,
  getTournament,
  getTournamentFollow,
  type DivisionEntryRow,
  type DivisionSanctionRow,
  type DivisionStandingRow,
} from "@/lib/torneos/tournaments-api";
import { trackOrganizer } from "@/lib/organizer-usage";
import { themeFor } from "@/lib/torneos/theme";
import type { TournamentDetail, TournamentDivision } from "@/lib/torneos/schemas";
import type { DivisionFixtureRow } from "@/lib/torneos/tournament-helpers";

interface PanelData {
  detail: TournamentDetail;
  division: TournamentDivision | null;
  fixture: DivisionFixtureRow[];
  entries: DivisionEntryRow[];
  standings: DivisionStandingRow[];
  /** Partidos con cargas de los capitanes sin validar. */
  pendingIds: string[];
  sanctions: DivisionSanctionRow[];
  suspendedCount: number;
  followers: number;
  loadedAt: number;
}

interface PanelValue extends PanelData {
  /** Organizador o administrador. El árbitro carga resultados y mira la llave y las sanciones. */
  canManage: boolean;
  reload: () => Promise<void>;
  selectDivision: (id: string) => void;
  /** Muestra un color sin guardarlo; null vuelve al guardado. */
  previewAccent: (color: string | null) => void;
}

type Loaded = { data: PanelData; error: null } | { data: null; error: string };

const PanelContext = createContext<PanelValue | null>(null);

/** Al volver a la pestaña se recarga: otra persona pudo cargar algo desde la app. */
const STALE_MS = 15_000;

async function fetchPanel(tournamentId: string, divisionId: string | null): Promise<Loaded> {
  const [t, follow] = await Promise.all([getTournament(tournamentId), getTournamentFollow(tournamentId)]);
  if (t.error !== null) return { data: null, error: t.error };
  if (!t.data.my_role) return { data: null, error: "No tenés permiso para administrar este torneo." };
  const division = t.data.divisions.find((d) => d.id === divisionId) ?? t.data.divisions[0] ?? null;
  const base = { detail: t.data, division, followers: follow.data?.followers ?? 0, loadedAt: Date.now() };
  if (!division) {
    return { data: { ...base, fixture: [], entries: [], standings: [], pendingIds: [], sanctions: [], suspendedCount: 0 }, error: null };
  }
  const [f, e, s, v, x] = await Promise.all([
    getDivisionFixture(division.id),
    getDivisionEntries(division.id),
    getDivisionStandings(division.id),
    getDivisionPendingValidations(division.id),
    getDivisionSanctions(division.id),
  ]);
  const error = f.error ?? e.error ?? s.error ?? x.error;
  if (error) return { data: null, error };
  const suspended = (x.data ?? []).filter((r) => r.kind === "SUSPENSION" && (r.remaining ?? 0) > 0);
  return {
    data: {
      ...base,
      fixture: f.data ?? [],
      entries: e.data ?? [],
      standings: s.data ?? [],
      pendingIds: (v.data ?? []).map((r) => r.match_id),
      sanctions: x.data ?? [],
      suspendedCount: new Set(suspended.map((r) => r.player_id)).size,
    },
    error: null,
  };
}

export function PanelProvider({ tournamentId, children }: { tournamentId: string; children: React.ReactNode }) {
  const [data, setData] = useState<PanelData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [divisionId, setDivisionId] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const loadedAt = useRef(0);
  const request = useRef(0);

  const load = useCallback(async () => {
    const mine = ++request.current;
    const r = await fetchPanel(tournamentId, divisionId);
    if (mine !== request.current) return; // llegó tarde: hay otra carga más nueva
    if (r.error !== null) {
      // Con datos en pantalla, un corte de internet no los borra.
      if (loadedAt.current > 0) toast.error(r.error);
      else setError(r.error);
      return;
    }
    loadedAt.current = r.data.loadedAt;
    trackOrganizer("ingreso", tournamentId);
    setError(null);
    setData(r.data);
  }, [tournamentId, divisionId]);

  useEffect(() => {
    void Promise.resolve().then(load);
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() - loadedAt.current > STALE_MS) void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [load]);

  if (!data) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center gap-4 px-4">
        {error ? (
          <>
            <p role="alert" className="text-lg">{error}</p>
            <Link href="/organizador" className="font-medium text-go underline-offset-4 hover:underline">
              Ver mis torneos
            </Link>
          </>
        ) : (
          <p className="text-chalk-dim">Cargando el torneo…</p>
        )}
      </main>
    );
  }
  const theme = themeFor(preview ?? data.detail.tournament.accent_color);
  return (
    <PanelContext.Provider value={{ ...data, canManage: data.detail.my_role !== "ARBITRO", reload: load, selectDivision: setDivisionId, previewAccent: setPreview }}>
      {/* En :root y no en un contenedor: los diálogos y avisos se montan afuera del panel. Los valores salen de themeFor, siempre #rrggbb. */}
      {theme ? <style>{`:root:has([data-admin-shell]){${Object.entries(theme).map(([k, v]) => `${k}:${v}`).join(";")}}`}</style> : null}
      {children}
    </PanelContext.Provider>
  );
}

export function usePanel(): PanelValue {
  const value = useContext(PanelContext);
  if (!value) throw new Error("usePanel va adentro de PanelProvider");
  return value;
}
