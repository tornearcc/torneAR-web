"use client";

import { useState } from "react";
import { toast } from "sonner";
import { usePanel } from "@/components/organizer/panel-context";
import { Button } from "@/components/ui/button";
import { trackOrganizer } from "@/lib/organizer-usage";
import type { MatchProposal, TournamentMatchDetail } from "@/lib/torneos/schemas";
import { acceptTournamentProposal, rejectTournamentProposals } from "@/lib/torneos/tournaments-api";

const KINDS = [["GOL", "Goles"], ["AMARILLA", "Amarillas"], ["ROJA", "Rojas"], ["MVP", "Figura"]] as const;

/** Lo que cargaron los capitanes: aceptar una carga, rechazarlas o cargar otro resultado. */
export function ValidatePanel({ detail, proposals, onBusy, onOwnResult, onSaved }: {
  detail: TournamentMatchDetail;
  proposals: MatchProposal[];
  onBusy: (b: boolean) => void;
  onOwnResult: () => void;
  onSaved: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const { detail: panel } = usePanel();
  const [rejecting, setRejecting] = useState(false);
  const nameA = detail.teams.find((t) => t.side === "A")?.name ?? "Local";
  const nameB = detail.teams.find((t) => t.side === "B")?.name ?? "Visitante";
  const key = (p: MatchProposal) => [p.goals_a, p.goals_b, p.wo, p.penalties_a, p.penalties_b].join("|");
  const differs = proposals.length === 2 && key(proposals[0]) !== key(proposals[1]);

  const run = async (action: () => Promise<{ error: string | null }>, success: string) => {
    setBusy(true);
    onBusy(true);
    const r = await action();
    if (r.error !== null) toast.error(r.error);
    else {
      toast.success(success);
      await onSaved();
    }
    setBusy(false);
    onBusy(false);
  };

  return (
    <div className="overflow-y-auto px-6 pb-6">
      <p className={differs ? "text-card-yellow" : "text-chalk-dim"}>
        {differs
          ? "Los capitanes cargaron resultados distintos. Elegí el correcto o cargá vos el oficial."
          : "Falta que cargue el otro capitán. Podés aceptar esta carga si ya sabés que es la correcta."}
      </p>
      <div className="mt-4 grid gap-8 md:grid-cols-2">
        {proposals.map((p) => (
          <section key={p.team_id} className="border-t border-chalk-line pt-4">
            <h3 className="text-[15px] text-chalk-dim">Cargó {p.team_name}{p.submitted_by_name ? ` (${p.submitted_by_name})` : ""}</h3>
            <p className="mt-1 text-lg font-semibold">
              {p.wo ? `WO: ganó ${p.wo === "A" ? nameA : nameB}` : `${nameA} ${p.goals_a} – ${p.goals_b} ${nameB}`}
              {!p.wo && p.penalties_a != null && p.penalties_b != null ? ` (penales ${p.penalties_a}–${p.penalties_b})` : ""}
            </p>
            <dl className="mt-2 text-[15px]">
              {KINDS.map(([kind, label]) => {
                const list = p.events.filter((e) => e.kind === kind);
                return list.length === 0 ? null : (
                  <div key={kind} className="flex gap-2">
                    <dt className="text-chalk-dim">{label}:</dt>
                    <dd>{list.map((e) => (e.quantity > 1 ? `${e.player_name} (${e.quantity})` : e.player_name)).join(", ")}</dd>
                  </div>
                );
              })}
            </dl>
            <Button className="mt-4" disabled={busy} onClick={() => void run(() => acceptTournamentProposal(detail.match.id, p.team_id).then((r) => { if (r.error === null) trackOrganizer("resultado", panel.tournament.id); return r; }), "Resultado oficial. La tabla ya está al día.")}>
              Aceptar este resultado
            </Button>
          </section>
        ))}
      </div>
      <div className="mt-8 flex flex-wrap items-center gap-2 border-t border-chalk-line pt-4">
        {rejecting ? (
          <>
            <p className="mr-auto text-[15px]">Se borran las cargas y los capitanes tienen que volver a cargar el partido.</p>
            <Button variant="ghost" disabled={busy} onClick={() => setRejecting(false)}>Volver</Button>
            <Button
              disabled={busy}
              className="bg-danger-error-container text-danger-on-error-container hover:bg-danger-error-container/85"
              onClick={() => void run(() => rejectTournamentProposals(detail.match.id), "Cargas rechazadas.")}
            >
              Rechazar las cargas
            </Button>
          </>
        ) : (
          <>
            <Button variant="outline" disabled={busy} onClick={onOwnResult}>Cargar otro resultado</Button>
            <Button variant="ghost" className="text-card-red" disabled={busy} onClick={() => setRejecting(true)}>Rechazar las cargas</Button>
          </>
        )}
      </div>
    </div>
  );
}
