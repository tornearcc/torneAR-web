"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { FIELD } from "@/components/organizer/field";
import { usePanel } from "@/components/organizer/panel-context";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ROLE_LABEL } from "@/lib/torneos/labels";
import { addTournamentStaff, getTournamentStaff, removeTournamentStaff, type TournamentStaffRow } from "@/lib/torneos/tournaments-api";
import { cn } from "@/lib/utils";

type NewRole = "ADMINISTRADOR" | "ARBITRO";
const HINT: Record<NewRole, string> = {
  ADMINISTRADOR: "Arma el fixture, carga resultados y maneja equipos y sanciones.",
  ARBITRO: "Carga y valida resultados, menos los de su propio equipo.",
};

export function StaffSection({ isOwner }: { isOwner: boolean }) {
  const { detail, loadedAt } = usePanel();
  const id = detail.tournament.id;
  const [rows, setRows] = useState<TournamentStaffRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [username, setUsername] = useState("");
  const [role, setRole] = useState<NewRole>("ADMINISTRADOR");
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<TournamentStaffRow | null>(null);

  const load = useCallback(async () => {
    const r = await getTournamentStaff(id);
    setError(r.error);
    if (r.error === null) setRows(r.data);
  }, [id]);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load, loadedAt]);

  const add = async () => {
    setBusy(true);
    const r = await addTournamentStaff(id, username, role);
    if (r.error !== null) toast.error(r.error);
    else {
      toast.success(`Ya es ${ROLE_LABEL[role].toLowerCase()}. Ve el torneo en la app, en Perfil › Mis torneos, y acá con su cuenta.`);
      setUsername("");
      await load();
    }
    setBusy(false);
  };

  const remove = async (target: TournamentStaffRow) => {
    setBusy(true);
    const r = await removeTournamentStaff(id, target.profile_id);
    if (r.error !== null) toast.error(r.error);
    else await load();
    setBusy(false);
    setRemoving(null);
  };

  return (
    <section>
      <h2 className="chalk-rule">Equipo de trabajo</h2>
      {error ? <p role="alert" className="mt-4">{error}</p> : null}
      {rows === null && !error ? <p className="mt-4 text-chalk-dim">Cargando…</p> : null}
      <ul className="mt-2">
        {(rows ?? []).map((r) => (
          <li key={r.profile_id} className="flex min-h-14 items-center gap-3 border-b border-chalk-line py-2">
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block font-medium">{r.full_name || r.username}</span>
              <span className="text-sm text-chalk-dim">@{r.username} · {ROLE_LABEL[r.role]}</span>
            </span>
            {isOwner && r.role !== "ORGANIZADOR" ? (
              <Button variant="ghost" className="text-card-red" aria-label={`Sacar a ${r.username}`} onClick={() => setRemoving(r)}>Sacar</Button>
            ) : null}
          </li>
        ))}
      </ul>
      {isOwner ? (
        <form
          className="mt-4"
          onSubmit={(e) => {
            e.preventDefault();
            void add();
          }}
        >
          <div className="flex flex-wrap gap-2">
            <input aria-label="Usuario de TorneAR" placeholder="@usuario de TorneAR" autoCapitalize="none" autoComplete="off" spellCheck={false} value={username} onChange={(e) => setUsername(e.target.value)} className={cn(FIELD, "min-w-48 flex-1")} />
            <select aria-label="Rol" value={role} onChange={(e) => setRole(e.target.value as NewRole)} className={cn(FIELD, "w-44")}>
              <option value="ADMINISTRADOR">Administrador</option>
              <option value="ARBITRO">Árbitro</option>
            </select>
            <Button type="submit" size="lg" disabled={busy || !username.trim()}>{busy ? <Loader2 className="animate-spin" aria-hidden /> : <Plus aria-hidden />} Sumar</Button>
          </div>
          <p className="mt-2 text-sm text-chalk-dim">{HINT[role]}</p>
        </form>
      ) : (
        <p className="mt-4 text-sm text-chalk-dim">Solo el organizador suma o saca gente.</p>
      )}
      {removing ? (
        <ConfirmDialog open onOpenChange={(o) => !o && setRemoving(null)} title="Sacar del equipo de trabajo" message={`@${removing.username} deja de ver el panel de este torneo.`} confirmLabel="Sacar" tone="danger" loading={busy} onConfirm={() => void remove(removing)} />
      ) : null}
    </section>
  );
}
