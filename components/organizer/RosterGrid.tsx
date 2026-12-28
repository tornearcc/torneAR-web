"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Plus, UserCheck, X } from "lucide-react";
import { toast } from "sonner";
import { FIELD } from "@/components/organizer/field";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { sortPlayers } from "@/lib/torneos/panel-logic";
import { draftChanges, draftError, draftOf, EMPTY_DRAFT, type PlayerDraft } from "@/lib/torneos/roster-logic";
import type { EntryRoster, RosterPlayer } from "@/lib/torneos/schemas";
import { getTournamentErrorMessage, parseDocument, parseShirtNumber } from "@/lib/torneos/tournament-helpers";
import {
  addMemberToRoster,
  addTournamentPlayer,
  removeTournamentPlayer,
  restoreTournamentPlayer,
  setTournamentPlayerDocument,
  updateTournamentPlayer,
} from "@/lib/torneos/tournaments-api";
import { cn } from "@/lib/utils";

const digits = (v: string, max: number) => v.replace(/\D/g, "").slice(0, max);
const goals = (n: number) => `${n} ${n === 1 ? "gol" : "goles"}`;

/** El plantel como planilla: se escribe en las filas y se guarda todo junto. */
export function RosterGrid({ entryId, roster, onRefresh }: { entryId: string; roster: EntryRoster; onRefresh: () => Promise<void> }) {
  // Solo las filas tocadas: una recarga de fondo actualiza el resto sin pisar lo escrito.
  const [drafts, setDrafts] = useState<Record<string, PlayerDraft>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [fresh, setFresh] = useState<PlayerDraft>(EMPTY_DRAFT);
  const [busy, setBusy] = useState<string | null>(null);
  const [removing, setRemoving] = useState<RosterPlayer | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  const docs = roster.uses_documents;
  const players = sortPlayers(roster.players.filter((p) => !p.left));
  const left = roster.players.filter((p) => p.left);
  const changed = players.filter((p) => {
    const d = drafts[p.player_id];
    if (!d) return false;
    const c = draftChanges(p, d);
    return c.data || c.document;
  });
  const dirty = changed.length > 0 || fresh.name.trim() !== "";
  const { min_roster: min, max_roster: max } = roster;
  const short = min !== null && players.length < min;
  const over = max !== null && players.length > max;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const edit = (p: RosterPlayer, patch: Partial<PlayerDraft>) => {
    setDrafts((all) => ({ ...all, [p.player_id]: { ...(all[p.player_id] ?? draftOf(p)), ...patch } }));
    setErrors((all) => ({ ...all, [p.player_id]: "" }));
  };

  const save = async () => {
    if (busy || changed.length === 0) return;
    setBusy("guardar");
    const failed: Record<string, string> = {};
    const saved: string[] = [];
    for (const p of changed) {
      const d = drafts[p.player_id];
      const c = draftChanges(p, d);
      const code = draftError(d);
      if (code) {
        failed[p.player_id] = getTournamentErrorMessage({ message: code });
        continue;
      }
      const r = c.data ? await updateTournamentPlayer(p.player_id, d.name.trim(), parseShirtNumber(d.shirt)) : null;
      const error = r?.error ?? (c.document ? (await setTournamentPlayerDocument(p.player_id, parseDocument(d.document) ?? "")).error : null);
      if (error) failed[p.player_id] = error;
      else saved.push(p.player_id);
    }
    await onRefresh();
    setDrafts((all) => Object.fromEntries(Object.entries(all).filter(([id]) => !saved.includes(id))));
    setErrors(failed);
    if (saved.length > 0) toast.success(saved.length === 1 ? "Cambio guardado." : `${saved.length} cambios guardados.`);
    setBusy(null);
  };

  const add = async () => {
    if (busy || !fresh.name.trim()) return;
    const code = draftError(fresh);
    if (code) return setErrors((e) => ({ ...e, nuevo: getTournamentErrorMessage({ message: code }) }));
    setBusy("nuevo");
    const r = await addTournamentPlayer(entryId, fresh.name.trim(), parseShirtNumber(fresh.shirt) ?? undefined);
    let error = r.error;
    if (r.data !== null) {
      const doc = parseDocument(fresh.document);
      if (doc) {
        const d = await setTournamentPlayerDocument(r.data, doc);
        // El jugador ya entró: el DNI se corrige en su fila.
        if (d.error !== null) toast.error(`${fresh.name.trim()} se sumó sin el DNI. ${d.error}`);
      }
      setFresh(EMPTY_DRAFT);
      error = null;
    }
    setErrors((e) => ({ ...e, nuevo: error ?? "" }));
    await onRefresh();
    setBusy(null);
    if (error === null) nameRef.current?.focus();
  };

  const act = async (key: string, fn: () => Promise<{ error: string | null }>, ok: string) => {
    if (busy) return;
    setBusy(key);
    const r = await fn();
    if (r.error !== null) toast.error(r.error);
    else toast.success(ok);
    await onRefresh();
    setBusy(null);
  };

  const cell = "py-1.5 pr-2 align-top";
  return (
    <section className="min-w-0">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-xl font-semibold">Plantel</h2>
        <p className={cn("text-[15px]", short || over ? "text-card-yellow" : "text-chalk-dim")}>
          {max !== null ? `${players.length} de ${max}` : short ? `${players.length} de ${min} mínimo` : `${players.length} ${players.length === 1 ? "jugador" : "jugadores"}`}
        </p>
      </div>
      {docs ? <p className="mt-1 text-sm text-chalk-dim">El DNI es opcional y sale en la planilla. Lo ven solo vos y tus administradores.</p> : null}

      <div className="relative mt-4 overflow-x-auto">
        <table className={cn("w-full text-[15px]", docs ? "min-w-[38rem]" : "min-w-[28rem]")}>
          <thead>
            <tr className="text-left text-sm text-chalk-faint">
              <th scope="col" className="w-18 py-2 font-medium">N.°</th>
              <th scope="col" className="py-2 font-medium">Nombre y apellido</th>
              {docs ? <th scope="col" className="w-36 py-2 font-medium">DNI</th> : null}
              <th scope="col" className="w-20 py-2 text-center font-medium">Goles</th>
              <th scope="col" className="w-11"><span className="sr-only">Quitar</span></th>
            </tr>
          </thead>
          <tbody>
            {players.map((p) => {
              const d = drafts[p.player_id] ?? draftOf(p);
              const onKeyDown = (e: React.KeyboardEvent) => {
                if (e.key === "Enter") void save();
              };
              const row = { onKeyDown, disabled: busy !== null };
              const touched = changed.includes(p);
              return (
                <tr key={p.player_id} className="border-t border-chalk-line">
                  <td className={cell}>
                    <input {...row} inputMode="numeric" value={d.shirt} onChange={(e) => edit(p, { shirt: digits(e.target.value, 3) })} aria-label={`Número de ${p.display_name}`} className={cn(FIELD, "w-14 text-center tabular-nums", touched && "border-go/60")} />
                  </td>
                  <td className={cell}>
                    {p.profile_id ? (
                      <span className="flex min-h-10 items-center gap-2 font-medium">
                        {p.display_name}
                        <span title="Con cuenta en TorneAR: el nombre sale de su perfil"><UserCheck className="size-4 text-go" aria-label="Con cuenta en TorneAR" /></span>
                      </span>
                    ) : (
                      <input {...row} value={d.name} maxLength={40} onChange={(e) => edit(p, { name: e.target.value })} aria-label={`Nombre de ${p.display_name}`} className={cn(FIELD, touched && "border-go/60")} />
                    )}
                    {errors[p.player_id] ? <p role="alert" className="mt-1 text-sm text-card-red">{errors[p.player_id]}</p> : null}
                  </td>
                  {docs ? (
                    <td className={cell}>
                      <input {...row} inputMode="numeric" autoComplete="off" value={d.document} onChange={(e) => edit(p, { document: digits(e.target.value, 9) })} aria-label={`DNI de ${p.display_name}`} className={cn(FIELD, "tabular-nums", touched && "border-go/60")} />
                    </td>
                  ) : null}
                  <td className="py-1.5 text-center align-top leading-10 tabular-nums text-chalk-dim">{p.goals || "–"}</td>
                  <td className="py-1.5 align-top">
                    <Button variant="ghost" size="icon-lg" disabled={busy !== null} aria-label={`${p.has_history ? "Dar de baja" : "Quitar"} a ${p.display_name}`} onClick={() => setRemoving(p)}>
                      <X aria-hidden />
                    </Button>
                  </td>
                </tr>
              );
            })}
            <tr className="border-t border-chalk-line">
              <td className={cell}>
                <input inputMode="numeric" placeholder="N.°" value={fresh.shirt} disabled={busy !== null} onChange={(e) => setFresh({ ...fresh, shirt: digits(e.target.value, 3) })} onKeyDown={(e) => e.key === "Enter" && void add()} aria-label="Número del jugador nuevo" className={cn(FIELD, "w-14 text-center")} />
              </td>
              <td className={cell}>
                <input ref={nameRef} placeholder="Sumar jugador" maxLength={40} value={fresh.name} readOnly={busy !== null} onChange={(e) => setFresh({ ...fresh, name: e.target.value })} onKeyDown={(e) => e.key === "Enter" && void add()} aria-label="Nombre del jugador nuevo" className={FIELD} />
                {errors.nuevo ? <p role="alert" className="mt-1 text-sm text-card-red">{errors.nuevo}</p> : null}
              </td>
              {docs ? (
                <td className={cell}>
                  <input inputMode="numeric" autoComplete="off" placeholder="Opcional" value={fresh.document} disabled={busy !== null} onChange={(e) => setFresh({ ...fresh, document: digits(e.target.value, 9) })} onKeyDown={(e) => e.key === "Enter" && void add()} aria-label="DNI del jugador nuevo" className={FIELD} />
                </td>
              ) : null}
              <td colSpan={2} className="py-1.5 text-right">
                <Button size="lg" variant="outline" className="px-3" disabled={busy !== null || fresh.name.trim().length < 2} onClick={() => void add()}>
                  {busy === "nuevo" ? <Loader2 className="animate-spin" aria-hidden /> : <Plus aria-hidden />} Sumar
                </Button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {changed.length > 0 ? (
        <div className="sticky bottom-0 mt-2 flex items-center justify-end gap-2 bg-pitch py-4">
          <Button variant="ghost" size="lg" disabled={busy !== null} onClick={() => { setDrafts({}); setErrors({}); }}>Descartar</Button>
          <Button size="lg" disabled={busy !== null} onClick={() => void save()}>
            {busy === "guardar" ? <Loader2 className="animate-spin" aria-hidden /> : null}
            {changed.length === 1 ? "Guardar el cambio" : `Guardar ${changed.length} cambios`}
          </Button>
        </div>
      ) : null}

      {roster.members.length > 0 ? (
        <section className="mt-8">
          <h3 className="chalk-rule">Están en el equipo, no en el plantel</h3>
          <p className="py-2 text-sm text-chalk-dim">Si alguno ya figura arriba por su nombre, no lo sumes: tiene que tocar «Soy yo» en la app.</p>
          <ul>
            {roster.members.map((m) => (
              <li key={m.profile_id} className="flex items-center gap-3 border-b border-chalk-line py-2">
                <span className="min-w-0 flex-1 font-medium">
                  {m.name} {m.username ? <span className="font-normal text-chalk-dim">@{m.username}</span> : null}
                </span>
                <Button variant="outline" disabled={busy !== null} onClick={() => void act(m.profile_id, () => addMemberToRoster(entryId, m.profile_id), `${m.name} ya está en el plantel.`)}>Sumar al plantel</Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {left.length > 0 ? (
        <section className="mt-8">
          <h3 className="chalk-rule">Dados de baja</h3>
          <ul>
            {left.map((p) => (
              <li key={p.player_id} className="flex items-center gap-3 border-b border-chalk-line py-2">
                <span className="min-w-0 flex-1 text-chalk-dim">{p.display_name}{p.goals > 0 ? ` · ${goals(p.goals)}` : ""}</span>
                <Button variant="ghost" disabled={busy !== null} onClick={() => void act(p.player_id, () => restoreTournamentPlayer(p.player_id), `${p.display_name} volvió al plantel.`)}>Volver a sumar</Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={removing?.has_history ? "Dar de baja" : "Quitar jugador"}
        message={removing?.has_history ? `${removing.display_name} deja el plantel y conserva sus goles, tarjetas y sanciones.` : `¿Quitar a ${removing?.display_name ?? ""} del plantel?`}
        confirmLabel={removing?.has_history ? "Dar de baja" : "Quitar"}
        tone="danger"
        loading={busy !== null}
        onConfirm={() => {
          const p = removing;
          if (p) void act(p.player_id, () => removeTournamentPlayer(p.player_id), `${p.display_name} salió del plantel.`).then(() => setRemoving(null));
        }}
      />
    </section>
  );
}
