"use client";

import { useState } from "react";
import { Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { FIELD } from "@/components/organizer/field";
import { Shield } from "@/components/organizer/Shield";
import { usePanel } from "@/components/organizer/panel-context";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { inviteTeamToTournament, searchTeamsToInvite, type InviteCandidateRow } from "@/lib/torneos/tournaments-api";

/** Buscar un equipo que ya está en TorneAR e invitarlo. */
export function InviteDialog({ onClose }: { onClose: () => void }) {
  const { division, entries, reload } = usePanel();
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<InviteCandidateRow[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  if (!division) return null;

  const search = async () => {
    setBusy("buscar");
    const r = await searchTeamsToInvite(query, division.category as InviteCandidateRow["category"]);
    setBusy(null);
    if (r.error !== null) toast.error(r.error);
    else setRows(r.data.slice(0, 30));
  };

  const invite = async (team: InviteCandidateRow) => {
    setBusy(team.team_id);
    const r = await inviteTeamToTournament(division.id, team.team_id);
    if (r.error !== null) toast.error(r.error);
    else {
      await reload();
      toast.success(`Le avisamos al capitán de ${team.team_name}.`);
    }
    setBusy(null);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[85dvh] flex-col sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl">Invitar a un equipo de TorneAR</DialogTitle>
          <DialogDescription>Aparecen los de la categoría de esta división. Al capitán le llega un aviso para aceptar.</DialogDescription>
        </DialogHeader>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void search();
          }}
        >
          <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nombre del equipo" aria-label="Nombre del equipo" className={FIELD} />
          <Button type="submit" size="lg" disabled={busy !== null}>
            {busy === "buscar" ? <Loader2 className="animate-spin" aria-hidden /> : <Search aria-hidden />} Buscar
          </Button>
        </form>
        {rows?.length === 0 ? <p className="text-chalk-dim">No encontramos equipos con ese nombre.</p> : null}
        <ul className="min-h-0 overflow-y-auto">
          {(rows ?? []).map((t) => {
            const already = entries.some((e) => e.team_id === t.team_id);
            return (
              <li key={t.team_id} className="flex items-center gap-3 border-b border-chalk-line py-3">
                <Shield url={t.shield_url} name={t.team_name} size={34} />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium leading-tight">{t.team_name}</span>
                  <span className="text-sm text-chalk-dim">{t.zone}</span>
                </span>
                {already ? (
                  <span className="text-sm text-chalk-dim">Ya está en la lista</span>
                ) : (
                  <Button variant="outline" disabled={busy !== null} onClick={() => void invite(t)}>
                    {busy === t.team_id ? <Loader2 className="animate-spin" aria-hidden /> : null} Invitar
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
