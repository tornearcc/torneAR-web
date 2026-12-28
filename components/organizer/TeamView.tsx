"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Copy, Pencil } from "lucide-react";
import { toast } from "sonner";
import { RosterGrid } from "@/components/organizer/RosterGrid";
import { Shield } from "@/components/organizer/Shield";
import { TeamIdentityDialog } from "@/components/organizer/TeamIdentityDialog";
import { usePanel } from "@/components/organizer/panel-context";
import { WithdrawDialog } from "@/components/organizer/WithdrawDialog";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/torneos/copy";
import type { EntryRoster, TournamentEntryDetail } from "@/lib/torneos/schemas";
import { sanctionText } from "@/lib/torneos/tournament-helpers";
import { buildTeamClaimMessage } from "@/lib/torneos/tournament-link";
import { getEntryRoster, getTournamentEntry, resolveTournamentPlayerClaim } from "@/lib/torneos/tournaments-api";

/** Un equipo del torneo: plantel, escudo, código para reclamarlo, pedidos «Soy yo» y baja. */
export function TeamView({ entryId }: { entryId: string }) {
  const { detail, sanctions, canManage, loadedAt, reload } = usePanel();
  const [data, setData] = useState<{ entry: TournamentEntryDetail; roster: EntryRoster } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const back = `/organizador/${detail.tournament.id}/equipos`;

  const load = useCallback(async () => {
    const [e, r] = await Promise.all([getTournamentEntry(entryId), getEntryRoster(entryId)]);
    if (e.error !== null || r.error !== null) {
      setError(e.error ?? r.error);
      return;
    }
    setError(null);
    setData({ entry: e.data, roster: r.data });
  }, [entryId]);

  // `loadedAt` cambia al volver a la pestaña: el plantel se pone al día con el resto.
  useEffect(() => {
    if (canManage) void Promise.resolve().then(load);
  }, [load, loadedAt, canManage]);

  const refresh = useCallback(async () => {
    await Promise.all([load(), reload()]);
  }, [load, reload]);

  const backLink = (
    <Link href={back} className="inline-flex min-h-10 items-center gap-2 text-[15px] text-chalk-dim hover:text-chalk">
      <ArrowLeft className="size-4" aria-hidden /> Equipos
    </Link>
  );
  if (!canManage) return <p className="text-chalk-dim">Los equipos los manejan el organizador y los administradores.</p>;
  if (!data) {
    return (
      <div>
        {backLink}
        {error ? <p role="alert" className="mt-4">{error}</p> : <p className="mt-4 text-chalk-dim">Cargando el equipo…</p>}
      </div>
    );
  }

  const { entry, roster } = data;
  const { team } = entry;
  const active = entry.status === "ACEPTADO";
  const mine = sanctions.filter((s) => s.team_id === team.id);

  const resolve = async (claimId: string, approve: boolean) => {
    setBusy(true);
    const r = await resolveTournamentPlayerClaim(claimId, approve);
    if (r.error !== null) toast.error(r.error);
    else toast.success(approve ? "Aprobado: sus goles pasan a su perfil." : "Pedido rechazado.");
    await refresh();
    setBusy(false);
  };

  return (
    <div className="max-w-6xl">
      {backLink}
      <div className="mt-2 flex flex-wrap items-center gap-4">
        <Shield url={team.shield_url} name={team.name} size={60} />
        <div className="min-w-0 flex-1 basis-56">
          <h1 className="text-[28px] font-semibold leading-tight tracking-tight">{team.name}</h1>
          <p className="mt-0.5 text-chalk-dim">
            {[active ? null : "Fuera del torneo", entry.group_label ? `Zona ${entry.group_label}` : null, team.tournament_only ? "Todavía sin capitán en TorneAR" : "Con capitán en TorneAR"].filter(Boolean).join(" · ")}
          </p>
        </div>
        {team.tournament_only ? (
          <Button variant="outline" onClick={() => setEditing(true)}><Pencil aria-hidden /> Nombre y escudo</Button>
        ) : null}
      </div>

      <div className="mt-8 grid gap-10 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <RosterGrid entryId={entryId} roster={roster} onRefresh={refresh} />

        <aside className="flex flex-col gap-8">
          {entry.claim_code ? (
            <section>
              <h2 className="chalk-rule">Código para el capitán</h2>
              <p className="mt-3 text-2xl font-semibold tracking-[0.2em]">{entry.claim_code}</p>
              <p className="mt-2 text-sm leading-relaxed text-chalk-dim">Con este código el capitán reclama el equipo en la app y puede manejar su plantel. Se usa una sola vez.</p>
              <Button
                variant="outline"
                className="mt-3"
                onClick={() => void copyText(buildTeamClaimMessage({ tournamentId: entry.tournament_id, teamName: team.name, claimCode: entry.claim_code! }), "Mensaje copiado: pegalo en WhatsApp.")}
              >
                <Copy aria-hidden /> Copiar mensaje
              </Button>
            </section>
          ) : null}

          {entry.claims.length > 0 ? (
            <section>
              <h2 className="chalk-rule">Pedidos «Soy yo»</h2>
              <ul>
                {entry.claims.map((c) => (
                  <li key={c.claim_id} className="border-b border-chalk-line py-3">
                    <p className="text-[15px]">
                      <strong className="font-semibold">{c.full_name || c.username || "Alguien"}</strong>
                      {c.username ? ` (@${c.username})` : ""} dice que es <strong className="font-semibold">{c.player_name}</strong>.
                    </p>
                    <div className="mt-2 flex gap-2">
                      <Button size="sm" disabled={busy} onClick={() => void resolve(c.claim_id, true)}>Aprobar</Button>
                      <Button size="sm" variant="ghost" disabled={busy} onClick={() => void resolve(c.claim_id, false)}>Rechazar</Button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {mine.length > 0 ? (
            <section>
              <h2 className="chalk-rule">Sanciones</h2>
              <ul>
                {mine.map((s) => (
                  <li key={s.id} className="border-b border-chalk-line py-2.5 text-[15px]">
                    <span className="block font-medium">{s.player_name ?? "Todo el equipo"}</span>
                    <span className="text-sm text-chalk-dim">{sanctionText(s)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {active ? (
            <section>
              <h2 className="chalk-rule">Baja del torneo</h2>
              <p className="mt-3 text-sm leading-relaxed text-chalk-dim">Sale de la tabla y elegís qué pasa con los partidos que le quedan.</p>
              <Button variant="outline" className="mt-3 text-card-red" onClick={() => setLeaving(true)}>Dar de baja al equipo</Button>
            </section>
          ) : null}
        </aside>
      </div>

      {editing ? <TeamIdentityDialog entry={entry} onClose={() => setEditing(false)} onSaved={refresh} /> : null}
      {leaving ? <WithdrawDialog entryId={entryId} teamId={team.id} teamName={team.name} onClose={() => setLeaving(false)} onDone={refresh} /> : null}
    </div>
  );
}
