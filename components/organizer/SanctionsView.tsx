"use client";

import { useState } from "react";
import { MinusCircle, UserX } from "lucide-react";
import { toast } from "sonner";
import { AdjustSanctionDialog, SanctionDialog, type SanctionKind } from "@/components/organizer/SanctionDialog";
import { usePanel } from "@/components/organizer/panel-context";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { sanctionText } from "@/lib/torneos/tournament-helpers";
import { deleteTournamentSanction, type DivisionSanctionRow } from "@/lib/torneos/tournaments-api";

const isActive = (r: DivisionSanctionRow) => r.kind !== "SUSPENSION" || (r.remaining ?? 0) > 0;

export function SanctionsView() {
  const { sanctions, suspendedCount, canManage, reload } = usePanel();
  const [adding, setAdding] = useState<SanctionKind | null>(null);
  const [adjusting, setAdjusting] = useState<DivisionSanctionRow | null>(null);
  const [removing, setRemoving] = useState<DivisionSanctionRow | null>(null);
  const [busy, setBusy] = useState(false);

  const groups = [
    { title: "Vigentes", rows: sanctions.filter(isActive) },
    { title: "Cumplidas", rows: sanctions.filter((r) => !isActive(r)) },
  ].filter((g) => g.rows.length > 0);

  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    const r = await deleteTournamentSanction(removing.id);
    if (r.error !== null) toast.error(r.error);
    else {
      await reload();
      toast.success("Sanción borrada.");
    }
    setBusy(false);
    setRemoving(null);
  };

  return (
    <div className="max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight">Sanciones</h1>
          <p className="mt-1 text-chalk-dim">
            {suspendedCount === 0 ? "Nadie está suspendido" : suspendedCount === 1 ? "1 jugador suspendido" : `${suspendedCount} jugadores suspendidos`}. Las de tarjetas se cargan solas con cada resultado.
          </p>
        </div>
        {canManage ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setAdding("PUNTOS")}><MinusCircle aria-hidden /> Quitar puntos</Button>
            <Button onClick={() => setAdding("SUSPENSION")}><UserX aria-hidden /> Suspender a un jugador</Button>
          </div>
        ) : null}
      </div>

      {groups.length === 0 ? <p className="mt-8 text-chalk-dim">Todavía no hay sanciones.</p> : null}
      {groups.map((g) => (
        <section key={g.title} className="mt-8">
          <h2 className="chalk-rule">{g.title}</h2>
          <ul>
            {g.rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-chalk-line py-3">
                <div className="min-w-0 flex-1 basis-56">
                  <p className="font-medium">{r.player_name ?? r.team_name}</p>
                  {r.player_name ? <p className="text-sm text-chalk-dim">{r.team_name}</p> : null}
                </div>
                <div className="min-w-0 flex-1 basis-64">
                  <p className="text-[15px]">{sanctionText(r)}</p>
                  <p className="text-sm text-chalk-dim">{[r.source === "AUTO" ? "Automática" : "Manual", r.reason].filter(Boolean).join(" · ")}</p>
                </div>
                <div className="w-32 text-right">
                  {canManage && r.source === "AUTO" && r.kind === "SUSPENSION" ? <Button variant="ghost" onClick={() => setAdjusting(r)}>Cambiar fechas</Button> : null}
                  {canManage && r.source === "MANUAL" && r.kind !== "EXPULSION" ? <Button variant="ghost" onClick={() => setRemoving(r)}>Borrar</Button> : null}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {adding ? <SanctionDialog kind={adding} onClose={() => setAdding(null)} /> : null}
      {adjusting ? <AdjustSanctionDialog sanction={adjusting} onClose={() => setAdjusting(null)} /> : null}
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title="Borrar la sanción"
        message={removing?.kind === "PUNTOS" ? `${removing.team_name} recupera los puntos y la tabla se recalcula.` : `${removing?.player_name ?? ""} deja de estar suspendido por esta sanción.`}
        confirmLabel="Borrar"
        tone="danger"
        loading={busy}
        onConfirm={() => void remove()}
      />
    </div>
  );
}
