"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, Copy, Loader2, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { FIELD } from "@/components/organizer/field";
import { InviteDialog } from "@/components/organizer/InviteDialog";
import { Shield } from "@/components/organizer/Shield";
import { usePanel } from "@/components/organizer/panel-context";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { copyText } from "@/lib/torneos/copy";
import { buildTournamentJoinMessage } from "@/lib/torneos/tournament-link";
import { createTournamentTeam, respondTournamentEntry, setEntryGroup, type DivisionEntryRow } from "@/lib/torneos/tournaments-api";
import { cn } from "@/lib/utils";

const GROUP_LETTERS = "ABCDEFGH";

export function TeamsView() {
  const { detail, division, entries, fixture, canManage, reload } = usePanel();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const [moving, setMoving] = useState<{ entry: DivisionEntryRow; to: string } | null>(null);
  const t = detail.tournament;

  if (!canManage || !division) {
    return <p className="text-chalk-dim">{division ? "Los equipos los manejan el organizador y los administradores." : "Este torneo todavía no tiene divisiones."}</p>;
  }

  const league = division.stages.find((s) => s.kind === "LIGA");
  const groups = GROUP_LETTERS.slice(0, Math.max(1, league?.group_count ?? 1)).split("");
  const zoneOf = (e: DivisionEntryRow) => e.group_label ?? groups[0];
  const by = (...status: string[]) => entries.filter((e) => status.includes(e.status));
  const accepted = by("ACEPTADO").sort((a, b) => zoneOf(a).localeCompare(zoneOf(b)) || a.team_name.localeCompare(b.team_name, "es"));
  const requests = by("SOLICITADO");
  const invited = by("INVITADO");
  const gone = by("RETIRADO", "REEMPLAZADO");
  const min = division.min_roster;

  const act = async (key: string, fn: () => Promise<{ error: string | null }>, ok: string) => {
    if (busy) return false;
    setBusy(key);
    const r = await fn();
    if (r.error !== null) toast.error(r.error);
    else {
      await reload();
      toast.success(ok);
    }
    setBusy(null);
    return r.error === null;
  };

  const create = async () => {
    const clean = name.trim();
    if (clean.length < 2) return;
    if (await act("nuevo", () => createTournamentTeam(division.id, clean), `${clean} ya está en el torneo.`)) setName("");
  };

  const move = (entry: DivisionEntryRow, to: string) => act(entry.entry_id, () => setEntryGroup(entry.entry_id, to), `${entry.team_name} pasó a la zona ${to}.`);

  return (
    <div className="max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-[28px] font-semibold tracking-tight">Equipos</h1>
        {t.join_code ? (
          <div className="flex items-center gap-3">
            <p className="text-sm text-chalk-dim">
              Código del torneo <span className="ml-1 text-lg font-semibold tracking-widest text-chalk">{t.join_code}</span>
            </p>
            <Button variant="outline" onClick={() => void copyText(buildTournamentJoinMessage({ id: t.id, name: t.name, joinCode: t.join_code! }), "Mensaje copiado: pegalo en WhatsApp.")}>
              <Copy aria-hidden /> Copiar invitación
            </Button>
          </div>
        ) : null}
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <form
          className="flex flex-1 basis-72 gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
        >
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={36} placeholder="Nombre del equipo nuevo" aria-label="Nombre del equipo nuevo" className={FIELD} />
          <Button type="submit" size="lg" disabled={busy !== null || name.trim().length < 2}>
            {busy === "nuevo" ? <Loader2 className="animate-spin" aria-hidden /> : <Plus aria-hidden />} Sumar
          </Button>
        </form>
        <Button variant="outline" size="lg" onClick={() => setInviting(true)}><Search aria-hidden /> Invitar a uno de TorneAR</Button>
      </div>

      {requests.length > 0 ? (
        <section className="mt-8">
          <h2 className="chalk-rule">Piden entrar</h2>
          <ul>
            {requests.map((e) => (
              <li key={e.entry_id} className="flex flex-wrap items-center gap-3 border-b border-chalk-line py-3">
                <Shield url={e.shield_url} name={e.team_name} size={34} />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{e.team_name}</span>
                  <span className="text-sm text-chalk-dim">{players(e.player_count)}</span>
                </span>
                <Button variant="ghost" disabled={busy !== null} onClick={() => void act(e.entry_id, () => respondTournamentEntry(e.entry_id, false), `Rechazaste a ${e.team_name}.`)}>Rechazar</Button>
                <Button disabled={busy !== null} onClick={() => void act(e.entry_id, () => respondTournamentEntry(e.entry_id, true), `${e.team_name} ya está en el torneo.`)}>Aceptar</Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {accepted.length === 0 ? (
        <p className="mt-8 text-chalk-dim">Todavía no hay equipos. Sumalos por nombre, invitalos o pasales el código.</p>
      ) : (
        <div className="relative mt-8 overflow-x-auto">
          <table className="w-full min-w-[36rem] text-[15px]">
            <thead>
              <tr className="text-left text-sm text-chalk-faint">
                <th scope="col" className="py-2 font-medium">{accepted.length} equipos</th>
                {groups.length > 1 ? <th scope="col" className="w-28 py-2 font-medium">Zona</th> : null}
                <th scope="col" className="w-36 py-2 font-medium">Plantel</th>
                <th scope="col" className="w-36 py-2 font-medium">Capitán</th>
                <th scope="col" className="w-10"><span className="sr-only">Abrir</span></th>
              </tr>
            </thead>
            <tbody>
              {accepted.map((e) => (
                <tr key={e.entry_id} className="border-t border-chalk-line hover:bg-slate">
                  <td className="py-2 pr-3">
                    <Link href={`/organizador/${t.id}/equipos/${e.entry_id}`} className="flex min-h-10 items-center gap-3 font-medium">
                      <Shield url={e.shield_url} name={e.team_name} size={32} />
                      {e.team_name}
                    </Link>
                  </td>
                  {groups.length > 1 ? (
                    <td className="py-2 pr-3">
                      <select
                        aria-label={`Zona de ${e.team_name}`}
                        value={zoneOf(e)}
                        disabled={busy !== null}
                        onChange={(ev) => {
                          const to = ev.target.value;
                          const hasMatches = fixture.some((m) => m.stage_kind === "LIGA" && (m.team_a_id === e.team_id || m.team_b_id === e.team_id));
                          if (hasMatches) setMoving({ entry: e, to });
                          else void move(e, to);
                        }}
                        className={cn(FIELD, "w-20")}
                      >
                        {groups.map((g) => <option key={g} value={g}>{g}</option>)}
                      </select>
                    </td>
                  ) : null}
                  <td className={cn("py-2 pr-3", min && e.player_count < min ? "text-card-yellow" : "text-chalk-dim")}>
                    {min && e.player_count < min ? `${e.player_count} de ${min} mínimo` : players(e.player_count)}
                  </td>
                  <td className="py-2 pr-3 text-chalk-dim">{e.tournament_only ? "Sin reclamar" : "En TorneAR"}</td>
                  <td className="py-2 text-chalk-faint"><ChevronRight className="size-5" aria-hidden /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {invited.length > 0 ? (
        <section className="mt-8">
          <h2 className="chalk-rule">Invitados, sin responder</h2>
          <p className="py-2 text-chalk-dim">{invited.map((e) => e.team_name).join(", ")}</p>
        </section>
      ) : null}
      {gone.length > 0 ? (
        <section className="mt-8">
          <h2 className="chalk-rule">Dados de baja</h2>
          <p className="py-2 text-chalk-dim">{gone.map((e) => `${e.team_name}${e.status === "REEMPLAZADO" ? " (reemplazado)" : ""}`).join(", ")}</p>
        </section>
      ) : null}

      {inviting ? <InviteDialog onClose={() => setInviting(false)} /> : null}
      <ConfirmDialog
        open={moving !== null}
        onOpenChange={(o) => !o && setMoving(null)}
        title={`¿Pasar a ${moving?.entry.team_name ?? ""} a la zona ${moving?.to ?? ""}?`}
        message="Ya tiene partidos en el fixture. Los partidos quedan como están: solo cambia la tabla en la que suma."
        confirmLabel="Cambiar de zona"
        loading={busy !== null}
        onConfirm={() => {
          if (moving) void move(moving.entry, moving.to).then(() => setMoving(null));
        }}
      />
    </div>
  );
}

const players = (n: number) => `${n} ${n === 1 ? "jugador" : "jugadores"}`;
